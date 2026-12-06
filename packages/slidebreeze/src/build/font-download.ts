import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

/** Google Fonts' CSS API. Tests point it at a local server (they never go to the internet). */
const cssApi = (): string =>
  process.env.SLIDEBREEZE_GOOGLE_FONTS_CSS ?? "https://fonts.googleapis.com/css2";
/** Google Fonts' repository, where each family keeps its license. */
const licenseBase = (): string =>
  process.env.SLIDEBREEZE_GOOGLE_FONTS_LICENSES ??
  "https://raw.githubusercontent.com/google/fonts/main";

/** The styles downloaded: the same ones the bundled Inter has (spec §12.1). */
const STYLES = [
  [400, "normal"],
  [600, "normal"],
  [700, "normal"],
  [400, "italic"],
] as const;

/** Google Fonts serves WOFF2 split by language (with `unicode-range`) only to current browsers. */
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

/** Largest font file accepted: downloads are not trusted (spec §19). */
const MAX_FONT_BYTES = 10 * 1024 * 1024;
const TIMEOUT_MS = 30_000;

/** Where each kind of license lives in the repository, and the name it gets next to the fonts. */
const LICENSES = [
  { folder: "ofl", file: "OFL.txt", prefix: "OFL" },
  { folder: "apache", file: "LICENSE.txt", prefix: "Apache" },
  { folder: "ufl", file: "UFL.txt", prefix: "UFL" },
] as const;

/** The family without spaces, as font files are named: `Playfair Display` → `PlayfairDisplay`. */
export const fileFamily = (family: string): string => family.replace(/\s+/g, "");

interface Download {
  readonly name: string;
  readonly bytes: Buffer;
}

async function get(url: string): Promise<Response> {
  return fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    redirect: "follow",
  });
}

/** One `@font-face` of Google's CSS: its language subset (from the comment before it) and file. */
function parseFaces(css: string): { subset: string | undefined; url: string }[] {
  const faces: { subset: string | undefined; url: string }[] = [];
  const pattern = /(?:\/\*\s*([^*]+?)\s*\*\/\s*)?@font-face\s*\{([^}]*)\}/g;
  for (const match of css.matchAll(pattern)) {
    const url = /src:\s*url\(\s*['"]?([^'")\s]+)/.exec(match[2] ?? "")?.[1];
    if (url) faces.push({ subset: match[1]?.replace(/[^a-z0-9-]/gi, "") || undefined, url });
  }
  return faces;
}

/** Whether the bytes are a font file (WOFF2, WOFF, TrueType or OpenType), by their first bytes. */
export const isFontFile = (bytes: Buffer): boolean => {
  const magic = bytes.subarray(0, 4).toString("latin1");
  return ["wOF2", "wOFF", "OTTO", "true", "\0\x01\0\0"].includes(magic);
};

async function fontFile(url: string): Promise<Buffer> {
  const response = await get(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_FONT_BYTES) throw new Error(`${url} is larger than 10 MB`);
  if (!isFontFile(bytes)) throw new Error(`${url} is not a font file`);
  return bytes;
}

async function license(family: string): Promise<Download> {
  const folder = family.replace(/[^a-z0-9]/gi, "").toLowerCase();
  for (const kind of LICENSES) {
    const response = await get(`${licenseBase()}/${kind.folder}/${folder}/${kind.file}`);
    if (!response.ok) continue;
    const text = await response.text();
    return { name: `${kind.prefix}-${fileFamily(family)}.txt`, bytes: Buffer.from(text) };
  }
  throw new Error(`its license was not found in the Google Fonts repository`);
}

/** Thrown when Google Fonts has no family with that name. */
export class FontNotFoundError extends Error {}

/**
 * Downloads a font family from Google Fonts into `dir` (spec §12.1): the weights 400, 600 and 700
 * and italic 400 that the family has, each in every language subset Google offers, named
 * `<Family>-<weight>[-italic].<subset>.woff2`, plus its license (`OFL-<Family>.txt`). Nothing is
 * written unless every file arrives.
 *
 * @returns The names of the files written.
 * @throws FontNotFoundError when Google Fonts does not have the family; other errors when a
 *   download fails (offline, a file that is not a font…).
 */
export async function downloadGoogleFont(family: string, dir: string): Promise<string[]> {
  const files: Download[] = [];
  const query = encodeURIComponent(family).replace(/%20/g, "+");
  for (const [weight, style] of STYLES) {
    const italic = style === "italic" ? 1 : 0;
    const response = await get(
      `${cssApi()}?family=${query}:ital,wght@${italic},${weight}&display=block`,
    );
    // Google answers 400 for a style the family does not have, or a family that does not exist.
    if (response.status === 400 || response.status === 404) continue;
    if (!response.ok) throw new Error(`Google Fonts answered ${response.status}`);
    const faces = parseFaces(await response.text());
    for (const face of faces) {
      const subset = faces.length > 1 && face.subset ? `.${face.subset}` : "";
      const name = `${fileFamily(family)}-${weight}${italic ? "-italic" : ""}${subset}.woff2`;
      files.push({ name, bytes: await fontFile(face.url) });
    }
  }
  if (files.length === 0) throw new FontNotFoundError(`Google Fonts has no font named "${family}"`);
  files.push(await license(family));

  mkdirSync(dir, { recursive: true });
  for (const file of files) writeFileSync(resolve(dir, file.name), file.bytes);
  return files.map((file) => file.name);
}
