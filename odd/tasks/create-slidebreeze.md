# create-slidebreeze

Fase 2 · Herramientas para la IA · Orden: 5 de 5 (necesita `cli-core`, `full-build`, `validate` y
`check`). **Cierra el hito de la fase 2: una IA crea una presentación sola, solo con la
documentación.**

El paquete `packages/create-slidebreeze` (lo que ejecuta `pnpm create slidebreeze`) y la plantilla
`templates/default/`, que trae una slide de ejemplo, el tema, Tailwind listo y el `AGENTS.md` para la
IA que hace presentaciones (§16). En esta fase se prueba en local desde el repositorio; publicar los
dos paquetes en npm es de la fase 4.

No es trampa ODD: no cambia el formato ni la API, pero el `AGENTS.md` de la plantilla los describe y
tiene que seguir al día con ellos (S5). Fija qué trae un proyecto nuevo, que se refleja en §7.1, §14 y
§16 de la especificación en el mismo cambio.

## Specs

- **S1 — `pnpm create slidebreeze <nombre>`** (§14, §21).
  - Crea la carpeta `<nombre>` con la plantilla. El nombre da el `id` de la presentación (reglas de
    §7.2) y un título de partida («my-talk» → «My Talk»).
  - Sin nombre, lo pregunta una vez en la terminal; si no hay terminal (lo lanza una IA), error que
    pide el nombre. `--lang <etiqueta>` fija `lang` en `presentation.json` (por defecto `en`).
  - Una carpeta que ya existe y no está vacía es un error y no se escribe nada.
  - No instala dependencias: al terminar imprime los siguientes pasos (`cd`, `pnpm install`,
    `pnpm dev`).
  - Sin dependencias nuevas: argumentos con `node:util` (`parseArgs`) y la pregunta con
    `node:readline`.
  - Acepta (Vitest): crea la carpeta con todos los archivos de S2, con el `id` y el título
    sustituidos; un nombre no válido o una carpeta ocupada dan error sin escribir nada.
- **S2 — La plantilla** (§7.1, §8.3, §12, §16). `templates/default/` contiene:
  - `presentation.json` con `$schema`, `id`, `title`, `lang`, un tema completo (colores y fuentes) y
    una slide;
  - `slides/01-intro/` con un `slide.tsx` y un `text.yaml` de ejemplo que enseñan lo esencial: texto
    del YAML con `defineSlide<Text>`, un par de pasos, un preset, `stagger` y un icono; todo el texto en
    el YAML y con `notes`;
  - `package.json` con la dependencia `slidebreeze` y los scripts `dev`, `build`, `validate` y
    `check`;
  - `tsconfig.json` con lo que pide §8.3 (`allowArbitraryExtensions`, `rootDirs`, `.slidebreeze/types`)
    y el JSX de SlideBreeze;
  - `.gitignore` (`node_modules/`, `output/`, `.slidebreeze/`), `AGENTS.md` (S4), un `CLAUDE.md` que
    importa `AGENTS.md` y un `README.md` corto para personas.
  - Ni `vite.config.ts` ni CSS propio: Vite y Tailwind vienen dentro de `slidebreeze`
    (`cli-core.md`, S1).
  - Acepta: el proyecto creado pasa `validate` y `check` sin errores ni avisos y `build` genera su
    HTML.
- **S3 — La plantilla vive en el repositorio y se prueba en cada cambio** (§21). `templates/default/`
  es un paquete del espacio de trabajo (dependencia `workspace:*`), así que `pnpm typecheck`,
  `validate` y `check` la cubren como al showcase. Al copiarla, `create-slidebreeze` cambia esa
  dependencia: desde el repositorio, por `link:` al `packages/slidebreeze` local (`cli-core.md`, S7);
  publicada, por la misma versión que tenga `create-slidebreeze` (§21). Copiar la plantilla dentro del
  paquete para publicarlo es de la fase 4.
  - Acepta (Vitest, proyecto temporal fuera del repositorio): `create` + `pnpm install` +
    `slidebreeze validate` + `slidebreeze build` funcionan con la dependencia enlazada.
