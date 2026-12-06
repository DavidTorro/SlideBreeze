# theme-styles

Fase 1 · Motor completo · Orden: 3 de 5, en paralelo con `steps-navigation` (necesita
`presentation-schema`; la necesitan `animations` y `showcase-demo`).

El tema de `presentation.json` convertido en variables CSS y clases de Tailwind v4, la escala de
Tailwind ajustada al lienzo de 1920 px, `style.css` aislado por slide, `styles/global.css`, la fuente
por defecto incluida e iconos de Lucide. Sustituye al CSS escrito a mano de la fase 0 (variables
`--color-*` en el lienzo y clases `.font-<rol>` de `build/fonts.ts`).

**Trampa ODD:** añade API de diapositivas (`slidebreeze/icons`, S9) y fija reglas que afectan a las
presentaciones existentes (escala, variantes desactivadas, restricciones de `style.css` y
`global.css`). Todo se refleja en `docs/spec/SlideBreeze.md` (§12, §12.1, §17 y §26) en el mismo
cambio.

**En paralelo con `steps-navigation`:** las dos tocan la entrada generada y el plugin de Vite
(`build/vite-plugin.ts`). La que se fusione segunda resuelve los conflictos y vuelve a pasar todas las
pruebas.

## Specs

- **S1 — Tema → variables CSS y clases** (§12). Decisión de la planificación del 2026-12-05 (punto 7).
  Cada `theme.colors.<nombre>` crea `--color-<nombre>` y todas las clases de color de Tailwind con ese
  nombre (`text-accent`, `bg-bg`, `border-muted`…); cada `theme.fonts.<rol>` crea `--font-<rol>` y
  `font-<rol>`. La paleta propia de Tailwind sigue disponible; un nombre del tema que coincide con uno
  de Tailwind lo sustituye.
  - Acepta (Playwright): `class="bg-accent text-bg font-heading"` pinta los valores del tema.
  - Acepta: cambiar `theme.colors.accent` en `presentation.json` con `dev` abierto cambia todas las
    slides que lo usan, sin reiniciar `dev`.
- **S2 — Tailwind v4 de serie** (§12, §13 paso 3). Funciona en `dev` y en el build, lee las clases de
  todos los `slide.tsx` y de `styles/global.css`, y solo genera el CSS de las clases usadas, que va
  incrustado en el `<style>` del HTML único.
  - Acepta: una clase que no se usa en ninguna slide no aparece en el HTML final.
  - Acepta: las pruebas de la fase 0 siguen en verde: HTML sin conexión y capturas de `dev` iguales a
    las del HTML final.
  - Dependencias nuevas: `tailwindcss` y `@tailwindcss/vite` (MIT), solo al construir.
- **S3 — Escala ×2 para 1920 px** (§12, §26). El usuario eligió «Todo ×2» el 2026-12-05. Las clases se
  llaman igual que en Tailwind y miden el doble: todo lo que Tailwind mide en `rem` (espacios, tamaños
  de texto, radios, anchos de contenedor) usa 1 rem = 32 px. Regla para el agente: «diseña como una
  web de 960 px». Los valores escritos a mano (`text-[40px]`) se respetan tal cual.
  - Acepta (Playwright, tamaños calculados): `text-base` = 32 px, `text-8xl` = 192 px, `p-1` = 8 px,
    `gap-24` = 192 px.
  - El mecanismo (raíz del documento a 32 px, o tema de Tailwind en px) se decide en la
    implementación y se anota en el Log.
- **S4 — Sin variantes que dependan del equipo** (§9, §12). Las variantes de pantalla (`sm:`, `md:`,
  `lg:`, `xl:`, `2xl:`) no generan CSS. También se desactiva `dark:`, porque haría que la presentación
  cambiase según el modo del sistema de quien la abre (§4, principio 5). Se mantienen `motion-safe:`
  y `motion-reduce:`. El aviso de `validate` es de la fase 2.
  - Acepta: `md:text-9xl` y `dark:bg-white` en una slide no cambian nada ni generan CSS.
- **S5 — Base mínima** (§12). Reinicio de Tailwind (márgenes a cero, `box-sizing`), fuente `body` y
  color `text` en el lienzo, y tamaños razonables para títulos sin clases: `h1` 96 px, `h2` 72 px,
  `h3` 48 px; texto normal 32 px. Cualquier clase los sustituye.
  - Acepta (Playwright): un `<h1>` sin clases mide 96 px y un `<p>` sin clases, 32 px.
