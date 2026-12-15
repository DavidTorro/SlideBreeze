// @vitest-environment node
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCheck } from "../src/check/run.ts";
import { SHOWCASE, slide, writeProject } from "./check-helpers.ts";

describe("check walks the presentation", () => {
  it("waits through startup navigation even when the first document has already loaded fonts", async () => {
    const root = writeProject([slide("startup", "<h1>{text.title}</h1>", "title: Ready\n")]);
    const file = join(root, "slides/startup/slide.tsx");
    writeFileSync(
      file,
      `
if (!sessionStorage.getItem("reload-once")) {
  sessionStorage.setItem("reload-once", "yes");
  document.fonts.ready.then(() => setTimeout(() => location.reload(), 40));
}
${readFileSync(file, "utf8")}`,
    );
    try {
      const result = await runCheck(root);
      expect(result.positions).toEqual([{ slide: "startup", index: 0, step: 0 }]);
      expect(result.issues).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
  it("visits every slide of the showcase in every step: 13 positions", async () => {
    const { positions } = await runCheck(SHOWCASE);
    expect(positions.map((p) => `${p.slide}@${p.step}`)).toEqual([
      "intro@0",
      "problem@0",
      "problem@1",
      "problem@2",
      "problem@3",
      "data@0",
      "data@1",
      "data@2",
      "demo@0",
      "demo@1",
      "demo@2",
      "demo@3",
      "closing@0",
    ]);
  }, 60_000);

  it("with --slide, visits only that slide", async () => {
    const { positions } = await runCheck(SHOWCASE, { slide: "data" });
    expect(positions.map((p) => `${p.slide}@${p.step}`)).toEqual(["data@0", "data@1", "data@2"]);
  }, 60_000);

  it("follows the playback order of top-level sections, generated covers included", async () => {
    const slides = [
      slide("alpha", "<h1>{text.title}</h1>", "title: Alpha\n"),
      slide("beta", "<h1>{text.title}</h1>", "title: Beta\n"),
    ];
    const root = writeProject(slides, {
      files: {
        "presentation.json": JSON.stringify({
          id: "check-sections",
          title: "Check sections",
          lang: "en",
          theme: { dark: { colors: { background: "#000000", text: "#ffffff" } } },
          slides: slides.map((s) => ({ id: s.id, dir: `slides/${s.id}` })),
          sections: [
            { title: "Second first", slides: ["beta"] },
            { title: "Then alpha", slides: ["alpha"] },
          ],
        }),
      },
    });
    try {
      const result = await runCheck(root);
      const authored = result.positions
        .map((p) => p.slide)
        .filter((id) => id === "alpha" || id === "beta");
      expect(authored).toEqual(["beta", "alpha"]);
      expect(result.positions).toHaveLength(4);
      expect(result.positions.map((p) => p.index)).toEqual([0, 1, 2, 3]);
      expect(result.issues.filter((i) => i.severity === "error")).toEqual([]);
      const only = await runCheck(root, { slide: "alpha" });
      expect(only.positions.map((p) => `${p.slide}@${p.index}`)).toEqual(["alpha@3"]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 90_000);

  it("refuses a slide that does not exist", async () => {
    await expect(runCheck(SHOWCASE, { slide: "nope" })).rejects.toThrow("no slide `nope`");
  });
});

describe("check never reaches the internet", () => {
  let remote: Server;
  let requests = 0;
  let root: string;

  beforeAll(async () => {
    remote = createServer((_req, res) => {
      requests++;
      res.end();
    });
    await new Promise<void>((done) => remote.listen(0, "127.0.0.1", done));
    const { port } = remote.address() as AddressInfo;
    root = writeProject([
      slide("remote", `  <img src="http://127.0.0.1:${port}/photo.png" alt="" />`),
    ]);
  });

  afterAll(async () => {
    await new Promise<void>((done) => remote.close(() => done()));
    rmSync(root, { recursive: true, force: true });
  });

  it("blocks requests to anything but its own server", async () => {
    const { blocked } = await runCheck(root);
    expect(blocked).toEqual([expect.stringMatching(/\/photo\.png$/)]);
    expect(requests).toBe(0);
  }, 60_000);
});
