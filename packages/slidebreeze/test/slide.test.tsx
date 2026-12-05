import { describe, expect, it } from "vitest";
import { mountSlide } from "../src/runtime/internal.ts";
import { render } from "../src/runtime/render.ts";
import {
  createText,
  defineSlide,
  MissingTextError,
  type SlideDefinition,
} from "../src/runtime/slide.ts";

const file = "slides/01-intro/text.yaml";

const show = (slide: SlideDefinition, data: unknown): HTMLElement => {
  const host = document.createElement("div");
  mountSlide({ dir: "slides/01-intro", module: { default: slide }, text: { file, data } }, host);
  return host;
};

describe("defineSlide and text", () => {
  it("passes text.yaml values in as `text`", () => {
    const slide = defineSlide(({ text }) => <h1>{text.title}</h1>);
    expect(show(slide, { title: "Meet **SlideBreeze**" }).innerHTML).toBe(
      "<h1>Meet <strong>SlideBreeze</strong></h1>",
    );
  });

  it("turns YAML lists into arrays: one more item is one more <li>", () => {
    const slide = defineSlide(({ text }) => (
      <ul>
        {text.points.map((point: string) => (
          <li>{point}</li>
        ))}
      </ul>
    ));
    expect(show(slide, { points: ["a", "b"] }).querySelectorAll("li")).toHaveLength(2);
    expect(show(slide, { points: ["a", "b", "*c*"] }).querySelectorAll("li")).toHaveLength(3);
  });

  it("keeps numbers and nested groups", () => {
    const text = createText({ stats: { users: 1200, label: "Users" } }, file);
    const host = document.createElement("div");
    host.append(
      render(
        <p>
          {text.stats.label}: {text.stats.users}
        </p>,
      ),
    );
    expect(host.textContent).toBe("Users: 1200");
  });

  it("throws a MissingTextError naming the file and the key", () => {
    const text = createText({ title: "x", stats: {} }, file);
    expect(() => text.subtitle).toThrow(MissingTextError);
    expect(() => text.subtitle).toThrow("Missing text `subtitle` in slides/01-intro/text.yaml");
    expect(() => text.stats.users).toThrow(
      "Missing text `stats.users` in slides/01-intro/text.yaml",
    );
  });

  it("shows the missing-key error inside the slide in dev", () => {
    const slide = defineSlide(({ text }) => <h1>{text.subtitle}</h1>);
    const host = show(slide, { title: "x" });
    const error = host.querySelector("[data-slidebreeze-error]");
    expect(error?.textContent).toContain("Missing text `subtitle` in slides/01-intro/text.yaml");
  });

  it("treats an empty text.yaml as no keys", () => {
    expect(() => createText(null, file).title).toThrow("Missing text `title`");
  });

  it("explains a slide.tsx without a defineSlide default export", () => {
    const host = document.createElement("div");
    mountSlide({ dir: "slides/01-intro", module: {}, text: { file, data: {} } }, host);
    expect(host.textContent).toContain(
      "slides/01-intro/slide.tsx must `export default defineSlide(...)`",
    );
  });
});
