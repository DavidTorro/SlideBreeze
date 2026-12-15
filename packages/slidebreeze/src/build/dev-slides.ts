import { existsSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { isAbsolute, relative, resolve, sep } from "node:path";
import type { Logger, ViteDevServer } from "vite";
import { formatBuildError } from "./errors.ts";
import { loadPresentation, slideDir } from "./project.ts";
import { SLIDE_STYLE_FILE } from "./slide-css.ts";

/** The module of the `dev` page shown while the whole presentation has an error. */
export const ERROR_SCREEN_URL = "/@slidebreeze/error-screen";
/** Bands around the error screen: a dark red that tells it apart from any theme. */
const ERROR_LETTERBOX = "#1f0707";

/**
 * Code of the error screen: the scaled stage of every presentation, with the error box filling the
 * canvas. The message comes from the page, so the module itself never changes.
 */
export const ERROR_SCREEN_CODE = `import { createStage, showError } from "slidebreeze/internal";

const message = JSON.parse(document.getElementById("slidebreeze-error").textContent);
const stage = createStage(document.getElementById("slidebreeze"), { letterbox: "${ERROR_LETTERBOX}" });
showError(new Error(message), stage.canvas, { log: false });
`;

/**
 * The `dev` page while the whole presentation has an error (\`presentation.json\`, the theme,
 * \`styles/global.css\`): the message drawn over the canvas, where slide errors show too. Saving a
 * fix reloads the page.
 */
export function errorPageHtml(message: string): string {
  // As data in a JSON script: "<" is escaped so the text can never end the element.
  const data = JSON.stringify(message).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>SlideBreeze: error</title>
  </head>
  <body>
    <div id="slidebreeze"></div>
    <script type="application/json" id="slidebreeze-error">${data}</script>
    <script type="module" src="${ERROR_SCREEN_URL}"></script>
  </body>
</html>
`;
}

/** Where the `dev` page asks why a slide cannot be loaded: `?index=<position>`. */
export const SLIDE_ERROR_URL = "/@slidebreeze/slide-error";

/** One slide as the generated entry sees it. */
export interface EntrySlide {
  /** Slide folder relative to the root, POSIX. */
  readonly dir: string;
  /** JSON string literals of its `slide.tsx`, `text.yaml` and, if any, `style.css` URLs. */
  readonly urls: readonly string[];
  /** Object fields of the slide (`id: "intro", dir: …`), as code. */
  readonly fields: string;
}

/** The URLs of a slide's own files, in the order the entry imports them. */
export const slideUrls = (dir: string, styled: boolean): string[] => [
  `/${dir}/slide.tsx`,
  `/${dir}/text.yaml`,
  ...(styled ? [`/${dir}/${SLIDE_STYLE_FILE}`] : []),
];

/**
 * The body of the `dev` entry. Each slide is loaded on its own with `import()`, so a file that does
 * not compile breaks only its slide: the slide shows the error `dev` formats (file, line, code) and
 * the others work. After every hot update, even one whose new code failed to load, each touched
 * slide asks `dev` again: the error goes away, without a reload, once the fix is saved.
 *
 * @param start Code that creates `stage`, then `deck` from `sources`, then `player`.
 */
export function devEntryBody(
  slides: readonly EntrySlide[],
  start: (sources: string) => string,
  playbackIndexes?: readonly number[],
): string {
  const loads = slides.map(
    (slide, index) =>
      `  load(${index}, [${slide.urls.map((url) => `import(${url})`).join(", ")}]),`,
  );
  const sources = slides.map((slide, index) => `  { ${slide.fields}, ...source(${index}) },`);
  const accepts = slides.map(
    (slide, index) =>
      `  import.meta.hot.accept([${slide.urls.join(", ")}], ([nextSlide, nextText]) => fresh(${index}, nextSlide, nextText));`,
  );
  const dirs = JSON.stringify(slides.map((slide) => slide.dir));
  return `
/** Why dev cannot load slide \`index\`, formatted with file, line and code; null when it can. */
const slideError = async (index) => {
  const response = await fetch(${JSON.stringify(SLIDE_ERROR_URL)} + "?index=" + index);
  return (await response.json()).error;
};
const NOT_LOADED = "This slide could not be loaded. Save one of its files to try again.";

/** Loads the files of one slide; one that fails leaves the slide with the error dev reports. */
const load = async (index, imports) => {
  const results = await Promise.allSettled(imports);
  const value = (position) =>
    results[position]?.status === "fulfilled" ? results[position].value : undefined;
  const state = { module: value(0), text: value(1)?.default, failed: false, fresh: false };
  if (results.every((result) => result.status === "fulfilled")) return state;
  state.failed = true;
  state.error = (await slideError(index)) ?? NOT_LOADED;
  return state;
};

const states = await Promise.all([
${loads.join("\n")}
]);
const source = (index) => {
  const state = states[index];
  if (state.failed) return { module: {}, text: { file: "", data: {} }, error: state.error };
  return { module: state.module, text: state.text };
};
${start(`[\n${sources.join("\n")}\n]`)}

if (import.meta.hot) {
  const dirs = ${dirs};
  ${playbackIndexes ? `const playbackIndexes = ${JSON.stringify(playbackIndexes)};` : ""}
  /** New code or text of a slide; failed loads arrive as undefined and change nothing. */
  const fresh = (index, nextSlide, nextText) => {
    const state = states[index];
    if (nextSlide) state.module = nextSlide;
    if (nextText) state.text = nextText.default;
    if (nextSlide || nextText) state.fresh = true;
  };
${accepts.join("\n")}
  import.meta.hot.on("vite:afterUpdate", async ({ updates }) => {
    const touched = new Set();
    for (const update of updates) {
      for (const path of [update.path, update.acceptedPath]) {
        const index = dirs.findIndex((dir) => path.startsWith("/" + dir + "/"));
        if (index !== -1) touched.add(index);
      }
    }
    for (const index of touched) {
      const state = states[index];
      const error = await slideError(index);
      if (error !== null) {
        state.failed = true;
        player.update(${playbackIndexes ? "playbackIndexes[index]" : "index"}, { error });
      } else if ((state.fresh || state.failed) && state.module && state.text) {
        state.failed = false;
        player.update(${playbackIndexes ? "playbackIndexes[index]" : "index"}, { module: state.module, text: state.text, error: undefined });
      }
      state.fresh = false;
    }
  });
}
`;
}

const isInside = (root: string, file: string): boolean => {
  const path = relative(root, file);
  return path !== "" && !path.startsWith("..") && !isAbsolute(path);
};

/**
 * Why slide `index` cannot be loaded, formatted with file, line and code; `null` when every file of
 * the slide compiles. Transforms its files and every file of the project they import, as the
 * browser would, so an error in a component the slide imports is found too.
 */
export async function slideError(
  server: ViteDevServer,
  root: string,
  index: number,
): Promise<string | null> {
  try {
    const slide = loadPresentation(root).slides[index];
    if (!slide) return null;
    const dir = slideDir(slide.dir);
    const styled = existsSync(resolve(root, dir, SLIDE_STYLE_FILE));
    const environment = server.environments.client;
    const seen = new Set<string>();
    const visit = async (url: string): Promise<void> => {
      if (seen.has(url)) return;
      seen.add(url);
      await environment.transformRequest(url);
      const module = await environment.moduleGraph.getModuleByUrl(url);
      for (const imported of module?.importedModules ?? []) {
        const file = imported.file;
        if (file && isInside(root, file) && !file.split(sep).includes("node_modules")) {
          await visit(imported.url);
        }
      }
    };
    for (const url of slideUrls(dir, styled)) await visit(url);
    return null;
  } catch (error) {
    return formatBuildError(error, root);
  }
}

/**
 * Answers the `dev` page when it asks why a slide cannot be loaded (`SLIDE_ERROR_URL?index=n`)
 * with `{ "error": string | null }`.
 */
export function slideErrorMiddleware(
  server: ViteDevServer,
  root: string,
): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  return async (req, res) => {
    const query = new URLSearchParams(req.url?.split("?")[1] ?? "");
    const error = await slideError(server, root, Number(query.get("index")));
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify({ error }));
  };
}

export interface DevErrorHandler {
  /** Prints an error in the terminal of `dev`, unless it is the one printed last. */
  readonly log: (message: string) => void;
  readonly handle: (
    error: unknown,
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ) => void;
  /** Forgets the last error printed, so the same error is printed again after a file changes. */
  readonly reset: () => void;
}

/**
 * Takes the place of Vite's error handler for files served in `dev`: prints the error in the
 * terminal of `dev` with the same text the slide shows (once, until a file changes) and answers
 * with it, without Vite's overlay, which would cover the whole presentation.
 */
export function devErrorHandler(root: string, logger: Logger): DevErrorHandler {
  let last = "";
  const log = (message: string): void => {
    if (message === last) return;
    last = message;
    logger.error(`\nError: ${message}\n`);
  };
  return {
    log,
    handle: (error: unknown, _req: IncomingMessage, res: ServerResponse, _next: () => void) => {
      const message = formatBuildError(error, root);
      log(message);
      res.statusCode = 500;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end(message);
    },
    reset: () => {
      last = "";
    },
  };
}
