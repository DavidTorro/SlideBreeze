# lottie-integration

Ilustraciones animadas de After Effects en slides: el agente referencia un fichero Lottie JSON y SlideBreeze lo reproduce como animación ligera en el HTML.
Branch: `feat/lottie-integration`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo componente `<Lottie>` exportado desde `slidebreeze/visuals` que acepta: `src` (ruta al JSON), `loop` (booleano), `autoplay` (booleano), `speed` (número).
- S2 — El fichero JSON se incrusta como base64 en build time, manteniendo la garantía de cero peticiones de red en runtime.
- S3 — El player en runtime usa `@lottiefiles/dotlottie-web` (< 15 KB gzipped), importado dinámicamente solo si el deck contiene al menos un `<Lottie>`.
- S4 — La animación respeta `prefers-reduced-motion`: si está activo, muestra el primer frame estático sin reproducir.
- S5 — `slidebreeze validate` comprueba que el JSON es un fichero Lottie válido y que no supera 2 MB (aviso) o 5 MB (error).
- S6 — Documentación en `docs/en/visuals.md` y `docs/es/visuals.md` con fuentes de Lotties gratuitos (LottieFiles) y guía de uso.

## Tasks

- T1 | S1 S2 | writer | pending | Componente `<Lottie>` e incrustación base64 del JSON en build time | commit: pending
- T2 | S3 | writer | pending | Import dinámico del player y verificación de tamaño del bundle | commit: pending
- T3 | S4 | writer | pending | Soporte `prefers-reduced-motion` | commit: pending
- T4 | S5 | writer | pending | Regla de validación del JSON Lottie | commit: pending
- T5 | S6 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "Lottie — ilustraciones animadas de After Effects, fichero JSON ligero. El agente añade animaciones de alta calidad sin diseñarlas desde cero."
