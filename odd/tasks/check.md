# check

Fase 2 · Herramientas para la IA · Orden: 4 de 5, en paralelo con `full-build` y `validate`
(necesita `cli-core`; la necesita `create-slidebreeze`).

`slidebreeze check`: abre la presentación en Chromium sin interfaz, pinta cada slide en cada paso,
guarda capturas en `.slidebreeze/check/` y mide problemas visuales (§14.2). Es la segunda mitad del
bucle de autocorrección: la IA lee el informe, mira las capturas y corrige. Trae también
`pnpm showcase:check`, que `AGENTS.md` ya da por previsto.

No es trampa ODD: no cambia el formato ni la API, y las marcas que añade al runtime solo existen en
`dev` (S4); el HTML final no cambia. Sí fija qué mide `check` y con qué umbrales, que se refleja en
§14.2 y §18 de la especificación en el mismo cambio.

**En paralelo con `full-build` y `validate`:** el informe tiene el formato de S2 de `validate.md`; la
que se fusione segunda junta las dos copias en un solo módulo de `cli/`. El código vive en
`src/check/` y nunca lo importa el runtime.

## Specs

- **S1 — El comando** (§14, §14.2). `slidebreeze check [carpeta]` arranca dentro del propio proceso el
  mismo servidor que `dev` (sin escribir nada en `output/`), lo abre en Chromium sin interfaz a
  1920×1080 y recorre cada slide en cada paso, de 0 (antes del primer paso) al último, con la dirección
  de §10.2 (`#/3/2`). Mide cada posición en su estado final, con las animaciones terminadas.
  - Bloquea toda petición que no vaya al servidor local: nada sale a internet ni se sube (§19).
  - `--slide <id>` comprueba solo esa slide (§16, punto 8).
  - Acepta (Vitest o Playwright): en el showcase recorre las 13 posiciones; con `--slide data`, solo
    las de `data`.
- **S2 — Capturas** (§7.1, §14.2). Una por slide y paso en `.slidebreeze/check/<slide>@<paso>.png`
  (`intro@0.png`, `problem@3.png`), a 1920×1080. Cada ejecución borra antes las capturas de las
  slides que comprueba, así que nunca quedan capturas viejas.
  - El informe lista las rutas de las capturas para que la IA las abra: en `--json`, un campo
    `screenshots` además de los de S2 de `validate.md`.
  - Acepta: tras `check` en el showcase hay exactamente 13 capturas con esos nombres; tras
    `check --slide data`, las de las demás slides siguen ahí.
- **S3 — Informe y códigos de salida** (§14.2). Mismo formato que `validate` (S2 de `validate.md`):
  texto con colores por defecto, `--json` para agentes, cada problema con su gravedad, `rule`,
  archivo, clave del YAML si aplica, slide, paso y una pista. Los errores terminan con código 1; los
  avisos, con 0.
  - Acepta (Vitest): un deck con un error y un aviso sale con 1 y su JSON los trae con `slide` y
    `step`.
- **S4 — Saber de qué archivo y clave viene cada cosa** (§14.2). Para que cada problema diga archivo y
  clave, en `dev` el runtime marca cada elemento que pinta un valor del YAML con su archivo y su clave
  (un atributo `data-…`). En el HTML final no aparece.
  - Acepta (Vitest): en `dev` el título del showcase lleva `slides/01-intro/text.yaml` y `title`; el
    HTML final no contiene esas marcas.
- **S5 — Texto que se sale** (§14.2, §17). En cada posición, el texto visible (se ignora lo que aún
  no ha aparecido):
  - que se sale del lienzo de 1920×1080 es un error;
  - que se sale de su caja cuando la caja lo recorta (`overflow` distinto de `visible`) o tiene un
    tamaño fijo y el texto la desborda es un error.
  - Se mide con una tolerancia de 1 px y nombra la clave del YAML del texto.
  - Acepta (fixture): un título demasiado largo para su caja y otro empujado fuera del lienzo dan cada
    uno su error con archivo y clave; el showcase no da ninguno.
- **S6 — Contraste** (§14.2, §18). WCAG AA: 4,5:1 para texto normal y 3:1 para texto grande. Por la
  escala ×2 del lienzo (§12), «grande» es a partir de 48 px, o 37 px en negrita (el doble de los
  valores de WCAG).
  - El fondo se mide en la propia captura, debajo del texto, así que también vale sobre imágenes y
    degradados.
  - Sobre un fondo liso, no llegar al umbral es un error; sobre un fondo que cambia (imagen,
    degradado) es un aviso, porque la medida es menos fiable y no debe bloquear a la IA sin motivo.
  - Acepta (fixture): gris claro sobre blanco da error; el mismo texto sobre una foto da aviso; el
    showcase no da errores.
