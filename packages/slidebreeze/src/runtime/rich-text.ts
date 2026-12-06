/**
 * Rich text from `text.yaml`: `**bold**` and `*italic*`.
 *
 * A marker only counts when it touches the text it wraps: an opening `*` must be followed by a
 * non-space character and a closing `*` must follow one. That keeps `5 * 3` literal. Markers that
 * never find a partner are shown as written.
 *
 * Parsing produces plain data (strings and `{ tag, children }` nodes). It never produces HTML, so
 * the result can only ever become text nodes and `<strong>`/`<em>` elements.
 */

const RICH_TEXT = Symbol.for("slidebreeze.rich-text");

export type RichTag = "strong" | "em";

export interface RichElement {
  readonly tag: RichTag;
  readonly children: readonly RichNode[];
}

export type RichNode = string | RichElement;

/** Where a YAML value comes from: its file, relative to the root, and its key path (`points.0`). */
export interface TextOrigin {
  readonly file: string;
  readonly key: string;
}

/** A YAML string value. Renders as rich text in JSX children and as plain text in attributes. */
export class RichText {
  readonly [RICH_TEXT] = true;
  readonly source: string;
  /** Only in `dev`: the element that shows this value is marked with it, for `check`. */
  readonly origin: TextOrigin | undefined;
  #nodes: readonly RichNode[] | undefined;

  constructor(source: string, origin?: TextOrigin) {
    this.source = source;
    this.origin = origin;
  }

  /** The parsed rich text, computed once. */
  get nodes(): readonly RichNode[] {
    this.#nodes ??= parseRichText(this.source);
    return this.#nodes;
  }

  /** The text without markers, e.g. for `alt` or `title` attributes. */
  toString(): string {
    return plainText(this.nodes);
  }
}

export function isRichText(value: unknown): value is RichText {
  return typeof value === "object" && value !== null && RICH_TEXT in value;
}

export function plainText(nodes: readonly RichNode[]): string {
  let out = "";
  for (const node of nodes) out += typeof node === "string" ? node : plainText(node.children);
  return out;
}

interface Delimiter {
  kind: "delim";
  count: number;
  readonly canOpen: boolean;
  readonly canClose: boolean;
}

type Token = string | RichElement | Delimiter;

const isSpace = (char: string | undefined): boolean => char === undefined || /\s/u.test(char);

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    if (source[i] === "*") {
      let end = i;
      while (source[end] === "*") end++;
      tokens.push({
        kind: "delim",
        count: end - i,
        canOpen: !isSpace(source[end]),
        canClose: !isSpace(source[i - 1]),
      });
      i = end;
    } else {
      const next = source.indexOf("*", i);
      const end = next === -1 ? source.length : next;
      tokens.push(source.slice(i, end));
      i = end;
    }
  }
  return tokens;
}

const isDelimiter = (token: Token): token is Delimiter =>
  typeof token === "object" && "kind" in token;

/** Turns leftover delimiters into literal text and merges neighbouring strings. */
function finish(tokens: readonly Token[]): RichNode[] {
  const out: RichNode[] = [];
  for (const token of tokens) {
    const node = isDelimiter(token) ? "*".repeat(token.count) : token;
    if (node === "") continue;
    const last = out.at(-1);
    if (typeof node === "string" && typeof last === "string") out[out.length - 1] = last + node;
    else out.push(node);
  }
  return out;
}

export function parseRichText(source: string): RichNode[] {
  const tokens = tokenize(source);

  for (let closerIndex = 0; closerIndex < tokens.length; closerIndex++) {
    const closer = tokens[closerIndex];
    if (closer === undefined || !isDelimiter(closer) || !closer.canClose) continue;

    // Pair this closer with the nearest openers before it, as long as markers remain.
    let openerIndex = closerIndex - 1;
    while (closer.count > 0 && openerIndex >= 0) {
      const opener = tokens[openerIndex];
      if (opener === undefined || !isDelimiter(opener) || !opener.canOpen || opener.count === 0) {
        openerIndex--;
        continue;
      }

      const used = opener.count >= 2 && closer.count >= 2 ? 2 : 1;
      const element: RichElement = {
        tag: used === 2 ? "strong" : "em",
        children: finish(tokens.slice(openerIndex + 1, closerIndex)),
      };
      tokens.splice(openerIndex + 1, closerIndex - openerIndex - 1, element);
      closerIndex = openerIndex + 2;
      opener.count -= used;
      closer.count -= used;

      if (opener.count === 0) {
        tokens.splice(openerIndex, 1);
        closerIndex--;
      }
      openerIndex = closerIndex - 1;
    }
    if (closer.count === 0) {
      tokens.splice(closerIndex, 1);
      closerIndex--;
    }
  }

  return finish(tokens);
}
