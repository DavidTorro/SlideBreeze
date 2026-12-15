import { relative } from "node:path";
import { formatBuildError } from "../../build/errors.ts";
import { loadPresentation, playbackSlides } from "../../build/project.ts";
import { checkPdfKind, describeSlides, parseSlides } from "../../pdf/options.ts";
import { runPdf } from "../../pdf/run.ts";
import type { CommandDefinition } from "../command.ts";
import { CliError } from "../errors.ts";
import { resolveProject } from "../project.ts";

interface PdfFlags {
  readonly steps?: boolean;
  readonly notes?: boolean;
  readonly slides?: unknown;
  readonly raster?: boolean;
  readonly vector?: boolean;
}

const kilobytes = (bytes: number): string => `${(bytes / 1024).toFixed(1)} KB`;

/**
 * `slidebreeze pdf [folder]`: builds the final HTML and prints it with headless Chromium to
 * `output/pdf/<id>.pdf`, `<id>-steps.pdf` or `<id>-notes.pdf` (spec §15).
 */
export const pdfCommand: CommandDefinition = {
  name: "pdf",
  register(cli, { cwd }) {
    cli
      .command(
        "pdf [folder]",
        "Build the presentation and print it to a PDF in output/pdf/, each slide in its final state",
      )
      .option("--steps", "One page per step of each slide (<id>-steps.pdf)")
      .option("--notes", "A4 portrait pages, the slide above its speaker notes (<id>-notes.pdf)")
      .option("--slides <list>", "Only these slides, counted from 1: 3, 2-4 or 1,3,5-7")
      .option(
        "--raster",
        "Each page as a screenshot at twice the size, for effects that do not print well",
      )
      .option(
        "--vector",
        "Vector PDF with selectable text (the default; kept for backward compatibility)",
      )
      .example("slidebreeze pdf --slides 2-4")
      .example("slidebreeze pdf --notes")
      .action(async (folder: string | undefined, flags: PdfFlags) => {
        const started = performance.now();
        const root = resolveProject(cwd, folder);
        // Every option is checked before anything is built or written.
        const kind = checkPdfKind(flags);
        let presentation: ReturnType<typeof loadPresentation>;
        try {
          presentation = loadPresentation(root);
        } catch (error) {
          throw new CliError(formatBuildError(error, root));
        }
        const playback = playbackSlides(presentation);
        const slides = parseSlides(flags.slides, playback.length);
        const shown = (file: string): string => {
          const path = relative(cwd, file).replaceAll("\\", "/");
          return path.startsWith("..") ? file.replaceAll("\\", "/") : path;
        };
        const result = await runPdf(root, {
          kind,
          ...(slides === undefined ? {} : { slides }),
          raster: flags.raster === true && flags.vector !== true,
          onBuilt: (html) =>
            console.log(`slidebreeze: wrote ${shown(html.file)} (${kilobytes(html.bytes)})`),
          log: {
            info: (message: string) => console.log(`slidebreeze: ${message}`),
            warn: (message: string) => console.warn(`slidebreeze: warning: ${message}`),
          },
        });
        const seconds = ((performance.now() - started) / 1000).toFixed(1);
        const pages = `${result.pages} page${result.pages === 1 ? "" : "s"}`;
        const which =
          slides === undefined
            ? ""
            : ` with ${describeSlides(
                result.slides,
                playback.map((slide) => slide.id),
              )}`;
        console.log(
          `slidebreeze: wrote ${shown(result.file)} (${pages}, ${kilobytes(result.bytes)}, ${seconds} s)${which}`,
        );
      });
  },
};