- **S6 — `style.css` aislado por slide** (§12). CSS normal y opcional que el build aplica solo a su
  slide, anteponiendo a cada selector el de su contenedor (`[data-slide="<id>"]`). Los nombres de
  `@keyframes` también se aíslan para que dos slides no choquen.
  - Una regla que apunta a `html`, `body` o `:root` es un error en `dev` y en el build, con archivo y
    línea (§12).
  - Las reglas de la slide ganan a las clases de Tailwind del mismo elemento (el prefijo les da más
    especificidad); se documenta.
  - Acepta (Playwright): dos slides con una regla `.card` distinta en su `style.css` no se afectan.
  - Acepta (Vitest): `body { color: red }` en un `style.css` da error con archivo y línea.
  - Si hace falta una dependencia para reescribir selectores, con licencia compatible con MIT; anotar
    la elección en el Log.
- **S7 — `styles/global.css`** (§12). Opcional, para piezas compartidas. Se procesa con Tailwind, así
  que puede definir componentes con `@apply` y `@utility`, y se aplica dentro del lienzo.
  - Como el `style.css` de una slide, no puede tocar `html`, `body` ni `:root`.
  - `@theme` en `global.css` es un error que pide llevar el valor a `presentation.json`: el tema vive
    en un solo sitio (§12).
  - Acepta: una clase `.badge` definida con `@apply` en `global.css` funciona en dos slides.
- **S8 — Fuente por defecto: Inter** (§12.1, §26). El usuario eligió Inter el 2026-12-05. Va dentro del
  paquete, con su licencia OFL, en los pesos 400, 600 y 700 y la cursiva 400. Si el tema no tiene
  `fonts.body`, el lienzo usa Inter; los demás roles solo existen si el tema los define.
  - Acepta (Playwright): una presentación sin `theme.fonts` se ve en Inter en `dev` y en el HTML
    final, sin peticiones de red (`document.fonts.load()`, por el hallazgo de la fase 0).
  - Recortar la fuente a los caracteres usados y descargar fuentes de Google Fonts siguen en la fase 2
    (§12.1, §13).
- **S9 — Iconos de Lucide** (§17, §26). El usuario eligió Lucide el 2026-12-05. Se importan por nombre:
  `import { ArrowRight } from "slidebreeze/icons"` y `<ArrowRight class="size-12 text-accent" />`.
  - Dibujan un `<svg>` en línea con el trazo en `currentColor`, así que toman el color del texto.
  - Son decorativos por defecto (`aria-hidden`); con `aria-label` pasan a ser informativos (§18).
  - Solo los iconos importados llegan al HTML final.
  - Acepta: el editor autocompleta los nombres; el HTML de una slide con un icono no contiene los
    datos de otro que no se usa.
  - Dependencia nueva: `lucide` (ISC). Si sus datos tienen que viajar en el HTML, la prueba de
    frontera del runtime se adapta para permitir solo eso; anotar la decisión en el Log.

Fuera de alcance: avisos de `validate` (variantes, colores repetidos, `vw`/`vh`; fase 2), descarga de
fuentes de Google Fonts y recorte de fuentes (fase 2), estilos de impresión (fase 3).

## Tasks

- T1 — Tailwind v4 en `dev` y en el build, solo clases usadas e incrustado; pruebas de la fase 0 en verde. (S2) — commit «Generate the slides' Tailwind CSS in dev and in the single HTML»
- T2 — Tema → `@theme`: colores y fuentes como variables y clases; retirar el CSS a mano de la fase 0. (S1) — commit «Turn the presentation theme into Tailwind theme variables»
- T3 — Escala ×2, variantes de pantalla y `dark:` desactivadas; medidas en Playwright. (S3, S4) — commit «Double Tailwind's scale and turn off device variants»
- T4 — Base mínima: reinicio, fuente y color del lienzo, tamaños de `h1`–`h3` y texto. (S5) — commit «Add Tailwind's reset and base sizes for titles and text»
- T5 — `style.css` aislado por slide: prefijo, `@keyframes`, error por `html`/`body`/`:root`. (S6) — commit «Scope each slide's style.css to its own slide»
- T6 — `styles/global.css` procesado con Tailwind, dentro del lienzo, con sus restricciones. (S7) — commit «Process styles/global.css with Tailwind inside the canvas»
- T7 — Inter incluida en el paquete con su licencia, como fuente por defecto. (S8) — commit «Bundle Inter as the default font»
- T8 — `slidebreeze/icons` con Lucide: importación por nombre, solo los usados, accesibilidad. (S9) — commit «Add slidebreeze/icons with every Lucide icon»
- T9 — Especificación §12, §12.1, §17 y §26 (fuente, escala e iconos pasan a «Decidido») y changeset. (S1–S9) — commit «Document styles, the default font and icons in the spec»

## Log

- L1 — 2026-12-05 · «si» (el usuario aprueba, en la sesión de planificación, partir la fase 1 en cinco
  features en este orden: presentation-schema → steps-navigation + theme-styles → animations →
  showcase-demo). Encargo de esa sesión: preparar los documentos de feature de la fase 1 siguiendo ODD.
