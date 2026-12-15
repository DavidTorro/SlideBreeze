# chapters-sections

Agrupación de slides en secciones nombradas: el HTML genera automáticamente slides de portada de capítulo y una barra de progreso por sección.
Branch: `feat/chapters-sections`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — `presentation.json` acepta `"sections"`: array de `{ title, slides: [ids] }`. El orden de las secciones define el orden de reproducción.
- S2 — Para cada sección, SlideBreeze genera automáticamente una slide de portada de capítulo con el título de la sección, usando los tokens de tema. No requiere que el agente diseñe esa slide.
- S3 — El HTML incluye una barra de progreso por sección (opcional, activada con `"showSectionProgress": true` en `presentation.json`): indica en qué sección va el ponente y cuántas quedan.
- S4 — La navegación con ← → respeta los límites de sección; una opción `"sectionBreak": "pause"` hace que el ponente tenga que confirmar antes de pasar a la siguiente sección.
- S5 — `slidebreeze validate` comprueba que todos los IDs de slides en `sections` existen en el proyecto y no hay slides huérfanas (en ninguna sección).
- S6 — Documentación en `docs/en/project-structure.md` y `docs/es/project-structure.md` con guía de uso y ejemplo de `presentation.json` con secciones.

## Tasks

- T1 | S1 | writer | pending | Campo `sections` en el schema Zod de `presentation.json` | commit: pending
- T2 | S2 | writer | pending | Generación automática de slides de portada de capítulo | commit: pending
- T3 | S3 | writer | pending | Barra de progreso por sección en el runtime HTML | commit: pending
- T4 | S4 | writer | pending | Opción `sectionBreak` y confirmación de cambio de sección | commit: pending
- T5 | S5 | writer | pending | Reglas de validación de secciones y slides huérfanas | commit: pending
- T6 | S6 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "Capítulos y secciones — agrupar slides en secciones nombradas en presentation.json. El HTML genera portada de capítulo automáticamente y barra de progreso por sección."
