# animations

Fase 1 · Motor completo · Orden: 4 de 5 (necesita `steps-navigation` y `theme-styles`; la necesita
`showcase-demo`).

El sistema de animación de §11: catálogo con nombre, `stagger`, animaciones a medida con la Web
Animations API (WAAPI), los especiales para datos `draw`, `count` y `grow`, transiciones entre slides
y el comportamiento automático: duraciones sobrias, la navegación rápida salta al final, movimiento
reducido y estado final al volver atrás. Se engancha a los eventos de navegación que deja
`steps-navigation` (su S8).

**Trampa ODD:** toca la API de diapositivas (`animate`, `stagger` y los nombres de los presets). Cada
nombre, opción o regla nueva se refleja en `docs/spec/SlideBreeze.md` (§11) en el mismo cambio.

## Specs

- **S1 — Catálogo básico** (§11.1). Decisión de la planificación del 2026-12-05 (punto 6): `animate`
  dice **cómo** y `step` dice **cuándo**. Presets: `fade`, `fade-up`, `fade-down`, `fade-left`,
  `fade-right`, `zoom`, `blur` y `pop`.
  - Sin `step`, el elemento se anima al entrar la slide; con `step`, al revelar su paso.
  - Un paso sin `animate` aparece con `fade` (el fundido suave por defecto de la planificación),
    sustituyendo a la aparición instantánea de `steps-navigation`.
  - Un nombre que no existe es un error en `dev` con el archivo de la slide y una sugerencia
    («Did you mean `fade-up`?»).
  - Antes de animarse, el elemento está en su estado inicial: nunca se ve un instante en su estado final
    antes de empezar (sin parpadeo).
  - Acepta (Playwright): a mitad de cada preset, el elemento tiene un estado intermedio; al acabar,
    exactamente el del diseño. Ningún preset anima otra cosa que `transform`, `opacity` o `filter`.
- **S2 — `stagger`** (§11.1). `stagger={ms}` en un elemento retrasa a sus hijos directos que aparecen a
  la vez (al entrar la slide o en el mismo paso): el primero sin retraso, el segundo `ms` después, y
  así en el orden del documento.
  - Si el padre también tiene `animate`, esa animación se aplica a cada hijo en vez de al padre, que
    queda visible: `<ul animate="fade-up" stagger={80}>` hace entrar los `<li>` uno tras otro.
  - Un hijo con su propio `animate` conserva el suyo.
  - Acepta (Vitest y Playwright): tres hijos con `stagger={80}` empiezan a los 0, 80 y 160 ms.
- **S3 — Animaciones a medida** (§11.1, nivel 3).
  `animate={{ from: { opacity: 0, rotate: -8, scale: 1.2 }, duration: 800 }}`.
  - Claves de `from`: `opacity`, `x`, `y` (px), `scale`, `rotate` (grados) y `blur` (px). Todas se
    traducen a `transform`, `opacity` o `filter`. Opciones: `duration`, `delay` (ms) y `easing`.
  - Una clave que no está en la lista (p. ej. `width`) es un error de tipos en el editor y en `dev`,
    porque solo se animan propiedades baratas (§11.3).
  - Acepta (Vitest): el objeto de §11.1 produce los fotogramas WAAPI esperados.
- **S4 — `draw`** (§11.2). Dibuja trazos SVG del principio al final. En un trazo (`path`, `line`,
  `polyline`, `polygon`, `circle`, `ellipse`, `rect`) lo dibuja a él; en un `<svg>`, a todos sus trazos,
  uno tras otro si lleva `stagger`.
  - **Única excepción a §11.3:** anima `stroke-dashoffset`, que no es `transform`, `opacity` ni
    `filter`. Se documenta así en la especificación. Al terminar se restaura el trazo original.
  - Acepta (Playwright): a mitad de la animación el trazo está a medio dibujar y al final es idéntico
    al del diseño (captura).
