# plugin-system

Sistema de plugins para que la comunidad publique y consuma nuevos presets de animación, layouts, componentes visuales o comandos CLI.
Branch: `feat/plugin-system`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — `slidebreeze add plugin <nombre>` instala un plugin desde npm (prefijo `slidebreeze-plugin-`) y lo registra en `presentation.json` bajo `"plugins": []`.
- S2 — Un plugin puede aportar: nuevos presets de animación (clave `animate=""`), nuevos componentes visuales exportables desde `slidebreeze/visuals`, o nuevos subcomandos CLI.
- S3 — La API de plugin expone tres hooks: `registerPreset(name, definition)`, `registerVisual(name, component)` y `registerCommand(name, handler)`.
- S4 — `slidebreeze validate` comprueba que los plugins listados en `presentation.json` están instalados y son compatibles con la versión de SlideBreeze en uso.
- S5 — Documentación en `docs/en/plugins.md` y `docs/es/plugins.md` con guía para consumidores y guía para autores de plugins, incluyendo la plantilla `slidebreeze-plugin-template`.

## Tasks

- T1 | S1 | parent | pending | Comando `add plugin` e integración con el schema de `presentation.json` | commit: pending
- T2 | S2 S3 | writer | pending | API de hooks: `registerPreset`, `registerVisual`, `registerCommand` | commit: pending
- T3 | S4 | writer | pending | Regla de validación de plugins instalados y compatibilidad de versión | commit: pending
- T4 | S5 | writer | pending | Documentación EN + ES para consumidores y autores, plantilla de plugin | commit: pending

## Log

- L1: "Plugin system — `slidebreeze add plugin <nombre>`. La comunidad publica nuevos presets, layouts y comandos. Hace crecer el ecosistema sin tocar el core."
