// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { parse } from "yaml";

const root = new URL("../../../examples/feature-tour/", import.meta.url);

it("ships a substantive 36-slide source-backed tour with a matching editorial plan", () => {
  const manifest = JSON.parse(readFileSync(new URL("presentation.json", root), "utf8")) as {
    slides: { id: string; dir: string; section: string }[];
  };
  const plan = parse(readFileSync(new URL("outline.yaml", root), "utf8"));
  expect(manifest.slides).toHaveLength(36);
  expect(new Set(manifest.slides.map((s) => s.id)).size).toBe(36);
  expect(plan.chapters).toHaveLength(6);
  expect(
    plan.chapters
      .flatMap((c: { slides: { id: string }[] }) => c.slides)
      .map((s: { id: string }) => s.id),
  ).toEqual(manifest.slides.map((s) => s.id));
  const intents = plan.chapters.flatMap((c: { slides: { intent: string }[] }) =>
    c.slides.map((s) => s.intent),
  );
  expect(new Set(intents).size).toBe(36);
  for (const slide of manifest.slides) {
    const dir = new URL(`${slide.dir}/`, root);
    const text = parse(readFileSync(new URL("text.yaml", dir), "utf8"));
    expect(text.heading.trim(), slide.id).not.toBe("");
    expect(text.notes.trim(), slide.id).not.toBe("");
    expect(text.source.trim(), slide.id).not.toBe("");
    expect(readFileSync(new URL("slide.tsx", dir), "utf8")).toContain("tourSlide");
    expect(fileURLToPath(dir)).toContain("feature-tour");
  }
});
