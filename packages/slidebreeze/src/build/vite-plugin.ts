import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import type { Plugin, ResolvedConfig } from "vite";
import { ProjectFileError } from "../schema/errors.ts";
import type { Presentation } from "../schema/presentation.ts";
import { buildAssets, inlineCssImages } from "./build-assets.ts";
import {
  devEntryBody,
  devErrorHandler,
  type EntrySlide,
  ERROR_SCREEN_CODE,
  ERROR_SCREEN_URL,
  errorPageHtml,
  SLIDE_ERROR_URL,
  slideErrorMiddleware,
  slideUrls,
} from "./dev-slides.ts";
import { formatBuildError } from "./errors.ts";
import {
  BUNDLED_FONTS_DIR,
  BUNDLED_FONTS_URL,
  fontDevUrl,
  isBundledFontFile,
  themeFontCss,
  themeFontFaces,
} from "./fonts.ts";
import { pageHtml } from "./html.ts";
import { loadPresentation, playbackSlides, SLIDE_FILES, slideDir, stageTheme } from "./project.ts";
import {
  isRemoteImageUrl,
  isRemoteVideoUrl,
  RemoteError,
  remoteDataUri,
  remoteMessage,
} from "./remote.ts";
import { SLIDE_STYLE_FILE, scopeSlideCss } from "./slide-css.ts";
import { GLOBAL_STYLE_FILE, stylesCss } from "./styles.ts";
import { writeTextTypes } from "./text-types.ts";
import { findYamlValues, keyPath, TextYamlError, toPosix, yamlToModule } from "./yaml-module.ts";

/** Root folder of this package, whose runtime the slides and the entry import. */
export const PACKAGE_DIR = fileURLToPath(new URL("../..", import.meta.url));
// In the monorepo (src/build/vite-plugin.ts) point to src/; compiled (dist/build/) point to dist/.
const USING_DIST = import.meta.url.includes("/dist/");
const runtimeFile = (name: string): string =>
  USING_DIST
    ? resolve(PACKAGE_DIR, "dist", name.replace(/\.ts$/, ".mjs"))
    : resolve(PACKAGE_DIR, "src", name);

/**
 * The framework imports of slides and of the entry, pointed at this package's own files: a project
 * always runs the runtime of the `slidebreeze` that builds it, wherever that package is installed or
 * linked from.
 */
export const FRAMEWORK_ALIASES = [
  { find: /^slidebreeze$/, replacement: runtimeFile("index.ts") },
  { find: /^slidebreeze\/jsx-runtime$/, replacement: runtimeFile("runtime/jsx-runtime.ts") },
  {
    find: /^slidebreeze\/jsx-dev-runtime$/,
    replacement: runtimeFile("runtime/jsx-dev-runtime.ts"),
  },
  { find: /^slidebreeze\/internal$/, replacement: runtimeFile("runtime/internal.ts") },
  { find: /^slidebreeze\/icons$/, replacement: runtimeFile("runtime/icons.ts") },
  { find: /^slidebreeze\/visuals$/, replacement: runtimeFile("runtime/visuals/index.ts") },
];

/** The generated entry module: builds the stage and mounts the slide. Also the build input. */
export const ENTRY_URL = "/@slidebreeze/entry";
const ENTRY_ID = "\0slidebreeze:entry";
/** The generated Tailwind stylesheet, imported by the entry (spec §12). */
export const STYLES_URL = "/@slidebreeze/styles.css";
const STYLES_ID = "\0slidebreeze:styles.css";
const ERROR_SCREEN_ID = "\0slidebreeze:error-screen";
const TEXT_FILE = /[\\/]text\.ya?ml$/;

/**
 * Code of the entry: builds the scaled stage, imports every slide and its text in the order of
 * `presentation.json`, mounts them all on the canvas and starts the player (steps, controls,
 * address, overview). The final HTML imports the slides statically, into one script. In `dev` each
 * slide loads on its own and hot-updates on its own, so a slide that does not compile shows its
 * error in its place (see `devEntryBody`); the final HTML gets none of that code.
 *
 * @param styled For each slide, whether its folder has a `style.css` to import.
 */
