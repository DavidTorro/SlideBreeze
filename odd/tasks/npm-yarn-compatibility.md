# npm-yarn-compatibility

Posible ampliación: que quien crea y usa un deck pueda hacerlo con npm o yarn, no solo con pnpm. Es una propuesta abierta; el alcance está por decidir.
Branch: `feat/npm-yarn-compatibility`. Delivery: ask-on-risk; no npm publish sin autorización explícita. Issue: #52.

## Specs

- S1 — "posible ampliacion de compatibilidad con npm y yarn". Estado: propuesta. Antes de implementar, el usuario decide el alcance (T1).
- S2 — Contrato afectado: hoy la regla "pnpm only" de `AGENTS.md` y el spec (§14, §14.5 y §21) solo nombran pnpm. Cambiar lo que el usuario final puede usar es un cambio de contrato y actualiza el spec en el mismo cambio.

## Puntos a decidir (T1)

- Alcance: solo los decks de los usuarios (crear, `dev`, `build`, `check`, `pdf`) o también el desarrollo del propio framework. Se recomienda lo primero: el monorepo sigue con pnpm.
- Gestores y versiones: npm (≥10), yarn classic (1.x), yarn berry (≥4, con `nodeLinker: node-modules` o también Plug'n'Play).
- `create-slidebreeze`: detectar el gestor que lo invoca (`npm_config_user_agent`) y escribir en las instrucciones finales los comandos de ese gestor (hoy son fijos: `packages/create-slidebreeze/src/main.ts:20,93-94`).
- Dependencia del template: `templates/default/package.json:14` usa `workspace:*`, y fuera del repo se escribe `link:` o una versión (`packages/create-slidebreeze/src/source.ts`). npm no entiende ni `workspace:` ni `link:`; usaría `file:` o la versión publicada.
- Resolución de dependencias: `slidebreeze` trae Vite, Tailwind y Playwright. Hay que verificar que se resuelven con el hoisting de npm y, si entra en el alcance, con yarn PnP.
- Documentación para el agente: `templates/default/AGENTS.md` y `docs/{en,es}` usan `pnpm slidebreeze …`. Habría que usar texto neutro (scripts de `package.json`) o el comando del gestor detectado, sin pasar el límite de 250 líneas del `AGENTS.md` del template.
- Verificación: una matriz de CI que cree un deck con cada gestor y ejecute `validate`, `check` y `build` (macOS, Linux y Windows).

## Tasks

- T1 | S1 S2 | parent | pending | Decidir alcance, gestores y versiones; reescribir S1 con la decisión | commit: pending
- T2 | S1 | pending | pending | create-slidebreeze: detectar el gestor, protocolo de dependencia e instrucciones | commit: pending
- T3 | S1 | pending | pending | Resolución de Vite/Tailwind/Playwright con cada gestor admitido | commit: pending
- T4 | S2 | pending | pending | Spec, AGENTS.md (regla pnpm only), template AGENTS.md y docs EN + ES | commit: pending
- T5 | S1 | pending | pending | Matriz de CI con un deck creado por cada gestor | commit: pending

## Log

- L1: "deja una issue y un odd para posible ampliacion de compatibilidad con npm y yarn, luego nos ponemos con lo q tengo q hacer yo de decision q se me acaba de ocurrir esto y quiero dejarlo plasmado"
