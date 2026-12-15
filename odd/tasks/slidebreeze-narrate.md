# slidebreeze-narrate

Narración de audio por fragmentos: el agente puede pedir que se genere audio para explicar una ilustración, un modelo 3D u otro elemento visual concreto de un slide.
Branch: `feat/slidebreeze-narrate`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — `slidebreeze narrate` es un comando opt-in: nunca se ejecuta solo, siempre se invoca explícitamente o el agente lo pide al usuario antes de usarlo.
- S2 — El scope es por fragmento, no por slide completo: en `text.yaml` se añade una clave `narration: "Texto que describe este elemento"` asociada a un elemento visual (ilustración, modelo 3D, gráfico).
- S3 — El proveedor de TTS es configurable en `presentation.json` (`"narration": { "provider": "elevenlabs" | "openai" | "system" }`). Antes de implementar se decide con el usuario qué proveedor usar y bajo qué condiciones (API key, coste, calidad).
- S4 — El audio generado se incrusta en el HTML final como base64 (mantiene la garantía de cero peticiones de red en runtime).
- S5 — Documentación en `docs/en/narrate.md` y `docs/es/narrate.md` con guía de proveedores, casos de uso (modelos 3D, ilustraciones complejas) y consideraciones de coste.

## Tasks

- T0 | S3 | parent | pending | Decisión de proveedor TTS con el usuario antes de cualquier implementación | commit: pending
- T1 | S1 S2 | writer | pending | Clave `narration` en `text.yaml` schema y comando `narrate` | commit: pending
- T2 | S3 | writer | pending | Adaptadores de proveedor TTS (ElevenLabs, OpenAI TTS, system) | commit: pending
- T3 | S4 | writer | pending | Incrustación del audio en el HTML como base64 | commit: pending
- T4 | S5 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "slidebreeze narrate — solo si se pide. Debate previo sobre proveedor TTS. Pensado para fragmentos: explicar una ilustración, un objeto 3D o algo visual concreto en un slide, no narrar todo el deck."
