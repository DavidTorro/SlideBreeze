import type { Browser, Page } from "@playwright/test";

/**
 * Reading the PDF files Chromium prints, for the print tests (odd/tasks/print-styles.md). Page
 * dictionaries stay uncompressed in Chromium's PDF output, so their count and size are read
 * straight from the bytes.
 */

/** Size of a PDF page, in points (1 CSS px = 0.75 pt). */
export interface PdfPageSize {
  readonly width: number;
  readonly height: number;
}

/** The size of every page of a PDF, in order. */
export function pdfPageSizes(pdf: Buffer): PdfPageSize[] {
  const text = pdf.toString("latin1");
  return [...text.matchAll(/\/Type\s*\/Page\b(?!s)[\s\S]*?endobj/g)].map((match) => {
    const box = /\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(match[0]);
    if (!box) throw new Error("A PDF page without its own /MediaBox.");
    const [x0, y0, x1, y1] = box.slice(1).map(Number) as [number, number, number, number];
    return { width: x1 - x0, height: y1 - y0 };
  });
}

/** The PDF without its creation and change dates, so two prints of the same pages compare equal. */
export const withoutDates = (pdf: Buffer): string =>
  pdf.toString("latin1").replace(/\/(?:CreationDate|ModDate)\s*\([^)]*\)/g, "");

/** Opens a blank page that decodes PNG images, to compare or sample them. */
async function scratch(browser: Browser): Promise<Page> {
  const page = await browser.newPage();
  await page.setContent("<!doctype html><title>images</title>");
  return page;
}

const dataUrl = (png: Buffer): string => `data:image/png;base64,${png.toString("base64")}`;

/**
 * The share of pixels that differ between two PNG images of the same size (more than `tolerance`
 * in any channel, 0–255). Images of different sizes differ completely.
 */
export async function imageDifference(
  browser: Browser,
  a: Buffer,
  b: Buffer,
  tolerance = 8,
): Promise<number> {
  const page = await scratch(browser);
  try {
    return await page.evaluate(
      async ({ a, b, tolerance }) => {
        const pixels = async (url: string) => {
          const bitmap = await createImageBitmap(await (await fetch(url)).blob());
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const context = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D;
          context.drawImage(bitmap, 0, 0);
          return context.getImageData(0, 0, bitmap.width, bitmap.height);
        };
        const [first, second] = [await pixels(a), await pixels(b)];
        if (first.width !== second.width || first.height !== second.height) return 1;
        let different = 0;
        for (let i = 0; i < first.data.length; i += 4) {
          for (let channel = 0; channel < 3; channel++) {
            if (
              Math.abs((first.data[i + channel] as number) - (second.data[i + channel] as number)) >
              tolerance
            ) {
              different++;
              break;
            }
          }
        }
        return different / (first.width * first.height);
      },
      { a: dataUrl(a), b: dataUrl(b), tolerance },
    );
  } finally {
    await page.close();
  }
}

/** The color of the pixel in the middle of a PNG image, as `[red, green, blue]`. */
export async function middleColor(browser: Browser, png: Buffer): Promise<number[]> {
  const page = await scratch(browser);
  try {
    return await page.evaluate(async (url) => {
      const bitmap = await createImageBitmap(await (await fetch(url)).blob());
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D;
      context.drawImage(bitmap, 0, 0);
      const x = Math.floor(bitmap.width / 2);
      const y = Math.floor(bitmap.height / 2);
      return [...context.getImageData(x, y, 1, 1).data.slice(0, 3)];
    }, dataUrl(png));
  } finally {
    await page.close();
  }
}
