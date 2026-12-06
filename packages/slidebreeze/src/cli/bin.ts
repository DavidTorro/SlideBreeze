#!/usr/bin/env node
/**
 * The `slidebreeze` command (spec §14). Until the package is compiled for publishing (phase 4), it
 * runs from TypeScript with Node's type stripping (Node 22.18+), which works in the monorepo and in
 * projects linked with `link:`, but not from inside `node_modules` (spec §21).
 */
import { runCli } from "./main.ts";

process.exitCode = await runCli(process.argv.slice(2));
