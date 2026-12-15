# slidebreeze-thumbnail

Genera imágenes PNG de preview de cada slide para usar en READMEs, blogs, file managers o como OG image de la presentación.
Branch: `feat/slidebreeze-thumbnail`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — `slidebreeze thumbnail` renderiza el primer paso de cada slide en Chromium headless y exporta un PNG por slide a `output/thumbnails/<slide-id>.png`.
- S2 — Resolución por defecto 1280×720 (escalado del lienzo 1920×1080). Con `--width <px>` se ajusta el ancho manteniendo la proporción 16:9.
- S3 — Con `--slide <id>` genera solo el thumbnail de una slide concreta.
- S4 — `slidebreeze thumbnail --og` genera además un `output/og.png` (1200×630) con la primera slide, listo para usar como Open Graph image.
- S5 — `slidebreeze validate` y `slidebreeze check` deben pasar con cero errores antes de generar thumbnails.
- S6 — Documentación en `docs/en/cli.md` y `docs/es/cli.md` con guía de uso y ejemplos de integración en READMEs.

## Tasks

- T1 | S1 S2 | writer | pending | Comando `thumbnail`, renderizado headless y exportación PNG | commit: pending
- T2 | S3 | writer | pending | Flag `--slide` para slide individual | commit: pending
- T3 | S4 | writer | pending | Flag `--og` para Open Graph image 1200×630 | commit: pending
- T4 | S6 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "slidebreeze thumbnail — genera PNG de preview de cada slide. Para READMEs, blogs, file managers o como OG image. Incluye flag --og para 1200×630 listo para Open Graph."
