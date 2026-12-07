# validate

Fase 2 · Herramientas para la IA · Orden: 3 de 5, en paralelo con `full-build` y `check` (necesita
`cli-core`; la necesita `create-slidebreeze`).

`slidebreeze validate`: la revisión estática de §14.1, sin navegador y en torno a 1 s. Es el primer
paso del bucle de autocorrección de §14.2 (escribir → `validate` → `check` → corregir). Genera además
los tipos de cada `text.yaml` (§8.3) y retira el script `write-text-types.ts`.

No es trampa ODD: lee el formato y la API sin cambiarlos. Sí fija qué revisa `validate` y qué es
error o aviso, que se refleja en §14.1 de la especificación en el mismo cambio.

**En paralelo con `full-build` y `check`:** `validate` y `check` comparten el formato del informe
(S2). Las dos lo implementan tal como lo describe S2; la que se fusione segunda junta las dos copias
en un solo módulo de `cli/` y vuelve a pasar todas las pruebas.

## Specs

- **S1 — El comando** (§14, §14.1). `slidebreeze validate [carpeta]` revisa el proyecto sin abrir un
  navegador ni arrancar Vite: lee los archivos y los analiza (el TSX con el analizador de Vite, que ya
  usa la prueba del showcase).
  - `--slide <id>` revisa solo esa slide (y el manifiesto), como `check --slide`.
  - Acepta: el showcase pasa sin errores y en menos de 1 s en la máquina del mantenedor (medido y
    anotado en el Log).
  - El código vive en `src/validate/`; el mapa del repositorio de `AGENTS.md` lo recoge.
- **S2 — Un informe para personas y para agentes** (§14.2). El mismo formato que `check`.
  - Por defecto, texto legible con colores: cada problema con su gravedad, `archivo:línea:columna`,
    la clave del YAML si aplica, el mensaje y una pista de solución; al final, el recuento.
  - `--json` da un único objeto JSON: `{ ok, errors, warnings, issues }`, donde cada problema es
    `{ severity: "error" | "warning", rule, file, line?, column?, key?, slide?, step?, message, hint? }`
    (`step` solo lo usa `check`). `rule` es un nombre corto y estable (`missing-key`, `vw-vh`…).
  - Los errores terminan con código de salida 1; los avisos, con 0 (§14.2).
  - Acepta (Vitest): un proyecto con un error y un aviso da 1, el JSON lleva los dos con todos sus
    campos y el texto los muestra con su línea.
- **S3 — Manifiesto y carpetas** (§7.2, §7.3, §19). Esquema, IDs únicos y rutas, con los mismos
  mensajes que `dev` y `build` (reutiliza `parsePresentation` y `checkSlideFolders`). Un manifiesto
  roto se informa y la revisión de las slides sigue en lo posible.
  - Acepta (Vitest): un caso por regla, con el mensaje de §7.2.
- **S4 — Textos del YAML frente al diseño** (§8.3).
  - Una clave que el diseño usa (`text.title`, `text.points`, `text.a.b`) y el YAML no tiene es un
    error con archivo, línea del `.tsx` y clave.
  - Una clave del YAML que ningún diseño usa es un aviso, salvo `notes`. Los accesos que no se pueden
    leer sin ejecutar (`text[clave]`) no se revisan.
  - Un YAML que no se puede leer es un error con su línea.
  - Texto escrito directamente en `slide.tsx` (texto JSX, cadenas como hijos, `alt`, `title`,
    `aria-label`…) es un aviso que pide llevarlo a `text.yaml` (§16, punto 5). Reutiliza el detector
    de la prueba del showcase, que pasa a `src/validate/`.
  - Acepta (Vitest): un caso por regla; el showcase no da ninguno.
- **S5 — Archivos que no existen** (§8.3). Cada ruta de imagen (y de vídeo, cuando `full-build` la
  añada) de un `text.yaml` que no existe es un error con archivo y clave.
  - Acepta (Vitest): `photo: images/nope.jpg` da error con `slides/…/text.yaml` y `photo`.
