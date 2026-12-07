# full-build

Fase 2 · Herramientas para la IA · Orden: 2 de 5, en paralelo con `validate` y `check` (necesita
`cli-core`; la necesita `create-slidebreeze`).

El build completo de §13 detrás de `slidebreeze build`: imágenes optimizadas, fuentes descargadas y
recortadas a los idiomas usados, recursos remotos descargados e incrustados (o el build falla), aviso
de tamaño con desglose y aviso de vídeo largo. Completa lo que dejaron pendiente las fases 0 y 1: el
build mínimo de `single-html-min`, la descarga y el recorte de fuentes (`theme-styles`, S8) y los
`@import` remotos en CSS (`theme-styles`, L8 y L9).

**Trampa ODD:** toca la garantía de que el HTML final no usa internet, y amplía `text.yaml` (las rutas
de vídeo, S6). Todo se refleja en `docs/spec/SlideBreeze.md` (§8.3, §12.1, §13, §19 y §26) en el mismo
cambio.

**En paralelo con `validate` y `check`:** las tres parten de `main` con `cli-core` fusionada.
`full-build` toca `build/` y el plugin de Vite; `validate` y `check` registran comandos nuevos en
`cli/`. La que se fusione después resuelve los conflictos y vuelve a pasar todas las pruebas.

## Specs

- **S1 — Imágenes optimizadas** (§13, paso 4). Cada imagen que llega al HTML final (rutas de
  `text.yaml`, imágenes importadas en `slide.tsx` y `url()` de los CSS) se reduce para que siga
  nítida en una pantalla 4K: como mucho 3840 px en su lado mayor, el doble del lienzo. Se pasa a WebP
  (con transparencia si la tiene) solo si así pesa menos; SVG y GIF animados se quedan como están.
  - El resultado se guarda en `.slidebreeze/cache/`, así que construir otra vez sin cambios no vuelve
    a procesar nada.
  - `dev` sirve las imágenes originales, para ir rápido.
  - Acepta (Vitest): una PNG de 6000×4000 llega como WebP de 3840×2560; una JPG de 800 px conserva su
    tamaño; una PNG con transparencia la conserva; un SVG llega igual.
  - Dependencia nueva: `sharp` (Apache-2.0), ya prevista en §21. Solo al construir.
- **S2 — Fuentes descargadas de Google Fonts** (§12.1). Una fuente del tema sin archivos en
  `assets/fonts/` se descarga una vez de Google Fonts y se guarda en el proyecto con el nombre de
  §12.1 (`<Familia>-<peso>[-italic].woff2`) y su licencia al lado (`OFL-<Familia>.txt`). Se bajan los
  mismos pesos que trae Inter (400, 600, 700 y cursiva 400) en todos los subconjuntos que ofrezca
  Google Fonts, cada uno con su `unicode-range`.
  - Lo hacen `dev` y `build`, para que `dev` se vea igual que el HTML final.
  - Sin conexión, o si la fuente no existe en Google Fonts, el error dice qué archivo añadir a mano,
    como hoy (§12.1).
  - Acepta (Vitest, con un servidor local que imita Google Fonts; las pruebas no salen a internet): el
    tema con `"heading": "Fraunces"` deja sus archivos y su licencia en `assets/fonts/` y el segundo
    build no descarga nada; una familia inexistente da el error de §12.1. La descarga real se prueba a
    mano y se anota en el Log.
- **S3 — Fuentes recortadas a los idiomas usados** (§13, paso 5). El build mira todos los caracteres
  de los `text.yaml` (notas incluidas, porque las imprimirá el PDF de la fase 3) y del `lang` de la
  presentación, y solo incrusta los subconjuntos de cada fuente que hacen falta (`latin`,
  `latin-ext`, `cyrillic`…). Las cifras y la puntuación de `count` (§11.2) siempre van.
  - Una fuente de `assets/fonts/` en un solo archivo, sin subconjuntos, se recorta a esos mismos
    rangos.
  - Acepta (Vitest): una presentación solo en inglés no lleva el subconjunto `latin-ext` de Inter; una
    con «Łódź» sí. Un archivo propio recortado sigue pintando todos los caracteres del deck.
  - Acepta: el Log anota el peso del HTML del showcase antes y después.
  - Dependencia nueva: un recortador de fuentes con licencia compatible con MIT (por ejemplo,
    `subset-font`); la elección y su licencia se anotan en el Log.
