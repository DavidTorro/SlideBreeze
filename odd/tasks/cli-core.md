# cli-core

Fase 2 · Herramientas para la IA · Orden: 1 de 5 (la necesitan `full-build`, `validate`, `check` y
`create-slidebreeze`).

El comando `slidebreeze`, leído con cac, con `dev`, `build` y `add slide <nombre>`. Sustituye a los
scripts sueltos de `packages/slidebreeze/src/cli/` (`build.ts`, `write-text-types.ts`,
`write-schema.ts`, `write-icons.ts`) y al `vite.config.ts` del showcase: un proyecto de presentación
solo necesita `presentation.json` y sus slides (§7.1). Deja preparado el sitio donde `validate` y
`check` registran sus comandos.

No es trampa ODD: no cambia el formato de `presentation.json` ni de `text.yaml`, ni la API de slides.
Sí fija comportamiento visible (dónde se ven los errores de `dev`, qué crea `add slide`), que se
refleja en §7.2, §8.3 y §14 de la especificación en el mismo cambio.

## Specs

- **S1 — El comando `slidebreeze`** (§14, §21). Decisión de la planificación de la fase 2: cac para
  leer los argumentos (ya figura en la tabla de herramientas de §21).
  - Lo instala el paquete `slidebreeze` (campo `bin`), así que en un proyecto se ejecuta con
    `pnpm slidebreeze <comando>` o desde los scripts de su `package.json`.
  - Trabaja en la carpeta actual o en la que se le pase (`slidebreeze dev [carpeta]`, como Vite). Si
    no hay `presentation.json`, el error lo dice y explica cómo crear un proyecto.
  - `--help` (general y por comando) y `--version`. Un comando desconocido da error con sugerencia
    (reutiliza `didYouMean` de `schema/errors.ts`) y código de salida distinto de cero.
  - Errores: mensaje con archivo y qué hacer, sin la traza interna; código de salida 1. Éxito: 0.
  - Acepta (Vitest): `--version` imprime la versión del paquete; `slidebreeze biuld` sugiere
    `build` y sale con 1; fuera de un proyecto, error claro y código 1.
  - Dependencia nueva: `cac` (MIT).
  - `vite` pasa de `peerDependencies` a `dependencies`: quien hace presentaciones no instala Vite ni
    escribe `vite.config.ts`, igual que no instala Tailwind (§12).
- **S2 — `slidebreeze build`** (§13). Genera `output/<id>.html` con el build que ya existe
  (`buildHtml`) e imprime la ruta y el peso. Cualquier error (manifiesto, YAML, CSS, una slide que no
  compila) termina con código 1 y el mensaje. Imágenes, fuentes, recursos remotos y avisos de tamaño
  son de `full-build`.
  - Acepta (Vitest, proyecto temporal): el comando genera el mismo HTML que el script de hoy; un
    `presentation.json` roto sale con 1 y el mensaje de §7.2.
- **S3 — `slidebreeze dev`** (§5.1, §14). Previsualización con recarga al guardar, sin
  `vite.config.ts` en el proyecto: arranca Vite con el plugin de SlideBreeze. Opciones `--port` (por
  defecto, el de Vite) y `--open`; imprime la dirección. Genera los tipos de `text.yaml` al arrancar
  y al guardar, como hoy (§8.3).
  - Acepta (Playwright): las pruebas del showcase arrancan `slidebreeze dev` en vez de `vite` y
    siguen en verde; el showcase ya no tiene `vite.config.ts`.
- **S4 — Errores sobre la propia slide** (§8.3, §14). Hoy los errores al pintar (una clave del YAML
  que no existe, un `step` o un `animate` mal puestos) ya se ven en lugar de la slide. Los de
  compilación (TSX mal escrito, YAML que no se puede leer, imagen que no existe, `style.css` con
  errores) salen en el overlay de Vite y tapan toda la presentación.
  - Un error de compilación de una slide se ve en esa slide, con `archivo:línea:columna`, el trozo de
    código y la pista. Las demás slides siguen funcionando y se puede navegar entre ellas.
  - Al guardar el arreglo, el error desaparece y la slide vuelve sin recargar la página.
  - El mismo mensaje sale en la terminal de `dev`, donde lo lee una IA que lo ha lanzado.
  - Los errores que rompen toda la presentación (`presentation.json`, `styles/global.css`, el tema)
    se pintan sobre el lienzo con el mismo aspecto, en vez de en el overlay de Vite, para que siempre
    haya un único sitio donde mirar. Se actualiza §7.2.
  - Nada de esto viaja en el HTML final: con errores, el build no se genera (S2).
  - Acepta (Playwright, fixture): romper el TSX de una slide muestra el error con su línea en esa
    slide y la siguiente sigue navegable; arreglarlo lo quita sin recarga. Igual con un YAML mal
    escrito y con una imagen que no existe. Un `presentation.json` roto muestra su error sobre el
    lienzo y arreglarlo vuelve a mostrar la presentación.
