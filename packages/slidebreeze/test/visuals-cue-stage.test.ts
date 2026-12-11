import { execFileSync } from "node:child_process";
import { URL as NodeURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cueStage } from "../src/runtime/visuals/cue-stage.ts";
import type { SceneElement } from "../src/runtime/visuals/scene.ts";

let tag = 0;
const pending = new Map<number, FrameRequestCallback>();
let next = 0;
const restores: (() => void)[] = [];
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const flush = () => {
  const callbacks = [...pending.values()];
  pending.clear();
  for (const callback of callbacks) callback(16);
};

beforeEach(() => {
  pending.clear();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  for (const target of new Set([globalThis, document.defaultView ?? globalThis])) {
    // Use sceneElement's existing no-intersection-observer path for deterministic visibility.
    const descriptor = Object.getOwnPropertyDescriptor(target, "IntersectionObserver");
    Object.defineProperty(target, "IntersectionObserver", { configurable: true, value: undefined });
    restores.push(() => {
      if (descriptor) Object.defineProperty(target, "IntersectionObserver", descriptor);
      else delete (target as unknown as Record<string, unknown>).IntersectionObserver;
    });
    vi.spyOn(target, "requestAnimationFrame").mockImplementation((callback) => {
      pending.set(++next, callback);
      return next;
    });
    vi.spyOn(target, "cancelAnimationFrame").mockImplementation((id) => {
      pending.delete(id);
    });
  }
});
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  for (const restore of restores.splice(0).reverse()) restore();
});

const markup =
  '<i data-cue data-step="1" style="visibility:hidden"></i><i data-cue data-step="2" style="visibility:hidden"></i><section data-view>base</section><section data-view>one</section><section data-view>two</section>';
function make(
  content = markup,
  options = { cues: "[data-cue]", views: "[data-view]", onError: vi.fn() },
) {
  const name = `test-cue-stage-${++tag}`;
  customElements.define(name, cueStage(options));
  const host = document.createElement(name) as SceneElement;
  host.innerHTML = content;
  const slide = document.createElement("div");
  slide.dataset.slideIndex = "0";
  slide.append(host);
  return { host, slide, errors: options.onError };
}
function phase(host: HTMLElement, expected: number) {
  expect(host.dataset.explanationPhase).toBe(String(expected));
  const views = [...host.querySelectorAll<HTMLElement>("[data-view]")];
  expect(views.filter((view) => !view.hidden)).toEqual([views[expected]]);
}
async function reveal(host: HTMLElement, values: readonly boolean[]) {
  host.querySelectorAll<HTMLElement>("[data-cue]").forEach((cue, i) => {
    cue.style.visibility = values[i] ? "visible" : "hidden";
  });
  await settle();
  flush();
}

