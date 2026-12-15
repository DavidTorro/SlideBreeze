# ai-connectors

Conectores nativos de SlideBreeze para plataformas de IA web (ChatGPT, Claude, Gemini y otras).
Branch: `feat/ai-connectors`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Servidor HTTP (`packages/slidebreeze-api/`) que envuelve la CLI: endpoints para crear proyecto, añadir slides, ejecutar `validate`, `check`, `build` y devolver el HTML final como descarga o URL temporal.
- S2 — Schema OpenAPI 3.1 que describe los endpoints de S1; conforme a los requisitos de ChatGPT Actions, Claude connectors y Gemini extensions.
- S3 — `ai-plugin.json` / manifesto por plataforma con nombre "SlideBreeze", descripción, logo (`assets/brand/icon-transparent.svg`) y URL del schema.
- S4 — Autenticación: soporte para API key de usuario (header `Authorization: Bearer`) para que cada plataforma pueda identificar al caller.
- S5 — Documentación en `docs/en/connectors.md` y `docs/es/connectors.md`: cómo añadir el conector en cada plataforma, ejemplo de conversación y requisitos de despliegue.
- S6 — Proceso de verificación y publicación en el store de cada plataforma (ChatGPT Plugins store, Claude connector directory, Gemini Extensions) — depende de aprobación externa, fuera del control del agente.

## Tasks

- T1 | S1 | writer | pending | Scaffolding del paquete `packages/slidebreeze-api/` con endpoints REST y tests | commit: pending
- T2 | S2 | writer | pending | Schema OpenAPI 3.1 generado desde el código + validación | commit: pending
- T3 | S3 S4 | parent | pending | Manifestos por plataforma y middleware de autenticación por API key | commit: pending
- T4 | S5 | writer | pending | Documentación EN + ES de los conectores | commit: pending
- T5 | S6 | parent | pending | Envío y seguimiento del proceso de verificación en cada plataforma (bloqueante externo) | commit: pending

## Log

- L1: "una feature futura q quiero hacer con claude, chatgpt, gemini y tal" — conectores para que el usuario pueda pedir una presentación directamente desde el chat de cada plataforma sin salir de la interfaz. Anotado en `docs/spec/SlideBreeze.md` §23 roadmap post-v0.1.
