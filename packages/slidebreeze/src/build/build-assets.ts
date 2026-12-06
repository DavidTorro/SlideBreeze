import { existsSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import type { Plugin } from "vite";
import { isRelativeUrl, replaceCssUrls } from "./css-urls.ts";
import { CACHE_DIR, dataUri, IMAGE_FILE, optimizeImage } from "./images.ts";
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
    return dataUri(image.mime, image.bytes);
  } catch (error) {
    throw new Error(`${toPosix(relative(root, file))}: ${(error as Error).message}`);
  }
}

/**
 * The images a stylesheet points at with relative `url()` addresses, optimized and inlined as data
 * URIs, for the final HTML. Addresses that do not name an image file next to it are left to Vite.
 *
 * @param dir Absolute folder the addresses start from: the stylesheet's own.
 */
export function inlineCssImages(css: string, dir: string, root: string): Promise<string> {
  return replaceCssUrls(css, async (url) => {
    if (!isRelativeUrl(url)) return undefined;
    const path = url.split(/[?#]/)[0] ?? url;
    const file = resolve(dir, decodeURIComponent(path));
    if (!IMAGE_FILE.test(path) || !existsSync(file)) return undefined;
    return imageDataUri(root, file);
  });
}

/**
 * Build-only assets: every image a slide imports (from its `text.yaml` or its code) becomes the
 * data URI of its optimized version. `dev` serves the original files, to stay fast.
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
      if (id.startsWith("\0") || id.includes("?") || !IMAGE_FILE.test(id) || !existsSync(id)) {
        return undefined;
      }
      try {
        return `export default ${JSON.stringify(await imageDataUri(root, id))};`;
      } catch (error) {
        this.error((error as Error).message);
      }
    },
  };
}
