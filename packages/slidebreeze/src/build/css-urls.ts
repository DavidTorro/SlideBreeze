import postcss from "postcss";

/** Where a `url()` is: 1-based line and column of its declaration. */
export interface CssPlace {
  readonly line: number;
  readonly column: number;
}

/** Gives the new address of a `url()`, or undefined to leave it as it is. */
export type CssUrlReplacer = (url: string, place: CssPlace) => Promise<string | undefined>;

const URL_FUNCTION = /url\(\s*(['"]?)(.*?)\1\s*\)/gi;

/**
 * Replaces the addresses of the `url()` values of a stylesheet (backgrounds, masks, `@font-face`
 * sources…), one by one. CSS that cannot be read is returned as it is: whoever reads it next reports
 * the syntax error with its line.
 */
export async function replaceCssUrls(css: string, replace: CssUrlReplacer): Promise<string> {
  if (!/url\(/i.test(css)) return css;
  let root: postcss.Root;
  try {
    root = postcss.parse(css);
  } catch {
    return css;
  }
  const declarations: postcss.Declaration[] = [];
  root.walkDecls((declaration) => {
    if (/url\(/i.test(declaration.value)) declarations.push(declaration);
  });
  for (const declaration of declarations) {
    const place = {
      line: declaration.source?.start?.line ?? 1,
      column: declaration.source?.start?.column ?? 1,
    };
    let value = "";
    let last = 0;
    for (const match of declaration.value.matchAll(URL_FUNCTION)) {
      const url = (match[2] ?? "").trim();
      const replacement = await replace(url, place);
      value += declaration.value.slice(last, match.index);
      value += replacement === undefined ? match[0] : `url(${JSON.stringify(replacement)})`;
      last = match.index + match[0].length;
    }
    declaration.value = value + declaration.value.slice(last);
  }
  return root.toString();
}

/** A relative address of a file next to the stylesheet: not a data URI, URL, absolute path or `#id`. */
export const isRelativeUrl = (url: string): boolean =>
  url !== "" && !/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(url);
