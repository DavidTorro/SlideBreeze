import { existsSync, readFileSync } from "node:fs";
import { basename, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import type { Plugin, ResolvedConfig } from "vite";
import type { Presentation } from "../schema/presentation.ts";
import {
  BUNDLED_FONTS_DIR,
  BUNDLED_FONTS_URL,
  findFontFaces,
  fontDevUrl,
  isBundledFontFile,
  themeFontCss,
  themeFonts,
} from "./fonts.ts";
import { pageHtml } from "./html.ts";
import { loadPresentation, SLIDE_FILES, slideDir, stageTheme } from "./project.ts";
import { SLIDE_STYLE_FILE, scopeSlideCss } from "./slide-css.ts";
import { GLOBAL_STYLE_FILE, stylesCss } from "./styles.ts";
import { writeTextTypes } from "./text-types.ts";
import { TextYamlError, yamlToModule } from "./yaml-module.ts";

/** Root folder of this package, whose runtime the slides and the entry import. */
export const PACKAGE_DIR = fileURLToPath(new URL("../..", import.meta.url));
const runtimeFile = (name: string): string => resolve(PACKAGE_DIR, "src", name);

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
];

/** The generated entry module: builds the stage and mounts the slide. Also the build input. */
export const ENTRY_URL = "/@slidebreeze/entry";
const ENTRY_ID = "\0slidebreeze:entry";
/** The generated Tailwind stylesheet, imported by the entry (spec §12). */
export const STYLES_URL = "/@slidebreeze/styles.css";
const STYLES_ID = "\0slidebreeze:styles.css";
const TEXT_FILE = /[\\/]text\.ya?ml$/;
/** Title and language of the page shown while presentation.json has errors. */
const FALLBACK_DOCUMENT = { lang: "en", title: "SlideBreeze" } as const;

/**
 * Code of the entry: builds the scaled stage, imports every slide and its text in the order of
 * `presentation.json`, mounts them all on the canvas and starts the player (steps, controls,
 * address, overview). In `dev` it also hot-updates each slide on its own; the final HTML gets no
 * HMR code.
 *
 * @param styled For each slide, whether its folder has a `style.css` to import.
 */
export function entryCode(
  presentation: Presentation,
  hot: boolean,
  styled: readonly boolean[] = [],
): string {
  const urls: string[] = [];
  const imports: string[] = [];
  const slides = presentation.slides.map((slide, index) => {
    const dir = slideDir(slide.dir);
    const slideUrl = JSON.stringify(`/${dir}/slide.tsx`);
    const textUrl = JSON.stringify(`/${dir}/text.yaml`);
    urls.push(slideUrl, textUrl);
    imports.push(
      `import * as slide${index} from ${slideUrl};`,
      `import text${index} from ${textUrl};`,
      ...(styled[index] ? [`import ${JSON.stringify(`/${dir}/${SLIDE_STYLE_FILE}`)};`] : []),
    );
    const fields = [
      `id: ${JSON.stringify(slide.id)}`,
      `dir: ${JSON.stringify(dir)}`,
      ...(slide.section === undefined ? [] : [`section: ${JSON.stringify(slide.section)}`]),
      `module: slide${index}`,
      `text: text${index}`,
    ];
    return `  { ${fields.join(", ")} },`;
  });
  const stageOptions = JSON.stringify({ letterbox: stageTheme(presentation).letterbox });
  const deckOptions = JSON.stringify({ lang: presentation.lang });
  const playerOptions = JSON.stringify({
    progress: presentation.progress,
    transitions: presentation.slides.map((slide) => slide.transition ?? presentation.transition),
    ...(hot ? { dev: true } : {}),
  });
  return `import ${JSON.stringify(STYLES_URL)};
import { createDeck, createStage, startPlayer } from "slidebreeze/internal";
${imports.join("\n")}

const stage = createStage(document.getElementById("slidebreeze"), ${stageOptions});
const deck = createDeck(stage.canvas, [
${slides.join("\n")}
], ${deckOptions});
const player = startPlayer(deck, ${playerOptions});
${hot ? hotCode(urls) : ""}`;
}

/** Each slide accepts its own `slide.tsx` and `text.yaml`; only that slide is rendered again. */
function hotCode(urls: readonly string[]): string {
  return `
if (import.meta.hot) {
  import.meta.hot.accept([${urls.join(", ")}], (modules) => {
    for (let index = 0; index < modules.length / 2; index++) {
      const nextSlide = modules[index * 2];
      const nextText = modules[index * 2 + 1];
      if (!nextSlide && !nextText) continue;
      player.update(index, {
        ...(nextSlide ? { module: nextSlide } : {}),
        ...(nextText ? { text: nextText.default } : {}),
      });
    }
  });
}
`;
}

