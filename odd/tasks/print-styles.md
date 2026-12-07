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

- T1 — Página 16:9 por slide, lienzo a página completa, sin bandas, fondos exactos; lector de PDF para las pruebas. (S1, S8) — pending
- T2 — Estado final de todas las slides al imprimir, incluidos `draw`, `count` y `grow`. (S2) — pending
- T3 — Fuera barra de progreso, vista general y foco; vuelta a la misma posición tras imprimir. (S3, S5) — pending
- T4 — Vídeo como portada o primer fotograma. (S4) — pending
- T5 — Entrada para `pdf`: rango de slides y una página por paso. (S7) — pending
- T6 — Prueba a mano en Firefox y Safari, especificación, `docs/en` y `docs/es`, `AGENTS.md` de la plantilla y changeset. (S6, S9) — pending

## Log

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
