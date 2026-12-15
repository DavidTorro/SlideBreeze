import { resolve } from "node:path";
import { addImage, imageKey } from "../../inspect/image.ts";
import { addSlide } from "../add-slide.ts";
import type { CommandDefinition } from "../command.ts";
import { CliError } from "../errors.ts";
import { resolveProject } from "../project.ts";

/** What `add` can create. */
const KINDS = ["slide", "image"] as const;

/** Creates slides (spec §14) or registers an image in an existing slide's YAML. */
export const addCommand: CommandDefinition = {
  name: "add",
  register(cli, { cwd }) {
    cli
      .command("add <kind> <name> [path]", "Add a slide, or copy an image into an existing slide")
      .usage("add slide <name> [--after <id>] | add image <slide-id> <path> [--key <key>]")
      .option("--after <id>", "Place the new slide after this one (default: at the end)")
      .option("--key <key>", "Image key in text.yaml (default: image; add image only)")
      .example("slidebreeze add slide data")
      .example("slidebreeze add slide data --after intro")
      .example("slidebreeze add image intro screenshot.png --key workflow_screenshot")
      .action(
        async (
          kind: string,
          name: string,
          path: string | undefined,
          options: { after?: unknown; key?: unknown },
        ) => {
          if (!(KINDS as readonly string[]).includes(kind)) {
            throw new CliError(
              `\`slidebreeze add\` adds slides and images. Did you mean \`slidebreeze add slide ${name}\`?`,
            );
          }
          if (kind === "image") {
            if (!path) {
              throw new CliError("Usage: slidebreeze add image <slide-id> <path> [--key <key>]");
            }
            if (options.after !== undefined) {
              throw new CliError("--after is only available for add slide.");
            }
            const key = imageKey(options.key);
            const file = await addImage(resolveProject(cwd), name, resolve(cwd, path), key);
            console.log(`slidebreeze: Added image "${file}" to slide "${name}" (key: ${key}).`);
            return;
          }
          // Keep the original parser's rejection of additional slide arguments/options.
          if (path !== undefined) throw new CliError(`Unused args: \`${path}\``);
          if (options.key !== undefined) throw new CliError("Unknown option `--key`");
          const root = resolveProject(cwd);
          const after = options.after === undefined ? undefined : String(options.after);
          const added = addSlide(root, String(name), after === undefined ? {} : { after });
          console.log(
            `slidebreeze: Added slide "${name}" in ${added.dir} (${added.position} of ${added.total}).`,
          );
          console.log(`Edit ${added.dir}/slide.tsx for the design and text.yaml for the texts.`);
        },
      );
  },
};
