import { createHash } from "node:crypto";

/** From this size on, the build warns, with what weighs most (spec §13). It never blocks. */
export const SIZE_WARNING_BYTES = 25 * 1024 * 1024;

/** What a file inlined into the final HTML is. */
export type AssetKind = "image" | "font" | "video";

/** Names of the data URIs the build made, by a hash of the URI: what file each one came from. */
const names = new Map<string, { kind: AssetKind; file: string }>();

const hash = (uri: string): string => createHash("sha1").update(uri).digest("hex");

/**
 * Remembers which file a data URI of the final HTML comes from, for the size report.
 *
 * @param file The project path (`slides/01-intro/images/hero.jpg`) or the address it came from.
 * @returns The same URI, to use inline.
 */
export function nameAsset(uri: string, kind: AssetKind, file: string): string {
  names.set(hash(uri), { kind, file });
  return uri;
}

/** The file a data URI of the build came from, if it was named. */
export const assetFile = (uri: string): string | undefined => names.get(hash(uri))?.file;

export interface SizeEntry {
  readonly kind: AssetKind | "code" | "css" | "other";
  /** The file it came from; undefined for the code, the CSS and data URIs of unknown origin. */
  readonly file: string | undefined;
  readonly bytes: number;
}

const DATA_URI = /data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi;

/** How many bytes `part` takes once its inlined files are left out, and those files. */
function split(part: string, kind: "code" | "css"): SizeEntry[] {
  const entries: SizeEntry[] = [];
  let rest = Buffer.byteLength(part);
  for (const [uri] of part.matchAll(DATA_URI)) {
    const name = names.get(hash(uri));
    entries.push({ kind: name?.kind ?? "other", file: name?.file, bytes: uri.length });
    rest -= uri.length;
  }
  return [{ kind, file: undefined, bytes: rest }, ...entries];
}

/**
 * What the final HTML is made of, heaviest first: the code, the CSS, and each inlined font, image
 * and video with its file. A file inlined twice counts twice, as it weighs twice.
 */
export function sizeReport(code: string, css: string): SizeEntry[] {
  const totals = new Map<string, SizeEntry>();
  for (const entry of [...split(code, "code"), ...split(css, "css")]) {
    const key = `${entry.kind}\0${entry.file ?? ""}`;
    const total = totals.get(key);
    totals.set(key, { ...entry, bytes: (total?.bytes ?? 0) + entry.bytes });
  }
  return [...totals.values()].sort((a, b) => b.bytes - a.bytes);
}

const megabytes = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const LISTED = 10;

/**
 * The warning for a final HTML of 25 MB or more, with what weighs most; undefined below that.
 *
 * @param size Bytes of the whole HTML file.
 */
export function sizeWarning(size: number, code: string, css: string): string | undefined {
  if (size < SIZE_WARNING_BYTES) return undefined;
  const entries = sizeReport(code, css);
  const width = Math.max(...entries.slice(0, LISTED).map((entry) => megabytes(entry.bytes).length));
  const lines = entries.slice(0, LISTED).map((entry) => {
    const what = entry.file === undefined ? entry.kind : `${entry.kind.padEnd(5)}  ${entry.file}`;
    return `  ${megabytes(entry.bytes).padStart(width)}  ${what}`;
  });
  if (entries.length > LISTED) lines.push(`  …and ${entries.length - LISTED} more`);
  return [
    `The final HTML weighs ${megabytes(size)}, over 25 MB: it can be slow to send and to open. What weighs most:`,
    ...lines,
    "Hint: use smaller or fewer images, and short looping clips for video (spec §13).",
  ].join("\n");
}
