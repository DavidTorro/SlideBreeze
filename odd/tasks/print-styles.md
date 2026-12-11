# print-styles

Fase 3 · PDF y pulido · Orden: 1 de 4, en paralelo con `a11y-performance` (la necesita
`pdf-export`).

Estilos y modo de impresión dentro del HTML final: con **Ctrl+P / Cmd+P** el navegador da un PDF
razonable sin herramientas, una slide por página 16:9 en su estado final (§15). Es también la base de
`slidebreeze pdf`, que imprime el mismo HTML con Chromium (`pdf-export.md`).

No es trampa ODD: no cambia `presentation.json`, `text.yaml` ni la API de slides, y no añade ninguna
petición de red. Sí cambia el runtime que viaja en el HTML y fija cómo se imprime, que se refleja en
§15 de la especificación en el mismo cambio.

**En paralelo con `a11y-performance`:** las dos tocan el runtime. Esta solo añade el modo de impresión
(un módulo nuevo en `src/runtime/` y su CSS); si `a11y-performance` toca los mismos archivos, la que se
fusione segunda resuelve el cruce.

## Specs

- **S1 — Una página por slide, 16:9 y sin bandas** (§9, §15). Al imprimir, cada slide va en su propia
  página, en el orden de `presentation.json`, y el lienzo llena la página entera: sin bandas, sin
  márgenes y sin cortar nada.
  - Página de 1920 × 1080 px de CSS (20 × 11,25 pulgadas, 508 × 285,75 mm): el lienzo entra 1:1, sin
    escalar (L2).
  - Los fondos y colores se imprimen tal como se ven (`print-color-adjust: exact`): el fondo de la
    slide es parte del diseño, no algo que el navegador deba quitar para ahorrar tinta.
  - Acepta (Playwright, sobre el HTML final del showcase): imprimir a PDF da 5 páginas, todas 16:9;
    cada página, pasada a imagen, coincide con la captura de esa slide en su estado final (S2).
- **S2 — Cada slide en su estado final** (§11.3, §15). Todos los pasos revelados y cada animación en
  su final, también `draw`, `count` y `grow`: la slide que está en pantalla, las que nunca se han
  visitado y las que tienen pasos. Nada se imprime a medias ni en el primer fotograma de su entrada.
  - Reutiliza el estado final que el runtime ya ofrece a la vista general (§11.3), sin animar.
  - Acepta (Playwright): la página de `data` muestra las cifras de `count` con su valor final, las
    barras de `grow` enteras y los trazos de `draw` completos, aunque se imprima desde `#/1/0` sin
    haber visitado `data`.
- **S3 — Solo el diseño** (§10.2, §15). No se imprimen la barra de progreso (`"progress": true`), la
  vista general (aunque esté abierta), el foco visible ni nada que el runtime ponga sobre el lienzo.
  - Acepta (Playwright): con la vista general abierta y la barra de progreso activa, el PDF tiene las
    mismas 5 páginas que sin ellas, sin miniaturas ni barra.
- **S4 — Vídeo como imagen** (§15). Un vídeo se imprime como su portada (`poster`) si la tiene y, si
  no, como su primer fotograma; nunca como un hueco en blanco ni con controles.
  - Acepta (fixture con dos vídeos, con y sin `poster`): en el PDF, la zona del primero muestra la
    portada y la del segundo, el primer fotograma.
- **S5 — Imprimir no mueve la presentación.** Al cerrar el diálogo de impresión (imprima o se
  cancele), la presentación sigue donde estaba: la misma slide y paso, la misma dirección, la vista
  general como estaba y sin repetir ninguna animación.
  - Acepta (Playwright): en `#/3/1`, imprimir y volver deja `#/3/1` con el paso 1 revelado y el 2
    oculto, sin animaciones en curso.