- **S5 — `slidebreeze add slide <nombre>`** (§7.1, §7.2, §7.3, §14).
  - `<nombre>` es el `id` de la slide (reglas de §7.2). Uno no válido o repetido da error y no cambia
    nada.
  - Crea `slides/NN-<nombre>/`, con NN el siguiente número de dos cifras según las carpetas que ya
    hay, con un `slide.tsx` y un `text.yaml` base: un título que sale del YAML con
    `defineSlide<Text>`, ningún texto escrito en el `.tsx` (§16, punto 5) y `notes`. Los archivos base
    viajan dentro del paquete `slidebreeze`.
  - La añade al final de `slides` en `presentation.json`; con `--after <id>` la coloca detrás de otra
    slide, sin tocar las demás (§24, punto 2). Reescribe el manifiesto con sangría de 2 espacios y el
    mismo orden de claves.
  - Genera sus tipos en `.slidebreeze/types/`. Con `dev` abierto, la slide nueva aparece sin
    reiniciar.
  - Acepta (Vitest, proyecto temporal): `add slide data` en un proyecto de dos slides crea
    `slides/03-data/`, la añade al manifiesto, el proyecto construye y la slide nueva se pinta sin
    errores; repetirlo da error y no toca nada; `add slide extra --after intro` la deja segunda.
- **S6 — Fuera los scripts sueltos** (§21). `src/cli/` queda solo para la CLI.
  - `src/cli/build.ts` desaparece: el showcase usa `slidebreeze build`.
  - `write-schema.ts` y `write-icons.ts` generan archivos del propio repositorio, no son comandos
    para quien hace presentaciones: pasan a `packages/slidebreeze/scripts/` y siguen detrás de
    `pnpm --filter slidebreeze schema` e `icons`.
  - `write-text-types.ts` pasa también a `scripts/` y sigue en el `typecheck` del showcase hasta que
    `validate` genere los tipos; lo retira la feature `validate`.
  - Acepta: ningún script del repositorio llama a `src/cli/build.ts`; `pnpm typecheck` sigue en verde.
- **S7 — Cómo se ejecuta** (§21). En esta fase el comando corre desde el código TypeScript con el
  borrado de tipos de Node 22.18+, como los scripts de hoy. Node no lo hace dentro de
  `node_modules`, así que funciona en el monorepo y en proyectos enlazados con `link:`, que es como
  `create-slidebreeze` lo prueba en local. El paquete compilado con tsdown llega con la publicación
  (fase 4).
  - Acepta: un proyecto temporal fuera del repositorio, enlazado con `link:`, ejecuta
    `slidebreeze build` y `slidebreeze dev` (comprobado a mano y anotado en el Log).
- **S8 — Documentación y cierre** (§22). `docs/en/cli.md` y `docs/es/cli.md`: referencia de comandos,
  que ampliarán `full-build`, `validate` y `check`; los README de `docs/` las enlazan. Especificación
  (§7.2, §8.3, §14), `AGENTS.md` (comandos y estado) y un changeset.

Fuera de alcance: `validate` y `check` (sus features registran los comandos), build completo
(`full-build`), `pnpm create slidebreeze` (`create-slidebreeze`), `pdf` (fase 3), compilar el paquete
con tsdown y publicarlo (fase 4).

## Tasks

- T1 — Esqueleto de la CLI con cac: `bin`, `--help`, `--version`, comando desconocido, errores sin traza y códigos de salida; `vite` como dependencia. (S1, S7) — 9d3250a
- T2 — `slidebreeze build` sobre `buildHtml`; el showcase lo usa; `build.ts` fuera y los demás scripts a `scripts/`. (S2, S6) — c63cc87
- T3 — `slidebreeze dev` sin `vite.config.ts`; las pruebas de Playwright del showcase lo arrancan. (S3) — bdbc9aa
- T4 — Errores de compilación sobre la slide afectada, con línea y trozo de código, que se van sin recargar. (S4) — d3c39ac
- T5 — Errores de toda la presentación sobre el lienzo, sin overlay de Vite. (S4) — 95a6e52
- T6 — `slidebreeze add slide <nombre>` con `--after`, archivos base dentro del paquete y tipos. (S5) — 5c5f075
- T7 — Prueba con un proyecto enlazado fuera del repo, `docs/en` y `docs/es`, especificación, `AGENTS.md` y changeset. (S7, S8) — commit «Document the slidebreeze command and check it in a linked project»

