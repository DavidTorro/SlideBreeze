# branching-presentations

Presentaciones interactivas con ramas: el agente diseña caminos alternativos y la audiencia navega eligiendo rutas, en vez de avanzar de forma lineal.
Branch: `feat/branching-presentations`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — `defineSlide` acepta una prop `choices`: array de `{ label, target }` donde `target` es el ID de la siguiente slide. Si hay choices, el slide renderiza botones de elección al final.
- S2 — `presentation.json` soporta un grafo de slides (no solo array ordenado): cada slide declara sus `choices` o `next` explícito. El orden del array sigue siendo el flujo por defecto (sin interacción).
- S3 — El runtime navega por el grafo en lugar de por índice. El botón ← vuelve al slide anterior en el historial de navegación del usuario (no al anterior en el array).
- S4 — `slidebreeze validate` comprueba que todos los `target` de los `choices` apunten a IDs existentes en `presentation.json`.
- S5 — `slidebreeze check` captura todos los caminos del grafo (DFS) y comprueba cada slide alcanzable.
- S6 — Documentación en `docs/en/branching.md` y `docs/es/branching.md` con ejemplos de grafo y guía para agentes.

## Tasks

- T1 | S1 S2 | writer | pending | API `choices` en `defineSlide` y schema Zod de grafo en `presentation.json` | commit: pending
- T2 | S3 | writer | pending | Runtime de navegación por grafo con historial ← | commit: pending
- T3 | S4 | writer | pending | Regla de validación de targets en `validate` | commit: pending
- T4 | S5 | writer | pending | Recorrido DFS en `check` para cubrir todos los caminos | commit: pending
- T5 | S6 | writer | pending | Documentación EN + ES de presentaciones con ramas | commit: pending

## Log

- L1: "Presentación interactiva con ramas — en vez de slides lineales, el agente diseña caminos: la audiencia navega por diferentes rutas eligiendo. Nuevo paradigma de presentación."
