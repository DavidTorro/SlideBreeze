# pdf-export

Fase 3 · PDF y pulido · Orden: 2 de 4 (necesita `print-styles`; puede empezar cuando
`print-styles` esté fusionada en `main`). **Cierra el hito de la fase 3: PDF de la demo sin
errores.**

`slidebreeze pdf`: construye el HTML final, lo imprime con Chromium usando el modo de impresión de
`print-styles` y escribe un PDF vectorial en `output/pdf/` (§15). Opciones `--steps`, `--notes`,
`--slides` y `--raster`. Es el último comando de la tabla de §14 que falta.

No es trampa ODD: no cambia `presentation.json`, `text.yaml` ni la API de slides, y el HTML se sigue
imprimiendo sin red. Sí fija los nombres de los archivos, la página de notas y la forma de
`--slides`, que se reflejan en §7.1, §14 y §15 de la especificación en el mismo cambio.

El código vive en `src/pdf/` y `src/cli/commands/pdf.ts`; reutiliza el arranque de Chromium de
`src/check/chromium.ts` y nunca lo importa el runtime.

## Specs

- **S1 — El comando** (§14, §15). `slidebreeze pdf [carpeta]` hace el mismo build que
  `slidebreeze build` (escribe también `output/<id>.html`), abre ese archivo en Chromium sin interfaz
  por `file://` con la red bloqueada y lo imprime con el modo de impresión de `print-styles` (S7 de
  `print-styles.md`). Escribe `output/pdf/<id>.pdf`, con el `id` de `presentation.json`.
  - Si el build falla, `pdf` falla con los mismos errores y no escribe ningún PDF.
  - Si la página da un error al imprimirse (una excepción, `console.error`, una imagen que no carga),
    `pdf` termina con código 1, lo dice con el archivo si se sabe y no deja un PDF a medias.
  - Al terminar dice la ruta, el número de páginas, el peso y el tiempo. Errores con el formato de
    §14 (mensaje, archivo, qué hacer, código 1); el éxito, con 0. `--help` lo explica.
  - Acepta (Vitest o Playwright): en el showcase, `pdf` sale con 0 y escribe `output/pdf/showcase.pdf`;
    un deck con una slide que lanza una excepción al pintarse sale con 1 y sin PDF.
- **S2 — PDF vectorial** (§15). Texto seleccionable y buscable, nítido con zoom, enlaces (`<a href>`)
  que se pueden pulsar y fuentes incrustadas (las del tema, ya recortadas por el build).
  - Páginas de 1920 × 1080 px, una por slide en su estado final y sin bandas, como al imprimir con
    Ctrl+P (S1 y S2 de `print-styles.md`).
  - Acepta (Vitest, leyendo el PDF con el lector de pruebas de `print-styles`): el PDF del showcase
    tiene 5 páginas de 16:9; el texto de cada página contiene el título de su slide; las fuentes
    Fraunces e Inter están incrustadas; en un fixture con un enlace, la página tiene ese enlace con su
    dirección.
- **S3 — `--steps`** (§15). Una página por paso: cada slide de su paso 0 a su último paso, en su
  estado final, en `output/pdf/<id>-steps.pdf` (L2).
  - Acepta: el showcase da tantas páginas como posiciones recorre `check` (13), en orden, y la página
    de cada posición coincide con su captura de `check`.
- **S4 — `--notes`** (§8.3, §15). Páginas A4 verticales, una por slide (en su estado final): la slide
  arriba, a todo el ancho y en 16:9, y debajo sus `notes` del `text.yaml`, en `output/pdf/<id>-notes.pdf`
  (L2).
  - Las notas se escriben en la fuente `body` del tema, en negro sobre blanco (es papel), con
    `**negrita**` y `*cursiva*` como en las slides (§8.3) y los saltos de línea del YAML.
  - Una slide sin `notes` lleva su página con el espacio de las notas vacío. Unas notas que no caben
    siguen en la página siguiente, sin repetir la slide.
  - Acepta: el showcase da 5 páginas A4 verticales; el texto de cada una contiene sus notas.
- **S5 — `--slides`** (§15). Solo un rango de slides, contadas desde 1 como en la dirección (§10.2):
  `--slides 3`, `--slides 2-4` o una lista, `--slides 1,3,5-7`. Vale con `--steps` y `--notes`.
  - Un número fuera de la presentación o un rango al revés (`4-2`) es un error que dice cuántas slides
    hay; no se escribe nada.
  - El archivo se llama igual que sin `--slides` (todo lo de `output/` se regenera) y el mensaje final
    dice qué slides contiene.
  - Acepta (Vitest): `--slides 2-3` da 2 páginas, las de `problem` y `data`; `--slides 9` falla con
    «the presentation has 5 slides».
