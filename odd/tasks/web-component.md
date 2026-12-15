# web-component

Componente web estándar `<slidebreeze-player>` para embeber cualquier presentación en cualquier sitio web con una sola etiqueta HTML.
Branch: `feat/web-component`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — `slidebreeze build --embed` genera además un `<id>.player.js` que registra el custom element `<slidebreeze-player src="<id>.html">`.
- S2 — El custom element acepta atributos: `src` (ruta al HTML), `width`, `height`, `autoplay` (avance automático), `controls` (mostrar/ocultar flechas).
- S3 — El player es completamente autónomo: no necesita React, Vue ni ningún framework. Funciona en cualquier HTML estático con un `<script src="...">`.
- S4 — El bundle del player pesa menos de 10 KB gzipped (sin contar el contenido de la presentación).
- S5 — Documentación en `docs/en/embed.md` y `docs/es/embed.md` con ejemplos de uso en HTML plano, React y Astro.

## Tasks

- T1 | S1 | writer | pending | Flag `--embed` en `slidebreeze build` y generación del player bundle | commit: pending
- T2 | S2 S3 | writer | pending | Custom element con Shadow DOM, atributos y navegación | commit: pending
- T3 | S4 | parent | pending | Auditoría de tamaño del bundle y optimización | commit: pending
- T4 | S5 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "Web component — `<slidebreeze-player src='deck.html'>` para embeber cualquier presentación en una web con una sola etiqueta HTML. Sin frameworks, sin dependencias."