- **S4 — Nada de internet** (§13, §19). Decisión del usuario del 2026-12-06 sobre los enlaces (L2).
  - Un recurso remoto que el navegador cargaría solo (imagen en `text.yaml` o en `slide.tsx`, `url()`
    en un CSS) se descarga al construir y se incrusta. Si no se puede descargar, el build falla con el
    archivo, la clave o la línea, y la dirección.
  - Lo descargado se trata como no confiable (§19): solo se aceptan imágenes y fuentes que lo son de
    verdad (se mira el contenido, no solo la extensión), con un tamaño máximo, y nunca se ejecuta. Se
    guarda en `.slidebreeze/cache/`, así que el siguiente build funciona sin conexión.
  - Un `@import` de CSS remoto (por ejemplo, de Google Fonts) es un error que explica qué hacer:
    poner la fuente en `theme.fonts` o copiar el archivo al proyecto.
  - Los enlaces `<a href="https://…">` se permiten: no descargan nada hasta que alguien hace clic.
    Hacer clic en un enlace abre el enlace y no pasa de slide.
  - Al terminar, el build revisa el HTML: si queda alguna dirección `http://` o `https://` que no sea
    un enlace, un espacio de nombres XML o el comentario de licencia de Tailwind, falla y dice dónde
    está.
  - Acepta (Vitest, con un servidor local): una imagen remota en `text.yaml` acaba incrustada; con el
    servidor apagado, el build falla nombrando archivo y clave; un HTML que se descarga con nombre de
    `.png` se rechaza; un `@import` remoto da su error.
  - Acepta (Playwright): un deck con una imagen remota y un enlace, abierto por `file://` con la red
    bloqueada, no hace ninguna petición; el clic en el enlace no cambia de slide.
- **S5 — Aviso de tamaño** (§13). A partir de 25 MB, el build avisa con un desglose de lo que más pesa
  (código, CSS, cada fuente, cada imagen y cada vídeo, de mayor a menor, con su archivo). No bloquea:
  el código de salida sigue siendo 0.
  - Acepta (Vitest): un deck con una imagen de ruido de 30 MB avisa y nombra esa imagen primero; el
    showcase no avisa.
- **S6 — Vídeo** (§8.3, §13). En `text.yaml`, un valor relativo que acaba en `.mp4` o `.webm` es una
  ruta de vídeo, igual que las de imagen (§8.3): se resuelve desde la carpeta de la slide, `dev` da
  error si no existe y el build lo incrusta. También se incrusta un vídeo importado en `slide.tsx`.
  - Aviso si un vídeo dura más de 30 s (leído de su cabecera) o, si no se puede leer, si pesa más de
    5 MB: recomienda clips cortos en bucle (§13). No bloquea.
  - Acepta (Vitest): un clip de 5 s se incrusta sin aviso; uno de 60 s avisa con su archivo.
  - Reproducir el vídeo solo cuando su slide está a la vista no entra aquí.
- **S7 — Mismo aspecto y cierre** (§13, §20, §22).
  - Acepta (Playwright): las pruebas del showcase siguen en verde, sin peticiones de red. Si la imagen
    en WebP cambia algún píxel, la comparación de `dev` con el HTML final lo tolera solo en la imagen
    y las capturas de referencia nuevas se revisan a mano (anotado en el Log).
  - `docs/en/cli.md` y `docs/es/cli.md` explican qué hace `build`, sus avisos y sus errores.
    Especificación (§8.3, §12.1, §13, §19 y §26) y un changeset.

Fuera de alcance: los avisos de `validate` sobre enlaces externos y recursos remotos (los da
`validate`), reproducir el vídeo solo en su slide, el PDF (fase 3).

## Tasks

