# animate-split-words

Preset de animación que parte los headings palabra a palabra: cada palabra sube desde una máscara CSS overflow-hidden con delay escalonado por índice.
Branch: `feat/animate-split-words`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo preset `animate="split-words"` aplicable a `h1`, `h2`, `h3`. El runtime envuelve cada palabra en un `<span class="w"><span>` con máscara `overflow: hidden` y la palabra interior hace `translateY(1.1em) → translateY(0)` al activarse el slide.
- S2 — El delay de cada palabra se calcula con `--i` (índice de palabra) multiplicado por un valor base configurable (por defecto 55 ms). Compatible con los atributos `animate-delay` y `animate-duration` existentes.
- S3 — El wrapping ocurre en runtime (no en build time) para no alterar el HTML exportado más de lo necesario.
- S4 — `prefers-reduced-motion`: las palabras aparecen instantáneamente sin transform.
- S5 — Documentación en `docs/en/animations.md` y `docs/es/animations.md` con ejemplo en portadas y slides de sección.

## Tasks

- T1 | S1 S2 | writer | pending | Runtime word-split, máscara CSS y animación con --i counter | commit: pending
- T2 | S3 | writer | pending | Wrapping en runtime sin modificar el HTML exportado | commit: pending
- T3 | S4 | writer | pending | prefers-reduced-motion | commit: pending
- T4 | S5 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "split-words — los h1/h2 se parten palabra a palabra y cada una sube desde una máscara CSS overflow hidden. Visto en la presentación radar de n8n. El efecto más cinematográfico del deck."
