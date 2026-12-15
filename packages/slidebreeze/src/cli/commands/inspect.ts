import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { IMAGE_PATH } from "../../build/yaml-module.ts";
import { imageKey, slideImage } from "../../inspect/image.ts";
import { startInspect } from "../../inspect/server.ts";
import type { CommandDefinition } from "../command.ts";
import { resolveProject } from "../project.ts";

export const inspectCommand: CommandDefinition = {
  name: "inspect",
  register(cli, { cwd }) {
    cli
      .command("inspect <slide-or-image>", "Open the image coordinate inspector in your browser")
      .option("--key <key>", "Image object in text.yaml (default: image; slide mode only)")
      .example("slidebreeze inspect intro --key workflow_screenshot")
      .example("slidebreeze inspect ./screenshot.png")
      .action(async (input: string, options: { key?: unknown }) => {
        const key = imageKey(options.key);
        const image = resolve(cwd, input);
        const target =
          existsSync(image) || IMAGE_PATH.test(input)
            ? { image, key }
            : slideImage(resolveProject(cwd), input, key);
        const server = await startInspect(target);
        console.log(`slidebreeze: Inspect ${server.url}`);
        console.log(
          "C prints YAML in this terminal. S saves to text.yaml in slide mode. Ctrl+C stops the server.",
        );
      });
  },
};
