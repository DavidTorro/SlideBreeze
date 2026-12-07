import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { CreateError, createProject } from "./create.ts";

export { titleFromName } from "./create.ts";

/** What `runCreate` needs from the outside world; the command passes the real terminal. */
export interface CreateIo {
  /** Folder the command was run from. */
  readonly cwd: string;
  readonly templateDir: string;
  /** The version of `slidebreeze` the new project depends on. */
  readonly dependency: string;
  write(text: string): void;
  writeError(text: string): void;
  /** Asks a question in the terminal; absent when there is none (an AI agent, CI). */
  readonly ask?: ((question: string) => Promise<string>) | undefined;
}

const USAGE = `Usage: pnpm create slidebreeze <name> [--lang <tag>]

Creates a SlideBreeze presentation in the folder <name>: an example slide, the theme,
Tailwind ready and an AGENTS.md for your AI agent. It installs nothing.

  <name>          Folder and id of the presentation: letters, digits, - and _ (my-talk).
  --lang <tag>    Language of the presentation, like en or es-ES. Default: en.
  -h, --help      Shows this help.
  -v, --version   Shows the version.
`;

const MISSING_NAME =
  "Give the project a name: `pnpm create slidebreeze my-talk`. It becomes the folder and the id of the presentation.";

/**
 * Runs `create-slidebreeze <args>` (spec §14). Errors are printed as their message alone.
 *
 * @returns The exit code: 0 on success, 1 on any error.
 */
export async function runCreate(args: readonly string[], io: CreateIo): Promise<number> {
  try {
    const { values, positionals } = parseArgs({
      args: [...args],
      allowPositionals: true,
      strict: true,
      options: {
        lang: { type: "string" },
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
      },
    });
    if (values.help) {
      io.write(USAGE);
      return 0;
    }
    if (values.version) {
      io.write(`create-slidebreeze/${packageVersion()}\n`);
      return 0;
    }
    if (positionals.length > 1) {
      throw new CreateError(
        `Give one name, not ${positionals.length}: \`pnpm create slidebreeze my-talk\`.`,
      );
    }
    const name = positionals[0] ?? (await askName(io));
    createProject({
      name,
      lang: values.lang,
      cwd: io.cwd,
      templateDir: io.templateDir,
      dependency: io.dependency,
    });
    io.write(nextSteps(name));
    return 0;
  } catch (error) {
    io.writeError(`Error: ${messageOf(error)}\n`);
    return 1;
  }
}

async function askName(io: CreateIo): Promise<string> {
  if (!io.ask) throw new CreateError(MISSING_NAME);
  const answer = (await io.ask("Project name (like my-talk): ")).trim();
  if (answer === "") throw new CreateError(MISSING_NAME);
  return answer;
}

function nextSteps(name: string): string {
  return `
Created the presentation \`${name}\` in ./${name}

Next steps:
  cd ${name}
  pnpm install
  pnpm dev

To make the deck with an AI coding agent, open the folder with it: AGENTS.md tells it how.
`;
}

/** parseArgs and the checks of `createProject` both say what to fix in their message. */
const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** The version of this package. */
export function packageVersion(): string {
  const file = new URL("../package.json", import.meta.url);
  return (JSON.parse(readFileSync(file, "utf8")) as { version: string }).version;
}
