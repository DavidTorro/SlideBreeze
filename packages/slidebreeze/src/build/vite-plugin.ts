import { relative, resolve } from "node:path";
import type { Plugin, ResolvedConfig } from "vite";
import { findFontFaces, fontDevUrl, readThemeFonts, themeFontCss } from "./fonts.ts";
import { pageHtml } from "./html.ts";
import { type PresentationManifest, readManifest, readStageTheme, slideDir } from "./manifest.ts";
import { writeTextTypes } from "./text-types.ts";
import { yamlToModule } from "./yaml-module.ts";

/** The generated entry module: builds the stage and mounts the slide. Also the build input. */
export const ENTRY_URL = "/@slidebreeze/entry";
const ENTRY_ID = "\0slidebreeze:entry";
const TEXT_FILE = /[\\/]text\.ya?ml$/;

/**
 * Code of the entry: builds the scaled stage, imports the first slide and its text, and mounts it
 * on the canvas. In `dev` it also hot-updates the slide; the final HTML gets no HMR code.
 */
function entryCode(manifest: PresentationManifest, hot: boolean): string {
  // biome-ignore lint/style/noNonNullAssertion: readManifest guarantees at least one slide.
  const slide = manifest.slides[0]!;
  const dir = slideDir(slide.dir);
  const slideUrl = JSON.stringify(`/${dir}/slide.tsx`);
  const textUrl = JSON.stringify(`/${dir}/text.yaml`);
  const stageOptions = JSON.stringify(readStageTheme(manifest));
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
      const onFileEvent = (path: string): void => {
        if (resolve(path) === manifestPath) {
          updateTypes();
          server.ws.send({ type: "full-reload" });
        } else if (/[\\/]text\.yaml$/.test(path)) {
          updateTypes([relative(config.root, resolve(path, ".."))]);
        }
      };
      server.watcher.on("change", onFileEvent);
      server.watcher.on("add", onFileEvent);

      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split("?")[0];
        if (url !== "/" && url !== "/index.html") return next();
        try {
          const manifest = readManifest(config.root);
          const fonts = readThemeFonts(manifest);
          const css = themeFontCss(fonts, findFontFaces(config.root, fonts), fontDevUrl);
          const page = pageHtml(manifest, { css, script: { src: ENTRY_URL } });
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
      return entryCode(readManifest(config.root), config.command === "serve");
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