- **S6 — Óptimo en Chrome y Edge, razonable en el resto** (§15). Las pruebas automáticas usan Chromium.
  Firefox y Safari (que siguen las reglas de impresión de CSS de otra manera) se prueban a mano una
  vez y el resultado se anota en el Log; si algo no se puede igualar allí, se documenta, sin trucos
  propios de cada navegador.
- **S7 — La entrada para `pdf`.** El modo de impresión también se puede pedir desde fuera, para que
  `slidebreeze pdf` lo use sin repetir lógica: con un rango de slides y con una página por paso (cada
  paso de cada slide, de 0 al último, en su estado final). Ctrl+P siempre imprime todas las slides en
  su estado final. Esta entrada es interna: no se anuncia a quien hace presentaciones.
  - Acepta (Playwright): pedir las slides 2 a 3 con una página por paso da las páginas de `problem` y
    `data` de §10.1 (sus pasos, de 0 al último), en orden.
- **S8 — Sin coste para quien no imprime** (§13, §19). El modo de impresión vive en `src/runtime/`, sin
  dependencias nuevas; el HTML sigue sin hacer ninguna petición de red (la prueba de reproducción sin
  red sigue en verde) y lo que crece el HTML del showcase se anota en el Log.
- **S9 — Cierre** (§20, §22). `pnpm showcase:check` y `pnpm template:check` en verde y capturas de
  referencia sin cambios. Especificación (§15 con el tamaño de página, los fondos y la vuelta tras
  imprimir), `docs/en/getting-started.md` y `docs/es/getting-started.md` (en «Share it»: imprimir
  con Ctrl+P), `templates/default/AGENTS.md` (Ctrl+P existe) y un changeset.

Fuera de alcance: el comando `slidebreeze pdf` y sus opciones `--steps`, `--notes`, `--slides` y
`--raster` (`pdf-export.md`); las notas del ponente en papel (`--notes`); otros formatos de lienzo
(después de la v0.1).

## Tasks

- T1 — Página 16:9 por slide, lienzo a página completa, sin bandas, fondos exactos; lector de PDF para las pruebas. (S1, S8) — done (L4; `pdfjs-dist` not installed, see L4); commits `7f662fa`, `329620e` (later a11y print seam `d8a6f0e`)
- T2 — Estado final de todas las slides al imprimir, incluidos `draw`, `count` y `grow`. (S2) — done (L4); commits `7f662fa`, `329620e` (later a11y print seam `d8a6f0e`)
- T3 — Fuera barra de progreso, vista general y foco; vuelta a la misma posición tras imprimir. (S3, S5) — done (L4); commits `7f662fa`, `329620e` (later a11y print seam `d8a6f0e`)
- T4 — Vídeo como portada o primer fotograma. (S4) — done (L4; Ctrl+P limit on playing videos noted there); commits `7f662fa`, `329620e` (later a11y print seam `d8a6f0e`)
- T5 — Entrada para `pdf`: rango de slides y una página por paso. (S7) — done (contract in L4); commits `7f662fa`, `329620e` (later a11y print seam `d8a6f0e`)
- T6 — Prueba a mano en Firefox y Safari, especificación, `docs/en` y `docs/es`, `AGENTS.md` de la plantilla y changeset. (S6, S9) — blocked: documentation and template integration implemented (`cf18910`); Firefox/Safari manual check not run, waits on human/manual browser evidence.

## Log

- Print source/test slice is `7f662fa` + focus regression correction `329620e`; independent print recheck passed 10/10 at 5 workers in each of two runs. Overlay seam `d8a6f0e` belongs to the a11y unit. Spec/template/PDF integration is now implemented and full root preservation passed. Native `review-4dc7916e8802410d` remains reviewing with zero reviewer runs because review-resilience routing is missing; no approval/acknowledgement exists. S6 manual browsers remain unverified.