## Log

- L1 — 2026-12-06 · «empezamos con la fase 2» y «Sí, así» (el usuario aprueba, en la sesión de
  planificación, partir la fase 2 en cinco features en este orden: cli-core → full-build + validate +
  check → create-slidebreeze). Encargo de esa sesión: preparar los documentos de feature de la
  fase 2 siguiendo ODD. Que `cli-core` traiga `dev` con errores sobre la slide, `build` y
  `add slide`, y sustituya a los scripts sueltos, viene de esa planificación. Son propuesta de este
  documento, pendiente de la aprobación del usuario: `vite` como dependencia y proyectos sin
  `vite.config.ts` (S1, S3); los errores de toda la presentación sobre el lienzo en vez del overlay
  de Vite (S4); carpetas `NN-<nombre>` y la opción `--after` de `add slide` (S5); los scripts del
  repositorio en `packages/slidebreeze/scripts/` (S6); ejecutar desde TypeScript hasta la fase 4
  (S7); y la referencia `docs/en/cli.md` + `docs/es/cli.md` (S8).
- L2 — 2026-12-06 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L1.
- L3 — 2026-12-06 · T1, decisiones de implementación. Cada comando vive en
  `src/cli/commands/<nombre>.ts` y se apunta en `src/cli/commands/index.ts`: ahí registrarán los
  suyos `validate` y `check`. `--version` usa el formato de cac (`slidebreeze/0.0.0 darwin-arm64
  node-v26…`), que incluye la versión del paquete. `slidebreeze` sin comando muestra la ayuda y sale
  con 0. Los errores salen en stderr como `Error: <mensaje>`, sin traza, con código 1; una opción
  desconocida también es error. Las pruebas ejecutan el `bin` en un proceso aparte, como lo haría
  una terminal.
- L4 — 2026-12-06 · T2, decisiones de implementación. El plugin de Vite apunta las importaciones
  del framework (`slidebreeze`, `slidebreeze/jsx-runtime`, `/jsx-dev-runtime`, `/internal`,
  `/icons`) a los archivos de su propio paquete: un proyecto siempre usa el runtime del
  `slidebreeze` que lo construye, esté instalado, enlazado o (en las pruebas) en una carpeta
  temporal fuera del repositorio. Los errores de build se escriben con un formateador común,
  `formatBuildError` (`src/build/errors.ts`): `archivo:línea:columna: mensaje`, un trozo de código
  propio con `>` y `^`, y la pista de la herramienta (`Hint: …`), sin el nombre del plugin, sin el
  marco de Rolldown y sin su traza; es el mismo que usará `dev` (T4). Los errores de `text.yaml`
  pasan a ser `TextYamlError`, con línea y columna (YAML mal escrito e imagen que no existe, que
  ahora señala su clave). Se quita la línea «✗ Build failed» de Vite, porque quien construye ya
  informa del error una vez.
- L5 — 2026-12-06 · T3, decisiones de implementación. `dev` arranca Vite en el propio proceso
  (`src/build/dev-server.ts`) con `--port` (0 = cualquiera libre; un valor no numérico es error) y
  `--open`, e imprime las direcciones con el formato de Vite. No hace falta ampliar
  `server.fs.allow` para un paquete enlazado: Vite ya sirve los módulos que él mismo resuelve, y la
  prueba lo comprueba con un proyecto temporal fuera del repositorio. Como Vite escucha en
  `localhost` por defecto, las pruebas de Playwright pasan de `127.0.0.1` a `localhost`. Al quitar
  `vite.config.ts`, el showcase declara `@types/node` para sus pruebas (antes llegaba de rebote por
  Vite).
- L6 — 2026-12-06 · T4, decisiones de implementación (`src/build/dev-slides.ts`). En `dev`, la
  entrada carga cada slide con su propio `import()`; el HTML final sigue importándolas de forma
  estática, en un único script, y no lleva nada de esto. Si una slide no carga, la página pregunta
  a `dev` por qué (`/@slidebreeze/slide-error?index=n`): el servidor transforma sus archivos y los
  del proyecto que importan, y responde con el mensaje de `formatBuildError`. Tras cada
  actualización en caliente, incluso si el código nuevo no carga, cada slide tocada vuelve a
  preguntar, y así el error se va al guardar el arreglo sin recargar la página. Un manejador de
  errores propio, colocado antes del de Vite, imprime en la terminal el mismo mensaje (una vez,
  hasta que cambie un archivo) y responde sin el overlay, que además queda desactivado. Crear o
  borrar un archivo en la carpeta de una slide (la imagen que faltaba) recarga su código y su
  texto. El recuadro de error se agranda para el lienzo de 1920 (letra de 28 px, ocupa la slide
  entera), también para los errores al pintar que ya existían.
