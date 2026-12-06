import { afterEach, describe, expect, it, vi } from "vitest";
import { parseTextYaml } from "../src/build/yaml-module.ts";
import { mountSlide } from "../src/runtime/deck.ts";
import yaml from "../templates/slide/text.yaml?raw";

// Loaded by path: its `import type { Text } from "./text.yaml"` only resolves inside a project,
// where dev generates the types, so the type check of this package must not follow it.
const TEMPLATE = "../templates/slide/slide.tsx";
const template = (await import(TEMPLATE)) as { default?: unknown };

afterEach(() => {
  vi.restoreAllMocks();
});

/** The base files `slidebreeze add slide` copies into a new slide folder. */
describe("the base slide", () => {
  it("renders its title from text.yaml without errors", () => {
    const error = vi.spyOn(console, "error");
    const container = document.createElement("div");
    const text = parseTextYaml(yaml.replace(/^title: .*$/m, "title: Data"), "text.yaml");
    mountSlide(
      { dir: "slides/03-data", module: template, text: { file: "text.yaml", data: text } },
      container,
    );
    expect(container.querySelector("[data-slidebreeze-error]")).toBeNull();
    expect(error).not.toHaveBeenCalled();
    expect(container.querySelector("h1")?.textContent).toBe("Data");
  });

  it("keeps the notes out of the slide", () => {
    const container = document.createElement("div");
    const text = parseTextYaml(yaml, "text.yaml");
    expect(typeof text.notes).toBe("string");
    mountSlide(
      { dir: "slides/x", module: template, text: { file: "text.yaml", data: text } },
      container,
    );
    expect(container.textContent).not.toContain(String(text.notes).trim());
  });
});
