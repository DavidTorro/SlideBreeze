import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { relative, resolve } from "node:path";
import type { Presentation } from "../schema/presentation.ts";
import { slideDir } from "./project.ts";
import { GLOBAL_STYLE_FILE } from "./styles.ts";
import { findYamlValues, toPosix } from "./yaml-module.ts";

/** XML namespace names the DOM needs: identifiers the browser never fetches (spec §13). */
const NAMESPACES = new Set([
  "http://www.w3.org/1999/xhtml",
  "http://www.w3.org/2000/svg",
  "http://www.w3.org/1998/Math/MathML",
]);

/** License comments kept on purpose, like Tailwind's: text the browser never loads. */
const LICENSE_COMMENT = /\/\*![^*]*\*\//g;
const ADDRESS = /https?:\/\/[^\s"'`)<>\\]+/g;
/** A link target as JSX compiles it (`href:"…"`) or as HTML writes it (`href="…"`). */
const LINK_BEFORE = /["']?href["']?\s*[:=]\s*[`"']?$/;

/** An address of the final HTML the browser could load by itself. */
export class RemoteAddressError extends Error {}

/** Every address written inside the texts of the deck: text to read or a link, never a load. */
function textAddresses(root: string, presentation: Pick<Presentation, "slides">): Set<string> {
  const found = new Set<string>();
  for (const slide of presentation.slides) {
    const file = `${slideDir(slide.dir)}/text.yaml`;
    const path = resolve(root, file);
    if (!existsSync(path)) continue;
    const values = findYamlValues(readFileSync(path, "utf8"), file, (value) =>
      /https?:\/\//.test(value),
    );
    for (const { value } of values) for (const [url] of value.matchAll(ADDRESS)) found.add(url);
  }
  return found;
}

/** The project files an address could have come from: the slides' code and styles. */
function sourceFiles(root: string, presentation: Pick<Presentation, "slides">): string[] {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = resolve(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(?:tsx|jsx|ts|js|css)$/.test(name)) files.push(path);
    }
  };
  for (const slide of presentation.slides) {
    const dir = resolve(root, slideDir(slide.dir));
    if (existsSync(dir)) walk(dir);
  }
  const global = resolve(root, GLOBAL_STYLE_FILE);
  if (existsSync(global)) files.push(global);
  return files;
}

/** Where the address is written in the project, `file:line:column`, if it is. */
function whereWritten(root: string, files: readonly string[], url: string): string | undefined {
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    const index = text.indexOf(url);
    if (index === -1) continue;
    const lines = text.slice(0, index).split("\n");
    return `${toPosix(relative(root, file))}:${lines.length}:${(lines.at(-1) ?? "").length + 1}`;
  }
  return undefined;
}

/**
 * The last check of the build (spec §13): the final HTML may hold no `http://` or `https://`
 * address the browser would load by itself. Allowed are links (`<a href>`, which load nothing until
 * someone clicks), addresses written in the deck's texts, XML namespace names and license comments.
 *
 * @throws RemoteAddressError saying where the address is (the project file, or the HTML around it).
 */
export function checkNoRemoteAddresses(
  html: string,
  root: string,
  presentation: Pick<Presentation, "slides">,
): void {
  const texts = textAddresses(root, presentation);
  const code = html.replace(LICENSE_COMMENT, (comment) => " ".repeat(comment.length));
  for (const match of code.matchAll(ADDRESS)) {
    const url = match[0];
    if (NAMESPACES.has(url) || texts.has(url)) continue;
    if (LINK_BEFORE.test(code.slice(Math.max(0, match.index - 12), match.index))) continue;
    const where =
      whereWritten(root, sourceFiles(root, presentation), url) ??
      `in the final HTML, near «${html.slice(Math.max(0, match.index - 40), match.index + url.length + 20)}»`;
    throw new RemoteAddressError(
      `${where}: the final HTML would load \`${url}\` from the internet, and it must make no ` +
        "network requests (spec §13). Save the file in the project and use its path; links " +
        "(<a href>) are fine.",
    );
  }
}
