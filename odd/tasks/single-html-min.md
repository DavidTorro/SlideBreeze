# single-html-min

Fase 0 · Prueba de concepto · Orden: 3 de 3 (necesita `jsx-runtime` y `canvas-scaling`).
**Cierra el hito de la fase 0: una slide real que se abre con doble clic.**

Build mínimo que convierte el fixture `examples/showcase/` (una slide) en un único archivo HTML
autocontenido. La versión completa (optimización de imágenes, recorte de fuentes, Tailwind, aviso
de tamaño) es de la fase 2.

**Trampa ODD:** toca la garantía de que el HTML final no usa internet. Cualquier excepción o cambio
se refleja en `docs/spec/SlideBreeze.md` en el mismo cambio.

## Specs

- **S1 — Un único archivo** (§13). Aprobado por el usuario el 2026-12-05 («Sí, así»). El build genera
  `output/<id>.html` y nada más es necesario para verlo.
  - Acepta: la carpeta `output/` contiene un solo `.html` para la presentación.
- **S2 — Todo incrustado** (§13, paso 6). Runtime JS, CSS, la imagen del fixture (como data URI) y al
  menos una fuente (como data URI en `@font-face`) van dentro del HTML.
  - Acepta: el HTML no contiene ninguna URL `http://`, `https://` ni rutas relativas a archivos externos.
- **S3 — Cero peticiones de red** (§13, §19). El archivo final funciona sin conexión.
  - Acepta (Playwright): abierto por `file://` con la red bloqueada, se renderiza correctamente y no
    se registra ninguna petición aparte del propio documento.
- **S4 — Igual que en `dev`** (§4, principio 5). Lo que se ve en el build es lo que se ve en `dev`.
  - Acepta (Playwright): la captura del HTML por `file://` coincide con la captura en `dev` al mismo
    tamaño de ventana, dentro de un umbral pequeño de diferencia.
- **S5 — En el HTML solo viaja el runtime** (§13). Ninguna dependencia de build acaba en el archivo.
  - Acepta: el HTML no contiene código de Vite, del lector de YAML ni de otras herramientas de build;
    el YAML llega ya convertido en datos.

Fuera de alcance: `slidebreeze build` como comando de la CLI (fase 2; aquí basta un script del
repo), optimización de imágenes, recorte de fuentes, Tailwind y aviso de 25 MB.

## Tasks

- T1 — Script mínimo de build para el fixture que escribe `output/<id>.html`. (S1) — commit «Build a presentation into one self-contained HTML file»
- T2 — Incrustar JS y CSS en el HTML. Decidir si se usa un plugin propio o uno existente con licencia MIT; anotar la decisión en el Log. (S2, S5) — commit «Build a presentation into one self-contained HTML file»
- T3 — Incrustar la imagen del fixture como data URI. (S2) — commit «Build a presentation into one self-contained HTML file»
- T4 — Incrustar una fuente como data URI en `@font-face`. (S2) — commit «Embed theme fonts as data URIs»
- T5 — Prueba en Playwright por `file://` con la red bloqueada y conteo de peticiones. (S3) — commit «Test the single HTML file offline and against dev»
- T6 — Comparación de capturas entre `dev` y el HTML final. (S4) — commit «Test the single HTML file offline and against dev»

## Log

- L1 — 2026-12-05 · «Sí, prepáralos» (preparar los documentos de feature de la fase 0 a partir de
  lo decidido en la sesión de planificación; ver especificación v0.2, §13 y §23).