export function entryCode(
  presentation: Presentation,
  hot: boolean,
  styled: readonly boolean[] = [],
  options: { index?: boolean; toggle?: boolean } = {},
): string {
  const slides: EntrySlide[] = presentation.slides.map((slide, index) => {
    const dir = slideDir(slide.dir);
    const fields = [
      `id: ${JSON.stringify(slide.id)}`,
      `dir: ${JSON.stringify(dir)}`,
      ...(slide.section === undefined ? [] : [`section: ${JSON.stringify(slide.section)}`]),
    ].join(", ");
    const urls = slideUrls(dir, styled[index] ?? false).map((url) => JSON.stringify(url));
    return { dir, urls, fields };
  });
  const stageOptions = JSON.stringify({
    letterbox: stageTheme(presentation).letterbox,
    ...(presentation.theme?.dark ? { dark: true } : {}),
  });
  // dev marks each element that shows a YAML value with its file and key, for check (spec §14.2).
  const playback = playbackSlides(presentation);
  const playbackIndexes = presentation.slides.map((slide) =>
    playback.findIndex((entry) => entry.id === slide.id),
  );
  const deckOptions = JSON.stringify({
    lang: presentation.lang,
    sections: presentation.sections,
    ...(hot ? { marks: true } : {}),
  });
  const playerOptions = JSON.stringify({
    progress: presentation.progress,
    transitions: playback.map((slide) => slide.transition ?? presentation.transition),
    ...(options.index === false ? { index: false } : {}),
    ...(presentation.theme?.dark && options.toggle !== false
      ? { toggle: true, themeKey: `slidebreeze-theme:${presentation.id}` }
      : {}),
    showSectionProgress: presentation.showSectionProgress,
    sectionBreak: presentation.sectionBreak,
    ...(hot ? { dev: true } : {}),
  });
  const start = (sources: string): string => `
const stage = createStage(document.getElementById("slidebreeze"), ${stageOptions});
const deck = createDeck(stage.canvas, ${sources}, ${deckOptions});
const player = startPlayer(deck, ${playerOptions});`;
  const head = `import ${JSON.stringify(STYLES_URL)};
import { createDeck, createStage, startPlayer } from "slidebreeze/internal";`;
  if (hot)
    return `${head}
${devEntryBody(slides, start, presentation.sections ? playbackIndexes : undefined)}`;

  const imports = slides.flatMap((slide, index) => [
    `import * as slide${index} from ${slide.urls[0]};`,
    `import text${index} from ${slide.urls[1]};`,
    ...slide.urls.slice(2).map((url) => `import ${url};`),
  ]);
  const sources = slides.map(
    (slide, index) => `  { ${slide.fields}, module: slide${index}, text: text${index} },`,
  );
  return `${head}
${imports.join("\n")}
${start(`[\n${sources.join("\n")}\n]`)}
`;
}

/**
 * Vite plugins for SlideBreeze presentations: compiles JSX with the SlideBreeze runtime, loads each
 * slide's `text.yaml`, keeps its types in `.slidebreeze/types` up to date, generates the Tailwind
 * stylesheet of the slides, and serves the presentation in `dev` without an `index.html` file.
 */
export default function slidebreeze(options: { index?: boolean; toggle?: boolean } = {}): Plugin[] {
  return [core(options), slideStyles(), buildAssets(), ...tailwindcss()];
}

/** The slide whose folder holds this `style.css`, if the file belongs to one. */
function slideOfStyle(root: string, file: string): { id: string; dir: string } | undefined {
  if (basename(file) !== SLIDE_STYLE_FILE) return undefined;
  return loadPresentation(root)
    .slides.map((slide) => ({ id: slide.id, dir: slideDir(slide.dir) }))
    .find((slide) => resolve(root, slide.dir, SLIDE_STYLE_FILE) === file);
}

/**
 * Applies each slide's `style.css` only to its own slide (spec §12). It runs before Vite's own CSS
 * handling, so the rewritten selectors are what `dev` serves and what the build inlines.
 */
function slideStyles(): Plugin {
  let root: string;
  let building = false;
  return {
    name: "slidebreeze:slide-styles",
    enforce: "pre",
    configResolved(resolved) {
      root = resolved.root;
      building = resolved.command === "build";
    },
    async transform(code, id) {
      const file = resolve(id.split("?")[0] ?? id);
      if (!file.endsWith(SLIDE_STYLE_FILE)) return undefined;
      try {
        const slide = slideOfStyle(root, file);
        if (!slide) return undefined;
        // The final HTML carries its images optimized; dev serves the original files.
        const source = building ? await inlineCssImages(code, file, root) : code;
        const css = scopeSlideCss(source, {
          id: slide.id,
          file: `${slide.dir}/${SLIDE_STYLE_FILE}`,
        });
        return { code: css, map: null };
      } catch (error) {
        this.error((error as Error).message);
      }
    },
  };
}

/**
 * The remote images of a `text.yaml` (values like `https://…/photo.jpg`), downloaded, checked and
 * as data URIs, for the final HTML (spec §13, §19).
 *
 * @throws TextYamlError with the key and its place when one cannot be used.
 */
