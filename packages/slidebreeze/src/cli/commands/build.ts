import { relative } from "node:path";
import { buildHtml } from "../../build/build-html.ts";
import type { CommandDefinition } from "../command.ts";
import { resolveProject } from "../project.ts";

/** `slidebreeze build [folder]`: writes `output/<id>.html` (spec §13). */
export const buildCommand: CommandDefinition = {
  name: "build",
  register(cli, { cwd }) {
    cli
      .command("build [folder]", "Build the presentation into one self-contained HTML file")
      .example("slidebreeze build")
      .action(async (folder: string | undefined) => {
        const root = resolveProject(cwd, folder);
        const { file, html } = await buildHtml(root);
        const size = (Buffer.byteLength(html) / 1024).toFixed(1);
        console.log(`slidebreeze: wrote ${relative(cwd, file) || file} (${size} KB)`);
      });
  },
};
