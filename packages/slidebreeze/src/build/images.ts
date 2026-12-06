import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp, { type Sharp } from "sharp";

/** Longest side an image keeps in the final HTML: twice the canvas, sharp on a 4K screen (§13). */
export const MAX_IMAGE_SIDE = 3840;

/** Where the build keeps what it made or downloaded, relative to the project root. */
export const CACHE_DIR = ".slidebreeze/cache";

/** Quality of lossy WebP, for photos (JPEG, lossy WebP, AVIF sources). */
const WEBP_QUALITY = 85;
/** Changes whenever the way images are optimized changes, so old cache entries are not reused. */
const RECIPE = `v1:${MAX_IMAGE_SIDE}:${WEBP_QUALITY}`;

/** File extensions treated as images: in `text.yaml`, in imports and in CSS `url()`. */
export const IMAGE_FILE = /\.(?:png|jpe?g|gif|webp|avif|svg)$/i;

const FORMATS = {
  png: { mime: "image/png", extension: "png" },
  jpeg: { mime: "image/jpeg", extension: "jpg" },
  gif: { mime: "image/gif", extension: "gif" },
  webp: { mime: "image/webp", extension: "webp" },
  avif: { mime: "image/avif", extension: "avif" },
  svg: { mime: "image/svg+xml", extension: "svg" },
} as const;

export type ImageFormat = keyof typeof FORMATS;

export interface OptimizedImage {
  readonly bytes: Buffer;
  readonly format: ImageFormat;
  readonly mime: string;
  /** Size in pixels; undefined for SVG, which has none of its own. */
  readonly width: number | undefined;
  readonly height: number | undefined;
  /** Whether the result came from `.slidebreeze/cache/` without processing the image again. */
  readonly cached: boolean;
}

/**
 * The format of an image, from its content (never its name). Undefined when it is not one of the
 * image formats the final HTML may carry.
 */
export async function imageFormat(bytes: Buffer): Promise<ImageFormat | undefined> {
  try {
    const { format } = await sharp(bytes).metadata();
    if (format === "heif") return isAvif(bytes) ? "avif" : undefined;
    return format in FORMATS ? (format as ImageFormat) : undefined;
  } catch {
    return undefined;
  }
}

/** HEIF files that are AVIF say so in their `ftyp` box. */
const isAvif = (bytes: Buffer): boolean =>
  bytes.subarray(4, 8).toString("latin1") === "ftyp" &&
  /avi[fs]/.test(bytes.subarray(8, 32).toString("latin1"));

export const dataUri = (mime: string, bytes: Buffer): string =>
  `data:${mime};base64,${bytes.toString("base64")}`;

const cacheFile = (cacheDir: string, key: string, format: ImageFormat): string =>
  resolve(cacheDir, `${key}.${FORMATS[format].extension}`);

/**
 * Makes an image ready for the final HTML (spec §13, step 4): at most `MAX_IMAGE_SIDE` pixels on its
 * longer side, and WebP (with its transparency) only when that weighs less. SVG and animated GIF are
 * kept as they are. The result is kept in `cacheDir`, so building again without changes processes
 * nothing.
 *
 * @param cacheDir Absolute folder for the results, `<root>/.slidebreeze/cache/images`.
 * @throws When the bytes are not an image the final HTML may carry.
 */
export async function optimizeImage(bytes: Buffer, cacheDir: string): Promise<OptimizedImage> {
  const key = createHash("sha256").update(RECIPE).update(bytes).digest("hex");
  for (const format of Object.keys(FORMATS) as ImageFormat[]) {
    const file = cacheFile(cacheDir, key, format);
    if (existsSync(file)) return describe(readFileSync(file), format, true);
  }

  const result = await optimize(bytes);
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(cacheFile(cacheDir, key, result.format), result.bytes);
  return describe(result.bytes, result.format, false);
}

async function describe(
  bytes: Buffer,
  format: ImageFormat,
  cached: boolean,
): Promise<OptimizedImage> {
  const { width, height } =
    format === "svg" ? { width: undefined, height: undefined } : await sharp(bytes).metadata();
  return { bytes, format, mime: FORMATS[format].mime, width, height, cached };
}

async function optimize(bytes: Buffer): Promise<{ bytes: Buffer; format: ImageFormat }> {
  const format = await imageFormat(bytes);
  if (format === undefined)
    throw new Error("The file is not a PNG, JPEG, GIF, WebP, AVIF or SVG image.");
  if (format === "svg") return { bytes, format };

  const metadata = await sharp(bytes).metadata();
  if (format === "gif" && (metadata.pages ?? 1) > 1) return { bytes, format };

  // Turned as the browser would show it: EXIF orientation is lost when the image is encoded again.
  const oriented = (metadata.orientation ?? 1) > 1;
  const width = oriented && (metadata.orientation ?? 1) >= 5 ? metadata.height : metadata.width;
  const height = oriented && (metadata.orientation ?? 1) >= 5 ? metadata.width : metadata.height;
  const tooBig = Math.max(width ?? 0, height ?? 0) > MAX_IMAGE_SIDE;

  const image = (): Sharp => {
    const pipeline = sharp(bytes).rotate();
    return tooBig
      ? pipeline.resize({
          width: MAX_IMAGE_SIDE,
          height: MAX_IMAGE_SIDE,
          fit: "inside",
          withoutEnlargement: true,
        })
      : pipeline;
  };

  // Lossless sources stay lossless; photos get a high-quality lossy WebP.
  const lossless = format === "png" || format === "gif";
  const webp = await image()
    .webp(lossless ? { lossless: true } : { quality: WEBP_QUALITY })
    .toBuffer();
  // Not resized: the original as it is (the browser turns it by its EXIF orientation too).
  // Resized: the original format, encoded again.
  const same = tooBig ? await encodeAs(image(), format) : bytes;
  return webp.length < same.length ? { bytes: webp, format: "webp" } : { bytes: same, format };
}

function encodeAs(image: Sharp, format: Exclude<ImageFormat, "svg">): Promise<Buffer> {
  switch (format) {
    case "png":
      return image.png({ compressionLevel: 9 }).toBuffer();
    case "jpeg":
      return image.jpeg({ quality: WEBP_QUALITY, mozjpeg: true }).toBuffer();
    case "gif":
      return image.gif().toBuffer();
    case "webp":
      return image.webp({ quality: WEBP_QUALITY }).toBuffer();
    case "avif":
      return image.avif().toBuffer();
  }
}