async function remoteYamlImages(
  source: string,
  id: string,
  root: string,
): Promise<Map<string, string>> {
  const file = toPosix(relative(root, id));
  const inline = new Map<string, string>();
  const remote = (value: string): boolean => isRemoteImageUrl(value) || isRemoteVideoUrl(value);
  for (const { value, path, position } of findYamlValues(source, file, remote)) {
    if (inline.has(value)) continue;
    if (isRemoteVideoUrl(value)) {
      throw new TextYamlError(
        `\`${value}\` (key \`${keyPath(path)}\`) is a video on the internet, and the final HTML makes ` +
          "no network requests (spec §13): save a short clip in the slide folder and use its path.",
        file,
        position,
      );
    }
    try {
      inline.set(value, await remoteDataUri(root, value, "image"));
    } catch (error) {
      if (!(error instanceof RemoteError)) throw error;
      const where = ` (key \`${keyPath(path)}\`)`;
      throw new TextYamlError(remoteMessage(value, error.message, where), file, position);
    }
  }
  return inline;
}

/** Match watcher aliases to Vite's native real paths, including files just removed. */
function watchPath(path: string): string {
  const absolute = resolve(path);
  let ancestor = absolute;
  for (;;) {
    try {
      return toPosix(resolve(realpathSync.native(ancestor), relative(ancestor, absolute)));
    } catch (error) {
      // An unlink can remove the parent too: resolve the nearest surviving ancestor.
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT" && code !== "ENOTDIR") return toPosix(absolute);
      const parent = dirname(ancestor);
      if (parent === ancestor) return toPosix(absolute);
      ancestor = parent;
    }
  }
}

