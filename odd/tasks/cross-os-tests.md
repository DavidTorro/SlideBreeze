# cross-os-tests

Fase 3 · PDF y pulido · Orden: 4 de 4 (necesita `print-styles`, `a11y-performance` y `pdf-export`
fusionadas en `main`, y **un repositorio en GitHub**). Cierra la fase 3.

Las pruebas visuales, `check` y `pdf` funcionando igual en Windows, macOS y Linux (§20). Hoy la
integración continua (`.github/workflows/ci.yml`) ya pasa lint, tipos, Vitest y build en los tres
sistemas, pero solo en GitHub; las pruebas de Playwright, `showcase:check`, `template:check` y el PDF
se han ejecutado solo en macOS, y las capturas de referencia del showcase son solo de macOS
(`examples/showcase/tests/showcase.spec.ts-snapshots/*-darwin.png`).

**Depende de crear el repositorio de GitHub.** Sin repositorio no hay GitHub Actions, y sin Actions no
hay Windows ni Linux donde ejecutar nada. Crearlo, subir `main` y dejar los ajustes de la
Preparación B (§23) es una decisión del usuario que hoy está aplazada. Hasta entonces esta feature no
empieza; cuando exista, la sesión que la construya trabaja en una rama y una pull request.

No es trampa ODD: no cambia el formato, la API ni lo que hace el HTML final. Sí fija cómo se prueba en
cada sistema, que se refleja en §20 de la especificación y en `CONTRIBUTING.md` en el mismo cambio.

## Specs

- **S1 — Todo lo que se verifica en local, también en CI** (§20, §21). La integración continua
  ejecuta en `ubuntu-latest`, `macos-latest` y `windows-latest`, además de lo que ya hace (lint,
  tipos, Vitest y build): las pruebas de Playwright (`pnpm test:visual`), `pnpm showcase:check`,
  `pnpm template:check` y `pnpm showcase:pdf`.
  - Chromium se instala con Playwright y se guarda en la caché de Actions, para no descargarlo en
    cada ejecución.
  - Si falla algo, las capturas de `check`, el PDF y el informe de Playwright quedan como artefactos
    de la ejecución, para mirarlos sin repetirla.
  - Acepta: una pull request con todo en verde en los tres sistemas.
- **S2 — Capturas de referencia en cada sistema** (§20; L2). Una colección de capturas de
  referencia por sistema (`-darwin`, `-linux`, `-win32`), comparada con la misma tolerancia estricta
  de hoy (`threshold: 0.02`). Cada sistema dibuja las
  fuentes a su manera (suavizado, _hinting_), así que comparar Windows con capturas de macOS daría
  diferencias que no son errores.
  - Las de Linux y Windows se generan en CI con un flujo que se lanza a mano y las deja como
    artefacto; una persona las revisa (que se vean como las de macOS) antes de añadirlas al
    repositorio.
  - Acepta: las 13 capturas de cada sistema existen y las pruebas visuales pasan en los tres.
- **S3 — `check` igual en los tres** (§14.2). En el showcase y en la plantilla, `check` da 0 errores
  en los tres sistemas y los mismos avisos que en macOS. Si las medidas de texto o de contraste
  cambian con las fuentes de un sistema y aparece un aviso o error que en macOS no sale, se corrige la
  medida (no el showcase) o se anota en el Log por qué es correcto.
- **S4 — Rutas y archivos en Windows** (§14, §19). Los comandos funcionan con rutas con `\`, con
  espacios y con letras de unidad: `dev`, `build`, `validate`, `check`, `pdf`, `add slide` y
  `create-slidebreeze`. Los informes (`--json` incluido) escriben las rutas relativas al proyecto con
  `/` en todos los sistemas, así que el mismo deck da el mismo informe en los tres.
  - Acepta (Vitest, en CI en los tres sistemas): un deck en una carpeta con espacios da el mismo
    informe de `validate --json` y `check --json` en los tres; `pdf` abre el HTML por `file://`
    también en Windows.
