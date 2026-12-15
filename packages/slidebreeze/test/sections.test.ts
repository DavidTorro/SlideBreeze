import { describe, expect, it } from "vitest";
import { groupSections } from "../src/runtime/sections.ts";

describe("groupSections", () => {
  it("groups consecutive slides with the same section and skips slides without one", () => {
    const slides = [{ section: "A" }, { section: "A" }, {}, { section: "B" }, { section: "B" }];
    expect(groupSections(slides)).toEqual([
      { name: "A", slides: [0, 1] },
      { name: "B", slides: [3, 4] },
    ]);
  });

  it("starts a new group when a name comes back after a break", () => {
    expect(groupSections([{ section: "A" }, {}, { section: "A" }])).toEqual([
      { name: "A", slides: [0] },
      { name: "A", slides: [2] },
    ]);
  });

  it("keeps explicitly generated chapters separate even with the same title", () => {
    expect(
      groupSections([
        { section: "A", cover: true },
        { section: "A" },
        { section: "A", cover: true },
        { section: "A" },
      ]),
    ).toEqual([
      { name: "A", slides: [0, 1] },
      { name: "A", slides: [2, 3] },
    ]);
  });

  it("gives no sections when no slide has one", () => {
    expect(groupSections([{}, {}])).toEqual([]);
  });
});