- **S5 — `count`** (§11.2). El número vive en el `text.yaml` escrito tal como debe verse (`"+12.500"`,
  `"4,8"`, `"98 %"`) y sube desde 0 hasta su valor.
  - Se separan prefijo, número y sufijo, y el número se interpreta con los separadores del `lang` de
    `presentation.json` (en `es`, `12.500` es doce mil quinientos; en `en`, `12.5` es doce y medio). Los
    valores intermedios conservan prefijo, sufijo, decimales y separadores.
  - Cifras de ancho fijo y ancho final reservado desde el principio: nada se mueve mientras cuenta.
  - Dura más que el resto (1.200 ms por defecto), porque en 500 ms no da tiempo a leer la cuenta.
  - Si el valor no se entiende, se muestra sin animar y `dev` avisa en la consola; el aviso de
    `validate` es de la fase 2.
  - Acepta (Vitest): tabla de casos en `es` y `en`: `"+12.500"`, `"4,8"`, `"98 %"`, `"1,234.5"`,
    `"-3"`, `"abc"` (no se entiende), con su valor y su texto a mitad de cuenta (`"+6.250"`).
  - Acepta (Playwright): el ancho del elemento no cambia durante la cuenta.
- **S6 — `grow`** (§11.2). Barras que crecen desde su base: `grow` crece en vertical desde abajo y
  `grow-x`, en horizontal desde la izquierda (nombre nuevo en el catálogo).
  - Se hace con `transform: scale`, así que la barra no debería contener texto; se documenta.
  - Acepta (Playwright): a mitad de `grow` la base de la barra está en su sitio y la altura visible es
    menor que la final.
- **S7 — Transiciones entre slides** (§11.1, nivel 2). `none`, `fade` (por defecto), `slide` y `zoom`,
  con valor global y por slide (los valida `presentation-schema`).
  - Se usa la transición de la slide a la que se llega. `slide` se invierte al ir hacia atrás.
  - Al abrir la presentación o recargar con una dirección no hay transición.
  - Durante la transición conviven la slide que sale y la que entra; solo se animan `transform` y
    `opacity`.
  - Acepta (Playwright): cada transición se ve a mitad de camino (captura) y termina con una sola slide
    visible.
- **S8 — Comportamiento automático** (§11.3).
  - Sobrias por defecto: unos 500 ms y una sola curva de aceleración común a todo el framework.
  - **La navegación rápida salta al final:** al pulsar mientras algo se anima, todo lo que está en curso
    termina al instante en su estado final y empieza lo nuevo. Nunca se acumulan.
  - Al volver atrás no se anima nada de la slide: aparece completa en su estado final. La transición
    entre slides sí se ve. Ocultar un paso es instantáneo.
  - Al salir de una slide se cancelan sus animaciones y se deja lista para animarse otra vez si se
    vuelve a entrar hacia delante (§20).
  - Un «estado final» sin animaciones (todos los pasos visibles) queda disponible en el runtime para
    las miniaturas de la vista general y, más adelante, `check` y el PDF.
  - Acepta (Playwright): pulsar → diez veces seguidas deja la posición correcta, sin animaciones en
    curso al cabo de un momento y sin elementos a medio animar; tras recorrer la presentación,
    `document.getAnimations()` vuelve a estar vacío.
- **S9 — Movimiento reducido** (§11.3, §18). Con `prefers-reduced-motion: reduce`, todo (presets, a
  medida, especiales y transiciones) pasa a un fundido breve de unos 200 ms solo con `opacity`; `draw`,
  `count` y `grow` se ven directamente en su estado final, con ese fundido.
  - Acepta (Playwright con movimiento reducido): ninguna animación usa `transform` ni `filter` y los
    números de `count` aparecen ya con su valor final.

Fuera de alcance: «morph» entre slides (después de la v0.1), PDF y `check` en estado final (fases 2 y
3; aquí solo se deja el estado final disponible), avisos de `validate` (fase 2).

