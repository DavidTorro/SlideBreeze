// @vitest-environment node
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildHtml } from "../src/build/build-html.ts";
import { fontCodePoints } from "../src/build/font-coverage.ts";
import { deckCharacters, embeddedFaces } from "../src/build/font-subset.ts";
import { findFontFaces } from "../src/build/fonts.ts";
import { loadPresentation } from "../src/build/project.ts";
import { copyFixture } from "./cli-helpers.ts";

const INTER = fileURLToPath(new URL("../fonts/inter/", import.meta.url));
const LATIN_EXT = "U+0100-02BA";

/** The deck fixture in English, with this title in its text.yaml. */
function deck(title: string, lang = "en"): string {
  const root = copyFixture("deck");
  const manifest = JSON.parse(readFileSync(join(root, "presentation.json"), "utf8"));
  writeFileSync(join(root, "presentation.json"), JSON.stringify({ ...manifest, lang }));
  writeFileSync(
    join(root, "slides/01-intro/text.yaml"),
    `title: ${title}\nphoto: images/hero.jpg\nnotes: Said aloud\n`,
  );
  return root;
}

describe("characters of the deck (spec §13, step 5)", () => {
  it("reads every text.yaml, notes included, and what count writes", () => {
    const root = deck("Łódź", "pl");
    try {
      const used = deckCharacters(root, loadPresentation(root));
      for (const char of "Łódź" + "Said aloud" + "0123456789%") {
        expect(used.has(char.codePointAt(0) as number), char).toBe(true);
      }
      // Polish groups thousands with a no-break space.
      expect(used.has(0xa0)).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("the bundled Inter in the final HTML", () => {
  it("leaves out latin-ext for a deck in English, and brings it for «Łódź»", async () => {
    const english = deck("Hello there");
    const polish = deck("Witamy w Łódź");
    try {
      const faces = async (root: string) =>
        (await buildHtml(root)).html.match(/@font-face\{font-family:"Inter"[^}]*\}/g) ?? [];
      const inEnglish = await faces(english);
      expect(inEnglish).toHaveLength(4);
      expect(inEnglish.some((face) => face.includes(LATIN_EXT))).toBe(false);

      const inPolish = await faces(polish);
      expect(inPolish).toHaveLength(8);
      expect(inPolish.filter((face) => face.includes(LATIN_EXT))).toHaveLength(4);
    } finally {
      rmSync(english, { recursive: true, force: true });
      rmSync(polish, { recursive: true, force: true });
    }
  }, 60_000);
});

describe("a font of the project in one file", () => {
  /** The deck with a body font in one file: Inter's latin-ext part stands in for it. */
  function withFont(title: string): string {
    const root = deck(title);
    const manifest = JSON.parse(readFileSync(join(root, "presentation.json"), "utf8"));
    manifest.theme = { fonts: { body: "Custom" } };
    writeFileSync(join(root, "presentation.json"), JSON.stringify(manifest));
    mkdirSync(join(root, "assets/fonts"), { recursive: true });
    copyFileSync(
      join(INTER, "inter-latin-ext-400-normal.woff2"),
      join(root, "assets/fonts/Custom-400.woff2"),
    );
    return root;
  }

  async function cut(root: string) {
    const presentation = loadPresentation(root);
    const faces = findFontFaces(root, { body: "Custom" });
    const used = deckCharacters(root, presentation);
    const [embedded] = await embeddedFaces(root, faces, used);
    if (!embedded) throw new Error("no face embedded");
    return { embedded, used, original: readFileSync(join(root, "assets/fonts/Custom-400.woff2")) };
  }

  it("still draws every character of the deck it could draw", async () => {
    const root = withFont("Witamy w Łódź");
    try {
      const { embedded, used, original } = await cut(root);
      expect(embedded.face.extension).toBe("woff2");
      const before = await fontCodePoints(original);
      const after = await fontCodePoints(embedded.bytes);
      for (const point of used) {
        if (before.has(point)) expect(after.has(point), String.fromCodePoint(point)).toBe(true);
      }
      expect(after.has("Ł".codePointAt(0) as number)).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("drops the subsets a deck in English does not use", async () => {
    const root = withFont("Hello there");
    try {
      const { embedded, original } = await cut(root);
      const after = await fontCodePoints(embedded.bytes);
      expect(after.has("Ł".codePointAt(0) as number)).toBe(false);
      expect(embedded.bytes.length).toBeLessThan(original.length / 2);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("keeps the cut file in .slidebreeze/cache/fonts and reuses it", async () => {
    const root = withFont("Hello there");
    try {
      const first = await cut(root);
      const second = await cut(root);
      expect(second.embedded.bytes.equals(first.embedded.bytes)).toBe(true);
      const files = readdirSync(join(root, ".slidebreeze/cache/fonts"));
      expect(files).toHaveLength(1);
      const cached = readFileSync(join(root, ".slidebreeze/cache/fonts", files[0] as string));
      expect(cached.equals(first.embedded.bytes)).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
