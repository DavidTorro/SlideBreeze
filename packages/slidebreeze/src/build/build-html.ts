import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build, type Rolldown } from "vite";
import { findFontFaces, fontDataUri, readThemeFonts, themeFontCss } from "./fonts.ts";
import { pageHtml } from "./html.ts";
import { readManifest } from "./manifest.ts";
import slidebreeze, { ENTRY_URL } from "./vite-plugin.ts";

export interface BuildResult {
  /** Absolute path of the written file: `<root>/output/<id>.html`. */
  readonly file: string;
  readonly html: string;
}

/** A presentation id becomes a file name, so it may only use safe characters. */
const SAFE_ID = /^[A-Za-z0-9][\w-]*$/;

/**
 * Builds a presentation into one self-contained HTML file (spec §13): the runtime and the slides
 * are bundled by Vite into a single script, and every asset (images, CSS, the theme fonts) is
 * inlined as text or data URIs, so the file makes no network requests.
 *
 * Phase 0 scope: the first slide, no Tailwind, no image optimization, no font subsetting.
 *
 * @param root Absolute path of the presentation root (the folder with `presentation.json`).
 */
export async function buildHtml(root: string): Promise<BuildResult> {
  const manifest = readManifest(root);
  const id: unknown = manifest.id;
  if (typeof id !== "string" || !SAFE_ID.test(id)) {
    throw new Error(
      'presentation.json needs an `id` made of letters, digits, "-" or "_" (it names the output file).',
    );
  }

  const fonts = readThemeFonts(manifest);
  const fontCss = themeFontCss(fonts, findFontFaces(root, fonts), (face) =>
    fontDataUri(root, face),
  );

  const output = await build({
    root,
    configFile: false,
    logLevel: "warn",
    plugins: [slidebreeze()],
    publicDir: false,
    build: {
      write: false,
      // Every asset becomes a data URI: nothing is left outside the HTML file.
      assetsInlineLimit: () => true,
      cssCodeSplit: false,
      modulePreload: false,
      rolldownOptions: { input: ENTRY_URL },
    },
  });

  const { code, css } = collectBundle(output);
  const html = pageHtml(manifest, {
    css: [fontCss, css].filter(Boolean).join("\n"),
    script: { code },
  });

  const file = resolve(root, "output", `${id}.html`);
  mkdirSync(resolve(root, "output"), { recursive: true });
  writeFileSync(file, html);
  return { file, html };
}

type BuildOutput = Awaited<ReturnType<typeof build>>;

/**
 * Takes the single script and the CSS out of Vite's output. Anything else (a second chunk, an asset
 * that was not inlined) would be a file the HTML needs next to it, so it fails the build.
 */
function collectBundle(output: BuildOutput): { code: string; css: string } {
  const outputs = (Array.isArray(output) ? output : [output]) as Rolldown.RolldownOutput[];
  const files = outputs.flatMap((result) => {
    if (!("output" in result)) throw new Error("Unexpected watch mode in the HTML build.");
    return result.output;
  });

  const chunks = files.filter((file) => file.type === "chunk");
  const styles = files.filter((file) => file.type === "asset" && file.fileName.endsWith(".css"));
  const others = files.filter(
    (file) => file.type === "asset" && !file.fileName.endsWith(".css") && !isSourceMap(file),
  );

  if (chunks.length !== 1) {
    throw new Error(
      `The HTML build expects one script, got ${chunks.length}: ${chunks.map((c) => c.fileName).join(", ")}`,
    );
  }
  if (others.length > 0) {
    throw new Error(
      `These files could not be inlined into the HTML: ${others.map((f) => f.fileName).join(", ")}`,
    );
  }

  const css = styles.map((file) => assetText(file)).join("\n");
  return { code: (chunks[0] as Rolldown.OutputChunk).code, css };
}

const isSourceMap = (file: Rolldown.OutputChunk | Rolldown.OutputAsset): boolean =>
  file.fileName.endsWith(".map");

const assetText = (file: Rolldown.OutputChunk | Rolldown.OutputAsset): string => {
  const source = (file as Rolldown.OutputAsset).source;
  return typeof source === "string" ? source : new TextDecoder().decode(source);
};