function core(options: { index?: boolean; toggle?: boolean }): Plugin {
  let config: ResolvedConfig;

  /** Regenerates text types. A broken YAML keeps its old types; the transform reports the error. */
  const updateTypes = (dirs?: string[]): void => {
    try {
      writeTextTypes(config.root, dirs);
    } catch (error) {
      // The slide or the page shows these, and dev prints them once.
      if (error instanceof TextYamlError || error instanceof ProjectFileError) return;
      config.logger.warn(`slidebreeze: text types not updated: ${(error as Error).message}`);
    }
  };

  return {
    name: "slidebreeze",

    config() {
      return {
        oxc: { jsx: { runtime: "automatic", importSource: "slidebreeze" } },
        resolve: { alias: FRAMEWORK_ALIASES },
        // The SDK already ships ESM. Rebundling its virtual-entry imports can trigger late reloads.
        // Exclude only our package; consumer CommonJS dependencies still need Vite's optimizer.
        optimizeDeps: { exclude: ["slidebreeze"] },
        appType: "custom",
        // Errors show on the slide they belong to, never in an overlay over the presentation.
        server: { hmr: { overlay: false } },
      };
    },

    configResolved(resolved) {
      config = resolved;
    },

    buildStart() {
      updateTypes();
    },

    configureServer(server) {
      const manifestPath = watchPath(resolve(config.root, "presentation.json"));
      const globalStylePath = watchPath(resolve(config.root, GLOBAL_STYLE_FILE));
      server.watcher.add([manifestPath, globalStylePath]);
      /** The entry is generated from presentation.json: drop the cached one and reload the page. */
      const reloadEntry = (): void => {
        // These virtual modules inline the manifest and global CSS, so Vite cannot
        // infer their file dependencies. Invalidate before telling the browser to reload.
        for (const environment of Object.values(server.environments)) {
          for (const id of [ENTRY_ID, STYLES_ID]) {
            const module = environment.moduleGraph.getModuleById(id);
            if (module) environment.moduleGraph.invalidateModule(module);
          }
        }
        server.ws?.send({ type: "full-reload" });
      };
      const errors = devErrorHandler(config.root, config.logger);
      /**
       * A file that appears or disappears in a slide folder (an image the YAML or the code points
       * at) can fix or break that slide: load its code and text again.
       */
      const reloadSlideOf = (file: string): void => {
        let dirs: string[];
        try {
          dirs = loadPresentation(config.root).slides.map((slide) => slideDir(slide.dir));
        } catch {
          return;
        }
        const dir = dirs.find((dir) => file.startsWith(`${watchPath(resolve(config.root, dir))}/`));
        if (dir === undefined) return;
        for (const name of SLIDE_FILES) {
          for (const module of server.moduleGraph.getModulesByFile(
            toPosix(resolve(config.root, dir, name)),
          ) ?? []) {
            void server.reloadModule(module);
          }
        }
      };
      const onFileEvent = (event: "add" | "change" | "unlink", path: string): void => {
        const file = watchPath(path);
        errors.reset();
        if (event !== "change") reloadSlideOf(file);
        if (file === manifestPath) {
          updateTypes();
          reloadEntry();
          return;
        }
        // The stylesheet inlines styles/global.css: generate it again.
        if (file === globalStylePath) {
          reloadEntry();
          return;
        }
        if (/[\\/]text\.yaml$/.test(file) && event !== "unlink") {
          updateTypes([relative(watchPath(config.root), resolve(file, ".."))]);
        }
        // A slide file that appears or disappears can fix or break the folder checks, and the
        // entry imports a slide's style.css only when it exists.
        const slideFiles: readonly string[] = [...SLIDE_FILES, SLIDE_STYLE_FILE];
        if (event !== "change" && slideFiles.includes(basename(file))) {
          reloadEntry();
        }
      };
      server.watcher.on("change", (path) => onFileEvent("change", path));
      server.watcher.on("add", (path) => onFileEvent("add", path));
      server.watcher.on("unlink", (path) => onFileEvent("unlink", path));

      // The default font lives inside this package: serve its files, and nothing else from there.
      server.middlewares.use(BUNDLED_FONTS_URL, (req, res, next) => {
        const name = decodeURIComponent(req.url?.split("?")[0]?.replace(/^\//, "") ?? "");
        if (!isBundledFontFile(name)) return next();
        res.setHeader("Content-Type", "font/woff2");
        res.end(readFileSync(resolve(BUNDLED_FONTS_DIR, name)));
      });

      server.middlewares.use(SLIDE_ERROR_URL, slideErrorMiddleware(server, config.root));

      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split("?")[0];
        if (url !== "/" && url !== "/index.html") return next();
        try {
          let page: string;
          try {
            const presentation = loadPresentation(config.root);
            // dev downloads the theme fonts too, so it looks like the final HTML.
            const faces = await themeFontFaces(config.root, presentation, (message) =>
              config.logger.info(`slidebreeze: ${message}`),
            );
            const css = themeFontCss(faces, fontDevUrl);
            // What the whole presentation needs, compiled before the page is served: if any of it
            // fails, the page shows that error over the canvas instead of an empty stage.
            await server.transformRequest(ENTRY_URL);
            await server.transformRequest(STYLES_URL);
            page = pageHtml(presentation, { css, script: { src: ENTRY_URL } });
          } catch (error) {
            const message = formatBuildError(error, config.root);
            errors.log(message);
            page = errorPageHtml(message);
          }
          const html = await server.transformIndexHtml(url, page);
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.end(html);
        } catch (error) {
          next(error);
        }
      });

      // After Vite's own middlewares, before its error handler: errors of the files dev serves
      // are printed in the terminal and answered without Vite's overlay.
      return () => {
        server.middlewares.use(errors.handle);
      };
    },

    resolveId(id) {
      if (id === ENTRY_URL) return ENTRY_ID;
      if (id === ERROR_SCREEN_URL) return ERROR_SCREEN_ID;
      if (id === STYLES_URL) return STYLES_ID;
      return undefined;
    },

    async load(id) {
      if (id === ERROR_SCREEN_ID) return ERROR_SCREEN_CODE;
      if (id !== ENTRY_ID && id !== STYLES_ID) return undefined;
      try {
        const presentation = loadPresentation(config.root);
        if (id === STYLES_ID) {
          if (config.command !== "build") return stylesCss(config.root, presentation);
          // The final HTML carries the images of styles/global.css optimized.
          const globalPath = resolve(config.root, GLOBAL_STYLE_FILE);
          const global = existsSync(globalPath)
            ? await inlineCssImages(readFileSync(globalPath, "utf8"), globalPath, config.root)
            : undefined;
          return stylesCss(config.root, presentation, global);
        }
        const styled = presentation.slides.map((slide) =>
          existsSync(resolve(config.root, slideDir(slide.dir), SLIDE_STYLE_FILE)),
        );
        return entryCode(presentation, config.command === "serve", styled, options);
      } catch (error) {
        // Only the message: the stack of the plugin is noise for someone fixing their JSON.
        this.error((error as Error).message);
      }
    },

    async transform(code, id) {
      const file = id.split("?")[0] ?? id;
      if (!TEXT_FILE.test(file)) return undefined;
      try {
        const inline =
          config.command === "build" ? await remoteYamlImages(code, file, config.root) : undefined;
        return { code: yamlToModule(code, file, config.root, inline), map: null };
      } catch (error) {
        if (error instanceof TextYamlError && error.line !== undefined) {
          const loc = { file, line: error.line, column: error.column ?? 0 };
          this.error({ message: error.message, id: file, loc });
        }
        this.error((error as Error).message);
      }
    },
  };
}
