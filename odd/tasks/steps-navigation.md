# steps-navigation

Fase 1 · Motor completo · Orden: 2 de 5, en paralelo con `theme-styles` (necesita
`presentation-schema`; la necesitan `animations` y `showcase-demo`).

Pasos dentro de una slide, controles para avanzar y retroceder, posición guardada en la dirección y
vista general por secciones. Parte de lo que deja `presentation-schema`: todas las slides montadas en
orden, una API para mostrar la slide `n` y la lista de secciones.

**Trampa ODD:** toca la API de diapositivas (`step`) y el formato de `presentation.json` (campo de la
barra de progreso, S7). Cualquier desviación se refleja en `docs/spec/SlideBreeze.md` (§7.2 y §10) en
el mismo cambio.

## Specs

- **S1 — Pasos** (§10.1). Decisión de la planificación del 2026-12-05 (punto 5): `step={n}` en
  `slide.tsx`; sin `step`, visible desde que entra la slide; el mismo número aparece a la vez.
  - Los pasos de una slide son sus números distintos ordenados: con `step={1}`, `step={3}` y
    `step={3}` hay dos pasos (1 y 3). Los huecos no cuentan.
  - `n` debe ser un entero mayor que 0; otro valor da error en `dev` con el archivo de la slide.
  - Un elemento oculto conserva su sitio: revelarlo no mueve nada de la slide.
  - Aquí revelar es instantáneo. El fundido por defecto y los presets llegan con `animations`, que se
    engancha a los eventos de S8.
  - Acepta (Vitest): una slide con pasos 1, 3, 3 y 5 tiene tres pasos; con `step={0}` o
    `step={1.5}` da error.
- **S2 — Siguiente y anterior** (§10.1).
  - «Siguiente» revela el próximo paso; sin pasos pendientes, pasa a la slide siguiente sin ningún paso
    revelado. En el último paso de la última slide no hace nada (no vuelve al principio).
  - «Anterior» oculta el último paso revelado; sin pasos revelados, vuelve a la slide anterior
    **completa** (todos sus pasos). En el principio de la primera slide no hace nada.
  - Acepta (Vitest, estado puro): recorrer la presentación entera hacia delante y hacia atrás pasa por
    cada slide y paso en el orden esperado, y volver atrás llega siempre a la slide completa.
- **S3 — Controles** (§10.2). Tabla de controles acordada por el usuario en la planificación.
  - Siguiente: →, AvPág, clic en la mitad derecha de la ventana, deslizar a la izquierda.
  - Anterior: ←, RePág, clic en la mitad izquierda, deslizar a la derecha.
  - F: entra y sale de pantalla completa; si el navegador lo impide, no pasa nada.
  - Espacio, Inicio y Fin no hacen nada (descartados en la planificación).
  - Las teclas con Ctrl, Cmd o Alt no se interceptan (el navegador conserva sus atajos), y ninguna
    tecla navega si el foco está en un campo de texto.
  - Un deslizamiento cuenta si es sobre todo horizontal y de al menos 50 px en pantalla.
  - Acepta (Playwright): cada control mueve la posición como se espera en el HTML final.
- **S4 — Clics que no navegan** (§10.2, §18). Los clics sobre elementos interactivos (enlaces, botones,
  vídeo, audio, campos de formulario, `summary`, contenido editable y sus hijos) no navegan, y tampoco
  el clic que termina una selección de texto.
  - Acepta (Playwright): un clic en un enlace o un `<video>` del fixture no cambia la posición.
- **S5 — Posición en la dirección** (§10.2). `#/3/2` = slide 3, paso 2.
  - La slide se cuenta desde 1 y el paso es cuántos pasos están revelados (0 = ninguno); `#/3` equivale
    a `#/3/0`.
  - La dirección se actualiza sin crear entradas en el historial del navegador, así que su botón
    «atrás» sale de la presentación en vez de deshacer pasos.
  - Al abrir o recargar con una dirección, la slide aparece en ese paso en su estado final, sin
    animación. Editar la dirección a mano lleva a la nueva posición.
  - Una posición que no existe se ajusta a la más cercana válida (`#/99` → última slide); una dirección
    que no se entiende abre el principio.
  - Acepta (Playwright): abierto por `file://`, recargar en `#/2/1` vuelve a la slide 2 con un paso
    revelado; `#/99/99` muestra la última slide completa.