- **S6 — Reglas del lienzo y de Tailwind** (§9, §12).
  - `vw`, `vh` (y sus variantes `dvh`, `svw`…) en clases, en `style` de `slide.tsx`, en `style.css` o
    en `styles/global.css` es un error: el lienzo mide siempre 1920×1080.
  - Las variantes de pantalla (`sm:`…`2xl:`, `max-md:`…) y `dark:` son un aviso: no generan CSS, así
    que no hacen nada. Las de valor escrito a mano (`min-[800px]:`) también son un aviso, porque
    dependen del tamaño de la ventana y no del lienzo.
  - Un color escrito a mano (`text-[#5DCAA5]`, `#5DCAA5` en un `style.css`) que se repite en varias
    slides es un aviso que propone llevarlo a `theme.colors` (§12).
  - Acepta (Vitest): un caso por regla, con archivo y línea.
- **S7 — CSS aislado** (§12). Los selectores que tocan `html`, `body` o `:root`, `@theme` y el CSS mal
  escrito de `style.css` y `global.css` son errores con `archivo:línea:columna`, con los mismos
  mensajes que `dev` y `build` (reutiliza `scopeSlideCss` y `scopeCss`).
  - Acepta (Vitest): `body { color: red }` en un `style.css` da el error de `dev`.
- **S8 — Enlaces y recursos remotos** (§13, §19). Decisión del usuario del 2026-12-06 tomada al
  escribir `full-build` (L2 de `full-build.md`).
  - Un enlace externo (`<a href="https://…">`) es un aviso, no un error.
  - Un recurso remoto (imagen o `url()` con `http(s)://`) es un aviso: el build lo descargará e
    incrustará, y se recomienda una copia local. Un `@import` remoto en CSS es un error, con el mismo
    mensaje que el build.
  - Acepta (Vitest): un caso por regla.
- **S9 — Números de `count`** (§11.2). Un `count` cuyo valor del YAML no se puede leer como número con
  el `lang` de la presentación es un error con archivo y clave. Reutiliza `parseCount` del runtime
  (importarlo desde el build está permitido; al revés no).
  - Acepta (Vitest): `"12 %"` vale; `"doce"` da error.
- **S10 — Tipos del YAML** (§8.3). `validate` escribe los tipos de cada `text.yaml` en
  `.slidebreeze/types/`, aunque encuentre errores en otras reglas. `scripts/write-text-types.ts`
  desaparece y el `typecheck` del showcase ejecuta `slidebreeze validate` antes de `tsc`.
  - Acepta: en una copia limpia del repositorio (sin `.slidebreeze/`), `pnpm typecheck` pasa.
- **S11 — Cierre** (§14.1, §22). `docs/en/cli.md` y `docs/es/cli.md` explican `validate`, sus reglas,
  el informe y `--json`. Especificación (§8.3 y §14.1 con la lista de reglas y si cada una es error o
  aviso), `AGENTS.md` y un changeset.

Fuera de alcance: errores de tipos de TypeScript (los marcan el editor y `tsc`; `validate` solo da los
de sintaxis, para seguir en torno a 1 s), todo lo que necesita un navegador (`check`).

## Tasks

- T1 — Comando `validate` con `--slide`, informe en texto y `--json`, códigos de salida. (S1, S2) — 7eb8c23
- T2 — Manifiesto, carpetas y CSS aislado con los mensajes de `dev`. (S3, S7) — a192ffd
- T3 — Claves del YAML frente al diseño, YAML ilegible y texto escrito en `slide.tsx`. (S4) — 3838ebc, f182222, 1291655
- T4 — Rutas que no existen y números de `count`. (S5, S9) — aadffda
- T5 — `vw`/`vh`, variantes de Tailwind y colores repetidos. (S6) — c9f360d
- T6 — Enlaces externos, recursos remotos y `@import` remoto. (S8) — pending
- T7 — Tipos del YAML; fuera `write-text-types.ts`; `typecheck` del showcase con `validate`; tiempo medido. (S1, S10) — 6a7dd53
- T8 — `docs/en` y `docs/es`, especificación, `AGENTS.md` y changeset. (S11) — pending

## Log

