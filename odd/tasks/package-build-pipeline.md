# Package build pipeline and stable release

## Specs

**S1 — Compilar antes de publicar**
El paquete `slidebreeze` debe publicar JavaScript compilado en `dist/`, no TypeScript fuente en `src/`.
`pnpm create slidebreeze mi-deck` debe funcionar desde npm sin clonar el repo.
Error actual: `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` — Node no ejecuta TypeScript dentro de `node_modules`.

**S2 — Exports y files correctos**
`package.json` exports deben apuntar a `dist/` tras el build.
`files` debe incluir `dist/` (no `src/`), más `schema/`, `fonts/`, `templates/`.
El CLI `bin.slidebreeze` debe apuntar al archivo compilado en `dist/cli/bin.js`.
La entrada `./vite` debe seguir siendo compatible con Vite (el consumidor compila sus slides con Vite).

**S3 — Windows CI verde**
Los tres test files que fallan en `windows-latest` deben pasar:

- `test/dev-errors.test.ts` (3 fallos)
- `test/cli-pdf.test.ts` (4 fallos)
- `test/styles.test.ts` (1 fallo)
  Una vez verdes, añadir `Check (windows-latest)` de vuelta a los checks requeridos en branch protection.

**S4 — PR#6 vite 8.4.2**
La PR de Dependabot #6 (`vite 8.4.1 → 8.4.2`) falla en ubuntu-latest.
Diagnosticar, corregir o hacer pin de vite y cerrar la PR.
Issue de seguimiento: https://github.com/DavidTorro/SlideBreeze/issues/8

**S5 — Release estable v0.4.0 (o v1.0.0)**
Tras S1–S4: `pnpm changeset version`, build, publish, tag y GitHub Release estable (no pre-release).
El release debe verificar que `pnpm create slidebreeze test-deck && cd test-deck && pnpm install && pnpm slidebreeze build` funcione de punta a punta en una carpeta temporal fuera del repo.

## Tasks

| ID  | Specs  | Descripción                                                                      | Commit  |
| --- | ------ | -------------------------------------------------------------------------------- | ------- |
| T1  | S1, S2 | Instalar tsdown, configurar build `src/ → dist/`, actualizar exports y files     | pending |
| T2  | S1, S2 | Verificar `pnpm create slidebreeze` end-to-end desde npm (tmpdir fuera del repo) | pending |
| T3  | S3     | Diagnosticar y corregir los 3 test files que fallan en Windows                   | pending |
| T4  | S3     | Re-añadir `Check (windows-latest)` a branch protection requerido                 | pending |
| T5  | S4     | Resolver PR#6 vite 8.4.2 (merge o pin)                                           | pending |
| T6  | S5     | Changeset version, build, publish y GitHub Release estable                       | pending |

## Log

L1 — Solicitud original: "arreglamos estos 3 puntos — build pipeline, Windows CI, release estable — en otra sesión limpia".

L2 — Contexto de la sesión anterior (2026-12-11):

- `slidebreeze@0.3.0` y `create-slidebreeze@0.3.0` publicados en npm con TypeScript fuente.
- `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` reproducido: `pnpm create slidebreeze` falla.
- No hay `build` script en `packages/slidebreeze/package.json`; el root `pnpm build` construye los ejemplos HTML, no el paquete.
- `bin.ts` tiene el comentario "Until the package is compiled for publishing (phase 4)..." — es trabajo planificado.
- `tsdown` mencionado en AGENTS.md pero no instalado en devDependencies.
- Windows CI: 3 archivos fallan, excluidos de required checks (documentado en issue #8).
- PR#6 (vite 8.4.2): ubuntu + windows fallan; abierta, issue #8.
- GitHub Release v0.3.0 creada como pre-release.

## Cómo arrancar la próxima sesión

1. Leer este archivo hasta ## Log.
2. Reproducir el error: `pnpm create slidebreeze test` en `/tmp`.
3. Revisar `packages/slidebreeze/package.json` (scripts, exports, files, bin).
4. Instalar `tsdown` y configurar el build antes de tocar exports.
5. T1 → T2 → T3 → T4 → T5 → T6 en ese orden.