- **S7 — Imágenes, consola y errores de slide** (§14.2).
  - Una imagen que no carga (también un `url()` de CSS) es un error con archivo y clave.
  - `console.error` y las excepciones sin capturar son errores; `console.warn`, avisos.
  - Una slide que muestra su caja de error (los de `dev`, S4 de `cli-core.md`) es un error con su
    mensaje.
  - Un recurso remoto bloqueado (S1) es un aviso: el build lo descargará (S4 de `full-build.md`).
  - Acepta (fixture): un caso por regla.
- **S8 — Chromium la primera vez** (§14.2). `check` necesita Chromium; `dev` y `build` no lo cargan
  nunca. La primera vez que hace falta, `check` lo descarga (~150 MB) en la caché de Playwright del
  equipo, que comparten todos los proyectos, y avisa antes de empezar y con el progreso. Sin
  conexión, el error explica cómo reintentar.
  - Dependencia nueva: `playwright-core` (Apache-2.0), como dependencia normal de `slidebreeze`,
    cargada solo por `check` (y en la fase 3 por `pdf`).
  - Acepta (Vitest, con el instalador simulado): sin Chromium, `check` lo pide al instalador una vez
    y luego sigue; `dev` y `build` no importan Playwright. La descarga real se prueba a mano y se anota
    en el Log.
- **S9 — `pnpm showcase:check` y cierre** (§20, §22). Script de la raíz que ejecuta `check` sobre el
  showcase; sale en verde (sin errores) y sus avisos se revisan y se anotan en el Log, con el tiempo
  que tarda. `docs/en/cli.md` y `docs/es/cli.md` explican `check`, sus reglas, las capturas y
  `--json`. Especificación (§14.2 y §18 con reglas y umbrales), `AGENTS.md` (el comando deja de ser
  «previsto») y un changeset.

Fuera de alcance: comparar capturas con unas de referencia (eso lo hacen las pruebas visuales del
repositorio, §20), `pdf` (fase 3), revisar en varios sistemas operativos (fase 3).

## Tasks

- T1 — Comando `check`: servidor de `dev` en el proceso, Chromium a 1920×1080, recorrido por posiciones, red bloqueada, `--slide`. (S1) — 51b6582
- T2 — Capturas en `.slidebreeze/check/`, limpieza e informe con `--json` y `screenshots`. (S2, S3) — 1eb7adb
- T3 — Marcas de archivo y clave en `dev`, ausentes en el HTML final. (S4) — 3186208
- T4 — Texto que se sale del lienzo o de su caja. (S5) — 1136597
- T5 — Contraste medido en la captura, error o aviso según el fondo. (S6) — 065c83b
- T6 — Imágenes que no cargan, consola, cajas de error y recursos remotos. (S7) — 0039e01
- T7 — Descarga de Chromium la primera vez, con el instalador simulado en las pruebas. (S8) — 43d83a4
- T8 — `pnpm showcase:check` en verde, `docs/en` y `docs/es`, especificación, `AGENTS.md` y changeset. (S9) — 7d64e1b

## Log

- L1 — 2026-12-06 · «empezamos con la fase 2» y «Sí, así» (el usuario aprueba, en la sesión de
  planificación, partir la fase 2 en cinco features en este orden: cli-core → full-build + validate +
  check → create-slidebreeze). Encargo de esa sesión: preparar los documentos de feature de la
  fase 2 siguiendo ODD. Que `check` haga lo de §14.2 (Chromium sin interfaz, capturas por slide y
  paso, texto que se sale, contraste, imágenes rotas, errores de consola, `--slide`, `--json`, códigos
  de salida y descarga de Chromium la primera vez) viene de esa planificación. El formato del informe
  es el aprobado en `validate.md` (L2). Son propuesta de este documento, pendiente de la aprobación del
  usuario: comprobar sobre el servidor de `dev` y no sobre el HTML final, con la red bloqueada (S1);
  el paso 0 en las capturas y la limpieza de las viejas (S2); las marcas de archivo y clave solo en
  `dev` (S4); los criterios de «texto que se sale» (S5); los umbrales de contraste ×2 y aviso sobre
  fondos que cambian (S6); `console.warn` como aviso (S7); Chromium en la caché compartida de
  Playwright y `playwright-core` como dependencia (S8).
