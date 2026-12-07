// @vitest-environment node
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCheck } from "../src/check/run.ts";
import { SHOWCASE, slide, writeProject } from "./check-helpers.ts";

describe("check walks the presentation", () => {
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

  afterAll(() => {
    remote.close();
  });

  it("blocks requests to anything but its own server", async () => {
    const { blocked } = await runCheck(root);
    expect(blocked).toEqual([expect.stringMatching(/\/photo\.png$/)]);
    expect(requests).toBe(0);
  }, 60_000);
});
