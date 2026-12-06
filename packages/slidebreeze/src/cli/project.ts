import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { PRESENTATION_FILE } from "../schema/presentation.ts";
import { CliError } from "./errors.ts";

/**
 * The presentation a command works on: the folder given on the command line, or the current one.
 * Fails when it has no `presentation.json`, saying how to create a project (spec §14).
 *
 * @returns The absolute path of the project root.
 */
export function resolveProject(cwd: string, folder?: string): string {
  const root = resolve(cwd, folder ?? ".");
  if (!existsSync(resolve(root, PRESENTATION_FILE))) {
    throw new CliError(
      `No ${PRESENTATION_FILE} in ${root}.\n` +
        "Run slidebreeze inside a presentation folder, pass its path (slidebreeze build my-talk), " +
        "or create a new presentation with `pnpm create slidebreeze`.",
    );
  }
  return root;
}
