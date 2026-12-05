import { relative, resolve } from "node:path";
import type { Plugin, ResolvedConfig } from "vite";
import { type PresentationManifest, readManifest, readStageTheme, slideDir } from "./manifest.ts";
import { writeTextTypes } from "./text-types.ts";
import { yamlToModule } from "./yaml-module.ts";

const ENTRY_URL = "/@slidebreeze/entry";
const ENTRY_ID = "\0slidebreeze:entry";
const TEXT_FILE = /[\\/]text\.ya?ml$/;

const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"]/g,
    (char) => `&${{ "&": "amp", "<": "lt", ">": "gt", '"': "quot" }[char]};`,
  );

function indexHtml(manifest: PresentationManifest): string {
  return `<!doctype html>
<html lang="${escapeHtml(manifest.lang ?? "en")}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(manifest.title ?? "SlideBreeze")}</title>
  </head>
  <body>
    <div id="slidebreeze"></div>
    <script type="module" src="${ENTRY_URL}"></script>
  </body>
</html>
`;
}

/**
 * Code of the dev entry: builds the scaled stage, imports the first slide and its text, mounts it
 * on the canvas, and hot-updates it.
 */
function entryCode(manifest: PresentationManifest): string {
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
          const html = await server.transformIndexHtml(url, indexHtml(readManifest(config.root)));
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
      return entryCode(readManifest(config.root));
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
