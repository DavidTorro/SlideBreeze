# presentation-schema

Fase 1 · Motor completo · Orden: 1 de 5 (la necesitan `steps-navigation`, `theme-styles`,
`animations` y `showcase-demo`).

`presentation.json` validado con Zod y publicado como JSON Schema, y una presentación con varias
slides y secciones montadas por el runtime en el orden del manifiesto. Sustituye a la lectura manual
de la fase 0 (`build/manifest.ts`: `readManifest`, `readStageTheme`).

**Trampa ODD:** define el formato de `presentation.json`. Cualquier campo nuevo, valor por defecto o
regla que no esté en la especificación se refleja en `docs/spec/SlideBreeze.md` (§7.2) en el mismo
cambio.

## Specs

- **S1 — Esquema con Zod** (§7.2, §21). Decisión de la planificación del 2026-12-05 (punto 11: Zod para
  el esquema, los errores de `validate` y el JSON Schema). El esquema vive en `src/schema/` y describe
  todos los campos de §7.2: `$schema`, `id`, `title`, `lang`, `theme` (`colors`, `fonts`, `letterbox`),
  `transition` y `slides` (`id`, `dir`, `section`, `transition`).
  - Obligatorios: `id`, `title` y `slides` (al menos una). Opcionales: `lang` (por defecto `"en"`),
    `theme` y `transition` (por defecto `"fade"`).
  - `id` de la presentación y de cada slide: letras, cifras, `-` y `_` (el de la presentación nombra
    el archivo final, §13; el de la slide lo usarán `check --slide` y el aislamiento de `style.css`).
  - `lang`: etiqueta de idioma válida (comprobada con `Intl.getCanonicalLocales`).
  - `transition` (global y por slide): `none`, `fade`, `slide` o `zoom` (§11.1). Aquí solo se valida;
    el comportamiento es de `animations`.
  - Se conservan las reglas que ya aplica la fase 0: claves de `theme.colors` con nombres simples,
    `theme.colors.bg` hexadecimal si no hay `theme.letterbox` (§9) y nombres de familia de
    `theme.fonts` con letras, cifras, espacios y `-` (§12.1).
  - Una clave desconocida es un error (atrapa erratas como `"transtion"`), salvo `$schema`.
  - Acepta (Vitest): el `presentation.json` de §7.2 y el del showcase son válidos; hay un caso de
    prueba que falla por cada regla anterior.
- **S2 — Errores claros** (§14.1, §20). Cada error dice el archivo, la ruta del campo y qué hacer.
  - Acepta: `slides[1].dir` vacío da un mensaje del tipo
    «presentation.json: `slides[1].dir` must be a folder path like "slides/02-data"».
  - Acepta: una clave desconocida parecida a una válida sugiere la buena («Did you mean
    `transition`?»).
  - Acepta: en `dev` el error se ve en el overlay de Vite y el build termina con error. Los mensajes
    van en inglés, como el resto del código; `validate` (fase 2) reutilizará la misma función.
- **S3 — Comprobaciones del proyecto** (§7.1, §7.3, §19). Lo que el esquema no puede saber solo.
  - Acepta: IDs de slide repetidos → error que nombra el ID y las dos posiciones.
  - Acepta: dos slides con la misma carpeta → error.
  - Acepta: una carpeta fuera del proyecto (`../otra`, ruta absoluta) → error (§19).
  - Acepta: una carpeta que no existe o sin `slide.tsx` o sin `text.yaml` → error que dice qué falta.
- **S4 — JSON Schema para el editor** (§7.2). Se genera desde el esquema de Zod (sin herramienta
  aparte si Zod lo permite) y se publica en el paquete como `schema/presentation.schema.json`, la ruta
  que usa `$schema` en §7.2.
  - Acepta: una prueba regenera el JSON Schema y falla si el archivo guardado no coincide.
  - Acepta: el `presentation.json` del showcase lleva `$schema` y el editor autocompleta sus campos
    (revisión manual, anotada en el Log).
