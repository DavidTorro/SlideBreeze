# timeline-component

Componente de línea de tiempo horizontal o vertical con eventos, fechas y reveal uno a uno con el sistema de pasos.
Branch: `feat/timeline-component`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo componente `<Timeline>` exportado desde `slidebreeze/visuals`. Props: `direction` (`horizontal` | `vertical`, por defecto `horizontal`), `step` (prop del slide para controlar el reveal), `activeColor` (por defecto `--color-brand`).
- S2 — Los eventos se definen en `text.yaml` como array: cada ítem tiene `date`, `title`, `description` (opcional), `icon` (opcional) y `color` (opcional). El componente los lee desde props.
- S3 — Con el sistema de pasos: en `step 0` aparece el primer evento, en `step 1` el segundo, etc. La línea conectora se anima entre eventos conforme aparecen. El evento activo se resalta, los anteriores quedan en tono muted.
- S4 — Sin pasos (slide sin `steps` declarados): todos los eventos aparecen simultáneamente con stagger.
- S5 — `prefers-reduced-motion`: todos los eventos visibles instantáneamente sin animación de línea ni stagger.
- S6 — Documentación en `docs/en/visuals.md` y `docs/es/visuals.md` con ejemplos de roadmap de producto, historia de empresa y hitos de proyecto.

## Tasks

- T1 | S1 S2 | writer | pending | Componente Timeline horizontal/vertical con eventos desde YAML | commit: pending
- T2 | S3 S4 | writer | pending | Integración con sistema de pasos y stagger sin pasos | commit: pending
- T3 | S3 | writer | pending | Animación de línea conectora entre eventos | commit: pending
- T4 | S5 | writer | pending | prefers-reduced-motion | commit: pending
- T5 | S6 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "Timeline — línea de tiempo horizontal/vertical con eventos desde text.yaml y reveal por pasos. Encaja perfectamente con el sistema de pasos existente de SlideBreeze."
