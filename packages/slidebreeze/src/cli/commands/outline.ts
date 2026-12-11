import { formatPlan, hasOutline, reviewOutline } from "../../outline/review.ts";
import { OUTLINE_FILE } from "../../outline/schema.ts";
import type { CommandDefinition } from "../command.ts";
import { CliError } from "../errors.ts";
import { resolveProject } from "../project.ts";
import { formatReport, reportExitCode, useColor } from "../report.ts";

/**
 * `slidebreeze outline [folder]`: reviews the optional editorial plan in `outline.yaml`
 * (wow-capabilities.md S3). It reads files only: no writes, no network, no generated prose.
 */
export const outlineCommand: CommandDefinition = {
  name: "outline",
  register(cli, { cwd }) {
    cli
      .command(
        "outline [folder]",
        "Review the plan in outline.yaml: sources, slide-count target, composition rhythm (not facts or looks)",
      )
      .option("--deck", "Also compare the plan with the slides of presentation.json")
      .option("--json", "Print the report as one JSON object, for agents")
      .example("slidebreeze outline")
      .example("slidebreeze outline --deck --json")
      .action((folder: string | undefined, options: { deck?: boolean; json?: boolean }) => {
        const root = resolveProject(cwd, folder);
        if (!hasOutline(root)) {
          throw new CliError(
            `No ${OUTLINE_FILE} in ${root}.\n` +
              "An outline is optional: write one to plan the deck before its slides (audience, purpose, duration, sources and chapters of slides), then run `slidebreeze outline` again.",
          );
        }
        const { report, plan } = reviewOutline(root, { deck: options.deck === true });
        process.stdout.write(
          options.json
            ? `${JSON.stringify({ ...report, plan }, null, 2)}\n`
            : formatReport(report, { color: useColor() }) + (plan ? formatPlan(plan) : ""),
        );
        return reportExitCode(report);
      });
  },
};
