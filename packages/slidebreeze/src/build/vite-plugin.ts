import { basename, relative, resolve } from "node:path";
import type { Plugin, ResolvedConfig } from "vite";
import type { Presentation } from "../schema/presentation.ts";
import { findFontFaces, fontDevUrl, themeFontCss, themeFonts } from "./fonts.ts";
import { pageHtml } from "./html.ts";
import { loadPresentation, SLIDE_FILES, slideDir, stageTheme } from "./project.ts";
import { writeTextTypes } from "./text-types.ts";
import { yamlToModule } from "./yaml-module.ts";

/** The generated entry module: builds the stage and mounts the slide. Also the build input. */
export const ENTRY_URL = "/@slidebreeze/entry";
const ENTRY_ID = "\0slidebreeze:entry";
const TEXT_FILE = /[\\/]text\.ya?ml$/;
/** Title and language of the page shown while presentation.json has errors. */
const FALLBACK_DOCUMENT = { lang: "en", title: "SlideBreeze" } as const;

/**
 * Code of the entry: builds the scaled stage, imports the first slide and its text, and mounts it
 * on the canvas. In `dev` it also hot-updates the slide; the final HTML gets no HMR code.
 */
function entryCode(presentation: Presentation, hot: boolean): string {
  // biome-ignore lint/style/noNonNullAssertion: the schema guarantees at least one slide.
  const slide = presentation.slides[0]!;
  const dir = slideDir(slide.dir);
  const slideUrl = JSON.stringify(`/${dir}/slide.tsx`);
  const textUrl = JSON.stringify(`/${dir}/text.yaml`);
  const stageOptions = JSON.stringify(stageTheme(presentation));
  return `import { createStage, mountSlide } from "slidebreeze/internal";
import * as slideModule from ${slideUrl};
import textModule from ${textUrl};

const stage = createStage(document.getElementById("slidebreeze"), ${stageOptions});
const container = stage.canvas;
let current = { dir: ${JSON.stringify(dir)}, module: slideModule, text: textModule };
mountSlide(current, container);
${hot ? hotCode(slideUrl, textUrl) : ""}`;
}

function hotCode(slideUrl: string, textUrl: string): string {
  return `
if (import.meta.hot) {
  import.meta.hot.accept([${slideUrl}, ${textUrl}], ([nextSlide, nextText]) => {
    current = {
      ...current,
      module: nextSlide ?? current.module,
      text: nextText?.default ?? current.text,
    };
    mountSlide(current, container);
  });
}
`;
}

/**
 * Vite plugin for SlideBreeze presentations: compiles JSX with the SlideBreeze runtime, loads each
 * slide's `text.yaml`, keeps its types in `.slidebreeze/types` up to date, and serves the
 * presentation in `dev` without an `index.html` file.
 */
export default function slidebreeze(): Plugin {
  let config: ResolvedConfig;

  /** Regenerates text types. A broken YAML keeps its old types; the transform reports the error. */
  const updateTypes = (dirs?: string[]): void => {
    try {
      writeTextTypes(config.root, dirs);
    } catch (error) {
      config.logger.warn(`slidebreeze: text types not updated: ${(error as Error).message}`);
    }
  };

  return {
    name: "slidebreeze",

    config() {
      return {
        oxc: { jsx: { runtime: "automatic", importSource: "slidebreeze" } },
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
      server.watcher.add(manifestPath);
      /** The entry is generated from presentation.json: drop the cached one and reload the page. */
      const reloadEntry = (): void => {
        const graph = server.environments.client.moduleGraph;
        const entry = graph.getModuleById(ENTRY_ID);
        if (entry) graph.invalidateModule(entry);
        server.ws.send({ type: "full-reload" });
      };
      const onFileEvent = (event: "add" | "change" | "unlink", path: string): void => {
        const file = resolve(path);
        if (file === manifestPath) {
          updateTypes();
          reloadEntry();
          return;
        }
        if (/[\\/]text\.yaml$/.test(file) && event !== "unlink") {
          updateTypes([relative(config.root, resolve(file, ".."))]);
        }
        // A slide file that appears or disappears can fix or break the folder checks.
        if (event !== "change" && (SLIDE_FILES as readonly string[]).includes(basename(file))) {
          reloadEntry();
        }
      };
      server.watcher.on("change", (path) => onFileEvent("change", path));
      server.watcher.on("add", (path) => onFileEvent("add", path));
      server.watcher.on("unlink", (path) => onFileEvent("unlink", path));

      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split("?")[0];
        if (url !== "/" && url !== "/index.html") return next();
        try {
          let page: string;
          try {
            const presentation = loadPresentation(config.root);
            const fonts = themeFonts(presentation);
            const css = themeFontCss(fonts, findFontFaces(config.root, fonts), fontDevUrl);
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
      return id === ENTRY_URL ? ENTRY_ID : undefined;
    },

    load(id) {
      if (id !== ENTRY_ID) return undefined;
      try {
        return entryCode(loadPresentation(config.root), config.command === "serve");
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
        this.error((error as Error).message);
      }
    },
  };
}
