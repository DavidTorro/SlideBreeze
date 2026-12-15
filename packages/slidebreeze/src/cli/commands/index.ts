import type { CommandDefinition } from "../command.ts";
import { addCommand } from "./add.ts";
import { buildCommand } from "./build.ts";
import { checkCommand } from "./check.ts";
import { devCommand } from "./dev.ts";
import { inspectCommand } from "./inspect.ts";
import { outlineCommand } from "./outline.ts";
import { pdfCommand } from "./pdf.ts";
import { thumbnailCommand } from "./thumbnail.ts";
import { validateCommand } from "./validate.ts";

/** Every `slidebreeze` command, in the order `--help` lists them. */
export const COMMANDS: readonly CommandDefinition[] = [
  devCommand,
  buildCommand,
  addCommand,
  validateCommand,
  checkCommand,
  pdfCommand,
  outlineCommand,
  inspectCommand,
  thumbnailCommand,
];
