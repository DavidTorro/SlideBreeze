import { startDevServer } from "../../build/dev-server.ts";
import type { CommandDefinition } from "../command.ts";
import { CliError } from "../errors.ts";
import { resolveProject } from "../project.ts";

/** `--port` as typed: a whole number from 0 (any free port) to 65535. */
function parsePort(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new CliError(`--port must be a number from 0 to 65535, not \`${String(value)}\`.`);
  }
  return port;
}

/** `slidebreeze dev [folder]`: the preview that updates on save (spec §5.1, §14). */
export const devCommand: CommandDefinition = {
  name: "dev",
  register(cli, { cwd }) {
    cli
      .command("dev [folder]", "Preview the presentation; saving a file updates it")
      .option("--port <port>", "Port to listen on (default: 5173, or the next free one)")
      .option("--open", "Open the presentation in the browser")
      .example("slidebreeze dev --open")
      .action(async (folder: string | undefined, options: { port?: unknown; open?: boolean }) => {
        const port = parsePort(options.port);
        const root = resolveProject(cwd, folder);
        const server = await startDevServer(root, {
          ...(port === undefined ? {} : { port }),
          ...(options.open ? { open: true } : {}),
        });
        server.printUrls();
      });
  },
};
