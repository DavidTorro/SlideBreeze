/**
 * How many pages a PDF has: its page objects (`/Type /Page`), not the page tree (`/Type /Pages`).
 * Chromium writes the page dictionaries uncompressed, so they can be counted in the bytes.
 */
export function countPdfPages(pdf: Buffer): number {
  return [...pdf.toString("latin1").matchAll(/\/Type\s*\/Page(?![A-Za-z])/g)].length;
}
