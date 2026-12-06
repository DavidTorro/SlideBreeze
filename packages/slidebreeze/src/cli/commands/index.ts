import type { CommandDefinition } from "../command.ts";
import { buildCommand } from "./build.ts";

/** Every `slidebreeze` command, in the order `--help` lists them. */
export const COMMANDS: readonly CommandDefinition[] = [buildCommand];
