import type { CommandDefinition } from "../command.ts";
import { buildCommand } from "./build.ts";
import { devCommand } from "./dev.ts";

/** Every `slidebreeze` command, in the order `--help` lists them. */
export const COMMANDS: readonly CommandDefinition[] = [devCommand, buildCommand];