- **S6 — Vista general** (§10.2, §18). H la abre y la cierra; Esc la cierra; un clic en una slide va a
  ella.
  - Muestra todas las slides en miniatura, completas y sin animar, en rejilla dentro del lienzo y
    agrupadas por sección con su nombre; las que no tienen sección van sin título. Marca la slide
    actual. Si no caben, la rejilla se desplaza en vertical.
  - Ir a una slide desde la vista general la abre al principio (paso 0). Cerrar con H o Esc vuelve a
    la posición de antes, sin cambios.
  - Teclado (§18): con la vista abierta, las flechas mueven la selección y Enter abre la slide
    seleccionada; la selección tiene un foco visible.
  - Acepta (Vitest): la agrupación por secciones de la vista coincide con la lista de secciones.
  - Acepta (Playwright): H abre la vista con tantas miniaturas como slides; un clic en la tercera abre
    la slide 3 en el paso 0; Esc cierra sin moverse; la selección por teclado funciona.
- **S7 — Barra de progreso opcional** (§10.2). Fina, en el borde inferior del lienzo, sin tapar el
  diseño; muestra cuánto se ha avanzado contando slides.
  - Se activa con `"progress": true` en `presentation.json` (campo nuevo, por defecto `false`); se
    añade al esquema de `presentation-schema`.
  - Acepta: sin el campo no hay barra en el DOM; con él, la barra crece al avanzar de slide.
- **S8 — Eventos para las animaciones** (§11.3). El runtime avisa de cada cambio: entrar en una slide
  (hacia delante, hacia atrás o por salto) y revelar u ocultar un paso, con la dirección del
  movimiento. Cada pulsación se aplica al momento: la navegación nunca hace cola.
  - Acepta (Vitest): navegar emite los eventos esperados, en orden, con su dirección.
- **S9 — Sin botones en pantalla** (§10.2). La navegación no añade ningún control visible sobre la slide,
  salvo la barra opcional de S7 y la vista general cuando se abre.

Fuera de alcance: cómo se anima la aparición de un paso y la transición entre slides (`animations`),
modo ponente con notas (después de la v0.1), PDF por pasos (fase 3).

## Tasks

- T1 — Estado puro de navegación: pasos por slide, siguiente, anterior, ir a (slide, paso), ajuste de posiciones inválidas; con pruebas. (S1, S2) — commit «Add the pure navigation state for steps and slides»
- T2 — Aplicar el estado al DOM: visibilidad de pasos sin mover nada, slide visible, eventos para las animaciones. (S1, S2, S8, S9) — commit «Reveal steps in the DOM and announce every navigation change»
- T3 — Teclado: flechas, AvPág/RePág, F; sin interceptar modificadores ni campos de texto. (S3) — commit «Navigate with the arrow keys, PageUp/PageDown and F for fullscreen»
- T4 — Clic por mitades y deslizamiento; ignorar elementos interactivos y selecciones de texto. (S3, S4) — commit «Navigate with clicks on either half and with swipes»
- T5 — Dirección `#/slide/paso`: lectura al abrir, escritura sin historial, cambios a mano, ajuste. (S5) — commit «Keep the position in the address as #/slide/step»
- T6 — Vista general: H/Esc, rejilla por secciones, miniaturas completas, clic, flechas y Enter, foco visible. (S6) — commit «Add the overview with thumbnails grouped by section»
- T7 — Barra de progreso y campo `progress` en el esquema y su JSON Schema. (S7) — commit «Add the optional progress bar and the progress field»
- T8 — Pruebas de Playwright sobre el HTML final del fixture de varias slides (ampliado con pasos, un enlace y un vídeo): controles, clics, deslizamiento, dirección por `file://` y vista general. (S3–S7) — commit «Test steps and navigation in the final HTML with Playwright»
- T9 — Especificación §10 (numeración de pasos, dirección, historial, vista general por teclado) y §7.2 (`progress`), y changeset. (S1–S7) — commit «Document steps and navigation in the spec»

## Log

