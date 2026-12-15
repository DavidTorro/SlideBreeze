# animate-code-reveal

Animación de bloques de código: las líneas entran escalonadas desde la izquierda con `translateX` + opacity, y las líneas resaltadas hacen un wipe de fondo de 0% a 100% que revela el texto de oscuro a claro.
Branch: `feat/animate-code-reveal`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo preset `animate="code-reveal"` aplicable al contenedor de un bloque de código (expressive-code). Cada línea recibe un índice `--i` y entra con `translateX(-16px) + opacity: 0 → 1` con delay `calc(0.4s + var(--i) * 70ms)`.
- S2 — Las líneas con la clase de resaltado (`mark`, `ins`) hacen adicionalmente un wipe CSS: `background-size: 0% 100% → 100% 100%` con duración 0.7s, revelando el texto en blanco sobre el fondo oscuro.
- S3 — El preset no afecta al HTML exportado — la animación se activa solo cuando el slide tiene clase `active`.
- S4 — `prefers-reduced-motion`: todas las líneas aparecen instantáneamente en su estado final.
- S5 — Documentación en `docs/en/animations.md` y `docs/es/animations.md` con ejemplos de prompt y bloque de parámetros.

## Tasks

- T1 | S1 | writer | pending | Animación line-by-line con --i counter y translateX | commit: pending
- T2 | S2 | writer | pending | Wipe CSS en líneas resaltadas | commit: pending
- T3 | S3 S4 | writer | pending | Integración con estado .active y prefers-reduced-motion | commit: pending
- T4 | S5 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "code-reveal — líneas de código entran una a una con translateX(-16px) + opacity escalonado (calc(.4s + var(--i) * 70ms)). Las líneas resaltadas hacen wipe de fondo 0%→100%. Visto en el deck radar n8n."