- **S4 — El `AGENTS.md` de la plantilla** (§16). En inglés, breve (que se lea de una vez; objetivo:
  250 líneas como mucho), concreto y con la referencia de la API. Es la única documentación que
  necesita la IA:
  - estructura del proyecto y qué archivo hace qué (§7);
  - reglas: todo el texto en `text.yaml`, `class` y no `className`, lienzo de 1920×1080 («diseña como
    una web de 960 px»), sin `vw`/`vh` ni variantes de pantalla, colores y fuentes del tema,
    `style.css` solo si hace falta, iconos de `slidebreeze/icons`, imágenes locales (§8, §9, §12, §17);
  - referencia: `defineSlide`, `text`, `step`, `animate` con sus presets, `stagger`, animaciones a
    medida, `draw`, `count`, `grow`, transiciones y los campos de `presentation.json` (§7.2, §10, §11);
  - comandos (`dev`, `add slide`, `validate`, `check` con `--slide` y `--json`, `build`) y el bucle de
    autocorrección (§14.2);
  - el comportamiento recomendado de §16 y la edición quirúrgica;
  - no presenta como disponible lo que no existe (§16, punto 10): en la fase 2 no habla de `pdf`.
  - Acepta: la prueba del hito (S6).
- **S5 — El `AGENTS.md` no se queda viejo** (§16).
  - Acepta (Vitest): cada preset de animación, cada transición y cada comando de la CLI aparece en el
    `AGENTS.md` de la plantilla, y no aparece ninguno que no exista; los bloques de código TSX del
    documento compilan con los tipos de SlideBreeze.
- **S6 — Prueba del hito** (§23, fase 2). Una IA con solo esa documentación crea una presentación que
  pasa `validate` y `check`.
  - Cómo: se crea un proyecto con `create-slidebreeze` en una carpeta fuera del repositorio y se abre
    allí una sesión nueva de Claude Code, que no puede leer el repositorio. Se le da el ejemplo de
    prompt de §16 con un tema que elige el mantenedor en ese momento (unas 6 slides).
  - Acepta: la IA termina con `validate` y `check` sin errores y genera el HTML; el mantenedor revisa
    las capturas y abre el HTML con doble clic (anotado en el Log).
  - El Log recoge el prompt, el modelo, cuántas vueltas dio el bucle y cada duda o tropiezo de la IA.
    Lo que falte en el `AGENTS.md` se arregla allí y la prueba se repite con una sesión nueva hasta
    pasar sin ayuda.
- **S7 — Documentación y cierre de la fase 2** (§22, §23).
  - `docs/en/getting-started.md` y `docs/es/getting-started.md`: crear un proyecto, `dev`,
    `validate`, `check` y `build`, enlazadas desde los README de `docs/`.
  - Especificación: §7.1 (lo que trae un proyecto nuevo), §14 (`create` y sus opciones), §16 y §23
    (fase 2 terminada; la siguiente es la fase 3). `AGENTS.md` del repositorio («Current state»).
    Changeset del paquete nuevo.
  - Acepta: definición de terminado de `AGENTS.md` (`pnpm lint`, `pnpm typecheck`, `pnpm test`,
    `pnpm test:visual` y `pnpm showcase:check` en verde).

Fuera de alcance: publicar en npm y copiar la plantilla dentro del paquete (fase 4), `pdf` (fase 3),
más plantillas (§17: no es objetivo).

## Tasks

- T1 — Paquete `create-slidebreeze`: nombre, pregunta, `--lang`, carpeta ocupada, pasos siguientes. (S1) — 03aae65
- T2 — `templates/default/` como paquete del espacio de trabajo: manifiesto, slide de ejemplo, `package.json`, `tsconfig.json`, `.gitignore`, `README.md`. (S2, S3) — 4d7b2ad
- T3 — Copia con la dependencia cambiada a `link:`; prueba en un proyecto temporal fuera del repo. (S3) — f259873
- T4 — `AGENTS.md` y `CLAUDE.md` de la plantilla. (S4) — 15bde1e
- T5 — Pruebas de sincronía del `AGENTS.md` con presets, transiciones, comandos y ejemplos que compilan. (S5) — cf2c268
- T6 — Guías `getting-started` en `docs/en` y `docs/es`, especificación, `AGENTS.md` del repo y changeset. (S7) — e80ce28
- T7 — Prueba del hito con una sesión nueva de Claude Code fuera del repositorio; arreglos al `AGENTS.md` hasta pasar sin ayuda. (S6) — 253d201