- L1 — 2026-12-06 · «empezamos con la fase 2» y «Sí, así» (el usuario aprueba, en la sesión de
  planificación, partir la fase 2 en cinco features en este orden: cli-core → full-build + validate +
  check → create-slidebreeze). Encargo de esa sesión: preparar los documentos de feature de la
  fase 2 siguiendo ODD. Que `validate` haga la revisión de §14.1 sin navegador, en torno a 1 s, y
  genere los tipos del YAML viene de esa planificación. Los enlaces externos como aviso vienen de la
  decisión del usuario recogida en `full-build.md` (L2). Son propuesta de este documento, pendiente de
  la aprobación del usuario: el formato del informe compartido con `check` y `--json` también en
  `validate` (S2); `--slide` (S1); qué es error y qué es aviso en cada regla (S3–S9); avisar del texto
  escrito en `slide.tsx` y de las claves que no se usan (S4); no revisar tipos de TypeScript; y que el
  `typecheck` del showcase ejecute `validate` (S10).
- L2 — 2026-12-06 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L1.
- L3 — 2026-12-06 · T1, decisiones de implementación. El informe vive en `src/cli/report.ts`
  (compartido con `check`; las reglas de `validate` en `src/validate/`). En el texto, cada problema
  es un bloque: `error archivo:línea:columna [regla]`, el mensaje, `key:` y `hint:` si los hay; al
  final, «1 error, 2 warnings.» o «No problems found.». Línea y columna cuentan desde 1, como en
  los editores. Los colores (de `node:util`, sin dependencia nueva) solo salen en una terminal y sin
  `NO_COLOR`. El informe va a stdout; un error de la propia orden (`--slide` desconocido, carpeta
  sin `presentation.json`) sale como en los demás comandos, `Error: …` en stderr. Para salir con 1
  sin `Error:`, una acción puede devolver su código de salida y `runCli` lo usa (cambio pequeño en
  `main.ts`, que `check` necesitará igual).
- L4 — 2026-12-06 · T2, decisiones de implementación. Los errores del manifiesto llevan línea y
  columna: `presentation.json` se lee también como YAML (el JSON lo es) para saber dónde está cada
  campo, y una clave que falta señala su objeto. Si el manifiesto no cumple el esquema, la revisión
  sigue con las slides que aún se pueden leer (id válido, carpeta dentro del proyecto, sin repetir).
  Los errores de CSS se llaman `css-scope` (`html`, `body`, `:root`), `css-theme` y `css-syntax`;
  como en `dev`, cada archivo da su primer error. Con `--slide`, el informe solo lleva esa slide y
  `presentation.json` (ni `styles/global.css` ni las demás slides).
- L5 — 2026-12-06 · T3, decisiones de implementación. `slide.tsx` se lee con el analizador de Vite
  y se siguen los nombres desde el `text` de `defineSlide` (en línea o por nombre): cadenas
  `text.a.b` y `text["a"]`, desestructuración y los elementos de una lista recorrida con `.map`,
  `.filter`… con una función escrita ahí (`text.cards.map((card) => card.title)`). Así una clave
  que falta en un solo elemento también es un error (`cards[1].title`), igual que en `dev`, donde
  leer una clave que no existe falla siempre. El mensaje es el de `dev` («Missing text `x` in …»).
  Un valor usado entero (pasado a un componente, `text[key]`) cuenta como si usara todo lo que
  tiene debajo, así que no da avisos de claves sin usar. Las claves sin usar de los elementos de
  una lista dan un solo aviso, en el primero. Si no se encuentra `defineSlide`, no se revisan las
  claves. Los errores de sintaxis del código se llaman `syntax` (cualquier `.tsx`, `.ts`, `.jsx` o
  `.js` de la carpeta, como lee Tailwind) y los del YAML, `yaml-syntax`. El detector de texto
  escrito en el código pasa de la prueba del showcase a `src/validate/literal-text.ts` y revisa
  todos los archivos de código de la carpeta. `parseYaml`, `IMAGE_PATH` y `NOT_LOCAL` de
  `yaml-module.ts` pasan a exportarse. T3 son tres commits: 3838ebc (leer YAML y código), f182222
  (texto escrito en el código) y 1291655 (las claves).
