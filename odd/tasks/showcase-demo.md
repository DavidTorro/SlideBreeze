# showcase-demo

Fase 1 · Motor completo · Orden: 5 de 5 (necesita las otras cuatro features de la fase 1).
**Cierra el hito de la fase 1: la demo de 5 slides.**

Las cinco slides de la demo de §23 en `examples/showcase/`, que enseñan el motor completo y sirven de
prueba visual del framework (§20). Sustituye a la slide de una sola pieza de la fase 0
(`slides/01-intro/`), que pasa a ser la portada.

No toca contratos: usa la API y el formato tal como los dejan las features anteriores. Si al hacer la
demo aparece algo que el motor no permite, se anota en el Log y se arregla en la feature que
corresponde (o en una nueva), no con un apaño en la demo.

## Specs

- **S1 — Cinco slides con la historia de §23**. Demo sugerida en la especificación: portada editorial
  con entrada animada · problema con composición asimétrica · datos con métricas y gráfico animados ·
  demostración con escena visual o diagrama · cierre con transición cuidada.
  - El tema de la demo es el propio SlideBreeze («slides que respiran»), en inglés y con
    `"lang": "en"`, como el showcase actual.
  - IDs y carpetas: `intro` (`01-intro`), `problem` (`02-problem`), `data` (`03-data`), `demo`
    (`04-demo`) y `closing` (`05-closing`), agrupadas en al menos dos secciones para que la vista
    general las muestre.
  - Cada slide tiene una composición distinta (§16, punto 4) y un único título (§18).
  - Acepta: las cinco slides se ven, en ese orden, en `dev` y en el HTML final.
- **S2 — Todo el texto en `text.yaml`** (AGENTS.md, §16 punto 5). Ningún texto suelto en `slide.tsx`;
  cada slide tiene sus `notes`. Las cifras de `count` están en el YAML escritas como deben verse.
  - Acepta (Vitest o script): ningún `slide.tsx` de la demo contiene texto literal fuera de clases y
    atributos técnicos.
- **S3 — Enseña todo el motor de la fase 1**. Cada pieza aparece al menos una vez, y el Log recoge en
  qué slide:
  - pasos con varios elementos en el mismo número; los ocho presets básicos; `stagger`; una animación
    a medida; `draw` en un `<svg>` con `stagger`; `count`; `grow` o `grow-x`;
  - las cuatro transiciones (`none`, `fade`, `slide`, `zoom`), una por cada cambio de slide, con la más
    cuidada en el cierre;
  - colores y fuentes del tema con clases de Tailwind, un `style.css` aislado, una pieza de
    `styles/global.css`, un icono de Lucide, una imagen y la barra de progreso.
  - Acepta: tabla de cobertura en el Log, comprobada contra el código de las slides.
- **S4 — Calidad visual** (§4, §17, §18). Composición pensada para 1920×1080, contraste suficiente,
  nada se sale de su caja ni del lienzo, animaciones sobrias.
  - Acepta: el mantenedor revisa las capturas de cada slide en cada paso y da el visto bueno (anotado
    en el Log). `check` no existe hasta la fase 2, así que la revisión es a mano.
  - Recursos: solo propios o con licencia compatible (§17, §19). Las fuentes que falten (otros pesos de
    Inter o Fraunces) se añaden a `assets/fonts/` con su licencia OFL.
- **S5 — Capturas de referencia** (§20). Playwright guarda una captura de cada slide en cada paso, en
  su estado final, y las compara en cada ejecución de `pnpm test:visual`.
  - Las capturas de referencia se guardan en el repositorio. Valen para el sistema en el que se
    generan; las de los tres sistemas operativos son de la fase 3.
  - Acepta: cambiar un color del tema hace fallar la comparación; deshacerlo la vuelve a pasar.
- **S6 — La demo entera funciona sin conexión** (§13, §18, §20).
  - Acepta (Playwright, HTML por `file://` con la red bloqueada): recorrer la demo de principio a fin
    con → y volver con ← pasa por cada slide y paso sin errores en la consola y sin peticiones de red.
  - Acepta: la vista general muestra las cinco slides agrupadas por sección.
  - Acepta: con movimiento reducido, la demo se recorre entera solo con fundidos.
  - Acepta: las capturas de `dev` y del HTML final coinciden en las cinco slides.
  - Acepta: el Log anota el peso del HTML final.
- **S7 — Cierre de la fase 1** (§22, §23). Definición de terminado de `AGENTS.md`: `pnpm lint`,
  `pnpm typecheck`, `pnpm test` y `pnpm test:visual` en verde.
  - Acepta: el mantenedor abre `output/showcase.html` con doble clic y recorre la demo (anotado en el
    Log).
  - Acepta: `AGENTS.md` («Current state») y la especificación (§23) dicen que la fase 1 está terminada
    y que la siguiente es la fase 2.

