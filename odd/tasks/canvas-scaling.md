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

- T1 — Función pura de cálculo de escala y sus casos de prueba. (S1) — commit «Scale a fixed 1920×1080 canvas to fit the window»
- T2 — Contenedor del lienzo en `runtime/`: transformación, centrado y recálculo al redimensionar. (S1, S4) — commit «Scale a fixed 1920×1080 canvas to fit the window»
- T3 — Función de derivación del color de bandas y sus casos de prueba; decidir la fórmula. (S2) — commit «Derive the letterbox color from the theme background»
- T4 — Lectura mínima de `theme.colors.bg` y `theme.letterbox` desde `presentation.json` (el esquema completo con Zod es de la fase 1). (S2) — commit «Read the stage theme from presentation.json»
- T5 — Prueba visual en Playwright a 1440×900, 1024×768, 3840×2160 y 390×844, con revisión de nitidez. (S1, S3) — commit «Add Playwright visual test of canvas scaling»

## Log

- L1 — 2026-12-05 · «Sí, prepáralos» (preparar los documentos de feature de la fase 0 a partir de
  lo decidido en la sesión de planificación; ver especificación v0.2, §9 y §23).
- L2 — 2026-12-05 · Implementación de T1–T5 (encargo de la sesión de planificación: «Implementa la
  feature `odd/tasks/canvas-scaling.md` (fase 0 de SlideBreeze), tarea por tarea siguiendo ODD»).
  Decisiones tomadas dentro del alcance:
  - `runtime/canvas.ts`: `computeScale(ancho, alto)` y `createStage(contenedor, opciones)`. El
    contenedor `#slidebreeze` pasa a ocupar la ventana (`position: fixed; inset: 0`) con el color de
    las bandas, que también se pone en `html` y `body` (sin márgenes ni barras de desplazamiento).
    Dentro va el lienzo `[data-slidebreeze-canvas]` de 1920×1080 con `overflow: hidden`,
    `transform-origin: 0 0` y `transform: translate(x, y) scale(s)`. Se recalcula con el evento
    `resize` de la ventana, que también salta al entrar o salir de pantalla completa.
  - Nitidez: el desplazamiento se redondea a píxeles enteros y no se usa `will-change`, para que el
    navegador dibuje el texto al tamaño final en vez de escalar un mapa de bits.
  - Color de las bandas, decidido en OKLCH (la luminosidad de OKLCH se parece a lo que ve el ojo, así
    que una sola regla sirve para fondos oscuros y claros):
    `L' = max(L × (0,7 + 0,22 × L), 0,12)`, `C' = 0,75 × C`, mismo tono. Se calcula al construir
    (`build/letterbox.ts`), así que al HTML solo llega el color resultante. Valores:
    `#10131A` → `#07090E` · `#F5F0E6` → `#D8D4CD` · `#3C3489` → `#29245F` ·
    `#14141F` (showcase) → `#090911` (el ejemplo de §7.2 usa `#0B0B12`) · `#808080` → `#636363` ·
    `#000000` → `#060606` (el suelo de 0,12 evita el negro puro; con fondos casi negros las bandas
    quedan algo más claras que el fondo).
  - `build/manifest.ts` → `readStageTheme()`: lee `theme.colors` (objeto de strings con nombres
    simples) y `theme.letterbox` (cualquier color CSS, string no vacío). Derivar exige `bg` en
    hexadecimal (`#RGB` o `#RRGGBB`); si no lo es, el error pide un hexadecimal o `theme.letterbox`.
    Sin `theme.colors.bg`, el lienzo es blanco (`#FFFFFF`) y las bandas salen de ese blanco.
    Reflejado en la especificación, §9.
  - Los colores del tema se ponen en el lienzo como variables `--color-<nombre>`, y el lienzo usa
    `--color-bg` de fondo y `--color-text` como color de texto. Es lo mínimo para que el lienzo se
    distinga de las bandas mientras no llega Tailwind; las clases del tema (§12) son de la fase 1.
  - La entrada `/@slidebreeze/entry` crea el escenario con las opciones del tema y monta la slide
    en `stage.canvas`. `slidebreeze/internal` exporta `createStage`.
  - Dependencia nueva: `@playwright/test` (Apache-2.0) como devDependency del showcase, porque la
    especificación prevé Playwright para las pruebas visuales (§20). La prueba vive en
    `examples/showcase/tests/canvas.spec.ts` y se lanza con `pnpm test:visual` (fuera de
    `pnpm test`, porque necesita el Chromium de Playwright: `pnpm exec playwright install chromium`).
    Comprueba tamaño, centrado, color de las bandas y que no haya desplazamiento a 1440×900,
    1024×768, 3840×2160 y 390×844, el reajuste al redimensionar sin recargar, y guarda capturas en
    `examples/showcase/test-results/`. Todavía no compara con capturas de referencia: las fuentes
    cambian entre sistemas y la comparación entra con la demo completa.
  - Verificado: 81 pruebas de Vitest y 6 de Playwright en verde; captura del título a 3840×2160
    revisada a mano (nítida); en `pnpm --filter showcase dev` la slide se escala con bandas al
    cambiar el tamaño (móvil: arriba y abajo; ventana ancha: a los lados).
  - Pendiente fuera de alcance: la slide del fixture aún no tiene estilos (Tailwind llega en la
    fase 1), así que la imagen sale a su tamaño natural y queda recortada por el lienzo.
