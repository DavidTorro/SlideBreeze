# jsx-runtime

Fase 0 · Prueba de concepto · Orden: 1 de 3 (lo necesitan `canvas-scaling` y `single-html-min`).

Runtime JSX propio que convierte `slide.tsx` en DOM sin React, y carga del contenido de `text.yaml`
en la slide. Fixture: `examples/showcase/slides/01-intro/` (primera slide de la futura demo).

**Trampa ODD:** toca la API de diapositivas (`defineSlide`, `text`) y el formato de `text.yaml`.
Cualquier desviación de la especificación se refleja en `docs/spec/SlideBreeze.md` en el mismo cambio.

## Specs

- **S1 — JSX → DOM sin React** (§6, §8.3). Decisión aprobada por el usuario en la planificación del
  2026-11-23. `jsxImportSource` apunta a `slidebreeze`; se escribe `class`, no `className`.
  - Acepta: un componente con elementos anidados, atributos, `class`, fragmentos y arrays produce
    el DOM esperado (Vitest con un DOM de pruebas).
  - Acepta: los atributos `step`, `animate` y `stagger` se conservan en el nodo (p. ej. como
    `data-*`) aunque todavía no tengan comportamiento; lo tendrán en la fase 1.
- **S2 — `defineSlide` recibe `text`** (§8.2, §8.3). El usuario pidió: «me gustaria q los textos
  fueran mas faciles editar a mano por un usuario no tecnico, q propones manteniendo el mismo
  resultado?». El framework lee el `text.yaml` de la carpeta de la slide y lo pasa como `text`.
  - Acepta: `defineSlide(({ text }) => <h1>{text.title}</h1>)` pinta el `title` del YAML.
  - Acepta: si el diseño usa una clave que no existe en el YAML, el error indica archivo y clave
    (p. ej. «falta `title` en `slides/01-intro/text.yaml`»). En la fase 0 basta con que se vea en
    `dev`; el aviso de `validate` llega en la fase 2.
- **S3 — Texto enriquecido** (§8.3). `**negrita**` y `*cursiva*` del YAML se convierten solas al
  colocar el valor en JSX.
  - Acepta: casos de prueba para negrita, cursiva, ambas en la misma frase, asteriscos sueltos que
    no forman pareja (se muestran tal cual) y texto sin marcas.
  - Acepta: el texto se inserta siempre como nodos de texto, **nunca con `innerHTML`**. Un `<script>`
    escrito en el YAML aparece como texto literal.
- **S4 — Listas** (§8.3). Las listas del YAML llegan como arrays y se recorren con `.map`.
  - Acepta: añadir un elemento a la lista del YAML añade un `<li>` sin tocar el diseño.
- **S5 — Rutas de imagen** (§8.3). Las rutas del YAML se resuelven desde la carpeta de la slide.
  - Acepta: `photo: images/hero.jpg` se ve en `dev`. Su incrustación en el HTML es de `single-html-min`.
- **S6 — Tipado de claves** (§8.3). `defineSlide` permite que el editor conozca las claves del YAML.
  - Acepta: el editor autocompleta `text.` con las claves del YAML de esa slide y marca en rojo una
    clave inexistente. Mecanismo a decidir en esta prueba de concepto (p. ej. tipos generados a
    partir del YAML); anotar la decisión en el Log.

Fuera de alcance: comportamiento de pasos y animaciones (fase 1), `validate` (fase 2).

## Tasks

- T1 — Paquete mínimo `packages/slidebreeze` con `jsxImportSource` configurado y Vitest. (S1) — `4f2cd5c`
- T2 — Fábrica `jsx`/`jsxs`/`Fragment` → DOM: elementos, atributos, `class`, hijos, arrays, `data-*` para `step`/`animate`/`stagger`. (S1) — `4f2cd5c`
- T3 — Parser de texto enriquecido a nodos, con sus casos de prueba. (S3) — `4f2cd5c`
- T4 — Plugin de Vite que carga el `text.yaml` de la carpeta y `defineSlide` que lo pasa como `text`. (S2, S4) — `b18f24c`
- T5 — Error claro por clave ausente, con archivo y clave. (S2) — `b18f24c`
- T6 — Resolución de rutas de imagen relativas a la carpeta en `dev`. (S5) — `b18f24c`
- T7 — Tipado de claves del YAML en el editor. (S6) — commit «Type slide texts with types generated from text.yaml»
- T8 — Fixture `examples/showcase/slides/01-intro/` con `slide.tsx` y `text.yaml` de ejemplo. (S2–S5) — commit «Add showcase intro slide fixture»

## Log

- L1 — 2026-12-05 · «Sí, prepáralos» (preparar los documentos de feature de la fase 0 a partir de
  lo decidido en la sesión de planificación; ver especificación v0.2, §8 y §23).
