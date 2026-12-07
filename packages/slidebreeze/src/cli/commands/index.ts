import type { CommandDefinition } from "../command.ts";
import { addCommand } from "./add.ts";
import { buildCommand } from "./build.ts";
import { devCommand } from "./dev.ts";
import { validateCommand } from "./validate.ts";

/** Every `slidebreeze` command, in the order `--help` lists them. */
export const COMMANDS: readonly CommandDefinition[] = [
  devCommand,
  buildCommand,
  addCommand,
  validateCommand,
];