- **S5 — Varias slides en orden** (§7.1, §7.3). El orden lo decide `presentation.json`, no el nombre
  de las carpetas.
  - Acepta: el runtime monta todas las slides al arrancar, cada una en su contenedor con su ID y
    posición (p. ej. `data-slide="datos"`), en el orden del manifiesto; solo la primera es visible.
    Cambiar de slide (el control con teclado, clic y dirección) es de `steps-navigation`; esta feature
    deja una API mínima en `runtime/` para mostrar la slide `n`, con sus pruebas.
  - Acepta: reordenar dos entradas de `slides` cambia el orden sin tocar las carpetas.
  - Acepta: en `dev`, guardar el `text.yaml` o el `slide.tsx` de cualquier slide la actualiza sin
    recargar la página; cambiar `presentation.json` recarga la página.
  - Acepta: un texto ausente en una slide muestra el error en esa slide y las demás siguen montadas.
  - Acepta: los tipos de `text.yaml` (§8.3) se generan para todas las slides y el HTML único las
    incluye todas (prueba de build con un fixture de tres slides).
- **S6 — Secciones** (§7.2). `section` agrupa slides para la vista general (que construye
  `steps-navigation`).
  - Cada slide indica su sección por su nombre; las slides consecutivas con el mismo nombre forman
    un grupo, y una slide sin `section` no pertenece a ninguno. Así reordenar no cambia la sección
    de las demás (§7.3).
  - Acepta: repetir una sección que no es consecutiva (A, B, A) → error que nombra la sección.
  - Acepta: el runtime recibe la lista de secciones con sus slides (Vitest).
- **S7 — Idioma del documento** (§7.2). `lang` va en `<html lang>` (ya lo hace la fase 0) y queda
  disponible en el runtime para el formato de `count` (`animations`).
- **S8 — Zod no viaja en el HTML** (§13, §21). El esquema solo se usa al construir.
  - Acepta: la prueba de frontera del runtime sigue en verde y el HTML final no contiene código de Zod.
  - Dependencia nueva: `zod` (MIT).

Fuera de alcance: cambiar de slide con controles, pasos y vista general (`steps-navigation`), tema
como clases de Tailwind y fuentes (`theme-styles`; si necesita campos nuevos en `theme`, los añade a
este esquema), comportamiento de las transiciones (`animations`), `validate` como comando (fase 2).

## Tasks

- T1 — Añadir `zod` y el esquema en `src/schema/` con sus tipos y casos de prueba, válidos e inválidos. (S1, S7, S8) — commit «Add the presentation.json schema with Zod»
- T2 — Formato de errores: archivo, ruta del campo, pista y «Did you mean» para claves desconocidas. (S2) — commit «Explain presentation.json errors with field paths and hints»
- T3 — Comprobaciones del proyecto: IDs y carpetas únicos, carpetas dentro del proyecto con `slide.tsx` y `text.yaml`, secciones consecutivas. (S3, S6) — commit «Check slide ids, folders and sections of a presentation»
- T4 — Sustituir `readManifest`/`readStageTheme` por el esquema sin romper las pruebas de la fase 0. (S1, S2) — commit «Load presentation.json through the schema in dev and build»
- T5 — Generar `schema/presentation.schema.json` desde Zod, publicarlo en el paquete, prueba de sincronía y `$schema` en el showcase. (S4) — commit «Publish presentation.json as a JSON Schema for editors»
- T6 — Entrada y runtime con todas las slides: contenedores en orden, API para mostrar la slide `n`, lista de secciones, `lang` y recarga en caliente por slide. (S5, S6, S7) — commit «Mount every slide of the presentation in manifest order»
- T7 — Fixture de tres slides y dos secciones; prueba de build que comprueba que el HTML único las contiene todas. (S5, S8) — commit «Test a three-slide presentation with two sections»
- T8 — Especificación §7.2 (obligatorios, valores por defecto, formato de IDs, secciones, claves desconocidas) y changeset. (S1–S6) — commit «Document the presentation.json rules in the spec»