- **S5 — PDF en los tres** (§15, §20). `pnpm showcase:pdf` da en cada sistema el mismo número de
  páginas (5, 13 con `--steps`, 5 A4 con `--notes`), el mismo texto extraíble y las fuentes
  incrustadas. La comparación visual de sus páginas usa las capturas de referencia de su sistema
  (S2).
- **S6 — Rendimiento en CI** (§20). Las pruebas de rendimiento de `a11y-performance.md` (S7, S8 y S9)
  también se ejecutan en CI con los mismos umbrales. Si las máquinas de Actions dan falsos fallos de
  tiempo, se pregunta al usuario antes de cambiar nada.
- **S7 — Cierre** (§20, §22, §23). Especificación (§20 con las capturas por sistema y lo que ejecuta
  CI; §23, fase 3 terminada), `CONTRIBUTING.md` (cómo regenerar y revisar las capturas de referencia de
  cada sistema) y `AGENTS.md` del repositorio (estado actual). Sin changeset: no cambia nada visible
  para quien usa SlideBreeze.

Fuera de alcance: crear el repositorio y los ajustes de GitHub de la Preparación B (los decide el
usuario); otros navegadores que no sean Chromium en las pruebas (Ctrl+P en Firefox y Safari se probó
a mano en `print-styles.md`); publicar versiones (fase 4).

## Tasks

- T0 — Requisito externo: el repositorio de GitHub existe y `main` está subido (lo hace o lo autoriza el usuario). — pending
- T1 — CI: Chromium con caché, Playwright, `showcase:check`, `template:check` y `showcase:pdf` en los tres sistemas, con artefactos. (S1) — pending
- T2 — Flujo manual que genera las capturas de referencia de Linux y Windows; revisión y alta en el repositorio. (S2, S5) — pending
- T3 — Arreglos de rutas y archivos en Windows, con su prueba en los tres sistemas. (S4) — pending
- T4 — `check` y rendimiento iguales en los tres: corregir medidas o anotar por qué. (S3, S6) — pending
- T5 — Especificación, `CONTRIBUTING.md` y `AGENTS.md`. (S7) — pending

## Log

- L1 — 2026-12-07 · «Sí, así» (el usuario aprueba, en la sesión de planificación, partir la fase 3 en
  cuatro features: `print-styles` y `a11y-performance` en paralelo → `pdf-export` → `cross-os-tests`,
  esta última la última porque necesita GitHub Actions). Encargo de esa sesión: preparar los
  documentos de feature de la fase 3 siguiendo ODD, dejando escrita la dependencia del repositorio de
  GitHub. Que haya pruebas visuales y `check` en Windows, macOS y Linux viene de esa planificación y de
  §20. Son propuesta de este documento, pendiente de la aprobación del usuario: ejecutar en CI todo lo
  que hoy se verifica en local, con Chromium en caché y artefactos (S1); generar las capturas de Linux
  y Windows en CI y revisarlas a mano (S2); rutas con `/` en los informes de todos los sistemas (S4);
  los mismos umbrales de rendimiento en CI (S6); y no hacer changeset (S7).
  - Sin decidir: si las capturas de referencia son una colección por sistema o una sola, la de macOS,
    con más tolerancia en los demás (S2; se decide en L2).
  - Estado de partida en `main` (`148b061`): no hay repositorio remoto (`git remote -v` vacío); la CI
    ya tiene la matriz de tres sistemas para lint, tipos, Vitest y build; `.gitattributes` normaliza
    los finales de línea a LF; el informe de `validate` y `check` ya escribe rutas con `/`
    (`src/cli/report.ts`).
- L2 — 2026-12-07 · «Una colección por sistema». Preguntado si las capturas de referencia son una
  colección por sistema o solo las de macOS con más tolerancia en los demás, el usuario elige una
  colección por sistema (`-darwin`, `-linux`, `-win32`) con la tolerancia estricta de hoy (S2).
- L3 — 2026-12-07 · «Sí, apruebo». El usuario aprueba el documento con todas las propuestas de L1.
