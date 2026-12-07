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

- T1 — Foco: anillo visible por defecto, Tab solo en la slide que se ve, foco al lienzo al salir. (S2, S3) — pending
- T2 — Semántica: grupo con nombre por slide y aviso del cambio de slide. (S4) — pending
- T3 — Pruebas de teclado y de animaciones que no bloquean. (S1, S6) — pending
- T4 — Reglas de `validate` y `check`. (S5) — pending
- T5 — Pruebas de rendimiento: carga, fluidez y peso, con sus umbrales. (S7, S8, S9) — pending
- T6 — `docs/en` y `docs/es`, especificación, `AGENTS.md` de la plantilla y changeset. (S10) — pending

## Log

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
