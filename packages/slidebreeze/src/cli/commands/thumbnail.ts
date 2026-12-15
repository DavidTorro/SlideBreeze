import { runThumbnail } from "../../thumbnail/run.ts";
import type { CommandDefinition } from "../command.ts";
import { resolveProject } from "../project.ts";

export const thumbnailCommand: CommandDefinition = {
  name: "thumbnail",
  register(cli, { cwd }) {
    cli
      .command("thumbnail [folder]", "Export first-step PNG previews after validate and check pass")
      .option("--width <px>", "Thumbnail width (default: 1280; keeps 16:9)")
      .option("--slide <id>", "Export only this slide (the entire deck is still checked)")
      .option("--og", "Also write output/og.png from the first slide at 1200×630")
      .example("slidebreeze thumbnail --width 640 --slide intro --og")
      .action(
        async (
          folder: string | undefined,
          options: { width?: unknown; slide?: unknown; og?: boolean },
        ) => {
          const files = await runThumbnail(resolveProject(cwd, folder), {
            ...(options.width === undefined ? {} : { width: Number(options.width) }),
            ...(options.slide === undefined ? {} : { slide: String(options.slide) }),
            ...(options.og ? { og: true } : {}),
          });
          for (const file of files) console.log(`slidebreeze: wrote ${file}`);
        },
      );
  },
};
