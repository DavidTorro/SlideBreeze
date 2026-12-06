// @vitest-environment node
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildHtml } from "../src/build/build-html.ts";
import { copyFixture } from "./cli-helpers.ts";

/**
 * A project with images in every place a slide can point at one (spec §13, step 4): its text.yaml,
 * an import in slide.tsx, its style.css and styles/global.css.
 */
let root: string;
let html: string;

const noise = (width: number, height: number): Promise<Buffer> =>
  sharp({ create: { width, height, channels: 3, background: "#336699" } })
    .png()
    .toBuffer();

/** The data URIs of one MIME type in the HTML, decoded. */
const images = (mime: string): Buffer[] =>
  [
    ...html.matchAll(new RegExp(`data:${mime.replace("/", "\\/")};base64,([A-Za-z0-9+/=]+)`, "g")),
  ].map((match) => Buffer.from(match[1] ?? "", "base64"));

beforeAll(async () => {
  root = copyFixture("deck");
  const slide = join(root, "slides/01-intro");
  writeFileSync(join(slide, "images/big.png"), await noise(6000, 4000));
  writeFileSync(join(slide, "images/icon.png"), await noise(64, 64));
  writeFileSync(join(slide, "images/texture.png"), await noise(5000, 100));
  writeFileSync(join(slide, "text.yaml"), "title: Hello\nphoto: images/big.png\n");
  writeFileSync(
    join(slide, "slide.tsx"),
    `import { defineSlide } from "slidebreeze";
import icon from "./images/icon.png";
export default defineSlide(({ text }) => (
  <section class="photo"><img src={text.photo} alt="" /><img src={icon} alt="" /></section>
));
`,
  );
  writeFileSync(join(slide, "style.css"), ".photo { background: url(images/texture.png); }\n");
  mkdirSync(join(root, "styles"), { recursive: true });
  mkdirSync(join(root, "styles/images"), { recursive: true });
  writeFileSync(join(root, "styles/images/paper.png"), await noise(4000, 4000));
  writeFileSync(
    join(root, "styles/global.css"),
    '.paper { background: url("./images/paper.png"); }\n',
  );
  html = (await buildHtml(root)).html;
}, 120_000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("images in the final HTML (spec §13, step 4)", () => {
  it("shrinks the text.yaml image and the CSS images to 3840 px at most", async () => {
    const sizes = await Promise.all(
      [...images("image/webp"), ...images("image/png")].map(async (bytes) => {
        const { width, height } = await sharp(bytes).metadata();
        return `${width}x${height}`;
      }),
    );
    expect(sizes.sort()).toEqual(["3840x2560", "3840x3840", "3840x77", "64x64"].sort());
  });

  it("leaves no path to the original files", () => {
    for (const name of ["big.png", "icon.png", "texture.png", "paper.png"]) {
      expect(html).not.toContain(name);
    }
  });

  it("keeps the results in .slidebreeze/cache/images, and a second build reuses them", async () => {
    const dir = join(root, ".slidebreeze/cache/images");
    const files = readdirSync(dir).sort();
    expect(files).toHaveLength(4);
    const times = files.map((file) => statSync(join(dir, file)).mtimeMs);
    const again = await buildHtml(root);
    expect(again.html).toBe(html);
    expect(readdirSync(dir).sort()).toEqual(files);
    expect(files.map((file) => statSync(join(dir, file)).mtimeMs)).toEqual(times);
  }, 60_000);
});
