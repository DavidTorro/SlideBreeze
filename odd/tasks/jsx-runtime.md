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

- T1 — Paquete mínimo `packages/slidebreeze` con `jsxImportSource` configurado y Vitest. (S1) — pendiente
- T2 — Fábrica `jsx`/`jsxs`/`Fragment` → DOM: elementos, atributos, `class`, hijos, arrays, `data-*` para `step`/`animate`/`stagger`. (S1) — pendiente
- T3 — Parser de texto enriquecido a nodos, con sus casos de prueba. (S3) — pendiente
- T4 — Plugin de Vite que carga el `text.yaml` de la carpeta y `defineSlide` que lo pasa como `text`. (S2, S4) — pendiente
- T5 — Error claro por clave ausente, con archivo y clave. (S2) — pendiente
- T6 — Resolución de rutas de imagen relativas a la carpeta en `dev`. (S5) — pendiente
- T7 — Tipado de claves del YAML en el editor. (S6) — pendiente
- T8 — Fixture `examples/showcase/slides/01-intro/` con `slide.tsx` y `text.yaml` de ejemplo. (S2–S5) — pendiente

## Log

- L1 — 2026-12-05 · «Sí, prepáralos» (preparar los documentos de feature de la fase 0 a partir de
  lo decidido en la sesión de planificación; ver especificación v0.2, §8 y §23).
