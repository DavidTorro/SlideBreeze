# path-flow-component

Componente visual que anima pulsos viajando a lo largo de rutas SVG usando `offset-path: path()`. Perfecto para diagramas de workflow, arquitecturas y flujos de datos.
Branch: `feat/path-flow-component`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo componente `<PathFlow>` exportado desde `slidebreeze/visuals`. Props: `paths` (array de strings SVG path), `nodes` (array de `[x, y]` coordenadas de nodos), `color` (por defecto el color de acento del tema), `duration`, `delay`.
- S2 — Por cada ruta, se crean 3 pulsos con `offset-path: path()`: cabeza (opacity 1) y 2 de estela (opacity 0.55 y 0.3), con un offset de 55ms entre ellos. Los pulsos viajan de inicio a fin de la ruta con easing `cubic-bezier(.4, 0, .6, 1)`.
- S3 — Los nodos reciben halos animados (`<PathFlow.Ring>`): cuando el pulso pasa cerca de un nodo, el halo hace `scale(.88) → scale(1.04) → scale(1.16)` con `opacity 0 → 1 → 0` durante 1000ms.
- S4 — La animación se dispara al activar el slide (o en el paso indicado por la prop `step`). Se reinicia cada vez que el slide se activa.
- S5 — `prefers-reduced-motion`: el diagrama aparece estático sin pulsos ni halos.
- S6 — Documentación en `docs/en/visuals.md` y `docs/es/visuals.md` con ejemplos de workflow y arquitectura.

## Tasks

- T1 | S1 S2 | writer | pending | Componente PathFlow con pulsos offset-path y estela | commit: pending
- T2 | S3 | writer | pending | Halos de nodo con timing calculado por posición en la ruta | commit: pending
- T3 | S4 | writer | pending | Integración con sistema de pasos y reinicio por slide | commit: pending
- T4 | S5 | writer | pending | prefers-reduced-motion | commit: pending
- T5 | S6 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "PathFlow — pulsos que viajan a lo largo de rutas SVG (offset-path: path()). 3 pulsos por recorrido (cabeza + 2 de estela) con halos de nodo. Visto en la animación de ejecución del workflow en el deck radar n8n. El efecto más sofisticado del deck."