/**
 * Vite plugins for SlideBreeze presentations: compiles JSX with the SlideBreeze runtime, loads each
 * slide's `text.yaml`, keeps its types in `.slidebreeze/types` up to date, generates the Tailwind
 * stylesheet of the slides, and serves the presentation in `dev` without an `index.html` file.
 */
export default function slidebreeze(): Plugin[] {
  return [core(), slideStyles(), ...tailwindcss()];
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
  return {
    name: "slidebreeze:slide-styles",
    enforce: "pre",
    configResolved(resolved) {
      root = resolved.root;
    },
    transform(code, id) {
      const file = resolve(id.split("?")[0] ?? id);
      if (!file.endsWith(SLIDE_STYLE_FILE)) return undefined;
      try {
        const slide = slideOfStyle(root, file);
        if (!slide) return undefined;
        const css = scopeSlideCss(code, { id: slide.id, file: `${slide.dir}/${SLIDE_STYLE_FILE}` });
        return { code: css, map: null };
      } catch (error) {
        this.error((error as Error).message);
      }
    },
  };
}

function core(): Plugin {
  let config: ResolvedConfig;

  /** Regenerates text types. A broken YAML keeps its old types; the transform reports the error. */
  const updateTypes = (dirs?: string[]): void => {
    try {
      writeTextTypes(config.root, dirs);
    } catch (error) {
      if (error instanceof TextYamlError) return;
      config.logger.warn(`slidebreeze: text types not updated: ${(error as Error).message}`);
    }
  };

  return {
    name: "slidebreeze",

    config() {
      return {
        oxc: { jsx: { runtime: "automatic", importSource: "slidebreeze" } },
        resolve: { alias: FRAMEWORK_ALIASES },
        appType: "custom",
      };
    },

    configResolved(resolved) {
      config = resolved;
    },

    buildStart() {
      updateTypes();
    },

    configureServer(server) {
      const manifestPath = resolve(config.root, "presentation.json");
      const globalStylePath = resolve(config.root, GLOBAL_STYLE_FILE);
      server.watcher.add([manifestPath, globalStylePath]);
      /** The entry is generated from presentation.json: drop the cached one and reload the page. */
      const reloadEntry = (): void => {
        const graph = server.environments.client.moduleGraph;
        for (const id of [ENTRY_ID, STYLES_ID]) {
          const module = graph.getModuleById(id);
          if (module) graph.invalidateModule(module);
        }
        server.ws.send({ type: "full-reload" });
      };
      const onFileEvent = (event: "add" | "change" | "unlink", path: string): void => {
        const file = resolve(path);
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
          updateTypes([relative(config.root, resolve(file, ".."))]);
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

      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split("?")[0];
        if (url !== "/" && url !== "/index.html") return next();
        try {
          let page: string;
          try {
            const presentation = loadPresentation(config.root);
            const css = themeFontCss(
              findFontFaces(config.root, themeFonts(presentation)),
              fontDevUrl,
            );
            page = pageHtml(presentation, { css, script: { src: ENTRY_URL } });
          } catch {
            // A broken presentation still gets a page: loading the entry fails with the same
            // error, which Vite shows in its overlay and updates when the file is fixed.
            page = pageHtml(FALLBACK_DOCUMENT, { script: { src: ENTRY_URL } });
          }
          const html = await server.transformIndexHtml(url, page);
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(html);
        } catch (error) {
          next(error);
        }
      });
    },

    resolveId(id) {
      if (id === ENTRY_URL) return ENTRY_ID;
      if (id === STYLES_URL) return STYLES_ID;
      return undefined;
    },

    load(id) {
      if (id !== ENTRY_ID && id !== STYLES_ID) return undefined;
      try {
        const presentation = loadPresentation(config.root);
        if (id === STYLES_ID) return stylesCss(config.root, presentation);
        const styled = presentation.slides.map((slide) =>
          existsSync(resolve(config.root, slideDir(slide.dir), SLIDE_STYLE_FILE)),
        );
        return entryCode(presentation, config.command === "serve", styled);
      } catch (error) {
        // Only the message: the stack of the plugin is noise for someone fixing their JSON.
        this.error((error as Error).message);
      }
    },

    transform(code, id) {
      const file = id.split("?")[0] ?? id;
      if (!TEXT_FILE.test(file)) return undefined;
      try {
        return { code: yamlToModule(code, file, config.root), map: null };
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