- L6 — 2026-12-06 · T4, decisiones de implementación. Las rutas que no existen usan la misma regla
  que `dev` para saber qué valor es una imagen (`IMAGE_PATH` y `NOT_LOCAL` de `yaml-module.ts`);
  las de vídeo se añaden cuando `full-build` las incruste (su S6), cambiando solo `isLocalFile` de
  `src/validate/assets.ts`. Para `count` se miran los elementos con `animate="count"` escrito tal
  cual, y en ellos cada expresión que lee un texto, también desde los elementos de una lista
  (`metric.value` dentro de `text.metrics.map(…)`): cada valor de texto se lee con `parseCount` del
  runtime y el `lang` del manifiesto. Los números escritos sin comillas en el YAML siempre valen.
- L7 — 2026-12-06 · T5, decisiones de implementación. Las clases se buscan en todas las cadenas del
  código de la carpeta (también en constantes y plantillas), porque Tailwind genera CSS para
  cualquiera de ellas; `h-screen`, `min-h-dvh`, `w-svw`… también son `vw-vh`, porque miden la
  ventana. En `style` se revisan las cadenas del atributo (también `${n}vh`). Un `@media` que
  depende de la ventana o del equipo (`width`, `height`, `aspect-ratio`, `orientation`,
  `prefers-color-scheme`…) en `style.css` o `global.css` es un aviso `media-query`, porque §9 dice
  que `validate` avisa de las media queries; `prefers-reduced-motion` y `print` valen. Los colores
  a mano se buscan en los valores entre corchetes de las clases (`text-[#5DCAA5]`), en `style` y en
  `style.css`, no en atributos de SVG como `stroke="#5DCAA5"` (el showcase los usa y no tienen
  clase equivalente directa); `styles/global.css` no cuenta, porque ya es compartido. Un aviso por
  slide, en su primer uso; si el color ya está en el tema, la pista dice su nombre. El informe se
  ordena: manifiesto, cada slide en el orden del manifiesto y los archivos compartidos al final.
- L8 — 2026-12-06 · T6, decisiones de implementación. Una dirección `http(s)://` o `//` en `href` de
  un `<a>` es `external-link` (aviso); en `src`, `srcset`, `poster`, `data` o el `href` de otro
  elemento (`<image>`, `<use>`) es `remote-resource` (aviso), igual que `url(…)` remoto en clases,
  `style`, `style.css` y `global.css`. Si la dirección sale de `text.yaml` (`href={text.site}`), el
  aviso señala su clave en el YAML. Un `@import` remoto es el error `remote-import`; su mensaje
  sigue a S4 de `full-build.md` (poner la fuente en `theme.fonts` o copiar el archivo) y, si el
  build lo escribe distinto, se igualan al fusionar.
- L9 — 2026-12-07 · T7. `validate` escribe los tipos de cada `text.yaml` que se puede leer, también
  con `--slide` (de todas las slides) y aunque encuentre errores; lo hace el comando
  (`writeTypes` de `validateProject`), no las pruebas que solo revisan. El `typecheck` del showcase
  es ahora `slidebreeze validate && tsc --noEmit` y `scripts/write-text-types.ts` desaparece.
  Comprobado: borrando `examples/showcase/.slidebreeze/`, `pnpm typecheck` pasa. Tiempo medido en
  la máquina del mantenedor (Apple M4 Pro, Node 26): `slidebreeze validate` sobre el showcase tarda
  0,21–0,22 s de principio a fin (5 ejecuciones), arranque de Node y de la CLI incluidos; la
  revisión en sí, unos 15 ms. Sin errores ni avisos.
- L10 — 2026-12-07 · T8. `docs/en/cli.md` y `docs/es/cli.md` explican `validate`, el informe,
  `--json` y la tabla de reglas con su gravedad. En la especificación: §8.3 (tipos escritos por
  `validate`, claves sin usar y texto escrito en el código), §11.2, §12 y §14 (carpeta), y §14.1
  con la lista completa de reglas. `AGENTS.md` recoge `src/validate/` y el estado. Changeset
  `validate.md`. Verificado: `pnpm lint`, `pnpm typecheck` (también sin `.slidebreeze/`),
  `pnpm test` (571) y `pnpm --filter showcase test:visual` (85) en verde. El informe de `check`
  (rama `claude/check`) usa el mismo archivo `src/cli/report.ts` pero difiere en la columna (desde
  0), el formato de `key` y el orden: lo resuelve quien fusione en segundo lugar (notas en la
  carpeta compartida de las sesiones).