- L2 — 2026-12-05 · Decisiones abiertas de §26, preguntadas de una en una antes de escribir este
  documento: fuente por defecto → «Inter (Recomendado)»; escala de Tailwind → «Todo ×2
  (Recomendado)»; iconos → «Lucide (Recomendado)». Son propuesta de este documento, pendiente de la
  aprobación del usuario: desactivar `dark:`, tamaños de la base (S5), `@keyframes` aislados,
  `global.css` con Tailwind y sin `@theme`, pesos de Inter incluidos y la API
  `slidebreeze/icons`.
- L3 — 2026-12-05 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L2.
- L4 — 2026-12-05 · «Sí, arranca» (el usuario pide empezar esta feature, camino del MVP = demo de
  5 slides). Decisiones de T1: la hoja de Tailwind es un módulo virtual (`/@slidebreeze/styles.css`)
  que importa la entrada y procesa `@tailwindcss/vite`; importa `theme.css` y `utilities.css` del
  propio paquete por ruta absoluta (el usuario no instala Tailwind) con `source(none)` y un
  `@source` por carpeta de slide limitado al código (`**/*.{tsx,ts,jsx,js}`), así que el texto de
  `text.yaml` nunca genera clases. El HTML conserva el comentario de licencia de Tailwind
  (`/*! … */`, con su URL): no es una petición, y la prueba sin conexión ignora esos comentarios.