- Independent verification of `7f662fa` (scratch archive) found no functional print blocker, but S3 focus assertion was flaky: emulating print media hides/blurs overview controls. Correction batch: retain CSS assertions, refocus after emulated media, then assert focus preservation after an actual `page.pdf()`. Committed HTML measured 154 160 B (base 149 244 B, +4 916 B / 3.3%), superseding L4 size after internal slide-list support. Verifier: 707 unit tests passed; print/navigation/offline/showcase/animations 62/62; one full visual run had flaky S3, next 94/94 (fonts skipped due scratch port config). Safari/Firefox manual gap remains; template integration is now in worktree for subsequent commit.

- Parent integration: specification §15 updated for exact page size/colors/print lifecycle; manual Firefox/Safari evidence remains pending. Print was implemented first (the planned first parallel dispatch was not actually concurrent); a11y and PDF were then dispatched together on disjoint surfaces. This routing deviation is recorded rather than claimed as parallel execution. Native assess with Risk item 3 reported high/unassessable because intended untracked files need declaration; no authority created or consent inferred.

- Execution resumed for «mira lo q tenemos hecho, por donde nos hemos quedado y todo y sigue hasta tener el MVP». Branch `feat/mvp-completion`. T1–T6 route: bounded print worker, parallel with independent accessibility worker; parent integrates shared spec/template docs and records commits. Status: in_progress. Forecast >400 authored lines; behavior-specific local slices, ask-on-risk publication strategy. Engram mirror pending (runtime incompatible). Manual Safari/Firefox evidence must remain pending if unavailable.

- L1 — 2026-12-07 · «Sí, así» (el usuario aprueba, en la sesión de planificación, partir la fase 3 en
  cuatro features: `print-styles` y `a11y-performance` en paralelo → `pdf-export` → `cross-os-tests`).
  Encargo de esa sesión: preparar los documentos de feature de la fase 3 siguiendo ODD. Que Ctrl+P dé
  una slide por página 16:9 en su estado final (también `draw`, `count` y `grow`), sin bandas, sin
  controles, barra de progreso ni vista general, y el vídeo como imagen viene de esa planificación y
  de §15. Son propuesta de este documento, pendiente de la aprobación del usuario: imprimir los
  fondos tal como se ven (S1); no mover la presentación al imprimir (S5); Firefox y Safari probados a mano (S6); la entrada interna para `pdf`
  (S7); y `pdfjs-dist` (Apache-2.0) como dependencia de desarrollo para leer los PDF en las pruebas
  (páginas, tamaño, texto, enlaces y fuentes), compartida con `pdf-export` (T1).
  - Riesgo a comprobar en T1: si al imprimir a PDF desde Playwright Chromium avisa a la página
    (`beforeprint` o el cambio de `matchMedia("print")`). Si no avisa, `pdf` pide el modo de impresión
    por la entrada de S7 antes de imprimir, y Ctrl+P sigue usando el aviso del navegador.
- L2 — 2026-12-07 · «1920 × 1080 px». Preguntado entre una página de 13,333 × 7,5 pulgadas (el 16:9
  de PowerPoint, con el lienzo escalado) y una de 1920 × 1080 px, el usuario elige la segunda: el
  lienzo entra en la página 1:1, sin escalar (S1). `pdf-export` usa el mismo tamaño.
