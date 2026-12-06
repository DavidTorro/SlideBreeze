// @vitest-environment node
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp, { type Sharp } from "sharp";
import { afterAll, describe, expect, it } from "vitest";
import { MAX_IMAGE_SIDE, optimizeImage } from "../src/build/images.ts";

const cacheDir = mkdtempSync(join(tmpdir(), "slidebreeze-images-"));
afterAll(() => rmSync(cacheDir, { recursive: true, force: true }));

/** A smooth gradient: photos and illustrations compress like this, unlike noise. */
function gradient(width: number, height: number, alpha = false): Sharp {
  const channels = alpha ? 4 : 3;
  const pixels = Buffer.alloc(width * height * channels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * channels;
      pixels[i] = Math.round((x / width) * 255);
      pixels[i + 1] = Math.round((y / height) * 255);
      pixels[i + 2] = 128;
      if (alpha) pixels[i + 3] = x < width / 2 ? 0 : 255;
    }
  }
  return sharp(pixels, { raw: { width, height, channels } });
}

describe("image optimization (spec §13, step 4)", () => {
  it("shrinks a 6000×4000 PNG to WebP of 3840×2560", async () => {
    const png = await gradient(6000, 4000).png().toBuffer();
    const image = await optimizeImage(png, cacheDir);
    expect(image).toMatchObject({ format: "webp", mime: "image/webp", width: 3840, height: 2560 });
    expect(Math.max(image.width ?? 0, image.height ?? 0)).toBe(MAX_IMAGE_SIDE);
  }, 60_000);

  it("keeps the size of an 800 px JPEG", async () => {
    const jpeg = await gradient(800, 600).jpeg({ quality: 95 }).toBuffer();
    const image = await optimizeImage(jpeg, cacheDir);
    expect([image.width, image.height]).toEqual([800, 600]);
    expect(image.bytes.length).toBeLessThanOrEqual(jpeg.length);
  });

  it("keeps the transparency of a PNG", async () => {
    const png = await gradient(400, 300, true).png().toBuffer();
    const image = await optimizeImage(png, cacheDir);
    const { hasAlpha } = await sharp(image.bytes).metadata();
    expect(hasAlpha).toBe(true);
    const { data } = await sharp(image.bytes)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(data[3]).toBe(0);
    expect(data[(300 * 400 - 1) * 4 + 3]).toBe(255);
  });

  it("keeps an SVG as it is", async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
    );
    const image = await optimizeImage(svg, cacheDir);
    expect(image).toMatchObject({ format: "svg", mime: "image/svg+xml" });
    expect(image.bytes.equals(svg)).toBe(true);
  });

  it("keeps an animated GIF as it is", async () => {
    const frames = await gradient(64, 64).raw().toBuffer();
    const gif = await sharp(Buffer.concat([frames, Buffer.alloc(frames.length, 255)]), {
      raw: { width: 64, height: 128, channels: 3, pageHeight: 64 },
    })
      .gif()
      .toBuffer();
    expect((await sharp(gif).metadata()).pages).toBe(2);
    const image = await optimizeImage(gif, cacheDir);
    expect(image.format).toBe("gif");
    expect(image.bytes.equals(gif)).toBe(true);
  });

  it("keeps the original when WebP would weigh more", async () => {
    // A tiny PNG of one color is already as small as it gets.
    const png = await sharp({
      create: { width: 1, height: 1, channels: 3, background: "#fff" },
    })
      .png({ compressionLevel: 9, palette: true })
      .toBuffer();
    const image = await optimizeImage(png, cacheDir);
    if (image.format === "png") expect(image.bytes.equals(png)).toBe(true);
    expect(image.bytes.length).toBeLessThanOrEqual(png.length);
  });

  it("refuses a file that is not an image", async () => {
    await expect(optimizeImage(Buffer.from("<!doctype html><p>hi"), cacheDir)).rejects.toThrow(
      /not a PNG, JPEG, GIF, WebP, AVIF or SVG/,
    );
  });

  it("does not process the same image twice: the second time comes from the cache", async () => {
    const dir = mkdtempSync(join(tmpdir(), "slidebreeze-images-cache-"));
    try {
      const png = await gradient(300, 200).png().toBuffer();
      const first = await optimizeImage(png, dir);
      const second = await optimizeImage(png, dir);
      expect(first.cached).toBe(false);
      expect(second.cached).toBe(true);
      expect(second.bytes.equals(first.bytes)).toBe(true);
      expect(readdirSync(dir)).toHaveLength(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