## Log

- L1 — 2026-12-06 · «empezamos con la fase 2» y «Sí, así» (el usuario aprueba, en la sesión de
  planificación, partir la fase 2 en cinco features en este orden: cli-core → full-build + validate +
  check → create-slidebreeze). Encargo de esa sesión: preparar los documentos de feature de la
  fase 2 siguiendo ODD. Vienen de esa planificación: el paquete y la plantilla con su `AGENTS.md`
  (§16), probar `pnpm create` en local desde el repositorio y dejar la publicación en npm para la
  fase 4, y que la última tarea sea la prueba del hito. Son propuesta de este documento, pendiente de
  la aprobación del usuario: el nombre como argumento, la pregunta solo con terminal y `--lang` (S1);
  no instalar dependencias y no añadir ninguna nueva (S1); el contenido de la plantilla, con
  `CLAUDE.md` y `README.md` (S2); la plantilla como paquete del espacio de trabajo y la dependencia
  cambiada a `link:` (S3); el `AGENTS.md` en inglés y de 250 líneas como mucho (S4); las pruebas de
  sincronía (S5); cómo se hace la prueba del hito (S6); y las guías `getting-started` (S7).
- L2 — 2026-12-06 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L1.
- L3 — 2026-12-07 · T1, decisiones de implementación. El título sale del nombre con cada palabra en
  mayúscula, como pide S1 («q3_sales-review» → «Q3 Sales Review»). La pregunta solo sale si la
  entrada es una terminal (`process.stdin.isTTY`); una respuesta vacía es el mismo error que la
  falta de nombre. Una carpeta que existe y está vacía se acepta. Un segundo nombre o una opción
  desconocida son error. La plantilla está escrita con `my-talk`, «My Talk» y `en`, que se
  sustituyen en `presentation.json` (sin reescribirlo, para conservar una línea por slide), en el
  `title` de `slides/01-intro/text.yaml` y en el título del `README.md`. Lo que generan las
  herramientas dentro de la plantilla (`node_modules/`, `.slidebreeze/`, `output/`) no se copia.
  Hay `--help` y `--version`. Los pasos siguientes recuerdan que el `AGENTS.md` es para la IA.
- L4 — 2026-12-07 · T2, decisiones de implementación. Tema claro (papel, tinta y un acento teja),
  distinto del oscuro del showcase, con Fraunces para títulos e Inter para el texto. Los archivos
  de Fraunces que da Google Fonts (13, unos 200 KB) y su licencia van en `assets/fonts/`, así que un
  proyecto nuevo funciona sin conexión desde el principio. El paquete se llama
  `slidebreeze-template-default` en el repositorio. Además de los scripts de S2 lleva `typecheck`
  (`slidebreeze validate && tsc --noEmit`) y `typescript` como dependencia de desarrollo: así
  `pnpm typecheck` cubre la plantilla, como pide S3, y la IA o el editor pueden comprobar tipos. Su
  `tsconfig.json` no extiende el del repositorio (al copiarlo quedaría fuera). Script del
  repositorio `pnpm template:check`. Al hacer la plantilla, `check` encontró que las tres píldoras
  se salían 48 px de su fila.
- L5 — 2026-12-07 · T3, decisiones de implementación. `create-slidebreeze` se sabe dentro del
  repositorio si `../../slidebreeze/package.json` es el paquete `slidebreeze`; entonces enlaza esa
  carpeta con `link:` y su ruta absoluta. Fuera, depende de la versión exacta de
  `create-slidebreeze` y busca la plantilla en `template/` dentro del paquete, donde la pondrá la
  fase 4. La prueba instala con `pnpm install --prefer-offline`, que toma TypeScript del almacén de
  pnpm.
- L6 — 2026-12-07 · T4, decisiones de implementación. `AGENTS.md` de 227 líneas. Las imágenes se
  enseñan solo por `text.yaml`: importarlas en `slide.tsx` funciona en el build, pero `tsc` las
  rechaza porque el proyecto no tiene declaraciones para `*.png`. Dice que no hay exportación a PDF
  ni modo ponente. El `CLAUDE.md` solo importa el `AGENTS.md`.
