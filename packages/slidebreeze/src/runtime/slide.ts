import type { Child } from "./jsx-runtime.ts";
import { RichText } from "./rich-text.ts";

const SLIDE = Symbol.for("slidebreeze.slide");

/**
 * What `text` looks like inside a slide: strings become `RichText`, lists stay arrays and nested
 * groups stay objects. Precise per-slide key types are pending (jsx-runtime T7).
 */
// biome-ignore lint/suspicious/noExplicitAny: loose until YAML key typing (T7) is decided.
export type SlideText = { readonly [key: string]: any };

export interface SlideProps<T> {
  readonly text: T;
}

export interface SlideDefinition<T = SlideText> {
  readonly [SLIDE]: true;
  readonly render: (props: SlideProps<T>) => Child;
}

/** Declares a slide. The framework passes the slide's `text.yaml` in as `text`. */
export function defineSlide<T = SlideText>(
  render: (props: SlideProps<T>) => Child,
): SlideDefinition<T> {
  return { [SLIDE]: true, render };
}

export function isSlideDefinition(value: unknown): value is SlideDefinition {
  return typeof value === "object" && value !== null && SLIDE in value;
}

/** Thrown when a slide reads a key that its `text.yaml` does not have. */
export class MissingTextError extends Error {
  readonly file: string;
  readonly key: string;

  constructor(file: string, key: string) {
    super(`Missing text \`${key}\` in ${file}. Add it to the YAML or remove it from slide.tsx.`);
    this.name = "MissingTextError";
    this.file = file;
    this.key = key;
  }
}

/** Keys that tools probe on any object (promises, test printers). Reading them never throws. */
const PROBED_KEYS = new Set(["then", "toJSON", "$$typeof", "asymmetricMatch", "nodeType"]);

/**
 * Wraps plain YAML data for a slide: strings become `RichText`, and reading a key that does not
 * exist throws a `MissingTextError` naming the file and the key path.
 */
export function createText(data: unknown, file: string): SlideText {
  const root = wrap(data ?? {}, file, "");
  return root as SlideText;
}

function wrap(value: unknown, file: string, path: string): unknown {
  if (typeof value === "string") return new RichText(value);
  if (Array.isArray(value)) {
    return Object.freeze(value.map((item, index) => wrap(item, file, join(path, String(index)))));
  }
  if (typeof value !== "object" || value === null) return value;

  const wrapped: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) wrapped[key] = wrap(item, file, join(path, key));
  Object.freeze(wrapped);

  return new Proxy(wrapped, {
    get(target, key, receiver) {
      if (typeof key === "symbol" || key in target || PROBED_KEYS.has(key)) {
        return Reflect.get(target, key, receiver);
      }
      throw new MissingTextError(file, join(path, key));
    },
  });
}

const join = (path: string, key: string): string => (path === "" ? key : `${path}.${key}`);
