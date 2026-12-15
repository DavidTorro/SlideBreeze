# slidebreeze-social

Exporta cada slide como imagen individual optimizada para redes sociales: LinkedIn carousel, Instagram stories y Twitter/X.
Branch: `feat/slidebreeze-social`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — `slidebreeze social` renderiza cada slide en Chromium headless y exporta imágenes PNG en tres formatos: `16:9` (1920×1080, LinkedIn/Twitter), `9:16` (1080×1920, Instagram stories), `1:1` (1080×1080, feed cuadrado).
- S2 — Por defecto exporta el primer paso de cada slide. Con `--steps` exporta todos los pasos como imágenes separadas.
- S3 — Con `--format linkedin|stories|square|all` se elige qué formato(s) generar. Por defecto `all`.
- S4 — La salida va a `output/social/<formato>/<slide-id>.png`. Se genera también un `output/social/carousel.zip` listo para subir a LinkedIn.
- S5 — `slidebreeze validate` y `slidebreeze check` deben pasar con cero errores antes de exportar.
- S6 — Documentación en `docs/en/social.md` y `docs/es/social.md` con guía de formatos y workflow para cada red.

## Tasks

- T1 | S1 S2 | writer | pending | Renderizado headless por slide y exportación PNG en 16:9 | commit: pending
- T2 | S1 | writer | pending | Recorte y reescalado a 9:16 y 1:1 | commit: pending
- T3 | S3 S4 | parent | pending | Flag `--format`, estructura de salida y ZIP de carousel | commit: pending
- T4 | S6 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "slidebreeze social — exporta cada slide como imagen para LinkedIn carousel, Instagram stories y Twitter. El agente hace la presentación Y el contenido de redes."