- L2 — 2026-12-05 · Implementación de T1–T6 (encargo de la sesión de planificación: «Implementa la
  feature `odd/tasks/single-html-min.md` (fase 0 de SlideBreeze), tarea por tarea siguiendo ODD»).
  Decisiones tomadas dentro del alcance:
  - **T2: código propio, sin plugin externo.** El build llama a `vite.build()` con la entrada
    generada como único `input`, `write: false`, `assetsInlineLimit: () => true`, `cssCodeSplit: false`
    y `modulePreload: false`; luego `build/build-html.ts` toma el único fragmento de JS y el CSS de la
    salida y los mete en la misma plantilla que usa `dev` (`build/html.ts`), con `</script`, `<!--` y
    `</style` escapados. Si Vite produce un segundo fragmento o un recurso que no se ha incrustado, el
    build falla. Se descartó `vite-plugin-singlefile` (MIT): resuelve lo mismo pero añade una
    dependencia para unas 60 líneas y no controlaríamos el fallo ante archivos sueltos.
  - Script del repo: `node packages/slidebreeze/src/cli/build.ts [carpeta]`, y `pnpm build` en el
    showcase. Lo sustituirá `slidebreeze build` en la fase 2. Escribe `output/<id>.html` con el `id` de
    `presentation.json`, limitado a letras, cifras, `-` y `_` porque nombra el archivo.
  - La entrada generada solo lleva el código de HMR en `dev`; el build no lo incluye.
  - **T3:** la imagen llega como _data URI_ sin código extra: el YAML ya la convierte en import de
    asset y `assetsInlineLimit` obliga a incrustarla.
  - **T4: fuentes del tema.** `build/fonts.ts` busca en `assets/fonts/` archivos
    `<Familia>-<peso>[-italic].<ext>` (woff2, woff, ttf, otf) para cada nombre de `theme.fonts` y
    genera un `@font-face` por archivo (`font-display: block`), la variable `--font-<rol>` en el
    lienzo, la fuente `body` como fuente del lienzo y la clase `font-<rol>` (el mismo nombre que dará
    Tailwind en la fase 1). En `dev` el `src` es la URL del archivo; en el HTML final, el archivo en
    base64. Una fuente del tema sin archivos hace fallar `dev` y el build (nunca fuente del sistema,
    §12.1). Los nombres de familia se limitan a letras, cifras, espacios y `-` porque van dentro del CSS.
    Reflejado en la especificación, §12.1.
  - Fuentes del showcase: Inter 400 y Fraunces 600 en woff2 (licencia OFL 1.1, con su archivo de
    licencia al lado), copiadas de recursos que ya había en el equipo del mantenedor; nada se descargó.
  - **Garantía de «nada de internet» (trampa ODD):** el HTML contiene los nombres de espacio de nombres
    XML del runtime (`http://www.w3.org/2000/svg`, `…/1999/xhtml`, `…/1998/Math/MathML`). Son
    identificadores que el DOM necesita y nunca se descargan, así que se aceptan como única excepción a
    «ninguna URL `http(s)://`». Reflejado en la especificación, §13, junto con el formato del archivo
    final y cómo se comprueba.
  - **T5:** `examples/showcase/tests/offline.spec.ts`. Contexto sin conexión (`setOffline`) y una ruta
    que aborta todo salvo el propio documento; se registran todas las peticiones, `file://` incluidas.
    Resultado: solo el documento. Una prueba de control demuestra que el registro sí ve un archivo
    vecino (`<img src="missing.png">`). Otra revisa el texto del HTML: sin URLs (salvo los espacios de
    nombres), sin `src`/`href`/`url()` que no sean _data URI_, un solo `<script>`, imagen y fuente
    incrustadas, sin código de Vite/HMR, del lector de YAML ni de Node, y el YAML como datos (S5).
  - Hallazgo: `document.fonts.check()` devuelve `true` si no existe ninguna fuente con ese nombre, así
    que la prueba usa `document.fonts.load()` y exige que encuentre la fuente.
  - **T6:** `examples/showcase/tests/dev-vs-html.spec.ts` compara capturas de `dev` y del HTML por
    `file://` a 1920×1080, 1440×900 y 390×844, píxel a píxel dentro del propio navegador (sin
    dependencias nuevas). Umbral: como mucho un 0,1 % de píxeles con algún canal desviado más de 16.
    Resultado: 0 % (idénticas). Comprobado que falla si se quitan las fuentes del build (0,86 %).
  - `playwright.config.ts` tiene un `globalSetup` que construye `output/showcase.html` antes de las
    pruebas, así que `pnpm test:visual` siempre prueba un HTML recién hecho.
  - Verificado: `pnpm lint`, `pnpm typecheck`, 98 pruebas de Vitest y 12 de Playwright en verde. El
    HTML del showcase pesa 124 KB.
  - Pendiente fuera de alcance: guías de `docs/en` y `docs/es` (siguen siendo un índice que remite a la
    especificación), el HTML solo monta la primera slide (la navegación es de la fase 1) y la slide
    sigue sin estilos hasta Tailwind.