- L2 — 2026-12-06 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L1.
- L3 — 2026-12-06 · T1 y T2, decisiones de implementación. `check` arranca el servidor de `dev` en el
  propio proceso con una opción `quiet` de `startDevServer`: Vite no imprime nada y no reenvía la
  consola de la página a la terminal (si la reenvía, envuelve `console.*` y Playwright ve todos los
  mensajes como escritos por `/@vite/client`, sin el archivo de la slide). Para medir cada posición en
  su estado final, `check` cambia la dirección (`#/3/2`) como quien la edita a mano y luego lleva al
  final cada animación finita y quita las infinitas, como hace Playwright con sus capturas. La red se
  bloquea con una ruta de Playwright: solo pasa lo que va al origen del servidor local. El informe
  vive en `src/cli/report.ts` (`Issue`, `createReport`, `formatReport`, `reportExitCode`), con el
  formato de S2 de `validate.md`; un comando puede devolver su propio código de salida desde su
  `action` (`main.ts`), así no imprime «Error:» cuando el informe ya lo cuenta. En texto, `check`
  dice al final cuántas capturas hay y dónde, en vez de listar las rutas una a una; con `--json`, las
  lista en `screenshots`, relativas a la raíz del proyecto. Las reglas de consola de S7
  (`console-error`, `console-warning`, `uncaught-error`) se adelantan a T2 porque la prueba de S3
  necesita un error y un aviso; cada problema se informa una vez aunque se repita en varias
  posiciones. Un mensaje de la consola se atribuye al archivo de la slide que lo escribe si la consola
  lo sabe y, si no, a la slide que está en pantalla; lo que se escribe al cargar, a la primera slide
  que se comprueba, que es donde se abre la página.
- L4 — 2026-12-06 · T3, decisiones de implementación. Las marcas son dos atributos,
  `data-slidebreeze-file` (el `text.yaml`, relativo a la raíz) y `data-slidebreeze-key` (la clave
  con puntos, `points.0`; si un elemento muestra varias, separadas por espacios). Las pide la entrada
  de `dev` con `marks: true` en las opciones de `createDeck`; cada texto del YAML recuerda entonces de
  dónde viene y marca el elemento donde se pinta, también cuando va en un atributo (`src`, `alt`). La
  entrada del HTML final no pasa la opción, así que su DOM no lleva marcas (prueba de Vitest sobre la
  entrada y sobre el DOM). El código que marca sí viaja en el runtime del HTML final, sin usarse.
- L5 — 2026-12-06 · T4, decisiones de implementación. Se mide cada elemento que tiene texto propio,
  con una caja por línea (`Range.getClientRects`). Se deja fuera lo que no se ve: `visibility` no
  visible (pasos aún ocultos), opacidad acumulada por debajo de 0,01 y el texto solo para lectores de
  pantalla (`sr-only`, una caja que recorta y mide 1 px). Para cada texto se recorren sus cajas de
  dentro afuera, sin contar los elementos en línea: una caja que lo recorta siempre cuenta; una que
  no recorta solo cuenta mientras el texto está en su flujo, es decir, hasta el primer elemento con
  `position: absolute`/`fixed` o movido con `transform`/`translate`, que puede salir de las cajas de
  alrededor a propósito. Se informa la caja más interna que el texto desborda; si ninguna, el lienzo.
  La tolerancia es 1 px y, en vertical, también la mitad del exceso de los glifos sobre el
  interlineado: con `leading-[0.9]` los glifos pasan de la caja de línea sin que se vea nada mal. El
  informe da la línea y la columna (desde 0, como el resto) del valor de la clave en el `text.yaml`.
  Cada problema sale una vez, con el primer paso en que aparece.
- L6 — 2026-12-06 · T5, decisiones de implementación. En cada posición `check` hace una segunda
  captura, que no guarda, con los glifos ocultos (`-webkit-text-fill-color: transparent` y `fill` en
  el texto SVG; `color` no cambia, así que los bordes e iconos con `currentColor` siguen igual), y
  muestrea en ella los píxeles de las cajas de línea de cada texto (unas 4000 muestras como mucho por
  texto). La captura se descodifica en el propio Chromium (`createImageBitmap`), sin dependencia
  nueva. El color del texto se pasa a sRGB pintándolo en un canvas, así vale cualquier color CSS
  (hex, `oklch` de Tailwind, `color-mix`), y su alfa incluye la opacidad de los padres; un texto
  semitransparente se mezcla con cada píxel antes de medir. Un fondo es liso si, en cada canal, del
  percentil 5 al 95 hay como mucho 8 de 255; entonces se mide contra su mediana (error si no llega).
  Si cambia, se toma la razón que alcanza el 90 % de los píxeles (percentil 10) y es aviso. El
  mensaje da la razón truncada a dos decimales y la que hace falta. El showcase da 0 errores y 0
  avisos de contraste; `check` sobre él tarda unos 5 s.
