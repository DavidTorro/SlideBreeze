import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isFontFile } from "./font-download.ts";
import { CACHE_DIR, dataUri, IMAGE_FILE, optimizeImage } from "./images.ts";
import { nameAsset } from "./size-report.ts";

/** Largest file the build downloads: what it gets from the internet is not trusted (spec §19). */
export const MAX_REMOTE_BYTES = 25 * 1024 * 1024;
const TIMEOUT_MS = 30_000;

/** An address on the internet. */
export const isRemoteUrl = (value: string): boolean => /^https?:\/\//i.test(value);

/** A remote address whose path ends like an image file: `https://…/photo.jpg?w=800`. */
export const isRemoteImageUrl = (value: string): boolean => {
  if (!isRemoteUrl(value)) return false;
  try {
    return IMAGE_FILE.test(new URL(value).pathname);
  } catch {
    return false;
  }
};

/** A remote address whose path ends like a video file: `https://…/clip.mp4`. */
export const isRemoteVideoUrl = (value: string): boolean => {
  if (!isRemoteUrl(value)) return false;
  try {
    return /\.(?:mp4|webm)$/i.test(new URL(value).pathname);
  } catch {
    return false;
  }
};

/** Why a remote file could not be used. The message reads after "Could not download <url>: ". */
export class RemoteError extends Error {}

async function download(url: string): Promise<Buffer> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "follow" });
  } catch (error) {
    const cause = (error as { cause?: { code?: string; message?: string } }).cause;
    throw new RemoteError(cause?.code ?? cause?.message ?? (error as Error).message);
  }
  if (!response.ok) throw new RemoteError(`the server answered ${response.status}`);
  const length = Number(response.headers.get("content-length") ?? 0);
  if (length > MAX_REMOTE_BYTES) throw new RemoteError("it is larger than 25 MB");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_REMOTE_BYTES) throw new RemoteError("it is larger than 25 MB");
  return bytes;
}

const FONT_MIMES: Record<string, string> = {
  wOF2: "font/woff2",
  wOFF: "font/woff",
  OTTO: "font/otf",
};

/**
 * A remote image or font as the data URI the final HTML carries (spec §13, §19). The content
 * decides what it is, never the address: anything that is not really an image (optimized like the
 * project's own) or a font file is refused.
 *
 * @param accept What the place it comes from may hold: an `<img>` only takes images.
 * @throws RemoteError saying why, to be shown after the address.
 */
export async function remoteDataUri(
  root: string,
  url: string,
  accept: "image" | "image-or-font" = "image",
): Promise<string> {
  // Downloaded once into the cache, so the next build works offline; only its bytes are used.
  const dir = resolve(root, CACHE_DIR, "remote");
  const file = resolve(dir, createHash("sha256").update(url).digest("hex"));
  const cached = existsSync(file);
  const bytes = cached ? readFileSync(file) : await download(url);
  const uri = await toDataUri(root, bytes, accept);
  nameAsset(uri, uri.startsWith("data:font/") ? "font" : "image", url);
  if (!cached) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, bytes);
  }
  return uri;
}

async function toDataUri(
  root: string,
  bytes: Buffer,
  accept: "image" | "image-or-font",
): Promise<string> {
  if (accept === "image-or-font" && isFontFile(bytes)) {
    return dataUri(FONT_MIMES[bytes.subarray(0, 4).toString("latin1")] ?? "font/ttf", bytes);
  }
  try {
    const image = await optimizeImage(bytes, resolve(root, CACHE_DIR, "images"));
    return dataUri(image.mime, image.bytes);
  } catch {
    const what = accept === "image" ? "an image" : "an image or a font";
    throw new RemoteError(`what it sent is not ${what}`);
  }
}

/** The message of a remote file that cannot be used, with what to do about it. */
export const remoteMessage = (url: string, reason: string, where = ""): string =>
  `Could not download \`${url}\`${where}: ${reason}. The final HTML makes no network requests ` +
  "(spec §13): check the address, or save the file in the project and use its path.";