## Tasks

- T1 — Motor sobre WAAPI: curva y duración comunes, terminar al navegar, limpieza al salir de la slide, estado final. (S8) — 0ae8d80
- T2 — Catálogo básico, error por nombre desconocido, entrada con la slide o con el paso, `fade` por defecto en los pasos, sin parpadeo. (S1) — cec34ba
- T3 — `stagger`, incluido `animate` del padre aplicado a los hijos. (S2) — c9a8f2a
- T4 — Animaciones a medida: tipos, traducción a fotogramas y errores. (S3) — f670d5f
- T5 — `draw` en trazos y en `<svg>`, con `stagger`. (S4) — a9a25d6
- T6 — `count`: lectura y formato por idioma, ancho reservado, aviso si no se entiende. (S5) — c4427ab
- T7 — `grow` y `grow-x`. (S6) — 3383fdc
- T8 — Transiciones entre slides en ambos sentidos. (S7) — c995e4a
- T9 — Movimiento reducido y estado final al volver atrás o abrir con dirección. (S8, S9) — 408e30a
- T10 — Pruebas de Playwright: estados intermedios y finales, navegación rápida, limpieza y movimiento reducido. (S1–S9) — b2fcc18
- T11 — Especificación §11 (reglas de `stagger`, claves a medida, excepción de `draw`, `grow-x`, duración de `count`, transiciones) y changeset. (S1–S9) — commit «Document animations in the spec»

## Log

- L1 — 2026-12-05 · «si» (el usuario aprueba, en la sesión de planificación, partir la fase 1 en cinco
  features en este orden: presentation-schema → steps-navigation + theme-styles → animations →
  showcase-demo). Encargo de esa sesión: preparar los documentos de feature de la fase 1 siguiendo ODD.
  El catálogo, los tres niveles y el comportamiento automático vienen de la planificación (punto 6).
  Son propuesta de este documento, pendiente de la aprobación del usuario: `stagger` con el `animate`
  del padre aplicado a los hijos, las claves `x`, `y` y `blur` y las opciones `delay` y `easing` de las
  animaciones a medida, `draw` como excepción documentada a «solo `transform`, `opacity` y `filter`»,
  1.200 ms para `count`, el preset nuevo `grow-x`, la transición de la slide de llegada y el fundido de
  200 ms con movimiento reducido.
