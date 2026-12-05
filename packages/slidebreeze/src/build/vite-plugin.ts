import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin, ResolvedConfig } from "vite";
import { yamlToModule } from "./yaml-module.ts";

const ENTRY_URL = "/@slidebreeze/entry";
const ENTRY_ID = "\0slidebreeze:entry";
const TEXT_FILE = /[\\/]text\.ya?ml$/;

/** The part of `presentation.json` that phase 0 reads. The full Zod schema arrives in phase 1. */
interface PresentationManifest {
  title?: string;
  lang?: string;
  slides: { id: string; dir: string }[];
}

function readManifest(root: string): PresentationManifest {
  const path = resolve(root, "presentation.json");
  let manifest: Partial<PresentationManifest>;
  try {
    manifest = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`Cannot read presentation.json in ${root}: ${(error as Error).message}`);
  }
  if (!Array.isArray(manifest.slides) || manifest.slides.length === 0) {
    throw new Error("presentation.json needs a `slides` list with at least one slide.");
  }
  return manifest as PresentationManifest;
}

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

/** Code of the dev entry: imports the first slide and its text, mounts it, and hot-updates it. */
function entryCode(manifest: PresentationManifest): string {
  // biome-ignore lint/style/noNonNullAssertion: readManifest guarantees at least one slide.
  const slide = manifest.slides[0]!;
  const dir = slide.dir.replace(/\\/g, "/").replace(/^\.?\/+|\/+$/g, "");
  const slideUrl = JSON.stringify(`/${dir}/slide.tsx`);
  const textUrl = JSON.stringify(`/${dir}/text.yaml`);
  return `import { mountSlide } from "slidebreeze/internal";
import * as slideModule from ${slideUrl};
import textModule from ${textUrl};

const container = document.getElementById("slidebreeze");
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
 * slide's `text.yaml`, and serves the presentation in `dev` without an `index.html` file.
 */
export default function slidebreeze(): Plugin {
  let config: ResolvedConfig;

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

    configureServer(server) {
      const manifestPath = resolve(config.root, "presentation.json");
      server.watcher.add(manifestPath);
      server.watcher.on("change", (path) => {
        if (resolve(path) === manifestPath) server.ws.send({ type: "full-reload" });
      });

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
