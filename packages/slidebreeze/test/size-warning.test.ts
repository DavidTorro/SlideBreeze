// @vitest-environment node
import { randomBytes } from "node:crypto";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { buildHtml } from "../src/build/build-html.ts";
import { copyFixture, runBin } from "./cli-helpers.ts";

const SHOWCASE = fileURLToPath(new URL("../../../examples/showcase", import.meta.url));

describe("the size warning of the final HTML (spec §13)", () => {
  it("warns from 25 MB on, naming the heaviest file first, without failing", async () => {
    const root = copyFixture("deck");
    try {
      // Noise does not compress: about 30 MB once inlined.
      const [width, height] = [2900, 2600];
      const noise = await sharp(randomBytes(width * height * 3), {
        raw: { width, height, channels: 3 },
      })
        .png({ compressionLevel: 1 })
        .toBuffer();
      writeFileSync(join(root, "slides/01-intro/images/noise.png"), noise);
      writeFileSync(
        join(root, "slides/01-intro/text.yaml"),
        "title: Hi\nphoto: images/noise.png\n",
      );

      const warned: string[] = [];
      const { warnings } = await buildHtml(root, { log: { warn: (m) => warned.push(m) } });
      expect(warnings).toEqual(warned);
      expect(warnings).toHaveLength(1);
      const lines = (warnings[0] as string).split("\n");
      expect(lines[0]).toMatch(/^The final HTML weighs \d+\.\d MB, over 25 MB/);
      expect(lines[1]).toMatch(/^ +\d+\.\d MB {2}image {2}slides\/01-intro\/images\/noise\.png$/);
      expect(warnings[0]).toMatch(/MB {2}code\n/);
      expect(warnings[0]).toMatch(/MB {2}css\n/);
      expect(warnings[0]).toMatch(/MB {2}font {3}inter-latin-400-normal\.woff2 \(bundled Inter\)/);

      // The command prints it and still succeeds.
      const result = runBin(["build", root]);
      expect(result.status).toBe(0);
      expect(result.stderr).toContain("slidebreeze: warning: The final HTML weighs");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 120_000);

  it("does not warn for the showcase", async () => {
    const { warnings } = await buildHtml(SHOWCASE);
    expect(warnings).toEqual([]);
  }, 60_000);
});
