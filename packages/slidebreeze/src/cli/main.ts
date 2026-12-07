import { readFileSync } from "node:fs";
import { cac } from "cac";
import { didYouMean } from "../schema/errors.ts";
import type { CliContext, CommandDefinition } from "./command.ts";
import { COMMANDS } from "./commands/index.ts";
import { CliError } from "./errors.ts";

const PACKAGE_JSON = new URL("../../package.json", import.meta.url);

/** The version of the installed `slidebreeze` package. */
export const packageVersion = (): string =>
  (JSON.parse(readFileSync(PACKAGE_JSON, "utf8")) as { version: string }).version;

/**
 * Runs `slidebreeze <args>` (spec §14). Errors are printed as their message alone, without a stack
 * trace. A command that keeps running (`dev`) resolves once it has started. A command may return
 * its own exit code (1 when its report has errors).
 *
 * @returns The exit code: 0 on success, 1 on any error. A command may return its own exit code
 *   (`validate` returns 1 when its report has errors, after printing it).
 */
export async function runCli(
  args: readonly string[],
  context: CliContext = { cwd: process.cwd() },
  commands: readonly CommandDefinition[] = COMMANDS,
): Promise<number> {
  const cli = cac("slidebreeze");
  for (const command of commands) command.register(cli, context);
  cli.help();
  cli.version(packageVersion());

  try {
    // cac reads the arguments after the first two entries, as in `process.argv`.
    cli.parse(["node", "slidebreeze", ...args], { run: false });
    if (cli.options.help || cli.options.version) return 0;
    if (!cli.matchedCommand) {
      const [word] = cli.args;
      if (word === undefined) {
        cli.outputHelp();
        return 0;
      }
      throw unknownCommand(
        word,
        commands.map((command) => command.name),
      );
    }
    // A command that reports problems (`check`) returns its own exit code.
    const code: unknown = await cli.runMatchedCommand();
    return typeof code === "number" ? code : 0;
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

function unknownCommand(word: string, names: readonly string[]): CliError {
  const suggestion = didYouMean(word, names);
  const hint = suggestion
    ? `Did you mean \`${suggestion}\`?`
    : `Run \`slidebreeze --help\` to see the commands: ${names.map((name) => `\`${name}\``).join(", ")}.`;
  return new CliError(`\`${word}\` is not a slidebreeze command. ${hint}`);
}
