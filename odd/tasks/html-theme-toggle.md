# html-theme-toggle

Toggle dark/light en el HTML final exportado: la audiencia puede cambiar el tema de la presentación directamente en el browser sin que el ponente haga nada.
Branch: `feat/html-theme-toggle`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — El HTML exportado incluye un botón de toggle (☀/🌙) en la esquina superior derecha, visible durante la presentación.
- S2 — Al activarse, el HTML aplica la clase `dark` al elemento raíz y persiste la preferencia en `localStorage`. En la próxima apertura recuerda el tema elegido.
- S3 — Cada tema (light y dark) se configura en `presentation.json` bajo `"theme": { "light": "default", "dark": "dark" }`. Si solo se define un tema, el toggle no aparece.
- S4 — Con `slidebreeze build --no-toggle` se desactiva el botón para presentaciones donde el ponente quiere control total del aspecto.
- S5 — Documentación en `docs/en/themes.md` y `docs/es/themes.md` actualizada con la sección de toggle.

## Tasks

- T1 | S1 S2 | writer | pending | Botón de toggle en el HTML runtime y persistencia en localStorage | commit: pending
- T2 | S3 | writer | pending | Campo `"theme"."dark"` en el schema Zod de `presentation.json` | commit: pending
- T3 | S4 | parent | pending | Flag `--no-toggle` en `slidebreeze build` | commit: pending
- T4 | S5 | writer | pending | Documentación EN + ES actualizada | commit: pending

## Log

- L1: "Toggle dark/light en el HTML final — la audiencia cambia el tema sin que el ponente haga nada. Persiste en localStorage."
