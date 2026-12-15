# d3-integration

Visualizaciones de datos avanzadas en slides: el agente define datos en `text.yaml` y el diseño usa componentes D3.js para renderizar gráficos totalmente custom.
Branch: `feat/d3-integration`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevos componentes exportados desde `slidebreeze/visuals`: `<BarChart>`, `<LineChart>`, `<ScatterPlot>`, `<TreeMap>` y `<ForceGraph>`. Cada uno acepta `data` como prop (array de objetos) y props de configuración visual.
- S2 — Los datos se leen desde `text.yaml` como arrays YAML y se pasan como prop al componente; el agente no escribe D3 directamente.
- S3 — D3 se importa dinámicamente y solo se incluye en el bundle si el deck usa algún componente de esta integración.
- S4 — Los componentes heredan colores del tema activo y soportan animación de entrada controlada por el sistema de pasos (`step` prop) existente en SlideBreeze.
- S5 — `slidebreeze validate` comprueba que los datos pasados tienen la estructura esperada por cada componente (campos requeridos, tipos).
- S6 — Documentación en `docs/en/visuals.md` y `docs/es/visuals.md` con ejemplos de cada gráfico y estructura de datos en YAML.

## Tasks

- T1 | S1 S2 | writer | pending | Componentes `<BarChart>` y `<LineChart>` con datos desde YAML | commit: pending
- T2 | S1 | writer | pending | Componentes `<ScatterPlot>`, `<TreeMap>` y `<ForceGraph>` | commit: pending
- T3 | S3 | writer | pending | Import dinámico de D3 y verificación de bundle | commit: pending
- T4 | S4 | writer | pending | Integración con tema y sistema de pasos | commit: pending
- T5 | S5 | writer | pending | Reglas de validación de estructura de datos | commit: pending
- T6 | S6 | writer | pending | Documentación EN + ES con ejemplos | commit: pending

## Log

- L1: "D3.js — visualizaciones de datos avanzadas y totalmente custom. El agente define los datos en YAML y el componente los renderiza. No hace falta que el agente sepa D3."
