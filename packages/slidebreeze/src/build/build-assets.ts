import { existsSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import type { Plugin } from "vite";
import { isRelativeUrl, replaceCssUrls } from "./css-urls.ts";
import { CACHE_DIR, dataUri, IMAGE_FILE, optimizeImage } from "./images.ts";
import { isRemoteUrl, RemoteError, remoteDataUri, remoteMessage } from "./remote.ts";
import { nameAsset } from "./size-report.ts";
import { VIDEO_FILE, videoMime } from "./video.ts";
import { toPosix } from "./yaml-module.ts";

/** Where optimized images are kept, inside the project. */
export const imageCacheDir = (root: string): string => resolve(root, CACHE_DIR, "images");

/**
 * An image file of the project as the data URI the final HTML carries: optimized (spec §13, step 4)
 * and taken from the cache when it was already.
 */
export async function imageDataUri(root: string, file: string): Promise<string> {
  try {
    const image = await optimizeImage(readFileSync(file), imageCacheDir(root));
    return nameAsset(dataUri(image.mime, image.bytes), "image", toPosix(relative(root, file)));
  } catch (error) {
    throw new Error(`${toPosix(relative(root, file))}: ${(error as Error).message}`);
  }
}

/**
 * The images a stylesheet points at, for the final HTML: files next to it, optimized, and files on
 * the internet (images or fonts), downloaded and checked (spec §13, §19), as data URIs. Other
 * relative addresses are left to Vite.
 *
 * @param file Absolute path of the stylesheet; the addresses start from its folder.
 * @throws With the file, line and address when a remote file cannot be used.
 */
export function inlineCssImages(css: string, file: string, root: string): Promise<string> {
  const dir = resolve(file, "..");
  const shown = toPosix(relative(root, file));
  return replaceCssUrls(css, async (url, place) => {
    if (isRemoteUrl(url)) {
      try {
        return await remoteDataUri(root, url, "image-or-font");
      } catch (error) {
        if (!(error instanceof RemoteError)) throw error;
        throw new Error(
          `${shown}:${place.line}:${place.column}: ${remoteMessage(url, error.message)}`,
        );
      }
    }
    if (!isRelativeUrl(url)) return undefined;
    const path = url.split(/[?#]/)[0] ?? url;
    const file = resolve(dir, decodeURIComponent(path));
    if (!IMAGE_FILE.test(path) || !existsSync(file)) return undefined;
    return imageDataUri(root, file);
  });
}

/**
 * `src` and `poster` attributes of slide code with an address on the internet, as JSX writes them:
 * `src="https://…"` or `src={"https://…"}`.
 */
const REMOTE_ATTRIBUTE = /\b(src|poster)(\s*=\s*)(\{\s*)?(["'`])(https?:\/\/[^"'`\s]+)\4(\s*\})?/g;
const SLIDE_CODE = /\.(?:tsx|jsx|ts|js)$/;

/** 1-based line and 0-based column of an index of `source`. */
function placeOf(source: string, index: number): { line: number; column: number } {
  const before = source.slice(0, index).split("\n");
  return { line: before.length, column: (before.at(-1) ?? "").length };
}

/**
 * Remote images in a slide's code (`<img src="https://…">`), downloaded, checked and written as
 * data URIs into the code itself, for the final HTML (spec §13, §19).
 */
async function inlineRemoteAttributes(
  code: string,
  root: string,
  fail: (message: string, place: { line: number; column: number }) => never,
): Promise<string | undefined> {
  const matches = [...code.matchAll(REMOTE_ATTRIBUTE)];
  if (matches.length === 0) return undefined;
  let result = "";
  let last = 0;
  for (const match of matches) {
    const url = match[5] as string;
    let uri: string;
    try {
      uri = await remoteDataUri(root, url, "image");
    } catch (error) {
      if (!(error instanceof RemoteError)) throw error;
      fail(remoteMessage(url, error.message), placeOf(code, match.index));
    }
    result += `${code.slice(last, match.index)}${match[1]}${match[2]}{${JSON.stringify(uri)}}`;
    last = match.index + match[0].length;
  }
  return result + code.slice(last);
}

/**
 * Build-only assets: every image a slide imports (from its `text.yaml` or its code) becomes the
 * data URI of its optimized version, and the images its code loads from the internet are
 * downloaded and inlined. `dev` serves the original files, to stay fast.
 */
export function buildAssets(): Plugin {
  let root: string;
  return {
    name: "slidebreeze:build-assets",
    apply: "build",
    enforce: "pre",
    configResolved(config) {
      root = config.root;
    },
    async load(id) {
      // Ids with a query (`?url`, `?raw`…) ask for something else: Vite handles them.
      if (id.startsWith("\0") || id.includes("?") || !existsSync(id)) return undefined;
      // Videos go in as they are (spec §13); buildHtml warns about long ones.
      if (VIDEO_FILE.test(id)) {
        const uri = dataUri(videoMime(id), readFileSync(id));
        return `export default ${JSON.stringify(nameAsset(uri, "video", toPosix(relative(root, id))))};`;
      }
      if (!IMAGE_FILE.test(id)) return undefined;
      try {
        return `export default ${JSON.stringify(await imageDataUri(root, id))};`;
      } catch (error) {
        this.error((error as Error).message);
      }
    },
    async transform(code, id) {
      const file = id.split("?")[0] ?? id;
      if (id.startsWith("\0") || !SLIDE_CODE.test(file) || file.includes("/node_modules/")) {
        return undefined;
      }
      if (!file.startsWith(root)) return undefined;
      const result = await inlineRemoteAttributes(code, root, (message, place) =>
        this.error({ message, id: file, loc: { file, line: place.line, column: place.column } }),
      );
      return result === undefined ? undefined : { code: result, map: null };
    },
  };
}
