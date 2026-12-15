# animate-ken-burns

Preset de animación para imágenes: zoom sutil de `scale(1.06) → scale(1)` durante 2.2s al activarse el slide. Efecto Ken Burns cinematográfico.
Branch: `feat/animate-ken-burns`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo preset `animate="ken-burns"` aplicable a elementos `<img>`. Arranca en `scale(1.06)` y transiciona a `scale(1)` con `ease-out` durante 2.2s y un delay de 0.2s al activarse el slide.
- S2 — Variantes de dirección con prop `animate-direction`: `zoom-in` (por defecto, 1.06→1), `zoom-out` (1→1.06), `pan-left` (translateX(3%) → translateX(0)), `pan-right` (lo contrario).
- S3 — `animate-duration` sobreescribe la duración por defecto de 2.2s.
- S4 — `prefers-reduced-motion`: sin transform, la imagen aparece en su estado final instantáneamente.
- S5 — Documentación en `docs/en/animations.md` y `docs/es/animations.md` con ejemplos de slides con fotografía de fondo.

## Tasks

- T1 | S1 S2 | writer | pending | Preset ken-burns con variantes de dirección | commit: pending
- T2 | S3 | writer | pending | Respeto de animate-duration | commit: pending
- T3 | S4 | writer | pending | prefers-reduced-motion | commit: pending
- T4 | S5 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "ken-burns — zoom sutil en imágenes al entrar: scale(1.06) → scale(1) durante 2.2s. Visto en el slide de Gmail del deck radar n8n."