- L2 — 2026-12-05 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L1.
- L3 — 2026-12-06 · Decisiones de implementación dentro del alcance (sesión de implementación):
  - El motor usa `fill: "backwards"` y nunca deja estilos: el primer fotograma de cada preset va en
    `offset: 0` y el final es implícito (los estilos del propio diseño). Terminar o cancelar deja el
    elemento igual que el diseño, así que «estado final» = DOM sin animaciones.
  - Curva común `cubic-bezier(0.33, 1, 0.68, 1)` (ease-out cúbica) y 500 ms; una quíntica más
    brusca dejaba casi todo el movimiento en el primer cuarto (revisado en las capturas de T10).
    `pop` hace su rebote con fotogramas (escala 0,6 → 1,06 → 1) para no añadir una segunda curva.
  - Recorridos: los `fade-*` se desplazan 48 px del lienzo; `fade-left` se mueve hacia la izquierda
    (entra desde la derecha) y `fade-right` al revés. `zoom` parte de escala 0,9 y `blur` de 16 px.
  - Un elemento sin `step` dentro de un paso se anima al revelarse ese paso (antes no se ve).
  - `stagger`: el retraso de un hijo se suma a lo que contiene, así que un `stagger` anidado continúa
    la secuencia del de fuera. Los hijos que no se animan no cuentan. Un elemento con `animate` y
    `stagger` pero sin hijos elemento se anima él mismo. Un `stagger` que no es un número de 0 o más
    es un error en lugar de la slide, como `step`.
  - Animaciones a medida: el objeto viaja en el DOM como JSON en `data-animate` (las copias de la
    slide lo conservan). La transformación se compone en el orden `translate`, `scale`, `rotate`. Su
    `delay` se suma al retraso de `stagger`. Una opción desconocida, un `from` sin números o una
    `easing` que el navegador no entiende también son errores en lugar de la slide.
  - `draw` también vale en un `<g>` o cualquier elemento que contenga trazos SVG, no solo en `<svg>`.
    Usa `pathLength` si el trazo lo declara; un trazo que el navegador no puede medir se queda sin
    animar. Dura lo mismo que el resto (500 ms).
  - `count`: los separadores salen de `Intl.NumberFormat(lang)`. Los grupos deben ser de tres cifras,
    así que en `es` `"12.5"` y `"1,234.5"` no se entienden; un `-` o `−` justo delante del número lo
    hace negativo y se conserva como prefijo. Las cifras de ancho fijo (`tabular-nums`) se aplican al
    preparar la slide, así que el estado final ya las tiene. La cuenta se dibuja sobre una copia
    invisible del texto final (un `inline-grid`), alineada al final, y al terminar vuelve el texto
    original. El reloj es una animación WAAPI sin fotogramas, así que la navegación rápida y la
    limpieza la tratan como a las demás. Solo `dev` avisa en la consola (`dev: true` en el reproductor).
  - `grow` y `grow-x` fijan el pivote (`transform-origin`) en sus fotogramas sin animarlo: abajo en
    el centro para `grow` y a la izquierda en el centro para `grow-x`. No llevan fundido.
  - Transiciones: duran 500 ms como el resto. `fade` es un fundido cruzado (la que sale se apaga
    mientras entra la otra); `slide` desplaza el ancho entero del lienzo; `zoom` entra desde escala
    0,92 y sale hacia 1,08. La slide que entra se dibuja encima (`z-index` mientras dura) y la que sale
    queda `inert` y conserva su último fotograma hasta ocultarse, para no reaparecer un instante. En
    un salto (vista general o dirección editada), `slide` va hacia delante si la slide de destino está
    después. El reproductor recibe la transición de cada slide ya resuelta (`transitions`).
  - Movimiento reducido: cada elemento hace un fundido de 200 ms solo con `opacity` y conserva sus
    retrasos (`stagger` y `delay`); `draw`, `count` y `grow` aparecen ya en su estado final con ese
    fundido, y cualquier transición salvo `none` pasa a un fundido cruzado de 200 ms.
  - Abrir la presentación **sin** posición en la dirección reproduce la entrada de la primera slide
    (sin transición); con posición (`#/3/2`, también al recargar) aparece en su estado final, como dice
    §10.2. Un salto al paso 0 (clic en la vista general) reproduce la entrada de la slide; un salto a un
    paso mayor la muestra en su estado final. En ambos casos hay transición.
  - Pruebas de Playwright sobre un fixture propio (`packages/slidebreeze/test/fixtures/animations`,
    cuatro slides) abierto desde `file://`. Para ver «a mitad» se pausa cada animación con
    `currentTime`; como la curva frena al final, las capturas se toman al 30 % del tiempo. El estado
    final de referencia es el de la misma slide abierta con su dirección (sin animar).
  - Especificación: §11 reescrita con todas las reglas anteriores; §10.2 aclara que abrir sin
    dirección reproduce la entrada; §7.2 enlaza `lang` con §11.2; §26 recoge `grow-x`, `stagger` en
    los hijos y la excepción de `draw`. `docs/en` y `docs/es` siguen siendo índices de guías
    planificadas (como en las features anteriores), así que no cambian.
- L4 — 2026-12-06 · «Sí, que anime la primera slide». El usuario confirma que abrir la presentación
  sin dirección reproduce la entrada de la primera slide (L3, §11.3).
