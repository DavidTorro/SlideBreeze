import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { slideDir } from "../build/project.ts";
import { SLIDE_STYLE_FILE } from "../build/slide-css.ts";
import { GLOBAL_STYLE_FILE } from "../build/styles.ts";
import type { Issue } from "../cli/report.ts";
import type { Presentation } from "../schema/presentation.ts";
import type { PageImage, PageSlide } from "./page.ts";
import type { KeyPosition } from "./yaml-keys.ts";

/** What a run knows when it turns slides and requests into problems. */
export interface ResourceContext {
  readonly root: string;
  readonly presentation: Presentation;
  readonly findKey: (file: string, key: string) => KeyPosition | undefined;
  /** Image requests that failed (an error status, or no answer), not counting blocked ones. */
  readonly failed: ReadonlySet<string>;
  /** Requests to anything but the local server, blocked (spec §19). */
  readonly blocked: ReadonlySet<string>;
}

const FILE =
  /(?:^|[\s`'"(])((?:[\w@.-]+\/)*[\w@.-]+\.(?:tsx|ts|jsx|js|ya?ml|css|json))(?::(\d+)(?::(\d+))?)?/g;

/**
 * The first file of the project named in an error message (`styles/global.css:1:0: …`,
 * "Missing text `nope` in slides/a/text.yaml"), with its line and column when they follow it.
 */
export function fileInMessage(
  message: string,
  root: string,
): Pick<Issue, "file" | "line" | "column"> | undefined {
  for (const match of message.matchAll(FILE)) {
    const [, file, line, column] = match;
    if (file === undefined || !existsSync(resolve(root, file))) continue;
    return {
      file,
      ...(line === undefined ? {} : { line: Number(line) }),
      ...(column === undefined ? {} : { column: Number(column) }),
    };
  }
  return undefined;
}

/** The error screen of `dev` for the whole presentation (spec §14.3): one error. */
export function presentationIssue(message: string, root: string): Issue {
  return {
    severity: "error",
    rule: "presentation-error",
    ...(fileInMessage(message, root) ?? { file: "presentation.json" }),
    message,
    hint: "Fix this first: until then no slide can be shown or checked.",
  };
}

/** A slide that shows its error box instead of its design (spec §14.3). */
export function slideErrorIssue(message: string, slide: string, root: string, design: string) {
  const issue: Issue = {
    severity: "error",
    rule: "slide-error",
    ...(fileInMessage(message, root) ?? { file: design }),
    slide,
    message,
    hint: "dev shows the same error on the slide; fix it and run check again.",
  };
  return issue;
}

/** The address of a request as people write it: the path for the local server, all of it else. */
const shown = (url: string, local: boolean): string => {
  if (!local) return url;
  try {
    return decodeURIComponent(new URL(url).pathname);
  } catch {
    return url;
  }
};

/** Where an image of a slide is reported: its `text.yaml` and key, or the design. */
function imagePlace(
  image: PageImage,
  slide: string,
  design: string,
  context: ResourceContext,
): Pick<Issue, "file" | "line" | "column" | "key" | "slide"> {
  const [first] = image.keys;
  if (image.file === null || first === undefined) return { file: design, slide };
  const position = context.findKey(image.file, first);
  return {
    file: image.file,
    ...(position ? { line: position.line, column: position.column } : {}),
    key: image.keys.join(", "),
    slide,
  };
}

const remoteIssue = (url: string, where: Pick<Issue, "file">): Issue => ({
  severity: "warning",
  rule: "remote-resource",
  ...where,
  message: `${url} is on the internet. check blocks it, so it is missing from the screenshots.`,
  hint: "The build downloads and embeds it; a copy in the slide folder is safer and works offline.",
});

/** The problems of the images of one slide: remote ones blocked, local ones that did not load. */
export function imageIssues(
  page: PageSlide,
  slide: string,
  design: string,
  context: ResourceContext,
): Issue[] {
  const issues: Issue[] = [];
  for (const image of page.images) {
    const where = imagePlace(image, slide, design, context);
    if (context.blocked.has(image.src)) {
      issues.push(remoteIssue(image.src, where));
    } else if (image.broken) {
      issues.push({
        severity: "error",
        rule: "image-not-loaded",
        ...where,
        message: `The image ${shown(image.src, true)} does not load: it is missing or not a picture the browser can show.`,
        hint: "Check the path, which starts at the slide folder, and that the file is a real PNG, JPG, WebP, AVIF, GIF or SVG.",
      });
    }
  }
  return issues;
}

/** The CSS files of the project: each slide's `style.css` and `styles/global.css`. */
function cssFiles(context: ResourceContext): { file: string; slide?: string; source: string }[] {
  const files: { file: string; slide?: string }[] = [
    ...context.presentation.slides.map((slide) => ({
      file: `${slideDir(slide.dir)}/${SLIDE_STYLE_FILE}`,
      slide: slide.id,
    })),
    { file: GLOBAL_STYLE_FILE },
  ];
  return files.flatMap((entry) => {
    const path = resolve(context.root, entry.file);
    return existsSync(path) ? [{ ...entry, source: readFileSync(path, "utf8") }] : [];
  });
}

/**
 * Requests that no `<img>` explains, such as a CSS `url()`: reported in the CSS file that names
 * them (by their path, or their file name), else as a problem of the presentation.
 *
 * @param explained Addresses already reported through an image.
 */
export function cssIssues(context: ResourceContext, explained: ReadonlySet<string>): Issue[] {
  const files = cssFiles(context);
  const issues: Issue[] = [];
  const locate = (url: string, local: boolean): Pick<Issue, "file" | "line" | "slide"> => {
    const path = shown(url, local);
    const name = path.split("/").pop() ?? path;
    for (const candidate of [path, name]) {
      for (const css of files) {
        const at = css.source.indexOf(candidate);
        if (at === -1) continue;
        return {
          file: css.file,
          line: css.source.slice(0, at).split("\n").length,
          ...(css.slide === undefined ? {} : { slide: css.slide }),
        };
      }
    }
    return { file: "presentation.json" };
  };
  for (const url of context.failed) {
    if (explained.has(url)) continue;
    issues.push({
      severity: "error",
      rule: "image-not-loaded",
      ...locate(url, true),
      message: `The image ${shown(url, true)} named in the CSS does not load: the file is missing.`,
      hint: "Check the path in url(): a relative path starts at the CSS file; or add the image.",
    });
  }
  for (const url of context.blocked) {
    if (explained.has(url)) continue;
    issues.push(remoteIssue(url, locate(url, false)));
  }
  return issues;
}
