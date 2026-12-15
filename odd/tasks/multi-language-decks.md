# multi-language-decks

Soporte para presentaciones multiidioma: el CLI pregunta en qué idioma y genera el `text.yaml` en ese idioma.
Branch: `feat/multi-language-decks`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — `slidebreeze dev` y `slidebreeze build` aceptan un flag `--lang <código>` (ej. `--lang es`, `--lang en`, `--lang fr`). Si no se pasa, el CLI pregunta interactivamente: "In what language should the presentation be? (en)".
- S2 — El contenido de `text.yaml` se genera y valida en el idioma seleccionado. Los keys siguen siendo en inglés; solo los valores cambian.
- S3 — `slidebreeze validate` comprueba que todos los valores de `text.yaml` estén en el idioma declarado en `presentation.json` (`"lang": "es"`). Avisa si detecta mezcla de idiomas.
- S4 — Documentación en `docs/en/content.md` y `docs/es/content.md` con la guía del flag `--lang` y el campo `lang` en `presentation.json`.

## Tasks

- T1 | S1 | parent | pending | Flag `--lang` y prompt interactivo en `dev` y `build` | commit: pending
- T2 | S2 | parent | pending | Campo `lang` en `presentation.json` schema (Zod) | commit: pending
- T3 | S3 | writer | pending | Regla de validación de idioma en `validate` | commit: pending
- T4 | S4 | writer | pending | Actualizar docs EN + ES | commit: pending

## Log

- L1: "el de idioma q pregunte en q idioma lo quiere y au" — al crear o buildear, el CLI pregunta el idioma de la presentación si no se especifica con `--lang`.
