import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build, createLogger, type Logger, type Rolldown } from "vite";
import { deckCharacters, embeddedFaces } from "./font-subset.ts";
import { FONTS_DIR, type FontFace, fontMime, themeFontCss, themeFontFaces } from "./fonts.ts";
import { pageHtml } from "./html.ts";
import { checkNoRemoteAddresses } from "./html-check.ts";
import { dataUri } from "./images.ts";
import { loadPresentation } from "./project.ts";
import { assetFile, nameAsset, sizeWarning } from "./size-report.ts";
import { videoWarning } from "./video.ts";
import slidebreeze, { ENTRY_URL } from "./vite-plugin.ts";

/** Where the build tells what it did (a font downloaded…) and warns, as it goes. */
export interface BuildLog {
  readonly info?: (message: string) => void;
  readonly warn?: (message: string) => void;
}

export interface BuildOptions {
  readonly index?: boolean;
  readonly toggle?: boolean;
  readonly log?: BuildLog;
}

export interface BuildResult {
  /** Absolute path of the written file: `<root>/output/<id>.html`. */
  readonly file: string;
  readonly html: string;
  /** What the build warned about (a file of 25 MB or more…), also told to `log.warn`. */
  readonly warnings: readonly string[];
}

/**
 * Builds a presentation into one self-contained HTML file (spec §13): the runtime and the slides
 * are bundled by Vite into a single script, and every asset (images, CSS, the theme fonts) is
 * inlined as text or data URIs, so the file makes no network requests.
 *
 * Images are optimized and fonts cut down to the deck's characters on the way (§13, steps 4–5).
 *
 * @param root Absolute path of the presentation root (the folder with `presentation.json`).
 */
export async function buildHtml(root: string, options: BuildOptions = {}): Promise<BuildResult> {
  // The schema keeps the id to letters, digits, "-" and "_", so it is safe as a file name.
  const presentation = loadPresentation(root);
  const { id } = presentation;

  // Only the parts of each font the deck's characters need (spec §13, step 5).
  const faces = await embeddedFaces(
    root,
    await themeFontFaces(root, presentation, options.log?.info),
    deckCharacters(root, presentation),
  );
  const files = new Map<FontFace, Buffer>(faces.map(({ face, bytes }) => [face, bytes]));
  const fontCss = themeFontCss(
    faces.map(({ face }) => face),
    (face) =>
      nameAsset(
        dataUri(fontMime(face), files.get(face) as Buffer),
        "font",
        face.source === "bundled" ? `${face.file} (bundled Inter)` : `${FONTS_DIR}/${face.file}`,
      ),
  );

  const output = await build({
    root,
    configFile: false,
    logLevel: "warn",
    customLogger: quietLogger(),
    plugins: [slidebreeze(options)],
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
  const allCss = [fontCss, css].filter(Boolean).join("\n");
  const html = pageHtml(presentation, { css: allCss, script: { code } });

  // The last word on the no-network guarantee: nothing is written if an address slipped through.
  checkNoRemoteAddresses(html, root, presentation);

  const file = resolve(root, "output", `${id}.html`);
  mkdirSync(resolve(root, "output"), { recursive: true });
  writeFileSync(file, html);

  const warnings = [
    ...videoWarnings(code),
    sizeWarning(Buffer.byteLength(html), code, allCss),
  ].filter((warning) => warning !== undefined);
  for (const warning of warnings) options.log?.warn?.(warning);
  return { file, html, warnings };
}

/** A warning for each long video the code carries (spec §13). */
function videoWarnings(code: string): (string | undefined)[] {
  const seen = new Set<string>();
  return [...code.matchAll(/data:video\/[a-z0-9]+;base64,[A-Za-z0-9+/=]+/g)].map(([uri]) => {
    const file = assetFile(uri) ?? "A video";
    if (seen.has(file)) return undefined;
    seen.add(file);
    return videoWarning(Buffer.from(uri.slice(uri.indexOf(",") + 1), "base64"), file);
  });
}

/**
 * Vite's logger at the "warn" level, without its "✗ Build failed" line: whoever calls the build
 * reports the error itself, once.
 */
function quietLogger(): Logger {
  const logger = createLogger("warn");
  const error = logger.error.bind(logger);
  logger.error = (message, options) => {
    if (!message.includes("Build failed in")) error(message, options);
  };
  return logger;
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
