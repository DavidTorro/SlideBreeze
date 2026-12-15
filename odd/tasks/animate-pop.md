# animate-pop

Preset de animación con spring bounce: `scale(0.85) + opacity(0) → scale(1) + opacity(1)` con `cubic-bezier(.3, 1.6, .5, 1)`. Feeling completamente distinto al `fade-up`.
Branch: `feat/animate-pop`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo preset `animate="pop"` aplicable a cualquier elemento. Arranca en `scale(0.85) opacity(0)` y transiciona a `scale(1) opacity(1)` con `cubic-bezier(.3, 1.6, .5, 1)` durante 0.6s para el scale y 0.5s para el opacity.
- S2 — Compatible con los atributos existentes `animate-delay` y `animate-duration`.
- S3 — Funciona en cualquier elemento: imágenes, cards, iconos, números grandes, logos.
- S4 — `prefers-reduced-motion`: el elemento aparece instantáneamente en su estado final sin ningún transform.
- S5 — Documentación en `docs/en/animations.md` y `docs/es/animations.md` con ejemplos comparando `fade-up` vs `pop`.

## Tasks

- T1 | S1 S2 | writer | pending | Preset pop con spring cubic-bezier y atributos de delay/duration | commit: pending
- T2 | S3 | writer | pending | Tests en diferentes tipos de elementos | commit: pending
- T3 | S4 | writer | pending | prefers-reduced-motion | commit: pending
- T4 | S5 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "animate pop — spring bounce scale(0.85)→scale(1) con cubic-bezier(.3, 1.6, .5, 1). La clase .pop del deck radar n8n. Feeling completamente distinto al fade-up."
