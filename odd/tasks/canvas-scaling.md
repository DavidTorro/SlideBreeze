# canvas-scaling

Fase 0 · Prueba de concepto · Orden: 2 de 3 (necesita `jsx-runtime`).

Lienzo fijo de 1920×1080 escalado a cualquier ventana, con bandas de un color derivado del tema.
Fixture: la slide `examples/showcase/slides/01-intro/`.

**Trampa ODD:** `theme.colors.bg` y `theme.letterbox` forman parte del formato de `presentation.json`.
Cualquier cambio en esos campos se refleja en `docs/spec/SlideBreeze.md` en el mismo cambio.

## Specs

- **S1 — Lienzo fijo y escalado uniforme** (§9). Aprobado por el usuario el 2026-12-05 («Sí, al punto 4»
  y posterior «me vale»). La slide se diseña a 1920×1080; el runtime calcula
  `escala = min(anchoVentana / 1920, altoVentana / 1080)`, centra el lienzo y recalcula al
  redimensionar.
  - Acepta (Vitest, función pura): 1920×1080 → 1; 1440×900 → 0,75; 1024×768 → 0,533;
    3840×2160 → 2; 2560×1080 → 1; 390×844 → 0,203 (tolerancia de 0,001).
  - Acepta: al cambiar el tamaño de la ventana o entrar en pantalla completa, el lienzo se reajusta
    sin recargar.
- **S2 — Bandas del color de la presentación** (§9). El usuario pidió: «yo haria algun color q vaya un
  poco en conjunto a la presentacion sin ser negro puro». El color se deriva de `theme.colors.bg`:
  mismo tono, más oscuro y algo menos saturado. Fondos oscuros → casi negro con el tono del tema;
  fondos claros → versión un poco más apagada del mismo color.
  - Acepta (Vitest): la función de derivación da un color más oscuro que el fondo y nunca `#000000`
    para `#10131A`, `#F5F0E6` y `#3C3489`. Fórmula exacta (HSL u OKLCH) a decidir en esta prueba de
    concepto; anotar la decisión y los valores resultantes en el Log.
  - Acepta: `theme.letterbox` sustituye al color derivado cuando existe.
  - Acepta: un único color para toda la presentación.
- **S3 — Nitidez** (§9). El escalado no pixela el texto.
  - Acepta: captura a 3840×2160 en la que el texto del título se ve nítido (revisión visual de la
    captura en Playwright).
- **S4 — Solo 16:9** (§9). No hay opción de otros formatos en la v0.1.
- **S5 — Sin unidades de ventana dentro de la slide** (§9). El fixture no usa `vw`, `vh` ni media
  queries. La regla de `validate` que lo vigila es de la fase 2.

## Tasks

- T1 — Función pura de cálculo de escala y sus casos de prueba. (S1) — pendiente
- T2 — Contenedor del lienzo en `runtime/`: transformación, centrado y recálculo al redimensionar. (S1, S4) — pendiente
- T3 — Función de derivación del color de bandas y sus casos de prueba; decidir la fórmula. (S2) — pendiente
- T4 — Lectura mínima de `theme.colors.bg` y `theme.letterbox` desde `presentation.json` (el esquema completo con Zod es de la fase 1). (S2) — pendiente
- T5 — Prueba visual en Playwright a 1440×900, 1024×768, 3840×2160 y 390×844, con revisión de nitidez. (S1, S3) — pendiente

## Log

- L1 — 2026-12-05 · «Sí, prepáralos» (preparar los documentos de feature de la fase 0 a partir de
  lo decidido en la sesión de planificación; ver especificación v0.2, §9 y §23).
