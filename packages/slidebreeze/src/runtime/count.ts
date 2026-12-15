/**
 * `count` (spec §11.2): a number written in `text.yaml` exactly as it should look (`"+12.500"`,
 * `"4,8"`, `"98 %"`) counts up from 0. Separators follow the presentation's `lang`. Digits have a
 * fixed width and the final width is kept from the start, so nothing moves while it counts.
 */
import type { Motion } from "./motion.ts";

/** Counting needs time to be read: longer than the other animations. */
export const COUNT_DURATION = 1200;

/** A number split into what surrounds it and how it is written. */
export interface CountValue {
  readonly prefix: string;
  readonly value: number;
  readonly suffix: string;
  readonly decimals: number;
  /** The group separator as written, or "" when the number has none. */
  readonly group: string;
  readonly decimal: string;
}

/** The group and decimal separators of a language (`.` and `,` in `es`; `,` and `.` in `en`). */
export function separators(lang: string): { group: string; decimal: string } {
  let parts: Intl.NumberFormatPart[];
  try {
    parts = new Intl.NumberFormat(lang).formatToParts(1234567.8);
  } catch {
    parts = new Intl.NumberFormat("en").formatToParts(1234567.8);
  }
  return {
    group: parts.find((part) => part.type === "group")?.value ?? ",",
    decimal: parts.find((part) => part.type === "decimal")?.value ?? ".",
  };
}

const SPACES = [" ", "\u00a0", "\u202f"];
const escapeClass = (text: string): string => text.replace(/[\\\]^-]/g, "\\$&");

/** Reads the first number of `text` with the separators of `lang`; undefined if it is not one. */
export function parseCount(text: string, lang: string): CountValue | undefined {
  const { group, decimal } = separators(lang);
  // Languages that group with a space accept any of the usual spaces.
  const groups = SPACES.includes(group) ? SPACES : [group];
  const chars = escapeClass([...groups, decimal].join(""));
  const match = new RegExp(`\\d(?:[\\d${chars}]*\\d)?`).exec(text);
  if (!match) return undefined;
  const written = match[0];
  const prefix = text.slice(0, match.index);
  const suffix = text.slice(match.index + written.length);

  const [whole = "", fraction, ...rest] = written.split(decimal);
  if (rest.length > 0 || (fraction !== undefined && !/^\d+$/.test(fraction))) return undefined;
  const usedGroup = groups.find((char) => whole.includes(char)) ?? "";
  if (usedGroup) {
    const groupPattern = new RegExp(`^\\d{1,3}(?:${escapeClass(usedGroup)}\\d{3})+$`);
    if (!groupPattern.test(whole)) return undefined;
  } else if (!/^\d+$/.test(whole)) {
    return undefined;
  }
  const digits = whole.split(usedGroup || " ").join("");
  const magnitude = Number(fraction === undefined ? digits : `${digits}.${fraction}`);
  const negative = /[-−]$/.test(prefix);
  return {
    prefix,
    value: negative ? -magnitude : magnitude,
    suffix,
    decimals: fraction?.length ?? 0,
    group: usedGroup,
    decimal,
  };
}

/** Writes `value` the way the original number was written: prefix, suffix, decimals, separators. */
export function formatCount(count: CountValue, value: number): string {
  const [whole = "0", fraction] = Math.abs(value).toFixed(count.decimals).split(".");
  const grouped = count.group ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, count.group) : whole;
  const number = fraction === undefined ? grouped : `${grouped}${count.decimal}${fraction}`;
  return `${count.prefix}${number}${count.suffix}`;
}

/** Gives a `count` element digits of one width, so its final state and the count line up. */
export function prepareCount(element: Element): void {
  (element as HTMLElement).style?.setProperty("font-variant-numeric", "tabular-nums");
}

const HTML_NS = "http://www.w3.org/1999/xhtml";

export interface CountOptions {
  readonly group: Element;
  readonly delay: number;
  readonly duration?: number;
  readonly lang: string;
  /** Warns in the console when the value cannot be read (in `dev`). */
  readonly warn: boolean;
}

/**
 * Counts the element's text up from 0. The count is drawn over an invisible copy of the final text,
 * which keeps its width; when it ends, the element gets its original text back. A value that cannot
 * be read is shown as it is, without counting.
 */
export function playCount(motion: Motion, element: Element, options: CountOptions): void {
  const text = element.textContent ?? "";
  const count = parseCount(text, options.lang);
  if (!count) {
    if (options.warn) {
      console.warn(
        `slidebreeze: animate="count" cannot read "${text}" as a number for lang "${options.lang}"; it is shown without counting.`,
      );
    }
    return;
  }
  const doc = element.ownerDocument;
  const original = [...element.childNodes];
  let live: Element = element;
  if (element.namespaceURI === HTML_NS) {
    const stack = doc.createElement("span");
    stack.style.setProperty("display", "inline-grid");
    const ghost = doc.createElement("span");
    ghost.textContent = text;
    ghost.style.setProperty("grid-area", "1 / 1");
    ghost.style.setProperty("visibility", "hidden");
    live = doc.createElement("span");
    (live as HTMLElement).style.setProperty("grid-area", "1 / 1");
    (live as HTMLElement).style.setProperty("justify-self", "end");
    stack.append(ghost, live);
    element.replaceChildren(stack);
  }
  live.textContent = formatCount(count, 0);

  let ended = false;
  const clock = motion.play(element, [], {
    group: options.group,
    delay: options.delay,
    duration: options.duration ?? COUNT_DURATION,
    onEnd: () => {
      ended = true;
      element.replaceChildren(...original);
    },
  });
  if (!clock) return;
  const win = doc.defaultView;
  const tick = (): void => {
    if (ended) return;
    const progress = clock.effect?.getComputedTiming().progress ?? 0;
    live.textContent = formatCount(count, count.value * progress);
    win?.requestAnimationFrame(tick);
  };
  tick();
}
