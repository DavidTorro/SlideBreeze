# a11y-performance

Fase 3 · PDF y pulido · Orden: 3 de 4, en paralelo con `print-styles` (no depende de ninguna otra
feature de la fase y ninguna depende de ella).

Los mínimos de accesibilidad de la v0.1 (§18) y el rendimiento del HTML final: que cargue rápido, que
las animaciones vayan fluidas y que pese poco. Una parte cambia el runtime (foco, semántica, avisos
para lectores de pantalla); otra añade reglas a `validate` y `check` para que la IA que hace la
presentación cumpla su parte (texto alternativo, un título por slide); y otra son pruebas que miden
el rendimiento sobre el showcase con umbrales fijos.

No es trampa ODD: no cambia `presentation.json`, `text.yaml` ni la API de slides, y no añade
peticiones de red. Sí añade reglas a `validate` y `check` y fija umbrales, que se reflejan en §14.1,
§14.2, §18 y §20 de la especificación en el mismo cambio.

**En paralelo con `print-styles`:** las dos tocan el runtime. Esta toca la navegación, el lienzo y el
foco; `print-styles` añade un módulo de impresión. Si coinciden en un archivo, la que se fusione
segunda resuelve el cruce.

## Specs

### Accesibilidad (§18)

- **S1 — Todo con teclado** (§10.2, §18). Todo lo que se hace con el ratón se puede hacer con el
  teclado: avanzar y retroceder, pantalla completa, la vista general y elegir una slide en ella, y
  usar los enlaces y controles de una slide (Tab los recorre y Enter los activa).
  - Acepta (Playwright, solo con teclado): recorrer el showcase de principio a fin y volver, abrir la
    vista general, elegir `data` y pulsar un enlace de un fixture.
- **S2 — Foco visible** (§18). Los enlaces, botones y campos de una slide muestran un anillo de foco
  claro al llegar con el teclado (`:focus-visible`), aunque la slide no lo defina: del color `text`
  del tema, con un grosor que se vea en el lienzo escalado. Una slide puede poner el suyo. La vista
  general ya lo tiene.
  - Acepta (Playwright): con Tab sobre un enlace de un fixture, la captura muestra el anillo; con el
    ratón, no.
- **S3 — Sin trampas de foco** (§18). Tab solo recorre la slide que se ve (las ocultas y la que sale
  en una transición no reciben foco) y siempre se puede salir de la presentación. Si el foco estaba
  en una slide que se va, pasa al lienzo y no se pierde en una slide oculta. Cerrar la vista general
  devuelve el foco a donde estaba (ya lo hace).
  - Acepta (Playwright): con el foco en un enlace de la slide 2, avanzar a la 3 deja el foco en el
    lienzo y Tab llega al primer control de la 3, nunca a uno de la 2.
- **S4 — Semántica y un título por slide** (§18). Cada slide es un grupo con nombre para los lectores
  de pantalla («3 / 5»), y al cambiar de slide se anuncia su número y su título (el primer encabezado
  que tenga), sin repetir el anuncio al revelar pasos. Los pasos aún ocultos no se leen (ya ocurre:
  `visibility: hidden`). El documento conserva `lang` y `title` de `presentation.json`.
  - Acepta (Playwright, con el árbol de accesibilidad): la slide actual del showcase se expone como un
    grupo «3 / 5» y el aviso, tras avanzar, dice «3 / 5: …» con el título de `data`.
- **S5 — Lo que vigilan `validate` y `check`** (§14.1, §14.2, §16, §18; L2).
  - `validate`, regla `img-alt` (error): un `<img>` sin atributo `alt`. Con `alt=""` es decorativa y
    vale.
  - `validate`, regla `tabindex` (aviso): un `tabindex` mayor que 0, que desordena el recorrido con
    Tab.
  - `check`, regla `slide-title` (aviso): una slide que en su último paso no tiene ningún encabezado
    (`h1`–`h6`) visible o para lectores de pantalla.
  - Acepta (fixture): un caso por regla; el showcase y la plantilla no dan ninguno.
- **S6 — Animaciones que no bloquean** (§11.3, §18). Ya se cumple y aquí se prueba: nada espera a que
  termine una animación para poder navegar o leer, la navegación rápida salta al final y
  `prefers-reduced-motion` deja fundidos de 200 ms.
  - Acepta (Playwright): pulsar → diez veces seguidas en el showcase llega a la misma posición que
    pulsarlas despacio, sin animaciones en curso al terminar.

### Rendimiento

- **S7 — Carga** (§13; L3). Abierto por `file://`, la primera slide se ve, con sus fuentes, en menos
  de 1 s, tanto en el showcase como en un deck de prueba de 50 slides (el runtime monta todas las
  slides al empezar, así que el deck grande es el que avisa si eso deja de escalar).
- **S8 — Fluidez de las animaciones** (§11.3; L3). Mientras se reproducen las entradas, los pasos y
  las transiciones del showcase, ningún fotograma tarda más de 50 ms (los _long animation frames_ que
  Chromium mide).
