import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { loadPresentation } from "../build/project.ts";
import { runCheck, screenshotPath } from "../check/run.ts";
import { CliError } from "../cli/errors.ts";
import { createReport, formatReport } from "../cli/report.ts";
import { validateProject } from "../validate/validate.ts";

export interface ThumbnailOptions {
  readonly width?: number;
  readonly slide?: string;
  readonly og?: boolean;
}

/** Validate/check the entire deck before writing any thumbnail, even for a single-slide export. */
export async function runThumbnail(
  root: string,
  options: ThumbnailOptions = {},
): Promise<string[]> {
  const width = options.width ?? 1280;
  if (!Number.isSafeInteger(width) || width < 1) {
    throw new CliError("--width must be a positive whole number.");
  }
  const presentation = loadPresentation(root);
  if (options.slide !== undefined && !presentation.slides.some((s) => s.id === options.slide)) {
    throw new CliError(`There is no slide \`${options.slide}\` in presentation.json.`);
  }
  const validation = validateProject(root);
  if (validation.errors) {
    throw new CliError(
      `thumbnail requires validate to pass with zero errors.\n${formatReport(validation, { color: false })}`,
    );
  }
  // Check already captures every position in Chromium with fonts ready and animations finished.
  // Reuse those PNGs rather than launch a second browser and risk capturing a different state.
  const checked = await runCheck(root);
  const report = createReport(checked.issues);
  if (report.errors) {
    throw new CliError(
      `thumbnail requires check to pass with zero errors.\n${formatReport(report, { color: false })}`,
    );
  }
  const files: string[] = [];
  const slides = checked.positions.filter(
    (p) => p.step === 0 && (options.slide === undefined || p.slide === options.slide),
  );
  mkdirSync(resolve(root, "output/thumbnails"), { recursive: true });
  for (const position of slides) {
    const path = `output/thumbnails/${position.slide}.png`;
    await sharp(resolve(root, screenshotPath(position)))
      .resize(width, Math.max(1, Math.round((width * 9) / 16)))
      .png()
      .toFile(resolve(root, path));
    files.push(path);
  }
  if (options.og) {
    const first = checked.positions.find((p) => p.index === 0 && p.step === 0);
    if (!first) throw new CliError("The presentation has no first slide.");
    const path = "output/og.png";
    await sharp(resolve(root, screenshotPath(first)))
      .resize(1200, 630, { fit: "contain", background: "#808080" })
      .png()
      .toFile(resolve(root, path));
    files.push(path);
  }
  return files;
}