- L7 — 2026-12-06 · T6, decisiones de implementación. Las imágenes se revisan una vez, después de
  recorrer las posiciones, porque todas las slides se montan al empezar y cargan sus imágenes a la
  vez: un `<img>` roto (`naturalWidth` 0, también un archivo que no es una imagen) es error con su
  `text.yaml` y clave si las marcas lo dicen, o con su `slide.tsx`; los problemas de imagen no llevan
  `step`. Una petición de imagen que falla y que ningún `<img>` explica (un `url()` de CSS) se busca,
  por su ruta y luego por su nombre, en los `style.css` y en `styles/global.css`, y se informa en ese
  archivo con su línea. Un recurso remoto bloqueado es aviso, en el archivo de su `<img>` o de su
  CSS. La caja de error de una slide es `slide-error` y la pantalla de error de toda la presentación,
  `presentation-error`; ambas toman archivo, línea y columna del propio mensaje cuando nombra un
  archivo del proyecto, y con la segunda no se recorre ninguna posición. El `console.error` con que el
  runtime acompaña un error al pintar no se informa aparte. Un mensaje de consola se queda en su
  primera línea (la traza es para la consola del navegador) y, si la consola no dice qué archivo lo
  escribió, se busca en esa traza. Con `--slide`, el informe solo trae problemas de esa slide o de
  toda la presentación.
- L8 — 2026-12-07 · T7, decisiones de implementación y prueba a mano. `check` intenta arrancar
  Chromium y, solo si Playwright dice que el ejecutable no existe, avisa por stderr (≈150 MB, una vez,
  en la caché de Playwright que comparten todos los proyectos) y ejecuta el instalador del propio
  `playwright-core` (`install --only-shell chromium`: solo la versión sin interfaz, que es la que usa
  `check`), con su progreso también en stderr para que `--json` siga siendo JSON limpio. Si el
  instalador falla, el error pide revisar la conexión y volver a ejecutar `slidebreeze check`. Que
  `dev` y `build` no cargan Playwright lo prueba Vitest con un gancho de Node (`--import`) que corta
  el proceso en cuanto algo resuelve `playwright`; con `check`, el gancho salta. Prueba a mano en el
  Mac del mantenedor, con `PLAYWRIGHT_BROWSERS_PATH` apuntando a una carpeta vacía: `check --json` del
  showcase descargó Chrome Headless Shell 159 (v1255) y FFmpeg, 209 MB ya descomprimidos, y terminó
  en 12 s en total con el JSON limpio en stdout y 0 problemas; la segunda ejecución no descargó nada.
  Con un proxy inexistente (sin conexión), sale con 1 en 1 s y el mensaje de reintento.
- L9 — 2026-12-07 · T8, cierre. `pnpm showcase:check` (script de la raíz, que ejecuta el script
  `check` del showcase) sale en verde: 0 errores y 0 avisos, 13 capturas, unos 6 s en total en el Mac
  del mantenedor (5 s el propio `check`). Se revisaron las capturas `intro@0`, `problem@1`, `data@2`
  y `demo@3`: cada una en su estado final, con los pasos revelados que tocan y los contadores ya en su
  valor. `docs/en/cli.md` y `docs/es/cli.md` explican `check`, sus reglas, las capturas, `--json` y
  la descarga de Chromium; los mensajes del informe están en inglés, como los de los demás comandos.
  La especificación recoge en §14.2 el comando, el informe, las marcas y la tabla de reglas con sus
  criterios, y en §18 los umbrales de contraste. En verde: `pnpm lint`, `pnpm typecheck`,
  `pnpm test` (552 pruebas) y `pnpm --filter showcase test:visual` (85 pruebas).
- L10 — 2026-12-07 · Fusión con `validate` en `main` (la sesión principal, con el visto bueno del
  usuario: «ya han acabado sigue»). Las dos features crearon su propio `src/cli/report.ts`; queda uno
  solo, con el formato de texto de `validate` más una línea `step: <slide>@<paso>` cuando hay paso, los
  errores antes que los avisos, y `line` y `column` desde 1, como ya decía §14.1. `check` cuenta ahora
  las columnas de las claves del YAML desde 1 (`yaml-keys.ts`). Las columnas que `check` lee de un
  mensaje de error (`archivo:línea:columna`) se copian tal cual. `docs/en/cli.md` y `docs/es/cli.md`
  muestran el formato nuevo. En verde tras la fusión: `pnpm lint`, `pnpm typecheck`, `pnpm test`
  (652), `pnpm --filter showcase test:visual` (86) y `pnpm showcase:check` (sin problemas).