- T1 — Imágenes: reducir a 3840 px, WebP si pesa menos, caché en `.slidebreeze/cache/`. (S1) — ea1d937
- T2 — Descarga de fuentes de Google Fonts en `dev` y `build`, con licencia; pruebas con servidor local. (S2) — 646fe0f
- T3 — Recorte de fuentes a los subconjuntos de los caracteres usados; peso del showcase antes y después. (S3) — 0e2bc75
- T4 — Recursos remotos: descargar, comprobar e incrustar, o fallar; error por `@import` remoto. (S4) — 10d842c
- T5 — Revisión final del HTML: ninguna dirección salvo enlaces y excepciones; clic en enlace sin cambio de slide. (S4) — 5acc6f1
- T6 — Aviso de 25 MB con desglose. (S5) — 0814539
- T7 — Rutas de vídeo en `text.yaml`, incrustación y aviso de vídeo largo. (S6) — 3453377, e36a7c1
- T8 — Pruebas del showcase, `docs/en` y `docs/es`, especificación y changeset. (S7) — pending

## Log

- L1 — 2026-12-06 · «empezamos con la fase 2» y «Sí, así» (el usuario aprueba, en la sesión de
  planificación, partir la fase 2 en cinco features en este orden: cli-core → full-build + validate +
  check → create-slidebreeze). Encargo de esa sesión: preparar los documentos de feature de la
  fase 2 siguiendo ODD. Que `full-build` traiga imágenes en WebP nítidas en 4K, fuentes recortadas,
  recursos remotos incrustados o fallo, el aviso de 25 MB y el de vídeo largo viene de §13 y de esa
  planificación.
- L2 — 2026-12-06 · Decisión abierta entre §13 y §15, preguntada antes de escribir este documento:
  enlaces externos → «Permitirlos (Recomendado)». Los `<a href>` a webs externas se permiten porque no
  son peticiones automáticas; todo lo que el navegador descarga solo sigue prohibido, y `validate`
  avisa de cada enlace externo sin contarlo como error. Son propuesta de este documento, pendiente de
  la aprobación del usuario: 3840 px en el lado mayor y WebP solo si pesa menos (S1); `dev` con las
  imágenes originales (S1); los pesos 400, 600, 700 y cursiva 400 al descargar, también desde `dev`
  (S2); recortar por subconjuntos según los caracteres de los `text.yaml`, notas incluidas (S3); la
  caché de lo descargado en `.slidebreeze/cache/` y el error por `@import` remoto (S4); que el clic en
  un enlace no cambie de slide (S4); las rutas `.mp4` y `.webm` en `text.yaml` y los umbrales de 30 s
  o 5 MB del aviso de vídeo (S6).
- L3 — 2026-12-06 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L2.
- L4 — 2026-12-06 · T1, decisiones de implementación. `sharp` (Apache-2.0) solo al construir; su
  binario de libvips llega como paquete aparte con licencia LGPL-3.0, enlazado de forma dinámica, y
  nunca acaba en el HTML. El formato se mira en el contenido, no en la extensión (el `hero.jpg` del
  fixture `deck` es un GIF de 1×1 y ahora llega como WebP). Las fuentes sin pérdida (PNG, GIF fijo)
  pasan a WebP sin pérdida; las fotos (JPEG, WebP, AVIF), a WebP con calidad 85. Se queda el
  original si pesa menos; si hay que reducirla, compite con el mismo formato codificado otra vez. La
  orientación EXIF se aplica al codificar. La caché (`.slidebreeze/cache/images/<sha256>.<ext>`)
  usa como clave el contenido y la receta (3840 px, calidad), así que cambiar la receta no reutiliza
  resultados viejos. Las imágenes de `url()` en `style.css` y en `styles/global.css` las incrusta
  SlideBreeze al construir (las de `global.css` parten de `styles/`), con la misma optimización; un
  `import` con consulta (`?url`, `?raw`) se deja a Vite.