- L3 — 2026-12-07 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L1.
- L4 — 2026-12-07 · Print worker implementation (T1–T5, docs part of T6), uncommitted on
  `feat/mvp-completion` from `62d7813`.
  - Design: `src/runtime/print.ts`. Pages are still copies of the slides built with the overview's
    `finalState()` after `animations.finish()`, steps set with `collectSteps`/`applySteps`, in a
    `[data-slidebreeze-print]` layer inside the canvas (so canvas-scoped and slide-scoped CSS still
    apply). The real slides, navigator, address and overview are never touched (S5). The runtime adds
    one `<style data-slidebreeze-print-style>`: `@page { size: 1920px 1080px; margin: 0; }`,
    `print-color-adjust: exact`, and `@media print` rules with `!important` that beat the inline
    fixed/scale/overflow styles of the stage and canvas and hide everything else on the canvas
    (overview, progress bar). Without the layer (a browser that prints without `beforeprint`) the
    slides themselves print one per page with every step revealed. `startPlayer` binds it
    (`player.print`).
  - L1 risk resolved: Playwright Chromium `page.pdf()` fires `beforeprint` (and the
    `matchMedia("print")` change) before laying out the pages, and `afterprint` after; DOM changes made
    in `beforeprint` are printed. Ctrl+P and `page.pdf()` therefore use the same path.
  - Internal contract for `pdf-export` (S7): `window.__slidebreezePrint` (constant `PRINT_BRIDGE` and
    types `PrintBridge`, `PrintOptions`, `PrintPage` from `slidebreeze/internal`).
    `enter({ from?, to?, steps? })` → `Promise<{ slide, id, step }[]>`: slides counted from 1, both
    ends included (defaults 1 and last); `steps: true` gives one page per step, 0 to the last, else
    one page per slide with every step. It lays out the pages at once, replacing earlier ones, and
    resolves when fonts, images and video stills are ready. A range outside the deck rejects with
    `RangeError("There is no slide range <from>-<to>: the presentation has slides 1 to <n>.")` and
    changes nothing. Pages stay until `exit()`; the browser's `beforeprint`/`afterprint` leave them
    alone. Ctrl+P (not entered from outside) always prints every slide in its final state. Print
    with `page.pdf({ preferCSSPageSize: true })`: 1440 × 810 pt pages.
  - Video (S4): poster → `<img>` with the poster; else the first frame drawn to a PNG data URL, read
    at once when the video is at 0 with data, or from a silent copy (`loadeddata`, 5 s limit). Controls,
    autoplay and loop dropped; layout attributes and computed `object-fit` kept. Limit: with Ctrl+P on
    a video that is already playing, the print may show its current frame, because the first frame
    arrives after the browser lays out the pages; `enter()` waits for it.
  - Not covered: a `<canvas>` drawn by script prints blank (the copies have no bitmap), as in the
    overview thumbnails.
  - RED: `pnpm exec vitest run packages/slidebreeze/test/print.test.ts` failed (`print.ts` missing).
    GREEN: 14/14 unit tests; `pnpm exec playwright test tests/print.spec.ts` (showcase config) 10/10:
    5 pages of 1440 × 810 pt; every printed page within 0.1 % of pixels of its slide on screen in its
    final state, never visited; `data` from `#/1/0` with count, grow and draw at their end; printing
    during the opening entrance prints it finished; with the overview open and the progress bar on the
    PDF is byte-identical (dates removed) and the overview stays open and focused; `#/3/1` after
    printing with step 1 shown, step 2 hidden and no animation; slides 2–3 per step = 7 pages matching
    `#/2/0`…`#/3/2`; poster blue and first frame red on a playing clip
    (`examples/showcase/tests/fixtures/print/`); no request offline while printing.
  - Rasterized PDF (S1 "pasada a imagen"): `pdfjs-dist` is approved but not installed, so the
    automated comparison uses the printed page elements in print media. Manual check once with
    poppler `pdftoppm` (not a project dependency) on `page.pdf()` without `printBackground`: 5 pages,
    1440 × 810 pt, 0.33–0.67 % pixels differ from the screen captures (fuzz 3 %), backgrounds printed.
  - S8: the showcase HTML grows from 149 244 to 153 887 bytes (+4 643 B, +3.1 %); the template's from
    398.2 KB to 402.7 KB. No new dependency. Differential against `62d7813`: `build`, `validate` and
    `check` of the showcase and the template give the same exit codes, stderr and stdout except the
    size line; `check` still "No problems found". Full showcase Playwright suite 96/96 (reference
    screenshots unchanged).
  - S6 pending: Firefox and Safari not tested by hand in this session. Pending for the parent: spec §15
    (page size, backgrounds, return after printing) and `templates/default/AGENTS.md` (Ctrl+P exists).
