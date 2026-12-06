/**
 * Types of `fontverter` (BSD-3-Clause): the package ships a global namespace that TypeScript
 * cannot import as a module.
 */
declare module "fontverter" {
  type Format = "truetype" | "sfnt" | "woff" | "woff2";
  /** Converts a font from one format to another; the original format is detected if left out. */
  function convert(buf: Buffer, toFormat: Format, fromFormat?: Format): Promise<Buffer>;
  const fontverter: { convert: typeof convert };
  export default fontverter;
}

/** Types of `subset-font` (BSD-3-Clause), which ships none. */
declare module "subset-font" {
  interface SubsetOptions {
    targetFormat?: "sfnt" | "woff" | "woff2" | "truetype";
  }
  /** A font with only the glyphs needed to draw `text`. */
  function subsetFont(font: Buffer, text: string, options?: SubsetOptions): Promise<Buffer>;
  export default subsetFont;
}
