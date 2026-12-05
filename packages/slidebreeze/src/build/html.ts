import type { Presentation } from "../schema/presentation.ts";

export const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"]/g,
    (char) => `&${{ "&": "amp", "<": "lt", ">": "gt", '"': "quot" }[char]};`,
  );

/**
 * Makes JavaScript safe to place inside an inline `<script>` element: the HTML parser would end the
 * element at `</script` and change state at `<!--`. Both escapes mean the same to JavaScript inside
 * strings, templates, regular expressions and comments.
 */
export const escapeInlineScript = (code: string): string =>
  code.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");

/** Makes CSS safe to place inside an inline `<style>` element (`\/` is an escaped `/` in CSS). */
export const escapeInlineStyle = (css: string): string => css.replace(/<\/(style)/gi, "<\\/$1");

export interface PageOptions {
  /** CSS placed in a `<style>` element in the head. */
  readonly css?: string;
  /** The entry script: a URL in `dev`, the bundled code itself in the final HTML. */
  readonly script: { readonly src: string } | { readonly code: string };
}

/**
 * The presentation page. `dev` and the final HTML use the same document, so what is seen in `dev`
 * is what the single HTML file shows (spec §4, principle 5).
 */
export function pageHtml(
  document: Pick<Presentation, "lang" | "title">,
  options: PageOptions,
): string {
  const style = options.css ? `\n    <style>${escapeInlineStyle(options.css)}</style>` : "";
  const script =
    "src" in options.script
      ? `<script type="module" src="${escapeHtml(options.script.src)}"></script>`
      : `<script type="module">${escapeInlineScript(options.script.code)}</script>`;
  return `<!doctype html>
<html lang="${escapeHtml(document.lang)}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(document.title)}</title>${style}
  </head>
  <body>
    <div id="slidebreeze"></div>
    ${script}
  </body>
</html>
`;
}