- L7 — 2026-12-07 · T5, decisiones de implementación. Los nombres de los comandos se leen de
  `slidebreeze --help`: importar la lista de comandos metía en el `tsc` de `create-slidebreeze` el
  código de build, que necesita declaraciones de tipos de `slidebreeze`. Un bloque TSX que no es una
  slide entera se envuelve en `defineSlide`; si le precede un bloque YAML, ese es su `text.yaml` y
  se tipa con `<Text>`. La prueba encontró un fallo del documento: sin el YAML, el ejemplo de datos
  no compilaba (`bar` de tipo `any` implícito en modo estricto), así que el ejemplo lleva ahora su
  YAML.
- L8 — 2026-12-07 · T7, prueba del hito. El mantenedor elige el tema «Cómo funciona internet» y pide
  lanzar la sesión («Sí, lánzala»). Proyecto creado con
  `create-slidebreeze como-funciona-internet --lang es` en `~/proyectos/slidebreeze-hito/`, fuera
  del repositorio, sin instalar, con un `git init` del estado inicial para revisar los cambios.
  Sesión nueva de Claude Code en esa carpeta: modelo `claude-opus-5-5`, esfuerzo alto, modo auto.
  Prompt: el ejemplo de §16 con tema «cómo funciona internet», fuentes «tus conocimientos
  generales», objetivo enseñar, público estudiantes de bachillerato, unos 6 minutos (unas 6
  diapositivas), estética «clara y didáctica, luminosa, como una revista de divulgación científica;
  diagramas limpios», los seis requisitos de §16 tal cual (con «Genera el HTML final y el PDF»), y
  una regla de la prueba: no leer nada fuera de la carpeta, tampoco el código de
  `node_modules/slidebreeze`. Es una instrucción, no un bloqueo: la transcripción no enseña los
  argumentos de las herramientas, pero la IA dice que no leyó nada de fuera.
  - Resultado sin ninguna ayuda: 6 slides (portada con globo SVG propio, cables con `count` y un
    corte de cable en SVG, direcciones en tres tarjetas por pasos, paquetes con un diagrama de red
    por pasos con `draw`, un gráfico de tiempos con `grow-x` y un cierre), tema propio con colores
    añadidos (`surface`, `line`, `blue`, `green`), secciones y notas en todas. Comprobado aquí:
    `validate` y `check` sin problemas (20 capturas) y `build` escribe
    `output/como-funciona-internet.html` (426 KB).
  - Bucle: `validate` 7 veces (un fallo: YAML con «: » sin comillas); `check` completo 4 veces más
    una con `--slide`: 27 errores la primera (texto que se salía: diseñó demasiado grande porque
    olvidó que `size-*` también se dobla, y un contraste porque `grow-x` con `stagger` estiraba la
    fila entera con su etiqueta), 4 la segunda, 0 desde la tercera. Después miró todas las capturas
    y corrigió detalles que `check` no mide (un número que chocaba con el eje, un título en dos
    líneas, valores sin alinear).
  - PDF: dijo que SlideBreeze no lo tiene, como indica el `AGENTS.md`, y en su lugar unió las
    capturas en un PDF de imágenes con ImageMagick, avisando de que no es vectorial.
  - Lo que echó en falta en el `AGENTS.md`, ya arreglado: cómo se usa una imagen en el diseño
    (`<img src={text.photo} …>`) y qué formatos valen; que un texto del YAML con «: » va entre
    comillas; que con `stagger`, `grow` anima cada hijo entero (la barra, no la fila con su
    etiqueta); un aviso más visible de que todas las medidas de Tailwind se doblan (`size-*`,
    `w-*`); y si valen fragmentos y valores calculados como `{i + 1}`. Como pasó sin ayuda, la
    prueba no se repite: los arreglos son mejoras, no lo que le impidió terminar.
  - Pendiente: que el mantenedor revise las capturas y abra el HTML con doble clic.
- L9 — 2026-12-07 · «Sí, funciona». El mantenedor revisa las capturas y abre
  `output/como-funciona-internet.html` con doble clic: funciona. La fase 2 queda terminada en §23 y
  en el `AGENTS.md` del repositorio.
