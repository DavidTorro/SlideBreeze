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
