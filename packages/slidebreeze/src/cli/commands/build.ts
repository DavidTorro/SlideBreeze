import { relative } from "node:path";
import { buildHtml } from "../../build/build-html.ts";
import { formatBuildError } from "../../build/errors.ts";
import type { CommandDefinition } from "../command.ts";
import { CliError } from "../errors.ts";
import { resolveProject } from "../project.ts";

/** `slidebreeze build [folder]`: writes `output/<id>.html` (spec §13). */
export const buildCommand: CommandDefinition = {
  name: "build",
  register(cli, { cwd }) {
    cli
      .command("build [folder]", "Build the presentation into one self-contained HTML file")
      .option("--no-index", "Disable the H slide overview")
      .option("--no-toggle", "Disable the dark/light theme button and T shortcut")
      .example("slidebreeze build")
      .action(async (folder: string | undefined, flags: { index?: boolean; toggle?: boolean }) => {
        const root = resolveProject(cwd, folder);
        const log = {
          info: (message: string) => console.log(`slidebreeze: ${message}`),
          warn: (message: string) => console.warn(`slidebreeze: warning: ${message}`),
        };
        const { file, html } = await buildHtml(root, { log, ...flags }).catch((error: unknown) => {
          throw new CliError(formatBuildError(error, root));
        });
        const size = (Buffer.byteLength(html) / 1024).toFixed(1);
        const shown = relative(cwd, file).replaceAll("\\", "/");
        const absShown = file.replaceAll("\\", "/");
        console.log(`slidebreeze: wrote ${shown.startsWith("..") ? absShown : shown} (${size} KB)`);
      });
  },
};