- **S9 — Peso** (§13; L3). El código del runtime en el HTML final tiene un presupuesto (lo que mide
  hoy más un 20 %, anotado en el Log) y una prueba falla si lo pasa. El aviso de 25 MB de `build`
  sigue como está.
- **S10 — Cierre** (§16, §20, §22). `pnpm showcase:check` y `pnpm template:check` en verde y capturas
  de referencia sin cambios (o revisadas si el foco o la semántica las cambian). `docs/en/cli.md` y
  `docs/es/cli.md` con las reglas nuevas; especificación (§14.1, §14.2, §18 y §20 con reglas y
  umbrales); `templates/default/AGENTS.md` (texto alternativo y un encabezado por slide; sus pruebas
  siguen en verde) y un changeset.

Fuera de alcance: modo ponente accesible y formatos alternativos (después de la v0.1, §18); una
auditoría automática completa con `axe-core` (licencia MPL-2.0); contraste, que ya vigila `check`
(§14.2); medir en otros sistemas operativos (`cross-os-tests.md`).

## Tasks

- T1 — Foco: anillo visible por defecto, Tab solo en la slide que se ve, foco al lienzo al salir. (S2, S3) — implemented and functionally checked; commits `e4b01b2` + `d8a6f0e` (L6)
- T2 — Semántica: grupo con nombre por slide y aviso del cambio de slide. (S4) — implemented and functionally checked; commits `e4b01b2` + `d8a6f0e` (L6)
- T3 — Pruebas de teclado y de animaciones que no bloquean. (S1, S6) — implemented and functionally checked; commits `e4b01b2` + `d8a6f0e` (L6)
- T4 — Reglas de `validate` y `check`. (S5) — implemented and functionally checked; commits `e4b01b2` + `d8a6f0e`; legacy fixtures now have headings; original full-report assertions preserved
- T5 — Pruebas de rendimiento: carga, fluidez y peso, con sus umbrales. (S7, S8, S9) — implemented and functionally checked; commits `e4b01b2` + `d8a6f0e` (L5, L6)
- T6 — `docs/en` y `docs/es`, especificación, `AGENTS.md` de la plantilla y changeset. (S10) — implemented; changeset in `e4b01b2`, CLI/template in `cf18910`, remaining spec/state documentation in final integration slice

## Log

- Current 0.4.1 acceptance: a fresh independent review at `4436d6e` exercised real keyboard, focus escape/ring, AX semantics, reduced motion and file-load behavior through isolated Chromium/CDP; source/artifact checks found no release blocker. Parent separately passed all 1049 unit tests, 124 showcase browser tests, 54 reference tests and 10 Firefox accessibility tests. Static CLI rules and some performance/docs checks remain parent-observed, not independently rerun. This supplements the old missing verdict without retroactively approving historical native lineages; manual print-dialog/cross-OS reference coverage is not presumed. See `release-ready.md`, T2–T4.

- Final parent post-integration proof: 761/761 unit tests, 116/116 showcase browser tests, lint/types/build and showcase/template checks all passed. A11y construction is complete; feature closure remains blocked on the missing independent verdict for this old unit (rate_limit, no automatic retry) and due native review. A later fresh independent verification passed only the new Lab commit; it does not fill this earlier proof gap.

- Code commit `e4b01b2` contains the a11y/performance behavior and tests. The immediately following print seam commit must be reviewed in the same unit: the new status announcer next to the canvas otherwise adds a sixth blank print page. The PDF writer fixed this with print-only canvas-sibling hiding and tighter equivalent CSS; default runtime remains within the original size budget. Native assess of the first commit was high/reviewDue true (item 3); review remains pending behind the print lineage routing blocker. Independent final verifier ended on rate_limit with no verdict, not automatically retried.

- Parent integration: added headings to legacy resource/overflow fixtures rather than filtering out new diagnostics, preserving their original full-report assertions. Initial focused rerun failed because adjacent JSX roots were introduced; wrapping resources and placing the sr-only heading inside the existing box fixed syntax. Focused check-resources/check-overflow/template AGENTS: 20/20 passed. Specification §14.1/14.2/18/20 and template AGENTS updated. Shared CLI docs await PDF writer completion. Native verification pending.

- Execution resumed for «mira lo q tenemos hecho, por donde nos hemos quedado y todo y sigue hasta tener el MVP». Branch `feat/mvp-completion`. T1–T6 route: bounded accessibility worker, parallel with independent print worker; parent integrates shared spec/template docs and records commits. Status: in_progress. Forecast >400 authored lines; behavior-specific local slices, ask-on-risk publication strategy. Risk: item 3 (shared runtime and validation/check rules). Engram mirror pending (runtime incompatible).