- L7 — 2026-12-06 · T5, decisiones de implementación. Antes de servir la página, `dev` lee
  `presentation.json`, las fuentes del tema y compila la entrada y la hoja de estilos (tema y
  `styles/global.css`). Si algo falla, sirve una página de error: el mismo lienzo escalado, con
  bandas rojo oscuro, y el recuadro de error ocupándolo; el mensaje viaja como dato JSON en la
  página y lo pinta un módulo fijo (`/@slidebreeze/error-screen`). Al guardar el arreglo la página
  se recarga, como ya pasaba con el manifiesto. Vite 8 reenvía a la terminal lo que la página
  escribe con `console.error`: se mantiene, porque así los errores al pintar también llegan a la
  terminal, pero los errores que `dev` ya imprimió no se escriben otra vez en la consola, y el
  aviso «text types not updated» calla cuando el error es del manifiesto o del YAML.
- L8 — 2026-12-06 · T6, decisiones de implementación. cac solo reconoce comandos de una palabra,
  así que el comando se declara como `add <kind> <name>` (la ayuda muestra
  `add slide <name> [--after <id>]`) y cualquier otro `<kind>` es un error que propone
  `add slide`. Trabaja en la carpeta actual. Antes de escribir nada comprueba el id (reglas de
  §7.2), que no esté repetido, `--after` (con sugerencia si es una errata) y que el manifiesto
  entero sea válido; después escribe la carpeta y, al final, `presentation.json`, para que un `dev`
  abierto nunca vea una slide sin carpeta. El título inicial sale del id (`next-steps` → «Next
  steps»). Los archivos base están en `packages/slidebreeze/templates/slide/` (añadido a `files`).
  El manifiesto se reescribe con 2 espacios y el mismo orden de claves; los objetos de valores
  simples que caben en 100 columnas quedan en una línea, como se escriben las slides a mano: el
  `presentation.json` del showcase se reescribe idéntico.
- L9 — 2026-12-06 · T7, prueba a mano de S7 (proyecto fuera del repositorio, enlazado con
  `link:`). Carpeta temporal con `package.json` (`"slidebreeze": "link:<repo>/packages/slidebreeze"`),
  `presentation.json` de una slide y `tsconfig.json` como pide §8.3; `pnpm install
  --ignore-workspace` crea el enlace. Resultado: `pnpm slidebreeze --version` imprime
  `slidebreeze/0.0.0`; `pnpm slidebreeze add slide data` crea `slides/02-data/` y sus tipos;
  `tsc -p .` acepta la slide base con `defineSlide<Text>`; `pnpm slidebreeze build` escribe
  `output/linked-talk.html` (350 KB); `pnpm slidebreeze dev --port 5310` sirve la página (200) y en
  el navegador se ve la slide «Data»; una imagen que no existe en el YAML da en `build` el mensaje
  con `archivo:línea:columna` y el trozo de código. Todo bien.
- L10 — 2026-12-06 · T7, ajustes al documentar. El trozo de código ya no muestra una línea vacía
  por el salto de línea final del archivo. Se añade una prueba de Playwright para un `style.css`
  con errores (sale en su slide y se va al arreglarlo), porque la documentación lo afirma. En la
  especificación, las secciones nuevas son §14.3 `dev` y §14.4 `add slide`, para no renumerar
  §14.1 `validate` y §14.2 `check`, a las que remiten otros documentos de feature.
- L11 — 2026-12-06 · T7, prueba intermitente. Con `--repeat-each=10`, «una slide que ya está rota
  al abrir la página» fallaba 1 de cada 70 veces: la página se recargaba sola al abrirse. Causa:
  Vite guarda un `full-reload` enviado cuando no hay ninguna página conectada y se lo da a la
  siguiente que se conecta. En la prueba de `style.css`, el aviso de archivo nuevo llegaba tarde, la
  página seguía recargándose cuando se borraba el archivo, y la recarga del borrado le llegaba a la
  página de la prueba siguiente. La prueba de `style.css` espera ahora también la primera recarga,
  y `dev` arranca en un puerto libre (`0`) en vez de 5197. No afecta al producto: como mucho, una
  recarga de más. Verificado: 350 de 350 con `--repeat-each=10`.