describe("cueStage", () => {
  it("restores forward, backward and direct phases, with highest revealed cue winning", async () => {
    const { host, slide, errors } = make();
    document.body.append(slide);
    phase(host, 0);
    for (const [revealed, expected] of [
      [[true, false], 1],
      [[true, true], 2],
      [[true, false], 1],
      [[false, false], 0],
      [[false, true], 2],
    ] as const) {
      await reveal(host, revealed);
      phase(host, expected);
      expect(pending.size).toBe(0);
    }
    expect(errors).not.toHaveBeenCalled();
    expect(host.querySelector("[data-scene-view]")).toBeNull();
  });

  it("makes settled writes idempotent and holds no idle frame work", async () => {
    const { host, slide } = make();
    document.body.append(slide);
    const observer = new MutationObserver(() => {});
    observer.observe(host, { subtree: true, attributes: true });
    const frames = host.scene.frames;
    host.scene.request();
    flush();
    expect(host.scene.frames).toBe(frames + 1);
    expect(observer.takeRecords()).toEqual([]);
    expect(pending.size).toBe(0);
    observer.disconnect();
    await settle();
    expect(pending.size).toBe(0);
  });

  it.each([
    ["[", "[data-view]", markup],
    ["[data-cue]", "[", markup],
    ["", "[data-view]", markup],
    ["[data-cue]", "[data-view]", "<i data-cue></i><div data-view></div>"],
    ["[data-cue]", "[data-view]", "<div data-view><i data-cue></i></div><div data-view></div>"],
    ["[data-cue]", "[data-view]", "<i data-cue></i><div data-view><div data-view></div></div>"],
  ])(
    "rejects invalid selectors/count/containment before phase output changes (%s, %s)",
    (cues, views, content) => {
      const onError = vi.fn();
      const fixture = make(content, { cues, views, onError });
      const before = fixture.host.innerHTML;
      document.body.append(fixture.slide);
      expect(onError).toHaveBeenCalledTimes(1);
      expect(fixture.host.dataset.sceneState).toBe("fallback");
      expect(fixture.host.scene.frames).toBe(0);
      expect(fixture.host.scene.renderer).toBeUndefined();
      expect(fixture.host.innerHTML).toBe(before);
      expect(fixture.host.hasAttribute("data-explanation-phase")).toBe(false);
      expect(pending.size).toBe(0);
    },
  );

  it("supports a cue-free base view", () => {
    const { host, slide } = make("<section data-view>base</section>");
    document.body.append(slide);
    phase(host, 0);
  });

  it("waits while hidden, rebuilds on revisit and releases on removal", async () => {
    const { host, slide } = make();
    slide.hidden = true;
    document.body.append(slide);
    expect(host.scene.state).toBe("suspended");
    expect(host.scene.renderer).toBeUndefined();
    expect(host.dataset.explanationPhase).toBeUndefined();
    slide.hidden = false;
    await settle();
    phase(host, 0);
    const renderer = host.scene.renderer;
    slide.hidden = true;
    await settle();
    expect(host.scene.renderer).toBeUndefined();
    await reveal(host, [true, true]);
    expect(pending.size).toBe(0);
    slide.hidden = false;
    await settle();
    phase(host, 2);
    expect(host.scene.renderer).not.toBe(renderer);
    slide.remove();
    expect(host.scene.renderer).toBeUndefined();
    expect(host.scene.state).toBeUndefined();
    expect(pending.size).toBe(0);
  });

  it.each([
    "data-slidebreeze-thumbnail",
    "data-slidebreeze-page",
    "data-slidebreeze-print",
    "data-slidebreeze-continuity-copy",
  ])("resolves %s from its own cues, without renderer or scheduled work", async (attribute) => {
    const live = make();
    document.body.append(live.slide);
    await reveal(live.host, [true, true]);
    const copy = live.slide.cloneNode(true) as HTMLElement;
    copy.setAttribute(attribute, "");
    const host = copy.firstElementChild as SceneElement;
    const cues = host.querySelectorAll<HTMLElement>("[data-cue]");
    for (const cue of cues) cue.style.visibility = "hidden";
    document.body.append(copy);
    phase(host, 0);
    phase(live.host, 2);
    expect(host.scene.state).toBe("still");
    expect(host.scene.renderer).toBeUndefined();
    expect(host.scene.frames).toBe(0);
    expect(pending.size).toBe(0);
    copy.remove();
    const firstCue = cues[0] as HTMLElement;
    firstCue.style.visibility = "visible";
    document.body.append(copy);
    phase(host, 1);
    expect(host.scene.frames).toBe(0);
    copy.remove();
    const secondCue = cues[1] as HTMLElement;
    secondCue.style.visibility = "visible";
    document.body.append(copy);
    phase(host, 2);
    expect(host.scene.renderer).toBeUndefined();
    expect(host.scene.frames).toBe(0);
    expect(pending.size).toBe(0);
  });

  it("routes invalid structure through onError in still copies without setting phase", () => {
    const live = make();
    // Do not reveal: the clone must not inherit a phase attribute from the live element.
    const copy = live.slide.cloneNode(true) as HTMLElement;
    copy.setAttribute("data-slidebreeze-thumbnail", "");
    const host = copy.firstElementChild as SceneElement;
    // Remove one view so views.length !== cues.length + 1 → resolve throws.
    host.querySelector("[data-view]")?.remove();
    document.body.append(copy);
    expect(live.errors).toHaveBeenCalledTimes(1);
    expect(host.hasAttribute("data-explanation-phase")).toBe(false);
    copy.remove();
  });

  it("imports in Node without requiring a DOM until factory invocation", () => {
    const url = new NodeURL("../src/runtime/visuals/cue-stage.ts", import.meta.url).href;
    expect(
      execFileSync(
        process.execPath,
        [
          "--input-type=module",
          "-e",
          `const m = await import(${JSON.stringify(url)}); console.log(typeof m.cueStage); try { m.cueStage({ cues: '[data-cue]', views: '[data-view]' }); } catch(e) { console.log(e.message); }`,
        ],
        { encoding: "utf8" },
      ).trim(),
    ).toBe("function\nsceneElement needs a browser: HTMLElement is not available.");
  });
});