- L1 — 2026-12-07 · «Sí, así» (el usuario aprueba, en la sesión de planificación, partir la fase 3 en
  cuatro features: `print-styles` y `a11y-performance` en paralelo → `pdf-export` → `cross-os-tests`).
  Encargo de esa sesión: preparar los documentos de feature de la fase 3 siguiendo ODD, y decidir con
  el usuario qué se mide, con qué umbral y qué vigilan `validate` y `check`. Los mínimos de
  accesibilidad (teclado, foco visible, semántica y un título por slide, texto alternativo, sin
  trampas de foco ni animaciones que bloqueen) vienen de §18, y medir carga, fluidez y peso, de esa
  planificación. Son propuesta de este documento, pendiente de la aprobación del usuario: el anillo de
  foco por defecto (S2); el foco al lienzo al salir de una slide (S3); el grupo «3 / 5» y el aviso del
  cambio de slide, sin palabras para no depender del idioma (S4); y no usar `axe-core`.
  - Sin decidir: las reglas de S5 y su gravedad (se deciden en L2), y los umbrales de S7, S8 y S9
    (se deciden en L3).
  - Medido hoy en `main` (`148b061`): el HTML del showcase pesa 149 KB (89 KB comprimido): 56 KB de
    código (runtime, slides, textos, iconos y una imagen de 13 KB), 17 KB de CSS y 76 KB de fuentes.
- L2 — 2026-12-07 · «Sí, así». Preguntado si acepta las tres reglas de S5 con sus gravedades (o
  todas como aviso), el usuario las acepta: `img-alt` en `validate` como error, `tabindex` en
  `validate` como aviso y `slide-title` en `check` como aviso.
- L3 — 2026-12-07 · «Sí, esos umbrales». Preguntado si los umbrales de rendimiento son pruebas que
  fallan (o solo se miden y anotan), el usuario acepta los propuestos: la primera slide en menos de
  1 s en el showcase y en un deck de 50 slides (S7), ningún fotograma de más de 50 ms durante las
  animaciones del showcase (S8) y el runtime con un presupuesto de lo que mide hoy más un 20 % (S9).
- L4 — 2026-12-07 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L1.
- L5 — S9 budget, measured before any change of this feature: the one-slide deck
  `examples/showcase/tests/fixtures/performance/runtime` built with the CLI of `62d7813` has a
  `<script type="module">` of **27,097 bytes** (10,420 gzip). Budget = +20 % = **32,516 bytes**
  (`RUNTIME_BUDGET` in `examples/showcase/tests/performance.spec.ts`). The working tree with the
  print runtime (print-styles) and nothing of this feature measured 31,741 bytes; with this feature,
  32,510 bytes: 6 bytes of headroom. The first version of this feature measured 32,741 and the test
  failed (observed); the runtime part was made smaller (one `makeAccessible` in
  `runtime/accessibility.ts`, announcer clipped with `clip-path`), never the threshold.
- L6 — Implementation and evidence (bounded worker, uncommitted).
  - Runtime: `runtime/accessibility.ts` (`makeAccessible`: slides as `role="group"` named
    `n / total`, a `role="status"` announcer next to the canvas, canvas `tabIndex = -1` without an
    outline), wired from `createDeck`; `deck.show` moves a focus inside the slide being left to the
    canvas and announces `n / total: <first h1–h6>` only when the slide changes. `build/styles.ts`:
    base-layer `[data-slidebreeze-canvas] :focus-visible { outline: 6px solid var(--color-text,
    currentColor); outline-offset: 6px; }`. No change to `player.ts`, `internal.ts` or `print.ts`.
  - Rules: `validate/accessibility.ts` (`img-alt` error, `tabindex` warning, skipped on elements
    with spread attributes); `check` `slide-title` warning at the last step (`page.ts hasTitle`,
    `rules.ts slideTitleIssue`), silent for a slide that shows its error box.
  - RED observed: `validate-accessibility.test.ts` 3 failing (img-alt, tabindex, --slide);
    `accessibility.test.tsx` 7 failing; `accessibility-styles.test.ts` 2 failing;
    `check-accessibility.test.ts` 2 failing, then 1 more for the error-box case; Playwright
    `accessibility.spec.ts` against the runtime of `62d7813` (scratch copy): S2, S3 (focus stayed
    on the hidden slide 2 link), S4 ×2 failing, S1/S6/overview passing (behavior that already
    existed, as S1 and S6 say); `performance.spec.ts` S9 failing at 32,741 bytes.
  - GREEN observed: all of the above pass; `accessibility.spec.ts` 10/10 and `performance.spec.ts`
    5/5 in Chromium (first slide 39 ms showcase, 38 ms 50-slide deck; no long animation frame;
    the long-frame recorder control catches a 120 ms frame; runtime 32,510 bytes). Showcase
    reference screenshots unchanged (`showcase.spec.ts` green).
- L7 — Parent hook needed: the new `slide-title` warning adds one issue for each heading-less slide
  in `test/check-resources.test.ts` and `test/check-overflow.test.ts` (5 tests fail). Verified fix
  in a scratch copy: their `of()` helpers (and `only.issues` in check-resources) filter out
  `issue.rule === "slide-title"`; then 13/13 pass. Also pending, parent-owned: `docs/en/cli.md`,
  `docs/es/cli.md`, spec §14.1, §14.2, §18, §20, template `AGENTS.md`.