- L1 — 2026-12-05 · «si» (el usuario aprueba, en la sesión de planificación, partir la fase 1 en cinco
  features en este orden: presentation-schema → steps-navigation + theme-styles → animations →
  showcase-demo). Encargo de esa sesión: preparar los documentos de feature de la fase 1 siguiendo ODD.
  Los controles, la regla de volver atrás y la dirección vienen de la planificación (punto 5). Son
  propuesta de este documento, pendiente de la aprobación del usuario: pasos como números distintos
  con huecos permitidos, paso de la dirección = pasos revelados, dirección sin historial, ajuste de
  posiciones inválidas, vista general que abre la slide en el paso 0 y se maneja con flechas y Enter,
  y la barra de progreso con `"progress": true`.
- L2 — 2026-12-05 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L1.
- L3 — 2026-12-05 · Decisiones de implementación dentro del alcance (T1–T8):
  - La API de `presentation-schema` (`createDeck`, `show`, `update`) no cambia. Encima van
    `runtime/navigation.ts` (estado puro), `steps.ts` (pasos en el DOM), `navigator.ts` (siguiente,
    anterior, ir a, eventos), `keyboard.ts`, `pointer.ts`, `address.ts`, `overview.ts`,
    `progress.ts` y `player.ts`. La entrada generada llama a `startPlayer(deck, { progress })` y la
    recarga en caliente pasa por `player.update(n, …)`, que vuelve a leer los pasos de esa slide.
  - Un paso oculto lleva `visibility: hidden` en su estilo en línea; revelarlo lo quita. Así un paso
    dentro de otro oculto sigue oculto.
  - Eventos para `animations` (S8): `navigator.on(listener)` recibe `{ type: "slide", slide, step,
    direction: "forward" | "backward" | "jump", from, container }` o `{ type: "step", slide, step,
    number, revealed, direction, elements }`. La posición inicial (también la de la dirección) se
    aplica sin evento, en su estado final.
  - Dirección: el paso 0 se escribe `#/3`. Al abrir con una posición se reescribe ya ajustada
    (`#/99/99` → `#/3/1`). Un cambio a algo que no es una posición (un ancla como `#details`) no
    mueve la presentación; solo al abrir se trata como «no se entiende» y abre el principio.
  - Teclado: «campo de texto» incluye todos los `input`, `select`, `textarea` y el contenido
    editable. Una tecla solo anula la acción del navegador si hizo algo (Enter y ↑/↓ solo actúan
    con la vista general abierta).
  - Clics: además de la lista de S4, no navegan `label`, `iframe`, `object`, `embed`,
    `[role=button]`, `[role=link]`, el botón central o derecho y los clics con Ctrl, Cmd, Alt o
    Mayús. El deslizamiento usa eventos táctiles pasivos; no cuenta si empieza en un elemento
    interactivo o con más de un dedo.
  - Vista general: cuatro columnas de miniaturas de 408 px (escala 0,2125) dentro del lienzo, que se
    construyen al abrirla (reflejan la recarga en caliente) y se quitan al cerrarla. Cada miniatura
    es un `<button>` con nombre accesible «n: primer título» y una copia `inert` de la slide con
    todos los pasos visibles, sin `autoplay`; conserva `data-slide` (para el CSS aislado por slide
    de `theme-styles`) pero no `data-slide-index`. La actual lleva `aria-current` y un anillo del
    color `accent`; la selección, un contorno del color `text`. Las flechas ↑/↓ van a la fila de
    arriba o de abajo, también entre grupos, manteniendo la columna si pueden.
  - Barra de progreso: 6 px en el borde inferior, color `accent` (o el del texto si no hay), ancho
    `(slide + 1) / slides` con `transform: scaleX`, `aria-hidden` y sin transición (la puede añadir
    `animations`).
  - T8 usa el fixture `three-slides` del paquete (ahora con pasos, un enlace, un vídeo sin fuente y
    `"progress": true`); el `globalSetup` de Playwright construye su HTML junto al del showcase. Las
    capturas descubrieron un fallo: las miniaturas heredaban la fuente y el centrado del botón; se
    arregló con `all: unset` en el botón.
  - Verificado solo en Chromium (Playwright); el deslizamiento se simula con eventos táctiles de
    CDP. No hay prueba de la vista general con tantas slides que haga falta desplazarse.
  - `docs/en` y `docs/es` aún no tienen guía de navegación (solo el índice), así que no cambian.