- L5 — 2026-12-06 · T2, decisiones de implementación. Cada archivo descargado lleva el subconjunto
  en el nombre: `<Familia>-<peso>[-italic].<subconjunto>.woff2` (`Fraunces-600.latin-ext.woff2`),
  una ampliación del nombre de §12.1 que también vale para archivos propios. El `unicode-range` de un
  archivo con subconjunto se lee del propio archivo (su mapa de caracteres), así que sirve para
  cualquier subconjunto, también los numerados de las fuentes CJK, sin tabla ni archivo aparte.
  Para leerlo, `harfbuzzjs` (MIT) y `fontverter` (BSD-3-Clause, desempaqueta WOFF2), que llegan
  también con el recortador de T3; las herramientas WebAssembly dan resultados erróneos si dos
  llamadas se solapan, así que van de una en una. Se pide cada estilo por separado (400, 600, 700 y
  cursiva 400) y se salta el que la familia no tiene; si no llega ninguno, la familia no existe. La
  licencia sale del repositorio `google/fonts` (`ofl/`, `apache/` o `ufl/`) y se guarda como
  `OFL-<Familia>.txt` (o `Apache-…`, `UFL-…`); sin licencia no se escribe nada. Las descargas no son
  de fiar (§19): solo se aceptan archivos que empiezan como una fuente, de 10 MB como mucho. Las
  pruebas apuntan las direcciones a un servidor local con `SLIDEBREEZE_GOOGLE_FONTS_CSS` y
  `SLIDEBREEZE_GOOGLE_FONTS_LICENSES` (variables internas, sin documentar). Prueba real a mano: un
  proyecto con `"heading": "Playfair Display"` descargó 17 archivos (400, 600, 700 y cursiva 400 en
  `latin`, `latin-ext`, `cyrillic` y `vietnamese`) y `OFL-PlayfairDisplay.txt`; el segundo build no
  descargó nada.
- L6 — 2026-12-06 · T3, decisiones de implementación. Recortador: `subset-font` (BSD-3-Clause),
  que usa HarfBuzz en WebAssembly (`harfbuzzjs`, MIT) y `fontverter` (BSD-3-Clause) para WOFF2;
  solo al construir. Caracteres del deck: todos los valores de texto de cada `text.yaml` (notas
  incluidas), los nombres de sección (los pinta la vista general) y lo que escribe `count`: cifras,
  `.,+-−%`, los espacios con los que algunos idiomas agrupan miles, y los separadores y el signo
  menos del `lang` de la presentación (`Intl.NumberFormat`). Ese es el papel del `lang`. Un archivo
  con `unicode-range` (subconjunto) entra si el deck usa alguno de sus caracteres. Un archivo sin
  subconjuntos se recorta, en WOFF2, a los subconjuntos de Google Fonts que el deck toca, enteros
  (`latin`, `latin-ext`, `vietnamese`, `cyrillic`, `cyrillic-ext`, `greek`, `greek-ext`), más
  cualquier otro carácter suelto que use (una flecha, CJK…); el resultado se guarda en
  `.slidebreeze/cache/fonts/`. `dev` sirve los archivos sin recortar. Peso del HTML del showcase:
  207,5 KB (212 503 bytes) antes de esta feature, en `c7502af`; 157,7 KB con las imágenes de T1 (la
  foto de portada pasa de JPEG de 48 KB a WebP de 10 KB); 145,3 KB (148 823 bytes) con el recorte.
  Las fuentes del showcase ya eran solo `latin`: el recorte le quita poco. La comparación de `dev`
  con el HTML final sigue en verde con la foto en WebP, sin tocar la tolerancia.
- L7 — 2026-12-07 · T4, decisiones de implementación. Un valor de `text.yaml` es imagen remota si
  es una dirección `http(s)://` cuya ruta acaba en una extensión de imagen (`…/foto.jpg?w=800`
  vale); las demás direcciones del YAML son texto o destinos de enlace y no se descargan (de ellas
  avisa `validate`). En `slide.tsx` se descargan los atributos `src` y `poster` escritos con una
  dirección (`src="https://…"` o `src={"https://…"}`); en CSS, cualquier `url(https://…)`, que puede
  ser imagen o fuente. El contenido decide qué es: imágenes que `sharp` reconoce (y que se optimizan
  como las del proyecto) o archivos que empiezan como una fuente; lo demás se rechaza. Como mucho
  25 MB por archivo y 30 s por descarga; nunca se ejecuta nada. La caché
  (`.slidebreeze/cache/remote/<sha256 de la dirección>`) guarda solo lo que pasó la comprobación.
  Los errores dicen archivo, línea y columna, la clave (en el YAML), la dirección y el motivo. `dev`
  deja las direcciones remotas como están. El `@import` remoto es error en `style.css` y en
  `styles/global.css`, también en `dev`, con la pista de `theme.fonts`.
