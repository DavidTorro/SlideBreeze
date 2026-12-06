import { loadPresentation } from "../../build/project.ts";
import { didYouMean } from "../../schema/errors.ts";
import type { CommandDefinition } from "../command.ts";
import { CliError } from "../errors.ts";
import { resolveProject } from "../project.ts";

/** `--slide` as typed: the id of a slide of the presentation, with a hint for a typo. */
function checkSlideId(root: string, id: unknown): string | undefined {
  if (id === undefined) return undefined;
  const ids = loadPresentation(root).slides.map((slide) => slide.id);
  const value = String(id);
  if (ids.includes(value)) return value;
  const suggestion = didYouMean(value, ids);
  throw new CliError(
    `There is no slide \`${value}\` in presentation.json. ` +
      (suggestion
        ? `Did you mean \`${suggestion}\`?`
        : `Its slides are ${ids.map((s) => `\`${s}\``).join(", ")}.`),
  );
}

/** `slidebreeze check [folder]`: looks at every slide in every step in a real browser (spec §14.2). */
export const checkCommand: CommandDefinition = {
  name: "check",
  register(cli, { cwd }) {
    cli
      .command("check [folder]", "Render every slide in every step and look for visual problems")
      .option("--slide <id>", "Only check this slide")
      .example("slidebreeze check --slide intro")
      .action(async (folder: string | undefined, options: { slide?: unknown }) => {
        const root = resolveProject(cwd, folder);
        const slide = checkSlideId(root, options.slide);
        // Loaded only here: dev and build never load Playwright (spec §14.2).
        const { runCheck } = await import("../../check/run.ts");
        const result = await runCheck(root, slide === undefined ? {} : { slide });
        console.log(`slidebreeze: checked ${result.positions.length} positions.`);
      });
  },
};
