# progress-bar-component

Barra de progreso que se anima desde 0% hasta el valor indicado al activarse el slide. Útil para progreso de proyectos, objetivos y métricas.
Branch: `feat/progress-bar-component`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo componente `<ProgressBar>` exportado desde `slidebreeze/visuals`. Props: `value` (0–100), `label`, `sublabel`, `color` (por defecto `--color-brand`), `duration` (por defecto 1200ms), `showValue` (booleano, muestra el porcentaje animado junto a la barra).
- S2 — La barra se anima desde `width: 0%` hasta `width: value%` con `ease-out` al activarse el slide. Si `showValue` es true, el número se anima con el mismo sistema que `<AnimatedNumber>`.
- S3 — Varias `<ProgressBar>` en el mismo slide se escalonan con `--i` counter para un delay incremental entre barras.
- S4 — `value` y `label` se pueden leer directamente desde claves de `text.yaml`: el agente define los valores como YAML y los pasa como props.
- S5 — `prefers-reduced-motion`: la barra aparece en su valor final instantáneamente sin animación de relleno.
- S6 — Documentación en `docs/en/visuals.md` y `docs/es/visuals.md` con ejemplos de progreso de proyecto y comparativa de métricas.

## Tasks

- T1 | S1 S2 | writer | pending | Componente ProgressBar con animación de relleno y showValue | commit: pending
- T2 | S3 | writer | pending | Stagger con --i para múltiples barras | commit: pending
- T3 | S4 | writer | pending | Integración con claves de text.yaml | commit: pending
- T4 | S5 | writer | pending | prefers-reduced-motion | commit: pending
- T5 | S6 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "ProgressBar — barra de progreso animada de 0% al valor. Inspirado en el gráfico de progreso del README de AnyPS5 mencionado en el deck radar n8n."
