import type { CAC } from "cac";

/** What every command gets besides its own arguments. */
export interface CliContext {
  /** Folder the command was run from; project folders are resolved against it. */
  readonly cwd: string;
}

/**
 * One `slidebreeze` command. Each lives in its own file under `commands/` and is listed in
 * `commands/index.ts`, which is where later commands (`validate`, `check`, `pdf`) are added.
 */
export interface CommandDefinition {
  /** The word typed after `slidebreeze`, used for "Did you mean" hints. */
  readonly name: string;
  /** Declares the command, its arguments and options on the cac instance. */
  register(cli: CAC, context: CliContext): void;
}