Fuera de alcance: `check` y `pnpm showcase:check` (fase 2), PDF de la demo (fase 3), galería pública
(fase 4).

## Tasks

- T1 — `presentation.json` de la demo: cinco slides, secciones, transiciones, tema y barra de progreso. (S1, S3) — 2499134
- T2 — Slide 1 `intro`: portada editorial con entrada animada (rehace la de la fase 0). (S1–S4) — dff42b2
- T3 — Slide 2 `problem`: composición asimétrica con pasos. (S1–S4) — baaeabd
- T4 — Slide 3 `data`: métricas con `count` y gráfico con `grow` y `draw`. (S1–S4) — d9a7589
- T5 — Slide 4 `demo`: diagrama o escena visual con `draw`, `stagger` y pasos. (S1–S4) — 6f9244d
- T6 — Slide 5 `closing`: cierre con la transición más cuidada y una animación a medida. (S1–S4) — 809eb65
- T7 — Pruebas: capturas de referencia por slide y paso, recorrido completo sin conexión, vista general, movimiento reducido y `dev` frente al HTML. (S5, S6) — 66e1e3f
- T8 — Revisión visual del mantenedor, tabla de cobertura, peso del HTML, `AGENTS.md` y §23 al día, y changeset. (S3, S4, S7) — commit «Close phase 1 with the five-slide demo»

## Log

- L1 — 2026-12-05 · «si» (el usuario aprueba, en la sesión de planificación, partir la fase 1 en cinco
  features en este orden: presentation-schema → steps-navigation + theme-styles → animations →
  showcase-demo). Encargo de esa sesión: preparar los documentos de feature de la fase 1 siguiendo ODD.
  La historia de cinco slides es la «demo sugerida» de §23. Son propuesta de este documento, pendiente
  de la aprobación del usuario: demo en inglés sobre el propio SlideBreeze, IDs y carpetas de S1, una
  transición distinta en cada cambio de slide y capturas de referencia guardadas en el repositorio.
