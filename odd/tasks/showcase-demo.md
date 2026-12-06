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
- T2 — Slide 1 `intro`: portada editorial con entrada animada (rehace la de la fase 0). (S1–S4) — pending
- T3 — Slide 2 `problem`: composición asimétrica con pasos. (S1–S4) — pending
- T4 — Slide 3 `data`: métricas con `count` y gráfico con `grow` y `draw`. (S1–S4) — pending
- T5 — Slide 4 `demo`: diagrama o escena visual con `draw`, `stagger` y pasos. (S1–S4) — pending
- T6 — Slide 5 `closing`: cierre con la transición más cuidada y una animación a medida. (S1–S4) — pending
- T7 — Pruebas: capturas de referencia por slide y paso, recorrido completo sin conexión, vista general, movimiento reducido y `dev` frente al HTML. (S5, S6) — pending
- T8 — Revisión visual del mantenedor, tabla de cobertura, peso del HTML, `AGENTS.md` y §23 al día, y changeset. (S3, S4, S7) — pending

## Log

- L1 — 2026-12-05 · «si» (el usuario aprueba, en la sesión de planificación, partir la fase 1 en cinco
  features en este orden: presentation-schema → steps-navigation + theme-styles → animations →
  showcase-demo). Encargo de esa sesión: preparar los documentos de feature de la fase 1 siguiendo ODD.
  La historia de cinco slides es la «demo sugerida» de §23. Son propuesta de este documento, pendiente
  de la aprobación del usuario: demo en inglés sobre el propio SlideBreeze, IDs y carpetas de S1, una
  transición distinta en cada cambio de slide y capturas de referencia guardadas en el repositorio.
- L2 — 2026-12-05 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L1.