## Log

- L1 — 2026-12-05 · «si» (el usuario aprueba, en la sesión de planificación, partir la fase 1 en cinco
  features en este orden: presentation-schema → steps-navigation + theme-styles → animations →
  showcase-demo). Encargo de esa sesión: preparar los documentos de feature de la fase 1 siguiendo ODD.
  Las decisiones de S1, S3 y S6 que no están en la especificación (campos obligatorios, claves
  desconocidas como error, secciones consecutivas y explícitas) son propuesta de este documento,
  pendiente de la aprobación del usuario.
- L2 — 2026-12-05 · «Sí, apruebo». El usuario aprueba el documento con las tres decisiones de L1:
  `id`, `title` y `slides` obligatorios; una clave desconocida es un error; secciones explícitas por
  slide y consecutivas.
- L3 — 2026-12-05 · Decisiones de implementación dentro del alcance (T1–T4):
  - Los IDs empiezan por letra o cifra (`^[A-Za-z0-9][\w-]*$`), como el `id` de la fase 0, para que
    un nombre de archivo nunca empiece por `-`.
  - La clase de error se llama `ProjectFileError` (no solo de `presentation.json`): `validate`
    (fase 2) la usará también para otros archivos del proyecto.
  - «Did you mean» compara sin mayúsculas y sugiere la clave válida más cercana si está a una
    distancia de edición de como mucho `max(2, longitud / 3)`; si no, lista las claves válidas.
  - Las carpetas de slide se comparan normalizadas (`./slides/a/` = `slides/a`) y, en disco, se
    rechaza también una carpeta que sea un enlace hacia fuera del proyecto (§19).
  - En `dev`, un `presentation.json` con errores sigue sirviendo la página; la entrada falla con el
    mensaje formateado y Vite lo enseña en su overlay.
  - Arreglado un fallo de la fase 0: al guardar `presentation.json`, `dev` recargaba la página pero
    servía la entrada antigua de la caché de Vite. Ahora se invalida la entrada (también cuando
    aparece o desaparece un `slide.tsx` o `text.yaml`).
- L4 — 2026-12-05 · T5: el JSON Schema se genera con `z.toJSONSchema` (Zod 4, sin herramienta
  aparte), en draft 7 para que lo entiendan más editores, y describe lo que se puede escribir (los
  valores por defecto no son obligatorios). Las reglas entre campos (IDs únicos, secciones
  consecutivas) solo las comprueba SlideBreeze. Se regenera con `pnpm --filter slidebreeze schema`
  y Biome no lo formatea (es un archivo generado). **Pendiente:** la revisión manual del
  autocompletado en el editor con el `presentation.json` del showcase; no se pudo hacer desde la
  sesión de implementación.
- L5 — 2026-12-05 · T6–T7: cada slide va en su contenedor `<div data-slide="<id>"
  data-slide-index="<n>">` que ocupa todo el lienzo; las ocultas llevan el atributo `hidden`. La API
  mínima es `createDeck()` en `runtime/deck.ts`: `slides`, `sections`, `lang`, `current`, `show(n)`
  (un índice que no existe lanza `RangeError`) y `update(n, …)` para la recarga en caliente.
  Comprobado en Chromium con un servidor `dev` sobre una copia del fixture de tres slides: monta las
  tres en orden y solo la primera visible; guardar un `text.yaml` o un `slide.tsx` actualiza esa
  slide sin recargar; un texto ausente se ve en su slide y las demás siguen; reordenar
  `presentation.json` recarga la página con el orden nuevo; una errata sale en el overlay de Vite
  («Did you mean `transition`?») y desaparece al arreglarla.
- L6 — 2026-12-05 · T8: §7.2 de la especificación recoge los obligatorios, los valores por defecto,
  el formato de los IDs y las carpetas, las secciones, las claves desconocidas, el formato de los
  errores y el JSON Schema. `docs/en` y `docs/es` aún no tienen guía de `presentation.json` (solo
  índice de guías previstas), así que no cambian.
