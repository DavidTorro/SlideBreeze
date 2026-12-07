import { validateProject } from "../../validate/validate.ts";
import type { CommandDefinition } from "../command.ts";
import { resolveProject } from "../project.ts";
import { formatReport, reportExitCode, useColor } from "../report.ts";

/** `slidebreeze validate [folder]`: the static review of spec §14.1, without a browser. */
export const validateCommand: CommandDefinition = {
  name: "validate",
  register(cli, { cwd }) {
    cli
      .command(
        "validate [folder]",
        "Review the presentation without a browser (about 1 s) and write the text types",
      )
      .option("--slide <id>", "Review only this slide (and presentation.json)")
      .option("--json", "Print the report as one JSON object, for agents")
      .example("slidebreeze validate")
      .example("slidebreeze validate --slide intro --json")
      .action((folder: string | undefined, options: { slide?: unknown; json?: boolean }) => {
        const root = resolveProject(cwd, folder);
        const slide = options.slide === undefined ? undefined : String(options.slide);
        const report = validateProject(root, {
          writeTypes: true,
          ...(slide === undefined ? {} : { slide }),
        });
        process.stdout.write(
          options.json
            ? `${JSON.stringify(report, null, 2)}\n`
            : formatReport(report, { color: useColor() }),
        );
        return reportExitCode(report);
      });
  },
};
