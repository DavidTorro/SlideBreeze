import { loadPresentation } from "../../build/project.ts";
import { runCheck, SCREENSHOTS_DIR } from "../../check/run.ts";
import { didYouMean } from "../../schema/errors.ts";
import type { CommandDefinition } from "../command.ts";
import { CliError } from "../errors.ts";
import { resolveProject } from "../project.ts";
import { createReport, formatReport, reportExitCode, useColor } from "../report.ts";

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
      .option("--json", "Print the report as one JSON object, for agents")
      .example("slidebreeze check --slide intro")
      .action(async (folder: string | undefined, options: { slide?: unknown; json?: boolean }) => {
        const root = resolveProject(cwd, folder);
        const slide = checkSlideId(root, options.slide);
        const result = await runCheck(root, slide === undefined ? {} : { slide });
        const report = createReport(result.issues);
        if (options.json) {
          console.log(JSON.stringify({ ...report, screenshots: result.screenshots }, null, 2));
        } else {
          console.log(formatReport(report, { color: useColor(process.stdout) }));
          console.log(
            `${result.screenshots.length} screenshot${result.screenshots.length === 1 ? "" : "s"} in ${SCREENSHOTS_DIR}/ (<slide>@<step>.png): open them to see each step.`,
          );
        }
        return reportExitCode(report);
      });
  },
};
