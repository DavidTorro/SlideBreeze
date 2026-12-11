import { inflateSync } from "node:zlib";

/**
 * A small PDF reader for the tests of `print-styles` and `pdf-export`: pages, their size, text,
 * links and images, and the embedded fonts. It reads what Chromium (Skia) writes: classic
 * cross-reference, uncompressed object dictionaries, Flate content streams and Identity-H fonts
 * with a ToUnicode map. It is not a general PDF parser.
 */

type PdfValue =
  | number
  | boolean
  | null
  | { readonly name: string }
  | { readonly ref: number }
  | { readonly str: Buffer }
  | PdfValue[]
  | PdfDict;
interface PdfDict {
  readonly dict: Map<string, PdfValue>;
}

export interface PdfPage {
  /** Size in points (1 CSS px = 0.75 pt). */
  readonly width: number;
  readonly height: number;
  /** The text of the page, one string per text run, joined by spaces. */
  readonly text: string;
  /** The address of every link on the page. */
  readonly links: readonly string[];
  /** The pixel size of every image drawn on the page. */
  readonly images: readonly { readonly width: number; readonly height: number }[];
}

export interface PdfDocument {
  readonly pages: readonly PdfPage[];
  /** Families of the embedded fonts, without the subset prefix: `Inter-SemiBold`. */
  readonly fonts: readonly string[];
}

const DELIMITERS = new Set([..."()<>[]{}/%"]);
const isSpace = (byte: number | undefined): boolean =>
  byte === 0x20 || byte === 0x0a || byte === 0x0d || byte === 0x09 || byte === 0x0c || byte === 0;

/** Tokens and values of PDF syntax, from a position of a buffer. */
class Lexer {
  readonly data: Buffer;
  at: number;

  constructor(data: Buffer, at = 0) {
    this.data = data;
    this.at = at;
  }

  skip(): void {
    for (;;) {
      while (this.at < this.data.length && isSpace(this.data[this.at])) this.at++;
      if (this.data[this.at] !== 0x25) return; // %
      while (this.at < this.data.length && this.data[this.at] !== 0x0a) this.at++;
    }
  }

  /** A bare word: a number, an operator, `true`, `R`… */
  word(): string {
    const start = this.at;
    while (
      this.at < this.data.length &&
      !isSpace(this.data[this.at]) &&
      !DELIMITERS.has(String.fromCharCode(this.data[this.at] as number))
    ) {
      this.at++;
    }
    return this.data.toString("latin1", start, this.at);
  }

  /** The next value, or an operator as `{ op }` in content streams. */
  value(): PdfValue | { op: string } | undefined {
    this.skip();
    if (this.at >= this.data.length) return undefined;
    const char = String.fromCharCode(this.data[this.at] as number);
    if (char === "/") {
      this.at++;
      return { name: this.word() };
    }
    if (char === "[") {
      this.at++;
      const list: PdfValue[] = [];
      for (;;) {
        this.skip();
        if (this.data[this.at] === 0x5d) {
          this.at++;
          return this.refs(list);
        }
        list.push(this.value() as PdfValue);
      }
    }
    if (char === "<" && this.data[this.at + 1] === 0x3c) {
      this.at += 2;
      const items: PdfValue[] = [];
      for (;;) {
        this.skip();
        if (this.data[this.at] === 0x3e && this.data[this.at + 1] === 0x3e) {
          this.at += 2;
          break;
        }
        items.push(this.value() as PdfValue);
      }
      const values = this.refs(items);
      const dict = new Map<string, PdfValue>();
      for (let i = 0; i + 1 < values.length; i += 2) {
        dict.set((values[i] as { name: string }).name, values[i + 1] as PdfValue);
      }
      return { dict };
    }
    if (char === "<") {
      const end = this.data.indexOf(0x3e, this.at);
      const hex = this.data.toString("latin1", this.at + 1, end).replace(/\s/g, "");
      this.at = end + 1;
      return { str: Buffer.from(hex.length % 2 ? `${hex}0` : hex, "hex") };
    }
    if (char === "(") return { str: this.literal() };
    const word = this.word();
    if (word === "") {
      this.at++;
      return { op: char };
    }
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(word)) return Number(word);
    if (word === "true" || word === "false") return word === "true";
    if (word === "null") return null;
    return { op: word };
  }

  /** `( … )` with nested parentheses and escapes. */
  literal(): Buffer {
    this.at++;
    const bytes: number[] = [];
    let depth = 1;
    while (this.at < this.data.length) {
      const byte = this.data[this.at++] as number;
      if (byte === 0x5c) {
        const next = this.data[this.at++] as number;
        const escapes: Record<string, number> = { n: 10, r: 13, t: 9, b: 8, f: 12 };
        const letter = String.fromCharCode(next);
        if (letter in escapes) bytes.push(escapes[letter] as number);
        else if (next >= 0x30 && next <= 0x37) {
          let octal = letter;
          while (octal.length < 3 && /[0-7]/.test(String.fromCharCode(this.data[this.at] ?? 0))) {
            octal += String.fromCharCode(this.data[this.at++] as number);
          }
          bytes.push(Number.parseInt(octal, 8));
        } else if (next !== 0x0a) bytes.push(next);
        continue;
      }
      if (byte === 0x28) depth++;
      if (byte === 0x29 && --depth === 0) break;
      bytes.push(byte);
    }
    return Buffer.from(bytes);
  }

  /** `12 0 R` inside arrays and dictionaries becomes one reference. */
  refs(items: (PdfValue | { op: string })[]): PdfValue[] {
    const out: PdfValue[] = [];
    for (const item of items) {
      if (
        typeof item === "object" &&
        item !== null &&
        "op" in item &&
        item.op === "R" &&
        typeof out.at(-1) === "number" &&
        typeof out.at(-2) === "number"
      ) {
        out.pop();
        out.push({ ref: out.pop() as number });
      } else out.push(item as PdfValue);
    }
    return out;
  }
}

