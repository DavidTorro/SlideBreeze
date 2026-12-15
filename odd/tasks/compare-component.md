# compare-component

Slider de comparación antes/después: el usuario arrastra un divisor y ve dos imágenes superpuestas en el mismo slide.
Branch: `feat/compare-component`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo componente `<Compare>` exportado desde `slidebreeze/visuals`. Props: `before` (ruta a imagen), `after` (ruta a imagen), `initial` (posición inicial del divisor, 0–1, por defecto 0.5), `direction` (horizontal | vertical, por defecto horizontal).
- S2 — Ambas imágenes se incrustan como base64 en build time. El divisor es arrastrable con ratón y touch, sin librerías externas.
- S3 — Una etiqueta opcional `beforeLabel` y `afterLabel` aparece en cada lado del divisor (ej. "Antes" / "Después").
- S4 — La interacción respeta `prefers-reduced-motion`: el divisor sigue siendo arrastrable pero sin transiciones animadas.
- S5 — `slidebreeze validate` comprueba que las dos imágenes existen y son formatos soportados (PNG, JPG, WebP, SVG).
- S6 — Documentación en `docs/en/visuals.md` y `docs/es/visuals.md` con ejemplos de antes/después de diseño y datos.

## Tasks

- T1 | S1 S2 | writer | pending | Componente `<Compare>` con divisor arrastrable y base64 en build time | commit: pending
- T2 | S3 | writer | pending | Labels opcionales y estilos del divisor | commit: pending
- T3 | S4 | writer | pending | prefers-reduced-motion | commit: pending
- T4 | S5 | writer | pending | Validación de imágenes | commit: pending
- T5 | S6 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "Compare — slider de comparación antes/después: arrastrás un divisor y ves dos imágenes superpuestas. Perfecto para mostrar diseño original vs rediseño o datos antes/después."
