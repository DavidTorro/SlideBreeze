# slide-index-overlay

Al pulsar `H` en el player HTML se abre un overlay con todas las slides como miniaturas escaladas, navegable con teclado o clic.
Branch: `feat/slide-index-overlay`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Al pulsar `H` en el runtime HTML se abre un overlay con todas las slides renderizadas como miniaturas. `H` o `Escape` cierran el overlay.
- S2 — Cada miniatura escala el lienzo 1920×1080 con un factor `--k = ancho_del_frame / 1920`. Las miniaturas muestran las slides en su estado final (sin animaciones en curso, contadores en valor final).
- S3 — Navegación por teclado: ←→↑↓ entre miniaturas, `Enter` o espacio para ir a la slide, `Esc`/`H` para cerrar. Clic en miniatura también navega.
- S4 — Cada miniatura muestra número de slide (con cero inicial) y título (primer heading de la slide o su ID).
- S5 — La slide activa tiene un indicador visual en la miniatura.
- S6 — Con `slidebreeze build --no-index` se desactiva el overlay para presentaciones donde no se quiere.
- S7 — Documentación en `docs/en/cli.md` y `docs/es/cli.md`.

## Tasks

- T1 | S1 S2 | writer | pending | Overlay con miniaturas escaladas y factor --k | commit: pending
- T2 | S3 | writer | pending | Navegación completa por teclado y clic | commit: pending
- T3 | S4 S5 | writer | pending | Título, número e indicador de slide activa | commit: pending
- T4 | S6 | writer | pending | Flag --no-index en slidebreeze build | commit: pending
- T5 | S7 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "slide-index-overlay — tecla H abre un overlay con miniaturas de todas las slides navegables por teclado y clic. Visto en el deck radar n8n."