interface PdfObject {
  readonly value: PdfValue;
  readonly stream?: Buffer;
}

const isDict = (value: unknown): value is PdfDict =>
  typeof value === "object" && value !== null && "dict" in value;

/** Every `n 0 obj … endobj` of the file, with its stream decoded. */
function readObjects(pdf: Buffer): Map<number, PdfObject> {
  const objects = new Map<number, PdfObject>();
  const text = pdf.toString("latin1");
  for (const match of text.matchAll(/(?:^|[\r\n])(\d+) 0 obj\b/g)) {
    const lexer = new Lexer(pdf, (match.index ?? 0) + match[0].length);
    const value = lexer.value() as PdfValue;
    lexer.skip();
    let stream: Buffer | undefined;
    if (isDict(value) && text.startsWith("stream", lexer.at)) {
      let start = lexer.at + "stream".length;
      if (pdf[start] === 0x0d) start++;
      if (pdf[start] === 0x0a) start++;
      const length = value.dict.get("Length");
      const end = typeof length === "number" ? start + length : text.indexOf("endstream", start);
      const raw = pdf.subarray(start, end);
      const filter = value.dict.get("Filter");
      const flate =
        (filter as { name?: string } | undefined)?.name === "FlateDecode" ||
        (Array.isArray(filter) &&
          filter.some((f) => (f as { name?: string }).name === "FlateDecode"));
      stream = flate ? inflateSync(raw) : raw;
    }
    objects.set(Number(match[1]), stream ? { value, stream } : { value });
  }
  return objects;
}

/** A ToUnicode CMap as a map from glyph code to text. */
function readCmap(cmap: Buffer): Map<number, string> {
  const map = new Map<number, string>();
  const text = cmap.toString("latin1");
  const unicode = (hex: string): string => Buffer.from(hex, "hex").swap16().toString("utf16le");
  for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const pair of (block[1] ?? "").matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) {
      map.set(Number.parseInt(pair[1] as string, 16), unicode(pair[2] as string));
    }
  }
  for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const range of (block[1] ?? "").matchAll(
      /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]+>|\[[^\]]*\])/g,
    )) {
      const first = Number.parseInt(range[1] as string, 16);
      const last = Number.parseInt(range[2] as string, 16);
      const target = range[3] as string;
      if (target.startsWith("[")) {
        for (const [i, item] of [...target.matchAll(/<([0-9a-fA-F]+)>/g)].entries()) {
          map.set(first + i, unicode(item[1] as string));
        }
      } else {
        const start = Number.parseInt(target.slice(1, -1), 16);
        for (let code = first; code <= last; code++) {
          map.set(code, String.fromCodePoint(start + code - first));
        }
      }
    }
  }
  return map;
}