- L2 — 2026-12-05 · Implementación de T1–T6 y T8 (encargo de la sesión de planificación: «Implementa
  la feature `odd/tasks/jsx-runtime.md` (fase 0 de SlideBreeze), tarea por tarea siguiendo ODD»).
  Decisiones tomadas dentro del alcance:
  - JSX crea `VNode`s ligeros y `render()` los convierte en DOM de arriba abajo; así los hijos de
    `<svg>` se crean en el namespace SVG y vuelven a HTML dentro de `<foreignObject>`.
  - `className` da error en tipos y en ejecución («Use `class` instead of `className`»).
  - Los strings del YAML se envuelven en `RichText` al montar la slide. Como hijo se pinta con
    `<strong>`/`<em>` (o `<tspan>` con estilo dentro de SVG); en atributos se usa el texto sin marcas.
    Nunca se usa `innerHTML`.
  - Texto enriquecido: algoritmo de pares de delimitadores tipo CommonMark simplificado; un asterisco
    solo es marca si toca el texto. Reflejado en la especificación, §8.3.
  - Clave ausente: un `Proxy` lanza `MissingTextError` con archivo y ruta de clave (p. ej.
    `stats.users`); en `dev` el mensaje se pinta en lugar de la slide.
  - Imágenes: el plugin convierte en import de asset cada valor relativo que acaba en extensión de
    imagen; si el archivo no existe, error de Vite con archivo y clave. Reflejado en §8.3.
  - Mensajes de error en inglés, como el resto del código.
  - El plugin sirve la página en `dev` sin `index.html` y genera la entrada
    `/@slidebreeze/entry`, que monta la primera slide de `presentation.json` y se actualiza en
    caliente al editar `text.yaml` o `slide.tsx`.
  - El paquete exporta el código fuente TypeScript mientras no haya build con tsdown. Subrutas:
    `slidebreeze`, `slidebreeze/jsx-runtime`, `slidebreeze/jsx-dev-runtime`, `slidebreeze/vite` y
    `slidebreeze/internal` (solo para código generado).
  - Dependencias nuevas: `yaml` (ISC, lectura del YAML), `happy-dom` (MIT, DOM de pruebas) y
    `@types/node`; `vite` como peer.
  - Verificado: 39 pruebas de Vitest; en `pnpm --filter showcase dev` la slide se ve, añadir un
    elemento a `points` añade un `<li>` sin recargar la página, una clave ausente muestra el error y
    una imagen inexistente abre el overlay de Vite.
- L3 — 2026-12-05 · T7 pendiente de decisión. Sin tipos por slide, `text` es de tipo laxo (`any`)
  y en modo estricto `text.points.map((p, i) => …)` exige anotar `p` e `i`; el fixture lo anota de
  momento. Mecanismo a proponer al usuario antes de tocar la API de `defineSlide`.
- L4 — 2026-12-05 · Decisión de T7: «vale, vamos con la opción A». SlideBreeze genera un archivo de
  tipos por slide a partir de su `text.yaml` en la carpeta oculta `.slidebreeze/types/` (p. ej.
  `.slidebreeze/types/slides/01-intro/text.d.yaml.ts`), enlazado con `rootDirs` y
  `allowArbitraryExtensions` en `tsconfig.json`. La slide escribe
  `import type { Text } from "./text.yaml"` y `defineSlide<Text>(…)`; el genérico es opcional.
  Descartada la opción B (`defineSlide(text, fn)`), que cambiaba la firma de todas las slides.
- L5 — 2026-12-05 · T7 implementado según L4.
  - Generador `build/text-types.ts`: strings → `RichText`, números, booleanos, `null`, listas
    (`readonly T[]`, unión si mezclan tipos) y grupos anidados; en listas de grupos, las claves que no
    están en todos los elementos son opcionales. Claves que no son identificadores van entre comillas.
  - El plugin escribe los tipos al arrancar (`buildStart`) y al guardar un `text.yaml` o
    `presentation.json`; solo reescribe si el contenido cambia. Si el YAML está roto, conserva los
    tipos anteriores y el error lo muestra la transformación.
  - Sin `dev` (CI, clon nuevo) los tipos se crean con `src/cli/write-text-types.ts`; el `typecheck`
    del showcase lo ejecuta antes de `tsc`. Lo sustituirá `validate` en la fase 2. Requiere Node con
    type stripping (Node 22.18 o posterior).
  - Verificado: prueba que ejecuta `tsc` sobre un proyecto temporal (clave inexistente = error);
    en el showcase `text.subtitel` da «Did you mean 'subtitle'?»; con `dev` arrancado, añadir una
    clave al YAML la añade a los tipos. El fixture ya no anota `point` ni `i`.
  - Especificación actualizada: §7.1 y §8.2–§8.3.
