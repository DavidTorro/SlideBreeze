import { addSlide } from "../add-slide.ts";
import type { CommandDefinition } from "../command.ts";
import { CliError } from "../errors.ts";
import { resolveProject } from "../project.ts";

/** What `add` can create. Only slides for now. */
const KINDS = ["slide"] as const;

/** `slidebreeze add slide <name>`: a new slide folder, added to the manifest (spec §14). */
export const addCommand: CommandDefinition = {
  name: "add",
  register(cli, { cwd }) {
    cli
      .command("add <kind> <name>", "Add a slide: base slide.tsx and text.yaml, in the manifest")
      .usage("add slide <name> [--after <id>]")
      .option("--after <id>", "Place the new slide after this one (default: at the end)")
      .example("slidebreeze add slide data")
      .example("slidebreeze add slide data --after intro")
      .action((kind: string, name: string, options: { after?: unknown }) => {
        if (!(KINDS as readonly string[]).includes(kind)) {
          throw new CliError(
            `\`slidebreeze add\` only adds slides. Did you mean \`slidebreeze add slide ${name}\`?`,
          );
        }
        const root = resolveProject(cwd);
        const after = options.after === undefined ? undefined : String(options.after);
        const added = addSlide(root, String(name), after === undefined ? {} : { after });
        console.log(
          `slidebreeze: Added slide "${name}" in ${added.dir} (${added.position} of ${added.total}).`,
        );
        console.log(`Edit ${added.dir}/slide.tsx for the design and text.yaml for the texts.`);
      });
  },
};