- L5 — 2026-12-06 · «Sí, sigue». Decisiones de T2: el tema va en un bloque `@theme static` (todas
  las variables salen en el CSS aunque ninguna clase las use, porque el lienzo se pinta con
  `--color-bg`, `--color-text` y `--font-body`); viven en `:root` dentro de la capa `theme` de
  Tailwind. Un color del tema con el nombre de uno de Tailwind lo sustituye con sus tonos
  (`--color-<nombre>-*: initial`). Un valor de color con `;`, `{`, `}`, `\`, saltos de línea o `/*`
  es un error del build («is not a CSS color»): el esquema no cambia. El lienzo ya no recibe los
  colores del tema en el script; usa `font-family: var(--font-body)`, y `themeFontCss` solo da los
  `@font-face`. Un cambio del tema en `dev` regenera la hoja y recarga la página, sin reiniciar.
- L6 — 2026-12-06 · «Sí, sigue». Decisiones de T3 (S3 pedía anotar el mecanismo): la raíz del
  documento mide 32 px (`createStage` pone `font-size: 32px` en `<html>`, constante
  `ROOT_FONT_SIZE`), así que todo lo que Tailwind mide en `rem` mide el doble y el texto sin clases
  hereda 32 px. Se eligió frente a reescribir el tema de Tailwind en px porque cubre cualquier valor
  en `rem`, también los escritos a mano en `style.css`. Variantes: `@theme { --breakpoint-*:
  initial; }` quita `sm:`…`2xl:` y `max-*:` con nombre; `@custom-variant dark { @media not all { } }`
  (cuerpo vacío) hace que `dark:` no genere nada. Los `min-[…]:`/`max-[…]:` con valor a mano siguen
  generando CSS: quedan para el aviso de `validate` (fase 2). Nuevo fixture
  `test/fixtures/styles` (lo construye el global setup de Playwright), que usarán T4–T8.
- L7 — 2026-12-06 · «Sí, sigue». Decisiones de T4: se usa el reinicio de Tailwind (`preflight.css`,
  capa `base`) y encima `h1` 96 px, `h2` 72 px y `h3` 48 px en la misma capa, así que cualquier clase
  los sustituye. El texto normal mide 32 px porque lo hereda de la raíz (T3). Propuesta no pedida en
  S5: interlineado 1.1 en `h1`/`h2` y 1.2 en `h3` (el 1.5 del reinicio queda suelto en títulos
  grandes). El grosor de los títulos sigue el del reinicio (el del texto); se pide con clases. La
  fuente y el color del lienzo ya venían de T2 (`--font-body`, `--color-text`). Revisión visual: la
  vista general y la barra de progreso no cambian con el reinicio.
- L8 — 2026-12-06 · «Sí, sigue». Decisiones de T5: dependencias `postcss` y
  `postcss-selector-parser` (MIT; `postcss` ya venía con Vite) para leer el CSS con sus líneas y
  reescribir selectores sin romper listas, `:is()` ni escapes. Un plugin `pre`
  (`slidebreeze:slide-styles`) aísla el archivo antes que Vite, así que `dev` y el build sirven lo
  mismo; la entrada solo importa el `style.css` de las slides que lo tienen, y crearlo o borrarlo con
  `dev` abierto recarga la entrada. Prefijo `[data-slide="<id>"] ` en cada selector de primer nivel
  (también dentro de `@media`/`@supports`); las reglas anidadas siguen a su padre. `@keyframes x` →
  `slide-<id>--x`, y se cambian los `animation`/`animation-name` del mismo archivo que lo usan (los
  nombres que no define el archivo no se tocan). `html`, `body` o `:root` en cualquier parte del
  selector (también dentro de `:is()`/`:not()`) es un error con `archivo:línea:columna`; las clases
  `.body`/`.html` sí se permiten. Las reglas quedan fuera de las capas de Tailwind, así que ganan a
  sus clases por la capa, no solo por especificidad: se documentará en §12 (T9). Pendiente fuera de
  alcance: un `@import` remoto en `style.css` haría una petición; lo vigilará el build completo de
  la fase 2 (§13).
- L9 — 2026-12-06 · «Sí, sigue». Decisiones de T6: `global.css` se lee, se aísla con la misma
  función que el `style.css` de una slide (ahora `scopeCss`, con prefijo
  `[data-slidebreeze-canvas]` y sin renombrar `@keyframes`, que son compartidos) y se incrusta en la
  hoja de Tailwind después de sus importaciones, así que `@apply` y `@utility` conocen todo el tema.
  No se aíslan las reglas dentro de `@utility`, `@custom-variant`, `@variant` ni `@keyframes`. `@theme`
  es un error con archivo y línea en `global.css` y también en el `style.css` de una slide. Crear,
  cambiar o borrar `global.css` con `dev` abierto regenera la hoja y recarga la página. Fuera de
  alcance: un `@import` dentro de `global.css` queda detrás de otras reglas y no se resuelve.
- L10 — 2026-12-06 · «Sí, sigue». Decisiones de T7: los archivos salen de `@fontsource/inter`
  5.3.0 (OFL-1.1) sin cambios y se copian a `packages/slidebreeze/fonts/inter/` con `OFL.txt` y un
  `README.md` de procedencia; el paquete no depende de Fontsource. Se incluyen los subconjuntos
  `latin` y `latin-ext` de cada cara (400, 600, 700 y cursiva 400), cada `@font-face` con su
  `unicode-range`, para que ningún carácter europeo caiga en una fuente del sistema: unos 245 KB de
  fuente (≈330 KB en base64) en cada HTML sin fuente propia, hasta el recorte de la fase 2.
  `themeFonts` devuelve siempre `body` (Inter si el tema no lo pone), así que el tema genera
  `--font-body: "Inter"`. Propuesta no pedida en S8: un tema que nombra Inter sin archivos propios
  en `assets/fonts/` usa también la copia incluida en vez de dar error; los archivos propios ganan.
  `dev` sirve solo esos archivos en `/@slidebreeze/fonts/`. Playwright arranca un segundo `dev`
  (puerto 5198) con el fixture de estilos como raíz para probar `dev` sin fuentes del tema.
- L11 — 2026-12-06 · «Sí, sigue». Decisiones de T8: dependencia `lucide` 1.88.0 (ISC). Se probó
  que el runtime aceptase el dibujo de Lucide directamente como etiqueta JSX, pero TypeScript lo
  rechaza (TS2604), así que `src/runtime/icons.ts` se genera (`pnpm --filter slidebreeze icons`,
  con prueba de sincronía): un componente por nombre que exporta Lucide, alias incluidos (2507), cada
  uno una función sin efectos, así que el build deja fuera los que no se importan (probado: el HTML
  no trae los trazos de iconos no usados). El archivo generado queda fuera de Biome. La prueba de
  frontera del runtime permite solo `lucide` y solo en `icons.ts`. `icon()` dibuja un `<svg>` con los
  atributos de Lucide; propuesta no pedida en S9: tamaño por defecto `1em` (sigue al texto; una
  clase como `size-12` lo cambia) en vez de los 24 px de Lucide, que en el lienzo serían
  diminutos. `aria-hidden="true"` por defecto; con `aria-label`, `role="img"`. Los iconos aceptan
  `step`, `animate` y cualquier atributo, como cualquier elemento.
- L12 — 2026-12-06 · «Sí, sigue». T9: §12 reescrita con las reglas de T1–T6 (tema, escala ×2,
  variantes, base, `style.css`, `global.css` y sus errores), §12.1 con Inter por defecto, §17 con
  Lucide, la tabla de herramientas de §21 con PostCSS y Lucide, y en §26 la fuente, la escala y los
  iconos pasan de «Pendiente» a «Decidido». Changeset `theme-styles.md`. `docs/en` y `docs/es` siguen
  siendo índices de guías previstas que remiten a la especificación (como en las features
  anteriores): las guías de estilos llegarán con la documentación de usuario.