- L2 — 2026-12-05 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L1.
- L3 — 2026-12-06 · Decisiones de implementación dentro del alcance (sesión de implementación, rama
  desde `main` en `154a6ed`):
  - Historia y textos: «Slides that _breathe_.» (portada) · «Great talks, _tired_ slides.» (tres
    dolores y «There has to be a lighter way.») · «Every move runs on _one clock_.» (12 presets,
    4 transiciones, 500 ms; barras de duraciones reales del motor y la curva
    `cubic-bezier(0.33, 1, 0.68, 1)` frente a la lineal) · «From a folder to _one file_.» (carpeta →
    `slidebreeze build` → `showcase.html` → portátil, proyector, email) · «Make your next talk
    _breathe_.» Todas las cifras son hechos del propio motor (§11), no datos inventados.
  - Secciones: Opening · Why · The engine (data y demo) · Closing. Transiciones: `none` hacia
    `problem` (corte seco para el problema), `slide` hacia `data`, `fade` (la de por defecto) hacia
    `demo` y `zoom` hacia `closing`.
  - Tema: se añaden `surface` (`#1D1D2C`, paneles) y `warm` (`#E8A86B`, segundo acento, el tono
    cálido de `hero.jpg`); las bandas no cambian porque `bg` es el mismo. En los títulos, la cursiva
    del YAML se pinta en el color de acento y sin cursiva (pieza `.display` de
    `styles/global.css`), así que no hace falta Fraunces en cursiva. Se añade `Inter-600.woff2` a
    `assets/fonts/` (copia del subconjunto `latin` que incluye el paquete, OFL) para las etiquetas;
    no se descarga nada.
  - Iconos que dependen de la posición (un icono por dolor, por archivo o por destino) se eligen en
    `slide.tsx` por índice; el texto sigue en `text.yaml`. Las alturas de las barras salen de los
    números del YAML (`ms`).
  - En la slide `demo`, cajas y conectores comparten un marco fijo de 1600×560 px, así que las
    flechas siempre caen en su sitio. Cada paso tiene su propio `<svg>` con `draw`, porque un
    elemento solo tiene un `step`. En `data`, los ejes de la curva van en un `<svg>` estático y solo
    las dos curvas se dibujan.
  - Pruebas: un Vitest (`packages/slidebreeze/test/showcase.test.ts`) comprueba el manifiesto
    (orden, carpetas, secciones, las cuatro transiciones una vez cada una y `zoom` al cierre,
    barra de progreso) y que ningún `slide.tsx` tenga texto literal (texto JSX, cadenas como hijos y
    `alt`/`title`/`aria-label`/`placeholder`/`label` escritos a mano), leyendo el código con
    `parseAst` de Vite. Las pruebas visuales que miraban «la» slide de la fase 0 apuntan ahora a
    `[data-slide="intro"]`, y la de «sin barra de progreso» usa el fixture de estilos.
  - Capturas de referencia: 13 (cada slide en cada paso), a 1280×720 para que pesen poco (1,4 MB en
    total), con el sufijo del sistema (`-darwin`). El umbral por píxel baja a 0,02 (el 0,2 por
    defecto dejaba pasar un acento de brillo parecido, `#5DA5CA`); con él, cambiar el acento hace
    fallar las 13 comparaciones y deshacerlo las vuelve a pasar (S5, comprobado a mano).
  - Recorrido completo (`tests/showcase.spec.ts`): desde `file://` con la red bloqueada, → pasa por
    las 13 posiciones, no pasa del final, y ← vuelve al principio; sin errores ni avisos en la consola
    y sin más petición que el documento. Vista general con las cuatro secciones. Con movimiento
    reducido, el recorrido entero solo anima `opacity` en 200 ms. `dev` y el HTML final coinciden en
    las cinco slides con todos sus pasos (`tests/dev-vs-html.spec.ts`).
  - Peso del HTML final (`output/showcase.html`): **207,4 KB** (212.372 bytes): fuentes 88 KB,
    imagen 64 KB, código 106 KB (runtime y slides), el resto CSS y marcado.
  - Cobertura del motor (S3), comprobada contra el código de las slides:

    | Pieza                                   | Dónde                                                                                                      |
    | --------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
    | Varios elementos en el mismo paso       | `problem` paso 3 (tercer dolor + frase final); `demo` pasos 1–3 (conector + caja)                          |
    | `fade`                                  | `problem` (etiqueta), `data` (etiquetas de las métricas), `closing` (pie)                                  |
    | `fade-up`                               | `intro` (título, subtítulo, puntos), `problem` (frase final), `demo` (carpeta)                             |
    | `fade-down`                             | `intro` (etiqueta), `data` y `demo` (etiqueta y título)                                                    |
    | `fade-left`                             | `problem` (dolores), `demo` (destinos)                                                                     |
    | `fade-right`                            | `problem` (título y entradilla), `demo` (archivos)                                                         |
    | `zoom`                                  | `demo` (caja del HTML), `closing` (brillo de fondo)                                                        |
    | `blur`                                  | `intro` (imagen)                                                                                           |
    | `pop`                                   | `demo` (caja del build), `closing` (etiquetas)                                                             |
    | `stagger`                               | `intro` (anidado), `data` (barras, curvas), `demo` (archivos, conectores, destinos), `closing` (etiquetas) |
    | Animación a medida                      | `closing` (título: `y`, `scale`, `blur`, 1.200 ms; subtítulo con `delay`)                                  |
    | `draw` en `<svg>` con `stagger`         | `data` (curva frente a lineal), `demo` (conectores de cada paso)                                           |
    | `count`                                 | `data` (`"12"`, `"4"`, `"500 ms"`)                                                                         |
    | `grow`                                  | `data` (barras de duraciones)                                                                              |
    | `none` · `slide` · `fade` · `zoom`      | hacia `problem` · `data` · `demo` · `closing`                                                              |
    | Colores y fuentes del tema con Tailwind | todas (`bg-bg`, `bg-surface`, `text-accent`, `text-warm`, `text-muted`, `font-heading`…)                   |
    | `style.css` aislado                     | `closing` (`.glow` con los colores del tema y `.chip`)                                                     |
    | `styles/global.css`                     | `.display` y `.eyebrow`, en las cinco slides                                                               |
    | Icono de Lucide                         | `intro` y `closing` (`Wind`), `problem` (tres), `demo` (nueve)                                             |
    | Imagen                                  | `intro` (`images/hero.jpg`)                                                                                |
    | Barra de progreso                       | `presentation.json` (`"progress": true`)                                                                   |

  - Especificación: §23 dice que la fase 1 está terminada y que la siguiente es la fase 2;
    `AGENTS.md` («Current state») igual. `docs/en` y `docs/es` siguen siendo índices de guías
    planificadas, así que no cambian.
- L4 — 2026-12-06 · «Sí, apruebo». El mantenedor revisa las 13 capturas finales y diez fotogramas a
  mitad de animación (entrada de la portada, las cuatro transiciones, `count`, `grow`, `draw`, la
  animación a medida y la vista general) y da el visto bueno visual (S4).
- L5 — 2026-12-06 · «Sí, funciona». El mantenedor abre `output/showcase.html` con doble clic y
  recorre la demo con → y ← (S7).
