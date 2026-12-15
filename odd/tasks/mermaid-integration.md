# mermaid-integration

Diagramas como código en slides: el agente escribe un bloque Mermaid en `text.yaml` y SlideBreeze lo renderiza como SVG en el HTML final.
Branch: `feat/mermaid-integration`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo componente `<Diagram>` exportado desde `slidebreeze/visuals` que acepta una prop `src` con sintaxis Mermaid (flowchart, sequence, ER, gantt, pie, etc.).
- S2 — El renderizado ocurre en build time: Mermaid genera el SVG durante `slidebreeze build` y se incrusta estático en el HTML. Cero JS de Mermaid en runtime.
- S3 — El SVG hereda los colores del tema activo (tokens `--color-brand`, `--color-text`, etc.) mediante CSS custom properties inyectadas en el SVG.
- S4 — `slidebreeze validate` parsea la sintaxis Mermaid y reporta errores antes del build.
- S5 — Documentación en `docs/en/visuals.md` y `docs/es/visuals.md` con ejemplos de cada tipo de diagrama.

## Tasks

- T1 | S1 S2 | writer | pending | Componente `<Diagram>` y renderizado Mermaid en build time | commit: pending
- T2 | S3 | writer | pending | Inyección de tokens de tema en el SVG generado | commit: pending
- T3 | S4 | writer | pending | Regla de validación de sintaxis Mermaid | commit: pending
- T4 | S5 | writer | pending | Documentación EN + ES con ejemplos | commit: pending

## Log

- L1: "Mermaid — diagramas como código (flowcharts, secuencias, ERDs) directamente en un slide con un bloque de texto. El agente escribe el diagrama sin diseñar nada a mano."