- L8 — 2026-12-07 · T5, decisiones de implementación. La revisión final (`html-check.ts`) corre
  antes de escribir el archivo: con una dirección prohibida no se escribe nada. Se permiten los
  destinos de enlace (`href` en el código compilado o en HTML), los nombres de espacio de nombres
  XML, los comentarios de licencia (`/*! … */`, el de Tailwind) y las direcciones escritas dentro de
  los textos de `text.yaml`: son texto para leer o destino de un enlace, nunca una carga (si el
  código las usa como imagen sin extensión, eso no se ve sin navegador; lo vigilan `validate` y
  `check`). El error dice dónde está escrita la dirección en el proyecto (`archivo:línea:columna`,
  buscando en el código y los estilos de las slides y en `styles/global.css`) o, si no la encuentra,
  el trozo del HTML que la rodea. El clic en un enlace ya no pasaba de slide (`pointer.ts` ignora
  los clics en `a[href]` desde la fase 1); la prueba de Playwright `tests/remote.spec.ts` lo
  comprueba junto con la imagen remota incrustada y cero peticiones con la red bloqueada. El build
  de esa prueba corre de forma asíncrona, porque el servidor local de la imagen vive en el mismo
  proceso.
- L9 — 2026-12-07 · T6, decisiones de implementación. 25 MB son 25 × 1024 × 1024 bytes, el mismo
  límite que el de cada descarga. Cada _data URI_ que hace el build se apunta con su archivo (o la
  dirección de la que vino) y su clase (`image`, `font`, luego `video`); el desglose lee las del HTML
  y cuenta el código y el CSS sin ellas. Un archivo incrustado dos veces cuenta dos veces, porque
  pesa dos veces. Se listan las 10 partes que más pesan, de mayor a menor, y cuántas más quedan,
  con una pista (imágenes más pequeñas, clips cortos en bucle). `buildHtml` devuelve los avisos en
  `warnings` y los pasa a `log.warn`; el comando los escribe en stderr como
  `slidebreeze: warning: …` y sale con 0.
- L10 — 2026-12-07 · T7, decisiones de implementación. La duración se lee de la cabecera sin
  dependencias nuevas: en MP4, la caja `moov/mvhd` (escala de tiempo y duración, versiones 0 y 1);
  en WebM, `Segment/Info` (`Duration` × `TimecodeScale`). Se comprobó con clips reales hechos con
  ffmpeg, que quedan como fixtures pequeños (`test/fixtures/videos/`, 64×36 px, de 3 a 41 KB), así
  que las pruebas no necesitan ffmpeg. El vídeo entra tal cual, sin recodificar; el aviso de vídeo
  largo se da una vez por archivo, nombrándolo, y el vídeo cuenta en el desglose de los 25 MB. Un
  valor de `text.yaml` que acaba en `.mp4` o `.webm` con un archivo que no existe da «Video not
  found» con su clave, igual que una imagen. Los vídeos remotos no se descargan (no están en S4): una
  dirección de vídeo en `text.yaml` (`https://…/clip.mp4`) es un error con su clave que pide guardar
  un clip corto en la carpeta de la slide, y en el código la para la revisión final del HTML.
- L11 — 2026-12-07 · T8, cierre. Las 86 pruebas de Playwright del showcase pasan (las 85 de antes
  más `tests/remote.spec.ts`); la comparación de `dev` con el HTML final pasa con la foto en WebP
  sin tocar la tolerancia ni enmascarar la imagen, así que no hubo capturas de referencia nuevas que
  revisar. La única prueba que cambió fue la de `offline.spec.ts` que esperaba la foto en JPEG.
  `docs/en/cli.md` y `docs/es/cli.md` explican lo que hace `build`, sus avisos y sus errores;
  especificación en §8.3, §12.1, §13, §19 y §26; changeset `minor`. `AGENTS.md` (estado de la
  fase 2) no se toca aquí, para no chocar con `validate` y `check`: se actualiza al fusionar.