- **S6 — `--raster`** (§15). Plan B para efectos que no se imprimen bien: cada página es una captura
  de la slide a doble resolución (3840 × 2160), con el mismo tamaño de página y los mismos nombres
  de archivo. El texto no se puede seleccionar. Vale con `--steps`, `--notes` y `--slides`.
  - Las capturas se juntan en un PDF imprimiendo con el mismo Chromium una página que solo tiene esas
    imágenes: sin dependencias nuevas.
  - Acepta: el PDF del showcase con `--raster` tiene 5 páginas, sin texto extraíble, y cada página
    coincide con la captura de `check` de esa slide en su último paso.
- **S7 — Combinaciones.** Cada ejecución escribe un solo PDF: sin opciones, el normal; con `--steps`,
  el de pasos; con `--notes`, el de notas. `--steps` y `--notes` juntos son un error que pide elegir
  uno.
- **S8 — Sin red y Chromium la primera vez** (§14.2, §19). Como `check`: nada sale a internet (toda
  petición que no sea el propio archivo se bloquea, y si se pidió alguna es un error, porque el build
  garantiza que no hay) y la primera vez descarga Chromium en la caché compartida de Playwright, con
  aviso y progreso; sin conexión, el error explica cómo reintentar.
- **S9 — Prueba del hito: el PDF de la demo sin errores** (§20, §23, §24 punto 8). Script de la raíz
  `pnpm showcase:pdf`, que ejecuta `pdf` sobre el showcase. Una prueba de Playwright lo da por bueno
  si: sale con 0 y sin errores de la página; tiene 5 páginas (13 con `--steps`, 5 A4 con `--notes`);
  cada página, pasada a imagen, coincide con la captura de esa slide en su estado final; y su texto,
  sus fuentes y sus enlaces son los de S2. Se anota en el Log el tiempo y el peso de cada PDF.
- **S10 — Cierre** (§16, §20, §22). Script `pdf` en `package.json` de la plantilla y del showcase.
  `docs/en/cli.md` y `docs/es/cli.md` explican `pdf` y sus opciones; `docs/*/getting-started.md`,
  en «Share it». Especificación (§7.1 con los nombres, §14, §15, §20 y §23, fase 3 con el hito
  cumplido), `templates/default/AGENTS.md` (el comando existe y deja de decir que no hay PDF; sus
  pruebas cubren el comando nuevo), `pnpm template:check` en verde y un changeset.

Fuera de alcance: el modo de impresión del runtime (`print-styles.md`), modo ponente y otros formatos
de exportación (después de la v0.1), otros tamaños de página.

## Tasks

- T1 — Comando `pdf`: build, Chromium por `file://` sin red, PDF vectorial en `output/pdf/`, errores de la página. (S1, S2, S8) — pending
- T2 — `--slides` y su lectura de rangos y listas. (S5) — pending
- T3 — `--steps`. (S3, S7) — pending
- T4 — `--notes`: A4 vertical con la slide y las notas. (S4, S7) — pending
- T5 — `--raster`: capturas a doble resolución juntadas con Chromium. (S6) — pending
- T6 — Prueba del hito: `pnpm showcase:pdf` y la prueba de Playwright sobre la demo. (S9) — pending
- T7 — Scripts, `docs/en` y `docs/es`, especificación, `AGENTS.md` de la plantilla y changeset. (S10) — pending

## Log

- L1 — 2026-12-07 · «Sí, así» (el usuario aprueba, en la sesión de planificación, partir la fase 3 en
  cuatro features: `print-styles` y `a11y-performance` en paralelo → `pdf-export` → `cross-os-tests`).
  Encargo de esa sesión: preparar los documentos de feature de la fase 3 siguiendo ODD. Que `pdf`
  imprima el HTML con Chromium en un PDF vectorial en `output/pdf/` con texto seleccionable, enlaces y
  fuentes incrustadas, con `--steps`, `--notes` (A4 vertical), `--slides 1-5` y `--raster`, y que la
  prueba del hito sea el PDF de la demo sin errores y con el número correcto de páginas viene de esa
  planificación, de §15 y de §20. La página de 1920 × 1080 px es la decisión L2 de
  `print-styles.md`. Son propuesta de este documento, pendiente de la aprobación del usuario: hacer
  el build dentro de `pdf` e imprimir el HTML final por `file://` (S1); que un error de la página haga
  fallar `pdf` (S1); el diseño de la página de notas (S4); la forma de `--slides` y que el archivo no
  cambie de nombre (S5); `--raster` a doble resolución y juntado con Chromium (S6); un solo PDF por
  ejecución y `--steps` con `--notes` como error (S7); y el script `pnpm showcase:pdf` (S9).
- L2 — 2026-12-07 · «-steps y -notes». Preguntado por el sufijo de los PDF de `--steps` y `--notes`
  (§7.1 y §15 escribían `<nombre>-pasos.pdf` y `<nombre>-notas.pdf`, pero las opciones y los mensajes
  de la CLI están en inglés), el usuario elige `-steps` y `-notes`: `<id>-steps.pdf` (S3) y
  `<id>-notes.pdf` (S4). T7 corrige §7.1 y §15 de la especificación.
- L3 — 2026-12-07 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L1.