/** Reads a PDF written by Chromium. */
export function readPdf(pdf: Buffer): PdfDocument {
  const objects = readObjects(pdf);
  const resolve = (value: PdfValue | undefined): PdfValue | undefined =>
    typeof value === "object" && value !== null && "ref" in value
      ? objects.get(value.ref)?.value
      : value;
  const get = (dict: PdfValue | undefined, key: string): PdfValue | undefined => {
    const resolved = resolve(dict);
    return isDict(resolved) ? resolve(resolved.dict.get(key)) : undefined;
  };
  const streamOf = (value: PdfValue | undefined): Buffer | undefined =>
    typeof value === "object" && value !== null && "ref" in value
      ? objects.get(value.ref)?.stream
      : undefined;

  const cmaps = new Map<number, Map<number, string>>();
  const cmapOf = (font: PdfValue | undefined): Map<number, string> => {
    const key = (font as { ref?: number } | undefined)?.ref ?? -1;
    if (!cmaps.has(key)) {
      const dict = resolve(font);
      const stream = isDict(dict) ? streamOf(dict.dict.get("ToUnicode")) : undefined;
      cmaps.set(key, stream ? readCmap(stream) : new Map());
    }
    return cmaps.get(key) as Map<number, string>;
  };

  /** Runs a content stream: text runs and image sizes, following form XObjects. */
  const run = (
    content: Buffer,
    resources: PdfValue | undefined,
    runs: string[],
    images: { width: number; height: number }[],
  ): void => {
    const lexer = new Lexer(content);
    const operands: PdfValue[] = [];
    let cmap = new Map<number, string>();
    const decode = (bytes: Buffer): string => {
      let out = "";
      for (let i = 0; i + 1 < bytes.length; i += 2) out += cmap.get(bytes.readUInt16BE(i)) ?? "";
      return out;
    };
    for (;;) {
      const token = lexer.value();
      if (token === undefined) break;
      if (typeof token !== "object" || token === null || !("op" in token)) {
        operands.push(token as PdfValue);
        continue;
      }
      const { op } = token;
      if (op === "Tf") {
        const name = (operands[0] as { name: string }).name;
        const fonts = get(resources, "Font");
        cmap = cmapOf(isDict(fonts) ? fonts.dict.get(name) : undefined);
      } else if (op === "Tj" || op === "'" || op === '"') {
        runs.push(decode((operands.at(-1) as { str: Buffer }).str));
      } else if (op === "TJ") {
        const items = operands.at(-1) as PdfValue[];
        runs.push(
          items
            .map((item) =>
              typeof item === "number"
                ? item < -200
                  ? " "
                  : ""
                : decode((item as { str: Buffer }).str),
            )
            .join(""),
        );
      } else if (op === "Do") {
        const name = (operands[0] as { name: string }).name;
        const xobjects = get(resources, "XObject");
        const ref = isDict(xobjects) ? xobjects.dict.get(name) : undefined;
        const object = resolve(ref);
        if (isDict(object)) {
          const subtype = (object.dict.get("Subtype") as { name: string } | undefined)?.name;
          if (subtype === "Image") {
            images.push({
              width: object.dict.get("Width") as number,
              height: object.dict.get("Height") as number,
            });
          } else if (subtype === "Form") {
            const stream = streamOf(ref);
            if (stream) run(stream, object.dict.get("Resources") ?? resources, runs, images);
          }
        }
      }
      operands.length = 0;
    }
  };

  const catalog = get(
    [...objects.values()].find(
      (object) =>
        isDict(object.value) &&
        (object.value.dict.get("Type") as { name?: string })?.name === "Catalog",
    )?.value,
    "Pages",
  );
  const leaves: PdfDict[] = [];
  const walk = (node: PdfValue | undefined): void => {
    if (!isDict(node)) return;
    const kids = node.dict.get("Kids");
    if (Array.isArray(kids)) for (const kid of kids) walk(resolve(kid));
    else leaves.push(node);
  };
  walk(catalog);

  const pages = leaves.map((page) => {
    const box = resolve(page.dict.get("MediaBox")) as number[];
    const contents = page.dict.get("Contents");
    const streams = (Array.isArray(contents) ? contents : [contents]).map(streamOf);
    const resources = page.dict.get("Resources");
    const runs: string[] = [];
    const images: { width: number; height: number }[] = [];
    for (const stream of streams) if (stream) run(stream, resources, runs, images);
    const annots = resolve(page.dict.get("Annots"));
    const links = (Array.isArray(annots) ? annots : [])
      .map((annot) => get(get(annot, "A"), "URI"))
      .filter(
        (uri): uri is { str: Buffer } => typeof uri === "object" && uri !== null && "str" in uri,
      )
      .map((uri) => uri.str.toString("latin1"));
    return {
      width: (box[2] as number) - (box[0] as number),
      height: (box[3] as number) - (box[1] as number),
      text: runs.join(" ").replace(/\s+/g, " ").trim(),
      links,
      images,
    };
  });

  const fonts = new Set<string>();
  for (const object of objects.values()) {
    const name = isDict(object.value) ? object.value.dict.get("FontName") : undefined;
    if (name && typeof name === "object" && "name" in name)
      fonts.add(name.name.replace(/^[A-Z]{6}\+/, ""));
  }
  return { pages, fonts: [...fonts].sort() };
}

/** Text with every run of white space removed, to find a title whatever the line breaks. */
export const squash = (text: string): string => text.replace(/\s+/g, "");
