/**
 * Runtime pieces used by code that SlideBreeze generates (the dev entry, later the build).
 * Not meant to be imported from slides.
 */
import { mount } from "./render.ts";
import { createText, isSlideDefinition } from "./slide.ts";

export { createStage, type Stage, type StageOptions } from "./canvas.ts";

/** What the Vite plugin turns a `text.yaml` file into. */
export interface TextModule {
  /** Path of the YAML file relative to the presentation root, used in error messages. */
  readonly file: string;
  readonly data: unknown;
}

export interface SlideSource {
  /** Path of the slide folder relative to the presentation root. */
  readonly dir: string;
  /** The module namespace of `slide.tsx`. */
  readonly module: { readonly default?: unknown };
  readonly text: TextModule;
}

/** Renders one slide into `container`. Errors are shown in place so they are visible in `dev`. */
export function mountSlide(source: SlideSource, container: Element): void {
  try {
    const slide = source.module.default;
    if (!isSlideDefinition(slide)) {
      throw new Error(`${source.dir}/slide.tsx must \`export default defineSlide(...)\`.`);
    }
    mount(slide.render({ text: createText(source.text.data, source.text.file) }), container);
  } catch (error) {
    showError(error, container);
  }
}

function showError(error: unknown, container: Element): void {
  console.error(error);
  const doc = container.ownerDocument;
  const box = doc.createElement("pre");
  box.setAttribute("data-slidebreeze-error", "");
  box.setAttribute(
    "style",
    "margin:0;padding:32px;font:16px/1.5 ui-monospace,monospace;white-space:pre-wrap;color:#ffd7d7;background:#3b0d0d",
  );
  box.textContent = error instanceof Error ? error.message : String(error);
  container.replaceChildren(box);
}
