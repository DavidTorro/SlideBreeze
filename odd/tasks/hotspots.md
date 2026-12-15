# hotspots

Áreas clicables en un slide que revelan tooltips o información adicional al hacer hover o tap. El agente define posición y contenido en text.yaml sin tocar CSS ni JS.
Branch: `feat/hotspots`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo componente `<Hotspot>` exportado desde `slidebreeze/visuals`. Props: `x` y `y` (posición relativa al lienzo 1920×1080 en px), `label` (texto del tooltip), `icon` (opcional: punto pulsante por defecto, o un icono SVG custom).
- S2 — Los datos de los hotspots se definen en `text.yaml` como array: cada ítem tiene `x`, `y`, `label` y opcionalmente `body` (texto largo) e `image` (ruta a imagen incrustada en build time).
- S3 — El tooltip aparece al hacer hover en desktop y al hacer tap en móvil/touch. Se posiciona automáticamente para no salirse del lienzo (flip si está cerca del borde).
- S4 — La animación del punto pulsante respeta `prefers-reduced-motion`: si está activo, muestra el punto estático sin pulso.
- S5 — Múltiples hotspots en el mismo slide pueden activarse con el sistema de pasos (`step` prop): cada hotspot aparece en su paso correspondiente.
- S6 — `slidebreeze validate` comprueba que las coordenadas `x` e `y` están dentro del lienzo (0–1920, 0–1080) y que las imágenes referenciadas existen.
- S7 — Documentación en `docs/en/visuals.md` y `docs/es/visuals.md` con ejemplos de diagramas anotados e imágenes con hotspots.

## Tasks

- T1 | S1 S2 | writer | pending | Componente `<Hotspot>` con datos desde YAML y punto pulsante animado | commit: pending
- T2 | S3 | writer | pending | Lógica de posicionamiento del tooltip y flip en bordes del lienzo | commit: pending
- T3 | S4 S5 | writer | pending | prefers-reduced-motion y integración con sistema de pasos | commit: pending
- T4 | S6 | writer | pending | Reglas de validación de coordenadas e imágenes | commit: pending
- T5 | S7 | writer | pending | Documentación EN + ES con ejemplos | commit: pending

## Log

- L1: "Hotspots interactivos — áreas clicables en un slide que revelan tooltips o info adicional al hacer hover/tap. El agente define posición y texto en text.yaml. Útil para diagramas o imágenes anotadas."
