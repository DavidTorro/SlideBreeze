import { execFileSync } from "node:child_process";
import { URL as NodeURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDeck, type Deck, type DeckSlide } from "../src/runtime/internal.ts";
import { defineSlide } from "../src/runtime/slide.ts";
import {
  animationProgress,
  createScene,
  isStillCopy,
  revealProgress,
  type SceneContext,
  type SceneController,
  type SceneFrame,
  type SceneOptions,
  type SceneRenderer,
  sceneCommand,
  sceneElement,
} from "../src/runtime/visuals/scene.ts";
import { type FakeAnimations, installFakeAnimations } from "./fake-animations.ts";

// ── A controllable browser: frames, intersection, reduced motion, tab visibility, animations ──

class FakeIntersection {
  static all: FakeIntersection[] = [];
  targets: Element[] = [];
  disconnected = false;
  constructor(readonly callback: IntersectionObserverCallback) {
    FakeIntersection.all.push(this);
  }
  observe(target: Element): void {
    this.targets.push(target);
  }
  unobserve(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
  disconnect(): void {
    this.disconnected = true;
    this.targets = [];
  }
  fire(isIntersecting: boolean): void {
    const entries = this.targets.map(
      (target) => ({ target, isIntersecting }) as unknown as IntersectionObserverEntry,
    );
    this.callback(entries, this as unknown as IntersectionObserver);
  }
}

const media = {
  matches: false,
  listeners: new Set<() => void>(),
  addEventListener(_type: string, listener: () => void) {
    media.listeners.add(listener);
  },
  removeEventListener(_type: string, listener: () => void) {
    media.listeners.delete(listener);
  },
  set(matches: boolean) {
    media.matches = matches;
    for (const listener of [...media.listeners]) listener();
  },
};
const matchMedia = vi.fn(() => media);

const pending = new Map<number, FrameRequestCallback>();
let nextFrame = 1;
/** Runs the frames requested so far, as the browser's next frame would. */
const flush = (time: number): void => {
  const run = [...pending.values()];
  pending.clear();
  for (const callback of run) callback(time);
};

let visibility: DocumentVisibilityState = "visible";
const setVisibility = (state: DocumentVisibilityState): void => {
  visibility = state;
  document.dispatchEvent(new Event("visibilitychange"));
};

const restores: (() => void)[] = [];
/** Every scene a test made, disconnected after it so no listener outlives its test. */
const live: SceneController<Fake>[] = [];
/** Replaces a global on the document's window (and globalThis, when they differ). */
function stub(name: string, value: unknown): void {
  for (const target of new Set<object>([globalThis, document.defaultView ?? globalThis])) {
    const before = Object.getOwnPropertyDescriptor(target, name);
    Object.defineProperty(target, name, { configurable: true, writable: true, value });
    restores.push(() => {
      if (before) Object.defineProperty(target, name, before);
      else delete (target as Record<string, unknown>)[name];
    });
  }
}

let animations: FakeAnimations;
const originalGetAnimations = Element.prototype.getAnimations;

beforeEach(() => {
  FakeIntersection.all = [];
  media.matches = false;
  media.listeners.clear();
  matchMedia.mockClear();
  pending.clear();
  visibility = "visible";
  stub("IntersectionObserver", FakeIntersection);
  stub("matchMedia", matchMedia);
  stub("requestAnimationFrame", (callback: FrameRequestCallback) => {
    const id = nextFrame++;
    pending.set(id, callback);
    return id;
  });
  stub("cancelAnimationFrame", (id: number) => pending.delete(id));
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => visibility,
  });
  animations = installFakeAnimations();
  Element.prototype.getAnimations = function (this: Element) {
    return animations.running().filter((call) => call.element === this) as unknown as Animation[];
  };
});

afterEach(() => {
  for (const scene of live.splice(0)) scene.disconnect();
  for (const restore of restores.splice(0).reverse()) restore();
  delete (document as unknown as Record<string, unknown>).visibilityState;
  animations.restore();
  Element.prototype.getAnimations = originalGetAnimations;
  document.body.replaceChildren();
});

// ── Fixtures ──

interface Drawn {
  entrance: number;
  delta: number;
  playing: boolean;
  reduced: boolean;
  part: number;
}

interface Fake extends SceneRenderer {
  readonly view: HTMLCanvasElement;
  readonly draws: Drawn[];
  disposed: number;
  resets: number;
  failDraw: boolean;
}

/** A slide with a scene host: a semantic fallback holding a step part, and three commands. */
function mount(wrapper?: string): { host: HTMLElement; part: HTMLElement; slide: HTMLElement } {
  const slide = document.createElement("div");
  slide.setAttribute("data-slide-index", "0");
  const host = document.createElement("div");
  host.innerHTML = `<div data-fallback><p data-part data-step="1" style="visibility: hidden">B</p></div>
<button type="button" data-scene-command="toggle">Rotate</button>
<button type="button" data-scene-command="replay">Replay</button>
<button type="button" data-scene-command="play">Play</button>
<button type="button" data-scene-command="pause">Pause</button>`;
  if (wrapper) {
    const copy = document.createElement("div");
    copy.setAttribute(wrapper, "");
    copy.append(host);
    slide.append(copy);
  } else slide.append(host);
  // Each fixture is the only slide of its own canvas: sibling slides shown together would be a
  // deck still mounting, which defers the scene (see "a deck of many slides").
  const canvas = document.createElement("div");
  canvas.append(slide);
  document.body.append(canvas);
  return { host, part: host.querySelector("[data-part]") as HTMLElement, slide };
}

function setup(options: Partial<SceneOptions<Fake>> = {}) {
  const { host, part } = mount();
  const renderers: Fake[] = [];
  const create = vi.fn((_context: SceneContext): Fake => {
    const renderer: Fake = {
      view: document.createElement("canvas"),
      draws: [],
      disposed: 0,
      resets: 0,
      failDraw: false,
      draw(frame: SceneFrame) {
        if (renderer.failDraw) throw new Error("draw failed");
        renderer.draws.push({
          entrance: frame.entrance,
          delta: frame.delta,
          playing: frame.playing,
          reduced: frame.reduced,
          part: frame.reveal(host.querySelector("[data-part]")),
        });
      },
      reset() {
        renderer.resets++;
      },
      dispose() {
        renderer.disposed++;
      },
    };
    renderers.push(renderer);
    return renderer;
  });
  const onError = vi.fn();
  const scene = createScene(host, { create, onError, ...options });
  live.push(scene);
  const last = (): Fake => renderers.at(-1) as Fake;
  const click = (command: string): void =>
    (host.querySelector(`[data-scene-command="${command}"]`) as HTMLElement).click();
  return { host, part, scene, create, onError, renderers, last, click };
}

const io = (): FakeIntersection => FakeIntersection.all.at(-1) as FakeIntersection;
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const running = (element: Element, progress: number) => {
  element.animate([], { duration: 1000 });
  const call = animations.calls.at(-1);
  if (call) call.progress = progress;
  return call as NonNullable<typeof call>;
};

// ── Semantic helpers ──

describe("isStillCopy", () => {
  it.each([
    "data-slidebreeze-thumbnail",
    "data-slidebreeze-page",
    "data-slidebreeze-print",
    "data-slidebreeze-continuity-copy",
  ])("recognises a scene inside a %s copy", (marker) => {
    expect(isStillCopy(mount(marker).host)).toBe(true);
  });

  it("is false for a scene on a live slide", () => {
    expect(isStillCopy(mount().host)).toBe(false);
  });
});

describe("animationProgress", () => {
  it("is undefined with nothing running, and the last running animation's progress otherwise", () => {
    const element = document.createElement("div");
    expect(animationProgress(element)).toBeUndefined();
    const first = running(element, 0.25);
    expect(animationProgress(element)).toBe(0.25);
    running(element, 0.6);
    expect(animationProgress(element)).toBe(0.6);
    animations.endAll();
    expect(first.playState).toBe("finished");
    expect(animationProgress(element)).toBeUndefined();
  });
});

describe("revealProgress", () => {
  it("is 1 for a missing element and for a revealed one that does not move", () => {
    expect(revealProgress(null)).toBe(1);
    expect(revealProgress(undefined)).toBe(1);
    expect(revealProgress(document.createElement("p"))).toBe(1);
  });

  it("is 0 while the element or a step around it is hidden", () => {
    const { part } = mount();
    expect(revealProgress(part)).toBe(0);
    part.style.removeProperty("visibility");
    (part.parentElement as HTMLElement).style.setProperty("visibility", "hidden");
    expect(revealProgress(part)).toBe(0);
  });

  it("follows the reveal animation, and is 1 with reduced motion", () => {
    const { part } = mount();
    part.style.removeProperty("visibility");
    running(part, 0.3);
    expect(revealProgress(part)).toBe(0.3);
    expect(revealProgress(part, true)).toBe(1);
  });
});

describe("sceneCommand", () => {
  it("gives the attribute of each command", () => {
    for (const command of ["play", "pause", "toggle", "replay"] as const) {
      expect(sceneCommand(command)).toEqual({ "data-scene-command": command });
    }
  });

  it("rejects an unknown command", () => {
    expect(() => sceneCommand("rotate" as never)).toThrow(
      new TypeError('There is no scene command "rotate": use play, pause, toggle or replay.'),
    );
  });
});

// ── Input validation ──

describe("createScene input", () => {
  it("fails clearly before touching the host", () => {
    const { host } = mount();
    const before = host.outerHTML;
    const create = vi.fn();
    expect(() => createScene(null as never, { create })).toThrow(
      new TypeError("createScene needs an HTML element as its host."),
    );
    expect(() => createScene(host, {} as never)).toThrow(
      new TypeError(
        "createScene needs a create(context) function that returns the scene's renderer.",
      ),
    );
    for (const replayDuration of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => createScene(host, { create, replayDuration })).toThrow(
        new RangeError(
          `replayDuration must be a number of milliseconds, 0 or more; got ${replayDuration}.`,
        ),
      );
    }
    expect(host.outerHTML).toBe(before);
    expect(create).not.toHaveBeenCalled();
    expect(FakeIntersection.all).toHaveLength(0);
    expect(matchMedia).not.toHaveBeenCalled();
  });
});

// ── Lifecycle ──

describe("first render", () => {
  it("creates the renderer once, inserts its view and draws the first frame synchronously", () => {
    let stateWhileCreating: string | undefined;
    const t = setup();
    t.create.mockImplementationOnce(() => {
      stateWhileCreating = t.host.dataset.sceneState;
      return t.create.getMockImplementation()?.({ host: t.host, document }) as Fake;
    });
    t.scene.connect();
    expect(stateWhileCreating).toBe("loading");
    expect(t.create).toHaveBeenCalledTimes(1);
    expect(t.create.mock.calls[0]?.[0]).toEqual({ host: t.host, document });
    const renderer = t.last();
    expect(t.host.firstElementChild).toBe(renderer.view);
    expect(renderer.view.hasAttribute("data-scene-view")).toBe(true);
    expect(renderer.view.getAttribute("aria-hidden")).toBe("true");
    expect(renderer.draws).toEqual([
      { entrance: 1, delta: 0, playing: false, reduced: false, part: 0 },
    ]);
    expect(t.scene.state).toBe("ready");
    expect(t.host.dataset.sceneState).toBe("ready");
    expect(t.host.dataset.scenePlaying).toBe("false");
    expect(t.scene.frames).toBe(1);
    expect(t.scene.renderer).toBe(renderer);
    expect(pending.size).toBe(0);
  });

  it("connecting twice keeps one renderer and one set of observers", () => {
    const t = setup();
    t.scene.connect();
    t.scene.connect();
    expect(t.create).toHaveBeenCalledTimes(1);
    expect(FakeIntersection.all).toHaveLength(1);
    expect(media.listeners.size).toBe(1);
    expect(t.host.querySelectorAll("[data-scene-view]")).toHaveLength(1);
  });
});

describe("fallback", () => {
  it("without a renderer (no GPU) keeps the semantic fallback and allocates nothing", () => {
    const t = setup();
    t.create.mockReturnValueOnce(undefined as never);
    t.scene.connect();
    expect(t.scene.state).toBe("fallback");
    expect(t.host.dataset.sceneState).toBe("fallback");
    expect(t.host.querySelector("[data-scene-view]")).toBeNull();
    expect(t.host.querySelector("[data-fallback]")).not.toBeNull();
    expect(t.onError).not.toHaveBeenCalled();
    expect(FakeIntersection.all).toHaveLength(0);
    expect(media.listeners.size).toBe(0);
    expect(t.scene.play()).toBe(false);
    expect(t.scene.replay()).toBe(false);
    expect(t.scene.playing).toBe(false);
    setVisibility("visible");
    t.click("toggle");
    expect(pending.size).toBe(0);
    // A scene that could not draw does not retry on every reconnection.
    t.scene.disconnect();
    expect(t.host.dataset.sceneState).toBe("fallback");
    t.scene.connect();
    expect(t.create).toHaveBeenCalledTimes(1);
  });

  it("falls back and reports when the factory throws or returns no renderer shape", () => {
    const thrown = new Error("no context");
    const t = setup();
    t.create.mockImplementationOnce(() => {
      throw thrown;
    });
    t.scene.connect();
    expect(t.scene.state).toBe("fallback");
    expect(t.onError).toHaveBeenCalledWith(thrown);
    expect(t.host.querySelector("[data-scene-view]")).toBeNull();

    const u = setup();
    u.create.mockReturnValueOnce({} as never);
    u.scene.connect();
    expect(u.scene.state).toBe("fallback");
    expect(u.onError.mock.calls[0]?.[0]).toEqual(
      new TypeError(
        "create(context) must return a renderer with draw(frame) and dispose(), or nothing when the scene cannot draw.",
      ),
    );
  });

  it("disposes and removes the view when the first draw fails", () => {
    const t = setup();
    t.create.mockImplementationOnce(() => {
      const renderer = t.create.getMockImplementation()?.({ host: t.host, document }) as Fake;
      renderer.failDraw = true;
      return renderer;
    });
    t.scene.connect();
    const renderer = t.last();
    expect(renderer.disposed).toBe(1);
    expect(renderer.view.isConnected).toBe(false);
    expect(t.scene.state).toBe("fallback");
    expect(t.scene.renderer).toBeUndefined();
    expect(t.onError).toHaveBeenCalledWith(new Error("draw failed"));
    expect(FakeIntersection.all).toHaveLength(0);
    expect(media.listeners.size).toBe(0);
  });

  it("cleans everything up when a later frame fails", () => {
    const t = setup();
    t.scene.connect();
    io().fire(true);
    t.scene.play();
    t.last().failDraw = true;
    flush(16);
    expect(t.last().disposed).toBe(1);
    expect(t.scene.state).toBe("fallback");
    expect(t.host.hasAttribute("data-scene-playing")).toBe(false);
    expect(io().disconnected).toBe(true);
    expect(media.listeners.size).toBe(0);
    expect(pending.size).toBe(0);
  });

  it.each(["webglcontextlost", "contextlost"])(
    "falls back on %s, keeping the browser from restoring a dead context",
    (type) => {
      const t = setup();
      t.scene.connect();
      io().fire(true);
      t.scene.play();
      const renderer = t.last();
      const event = new Event(type, { cancelable: true });
      renderer.view.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
      expect(renderer.disposed).toBe(1);
      expect(renderer.view.isConnected).toBe(false);
      expect(t.scene.state).toBe("fallback");
      expect(t.onError).toHaveBeenCalledTimes(1);
      expect(io().disconnected).toBe(true);
      expect(pending.size).toBe(0);
    },
  );
});

describe("still copies (overview thumbnail, print page, print layer, continuity copy)", () => {
  it.each([
    "data-slidebreeze-thumbnail",
    "data-slidebreeze-page",
    "data-slidebreeze-print",
    "data-slidebreeze-continuity-copy",
  ])("inside %s: no renderer, no stale view, no active controls", (marker) => {
    const { host } = mount(marker);
    // A copy of a live scene: its view and live state were cloned with it.
    const stale = document.createElement("canvas");
    stale.setAttribute("data-scene-view", "");
    host.prepend(stale);
    host.dataset.sceneState = "ready";
    host.dataset.scenePlaying = "true";
    const create = vi.fn();
    const scene = createScene(host, { create });
    scene.connect();
    expect(create).not.toHaveBeenCalled();
    expect(host.querySelector("[data-scene-view]")).toBeNull();
    expect(scene.state).toBe("still");
    expect(host.dataset.sceneState).toBe("still");
    expect(host.hasAttribute("data-scene-playing")).toBe(false);
    expect(host.querySelector("[data-fallback]")).not.toBeNull();
    (host.querySelector('[data-scene-command="toggle"]') as HTMLElement).click();
    expect(scene.playing).toBe(false);
    expect(scene.play()).toBe(false);
    expect(pending.size).toBe(0);
    expect(FakeIntersection.all).toHaveLength(0);
    expect(matchMedia).not.toHaveBeenCalled();
  });
});

describe("visibility", () => {
  it("draws only while the scene is on screen and the tab is visible", () => {
    const t = setup();
    t.scene.connect();
    expect(io().targets).toEqual([t.host]);
    t.scene.request();
    expect(pending.size).toBe(0);
    io().fire(true);
    expect(pending.size).toBe(1);
    flush(16);
    expect(t.scene.frames).toBe(2);
    expect(pending.size).toBe(0);
  });

  it("leaving the slide cancels the frame, stops persistent play and ends Replay", () => {
    const t = setup();
    t.scene.connect();
    io().fire(true);
    t.scene.replay();
    const clock = animations.calls.at(-1);
    t.scene.play();
    expect(pending.size).toBe(1);
    io().fire(false);
    expect(clock?.playState).toBe("finished");
    expect(pending.size).toBe(0);
    expect(t.scene.playing).toBe(false);
    expect(t.host.dataset.scenePlaying).toBe("false");
    t.scene.request();
    expect(pending.size).toBe(0);
  });

  it("a background tab pauses frames and resumes without a time jump", () => {
    const t = setup();
    t.scene.connect();
    io().fire(true);
    t.scene.play();
    flush(100);
    setVisibility("hidden");
    expect(pending.size).toBe(0);
    expect(t.scene.playing).toBe(true);
    // A background tab only pauses: the renderer and its context are kept for the return.
    expect(t.last().disposed).toBe(0);
    expect(t.scene.state).toBe("ready");
    t.scene.request();
    expect(pending.size).toBe(0);
    setVisibility("visible");
    expect(pending.size).toBe(1);
    flush(5000);
    expect(t.last().draws.at(-1)).toMatchObject({ delta: 0, playing: true });
    flush(5016);
    expect(t.last().draws.at(-1)?.delta).toBe(16);
  });
});

describe("progress", () => {
  it("follows the host's entrance animation until it ends, then stops asking for frames", () => {
    const t = setup();
    const entrance = running(t.host, 0.4);
    t.scene.connect();
    expect(t.last().draws[0]?.entrance).toBe(0.4);
    io().fire(true);
    entrance.progress = 0.7;
    flush(16);
    expect(t.last().draws.at(-1)?.entrance).toBe(0.7);
    expect(pending.size).toBe(1);
    entrance.finish();
    flush(32);
    expect(t.last().draws.at(-1)?.entrance).toBe(1);
    expect(pending.size).toBe(0);
  });

  it("redraws when a step inside the scene is revealed and follows its animation", async () => {
    const t = setup();
    t.scene.connect();
    io().fire(true);
    flush(16);
    expect(t.last().draws.at(-1)?.part).toBe(0);
    t.part.style.removeProperty("visibility");
    const reveal = running(t.part, 0.5);
    await settle();
    expect(pending.size).toBe(1);
    flush(32);
    expect(t.last().draws.at(-1)?.part).toBe(0.5);
    expect(pending.size).toBe(1);
    reveal.finish();
    flush(48);
    expect(t.last().draws.at(-1)?.part).toBe(1);
    expect(pending.size).toBe(0);
  });

  it("does not keep drawing because the renderer restyles its own view", async () => {
    const t = setup();
    t.scene.connect();
    io().fire(true);
    const renderer = t.last();
    const draw = renderer.draw;
    renderer.draw = (frame) => {
      renderer.view.style.setProperty("width", `${renderer.draws.length}px`);
      draw(frame);
    };
    t.scene.request();
    flush(16);
    await settle();
    expect(pending.size).toBe(0);
  });

  it("with reduced motion, draws the final explanation at once and replays without motion", () => {
    media.matches = true;
    const t = setup();
    running(t.host, 0.4);
    t.part.style.removeProperty("visibility");
    running(t.part, 0.5);
    t.scene.connect();
    expect(t.last().draws[0]).toMatchObject({ entrance: 1, part: 1, reduced: true });
    io().fire(true);
    flush(16);
    expect(pending.size).toBe(0);
    const calls = animations.calls.length;
    expect(t.scene.replay()).toBe(true);
    expect(animations.calls).toHaveLength(calls);
    expect(t.last().resets).toBe(1);
    flush(32);
    expect(t.last().draws.at(-1)).toMatchObject({ entrance: 1, part: 1 });
    expect(pending.size).toBe(0);
    media.set(false);
    expect(pending.size).toBe(1);
  });
});

describe("play, pause and replay", () => {
  it("plays only on request, with the elapsed time per frame, and pauses", () => {
    const t = setup();
    t.scene.connect();
    io().fire(true);
    expect(t.scene.playing).toBe(false);
    expect(t.scene.play()).toBe(true);
    expect(t.scene.playing).toBe(true);
    expect(t.host.dataset.scenePlaying).toBe("true");
    flush(100);
    flush(116);
    expect(t.last().draws.slice(-2)).toMatchObject([
      { delta: 0, playing: true },
      { delta: 16, playing: true },
    ]);
    expect(pending.size).toBe(1);
    expect(t.scene.pause()).toBe(true);
    expect(t.scene.playing).toBe(false);
    expect(t.host.dataset.scenePlaying).toBe("false");
    flush(132);
    expect(pending.size).toBe(0);
    expect(t.scene.toggle()).toBe(true);
    expect(t.scene.playing).toBe(true);
    expect(t.scene.toggle()).toBe(true);
    expect(t.scene.playing).toBe(false);
  });

  it("replay stops play, resets the renderer and runs a fresh entrance clock", () => {
    const t = setup({ replayDuration: 1500 });
    t.scene.connect();
    io().fire(true);
    t.scene.play();
    expect(t.scene.replay()).toBe(true);
    expect(t.scene.playing).toBe(false);
    expect(t.last().resets).toBe(1);
    const clock = animations.calls.at(-1);
    expect(clock?.element).toBe(t.host);
    expect(clock?.keyframes).toEqual([]);
    expect(clock?.options).toMatchObject({ duration: 1500, easing: "linear" });
    flush(16);
    expect(t.last().draws.at(-1)?.entrance).toBe(0);
    expect(pending.size).toBe(1);
    t.scene.replay();
    expect(clock?.playState).toBe("idle");
    expect(animations.running()).toHaveLength(1);
  });

  it("the commands inside the scene drive the same actions", () => {
    const t = setup();
    t.scene.connect();
    io().fire(true);
    t.click("toggle");
    expect(t.scene.playing).toBe(true);
    t.click("pause");
    expect(t.scene.playing).toBe(false);
    t.click("play");
    expect(t.scene.playing).toBe(true);
    t.click("replay");
    expect(t.scene.playing).toBe(false);
    expect(t.last().resets).toBe(1);
  });
});

describe("disconnect", () => {
  it("releases every resource once and never draws a late frame", () => {
    const t = setup();
    t.scene.connect();
    io().fire(true);
    t.scene.play();
    t.scene.replay();
    t.scene.play();
    const renderer = t.last();
    const observer = io();
    const late = [...pending.values()][0] as FrameRequestCallback;
    const clock = animations.calls.at(-1);
    t.scene.disconnect();
    expect(renderer.disposed).toBe(1);
    expect(renderer.view.isConnected).toBe(false);
    expect(pending.size).toBe(0);
    expect(observer.disconnected).toBe(true);
    expect(media.listeners.size).toBe(0);
    expect(clock?.playState).toBe("idle");
    expect(t.scene.state).toBeUndefined();
    expect(t.host.hasAttribute("data-scene-state")).toBe(false);
    expect(t.host.hasAttribute("data-scene-playing")).toBe(false);
    expect(t.scene.playing).toBe(false);
    expect(t.scene.renderer).toBeUndefined();
    const frames = t.scene.frames;
    late(500);
    setVisibility("visible");
    t.click("toggle");
    expect(t.scene.frames).toBe(frames);
    expect(renderer.draws).toHaveLength(frames);
    expect(pending.size).toBe(0);
    t.scene.disconnect();
    expect(renderer.disposed).toBe(1);
  });

  it("reconnecting builds a new renderer and draws its first frame", () => {
    const t = setup();
    t.scene.connect();
    t.scene.disconnect();
    t.scene.connect();
    expect(t.create).toHaveBeenCalledTimes(2);
    expect(t.renderers[0]?.view.isConnected).toBe(false);
    expect(t.last().view.isConnected).toBe(true);
    expect(t.last().draws).toHaveLength(1);
    expect(t.scene.state).toBe("ready");
    expect(FakeIntersection.all.filter((observer) => !observer.disconnected)).toHaveLength(1);
    expect(media.listeners.size).toBe(1);
  });
});

// ── Many slides: a renderer only for the slide on screen ──

/** Every MutationObserver the scenes are observing with, so a leak is visible. */
const observing = new Set<MutationObserver>();
function countMutationObservers(): void {
  const Original = (document.defaultView ?? globalThis).MutationObserver;
  class Counted extends Original {
    override observe(target: Node, options?: MutationObserverInit): void {
      observing.add(this);
      super.observe(target, options);
    }
    override disconnect(): void {
      observing.delete(this);
      super.disconnect();
    }
  }
  observing.clear();
  stub("MutationObserver", Counted);
}

interface Counted extends SceneRenderer {
  readonly view: HTMLCanvasElement;
  readonly slide: number;
  draws: number;
  disposed: number;
}

const slideIndex = (host: Element): number =>
  Number(host.closest("[data-slide-index]")?.getAttribute("data-slide-index"));

let deckTag = 0;
/**
 * A real deck (`createDeck`) of `count` slides with one scene element each, on a canvas in the
 * document: the deck mounts every slide, then shows only the first, as the player does.
 */
function deckOf(
  count: number,
  options: Partial<SceneOptions<Counted>> = {},
): {
  deck: Deck;
  hosts: HTMLElement[];
  create: ReturnType<typeof vi.fn>;
  made: Counted[];
  allocated: () => number[];
  states: () => (string | undefined)[];
  canvas: HTMLElement;
} {
  const made: Counted[] = [];
  const create = vi.fn(({ host }: SceneContext): Counted | undefined => {
    const renderer: Counted = {
      view: document.createElement("canvas"),
      slide: slideIndex(host),
      draws: 0,
      disposed: 0,
      draw() {
        renderer.draws++;
      },
      dispose() {
        renderer.disposed++;
      },
    };
    made.push(renderer);
    return renderer;
  });
  const name = `deck-scene-${++deckTag}`;
  customElements.define(name, sceneElement<Counted>({ create, ...options }));
  const canvas = document.createElement("div");
  document.body.append(canvas);
  const slides: DeckSlide[] = Array.from({ length: count }, (_, index) => ({
    id: `s${index}`,
    dir: `slides/s${index}`,
    module: {
      default: defineSlide(() => {
        const host = document.createElement(name);
        host.innerHTML = `<p data-fallback="">Still ${index}</p><button type="button" data-scene-command="toggle">Rotate</button>`;
        return host;
      }),
    },
    text: { file: `slides/s${index}/text.yaml`, data: {} },
  }));
  const deck = createDeck(canvas, slides, { lang: "en" });
  const hosts = deck.slides.map((slide) => slide.querySelector(name) as HTMLElement);
  return {
    deck,
    hosts,
    create,
    made,
    canvas,
    allocated: () => made.filter((renderer) => renderer.disposed === 0).map((r) => r.slide),
    states: () => hosts.map((host) => host.dataset.sceneState),
  };
}

/** What `playTransition` does to the slide being left: shown again, inert, until it ends. */
const leaving = (slide: HTMLElement): void => {
  slide.hidden = false;
  slide.setAttribute("inert", "");
};
const left = (slide: HTMLElement): void => {
  slide.removeAttribute("inert");
  slide.hidden = true;
};

describe("a deck of many slides", () => {
  beforeEach(countMutationObservers);

  it("mounting 30 slides builds only the shown slide's renderer, drawn before any frame", async () => {
    const d = deckOf(30);
    await Promise.resolve();
    expect(d.create).toHaveBeenCalledTimes(1);
    expect(d.allocated()).toEqual([0]);
    expect(d.made[0]?.draws).toBe(1);
    expect(d.states()).toEqual(["ready", ...Array<string>(29).fill("suspended")]);
    expect(document.querySelectorAll("[data-scene-view]")).toHaveLength(1);
    expect(FakeIntersection.all).toHaveLength(1);
    expect(media.listeners.size).toBe(1);
    expect(pending.size).toBe(0);
    // The 29 waiting scenes keep their fallback and controls, and hold no clock.
    for (const host of d.hosts.slice(1)) {
      expect(host.querySelector("[data-fallback]")).not.toBeNull();
      expect(host.querySelector("[data-scene-command]")).not.toBeNull();
      expect(host.hasAttribute("data-scene-playing")).toBe(false);
    }
  });

  it("a walk through 30 slides, forwards and back, never holds more than one renderer", async () => {
    const d = deckOf(30);
    await settle();
    const walk = [
      ...Array.from({ length: 29 }, (_, i) => i + 1),
      ...Array.from({ length: 29 }, (_, i) => 28 - i),
    ];
    for (const index of walk) {
      d.deck.show(index);
      await settle();
      expect(d.allocated()).toEqual([index]);
      expect(d.hosts[index]?.dataset.sceneState).toBe("ready");
    }
    expect(d.create).toHaveBeenCalledTimes(1 + walk.length);
    expect(d.made.slice(0, -1).every((renderer) => renderer.disposed === 1)).toBe(true);
    expect(
      d.made.every((renderer, i) => renderer.view.isConnected === (i === d.made.length - 1)),
    ).toBe(true);
    expect(FakeIntersection.all.filter((observer) => !observer.disconnected)).toHaveLength(1);
    expect(media.listeners.size).toBe(1);
  });

  it("the slide being left keeps its renderer through the transition, then frees it", async () => {
    const d = deckOf(3);
    await settle();
    const [first] = d.made;
    d.deck.show(1);
    leaving(d.deck.slides[0] as HTMLElement);
    await settle();
    expect(d.allocated()).toEqual([0, 1]);
    expect(d.hosts[0]?.dataset.sceneState).toBe("ready");
    // Interrupted: back to slide 0 while it is still on screen reuses its renderer.
    d.deck.show(0);
    (d.deck.slides[0] as HTMLElement).removeAttribute("inert");
    leaving(d.deck.slides[1] as HTMLElement);
    await settle();
    expect(d.create).toHaveBeenCalledTimes(2);
    expect(d.allocated()).toEqual([0, 1]);
    left(d.deck.slides[1] as HTMLElement);
    await settle();
    expect(d.allocated()).toEqual([0]);
    expect(d.made[0]).toBe(first);
    expect(d.hosts[1]?.dataset.sceneState).toBe("suspended");
  });

  it("revisiting rebuilds the renderer; fallback, controls and counters stay, play does not", async () => {
    const d = deckOf(2);
    await settle();
    const host = d.hosts[0] as HTMLElement & { scene: SceneController<Counted> };
    io().fire(true);
    expect(host.scene.play()).toBe(true);
    d.deck.show(1);
    await settle();
    expect(host.scene.state).toBe("suspended");
    expect(host.scene.renderer).toBeUndefined();
    expect(host.scene.playing).toBe(false);
    expect(host.scene.play()).toBe(false);
    expect(host.hasAttribute("data-scene-playing")).toBe(false);
    expect(host.querySelector("[data-scene-view]")).toBeNull();
    const frames = host.scene.frames;
    d.deck.show(0);
    await settle();
    expect(host.scene.state).toBe("ready");
    expect(host.scene.renderer).toBe(d.made.at(-1));
    expect(host.scene.playing).toBe(false);
    expect(host.scene.frames).toBe(frames + 1);
    expect(host.querySelectorAll("[data-scene-view]")).toHaveLength(1);
    expect(host.querySelector("[data-fallback]")?.textContent).toBe("Still 0");
    expect(host.querySelector("[data-scene-command]")).not.toBeNull();
  });

  it("a fallback is for good: a revisit never retries the factory", async () => {
    const onError = vi.fn();
    const d = deckOf(3, { onError });
    d.create.mockImplementation(({ host }: SceneContext) => {
      if (slideIndex(host) === 2) throw new Error("no context");
      return undefined;
    });
    await settle();
    for (const index of [1, 2, 0, 1, 2]) {
      d.deck.show(index);
      await settle();
    }
    expect(d.create).toHaveBeenCalledTimes(3);
    expect(d.states()).toEqual(["fallback", "fallback", "fallback"]);
    expect(onError).toHaveBeenCalledTimes(1);
    // Nothing waits for a slide that can never draw.
    expect(observing.size).toBe(0);
  });

  it("waiting scenes hold one watcher each, and removing the deck releases all of them", async () => {
    const d = deckOf(20);
    await settle();
    // One watcher per scene, plus the steps observer of the one live scene.
    expect(observing.size).toBe(21);
    d.canvas.remove();
    expect(observing.size).toBe(0);
    expect(d.made[0]?.disposed).toBe(1);
    expect(d.states()).toEqual(Array<undefined>(20).fill(undefined));
  });

  it("a deck removed before its first slide is decided never builds anything", async () => {
    const d = deckOf(5);
    d.canvas.remove();
    await settle();
    expect(d.create).not.toHaveBeenCalled();
    expect(observing.size).toBe(0);
  });
});

describe("hosts outside a deck and racing factories", () => {
  beforeEach(countMutationObservers);

  it("a host outside any slide still builds at once on connect", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const create = vi.fn(() => ({ draw: vi.fn(), dispose: vi.fn() }));
    const scene = createScene(host, { create });
    scene.connect();
    expect(create).toHaveBeenCalledTimes(1);
    expect(scene.state).toBe("ready");
    scene.disconnect();
  });

  it("a host on a hidden slide is suspended until the slide is shown", async () => {
    const t = setup();
    const slide = t.host.closest("[data-slide-index]") as HTMLElement;
    slide.hidden = true;
    t.scene.connect();
    expect(t.create).not.toHaveBeenCalled();
    expect(t.scene.state).toBe("suspended");
    expect(t.host.dataset.sceneState).toBe("suspended");
    expect(FakeIntersection.all).toHaveLength(0);
    expect(t.scene.play()).toBe(false);
    slide.hidden = false;
    await settle();
    expect(t.create).toHaveBeenCalledTimes(1);
    expect(t.last().draws).toHaveLength(1);
    expect(t.scene.state).toBe("ready");
    slide.hidden = true;
    await settle();
    expect(t.last().disposed).toBe(1);
    expect(t.last().view.isConnected).toBe(false);
    expect(t.scene.state).toBe("suspended");
    t.scene.disconnect();
    expect(t.scene.state).toBeUndefined();
    expect(observing.size).toBe(0);
  });

  it("a factory that removes its own host leaves nothing allocated", () => {
    const Scene = sceneElement<SceneRenderer>({
      create({ host }) {
        const view = document.createElement("canvas");
        host.remove();
        return { view, draw: vi.fn(), dispose: () => made.push("disposed") };
      },
    });
    const made: string[] = [];
    customElements.define(`deck-scene-${++deckTag}`, Scene);
    const element = new Scene();
    document.body.append(element);
    expect(element.isConnected).toBe(false);
    expect(made).toEqual(["disposed"]);
    expect(element.scene.renderer).toBeUndefined();
    expect(element.scene.state).toBeUndefined();
    expect(element.querySelector("[data-scene-view]")).toBeNull();
    expect(FakeIntersection.all).toHaveLength(0);
    expect(media.listeners.size).toBe(0);
    expect(observing.size).toBe(0);
  });
});

describe("the still option", () => {
  it("draws a copy statically, once, without the factory", () => {
    const { host } = mount("data-slidebreeze-continuity-copy");
    const create = vi.fn();
    const still = vi.fn();
    const scene = createScene(host, { create, still });
    scene.connect();
    expect(still).toHaveBeenCalledTimes(1);
    expect(still).toHaveBeenCalledWith({ host, document });
    expect(create).not.toHaveBeenCalled();
    expect(scene.state).toBe("still");
  });

  it("reports a failing still and stays a still copy", () => {
    const { host } = mount("data-slidebreeze-page");
    const onError = vi.fn();
    const broken = new Error("bad selector");
    const scene = createScene(host, {
      create: vi.fn(),
      onError,
      still() {
        throw broken;
      },
    });
    scene.connect();
    expect(onError).toHaveBeenCalledWith(broken);
    expect(scene.state).toBe("still");
  });

  it("is never called on a live slide, and must be a function", () => {
    const still = vi.fn();
    const t = setup({ still });
    t.scene.connect();
    expect(still).not.toHaveBeenCalled();
    expect(() => createScene(t.host, { create: vi.fn(), still: 5 as never })).toThrow(
      new TypeError("still must be a function when given; got 5."),
    );
  });
});

// ── Custom element factory ──

describe("sceneElement", () => {
  let tag = 0;
  const create = () => {
    const disposed = vi.fn();
    const renderer: SceneRenderer = {
      view: document.createElement("canvas"),
      draw: vi.fn(),
      dispose: disposed,
    };
    return { renderer, disposed };
  };

  it("rejects invalid options before making a class", () => {
    expect(() => sceneElement({} as never)).toThrow(
      new TypeError(
        "createScene needs a create(context) function that returns the scene's renderer.",
      ),
    );
    expect(() => sceneElement({ create: () => undefined, replayDuration: -5 })).toThrow(
      new RangeError("replayDuration must be a number of milliseconds, 0 or more; got -5."),
    );
  });

  it("returns an unregistered class whose connection drives the scene lifecycle", () => {
    const made = create();
    const Scene = sceneElement({ create: () => made.renderer });
    const name = `test-scene-${++tag}`;
    expect(customElements.get(name)).toBeUndefined();
    customElements.define(name, Scene);
    const element = document.createElement(name) as InstanceType<typeof Scene>;
    const scene: SceneController = element.scene;
    expect(scene.state).toBeUndefined();
    document.body.append(element);
    expect(element.dataset.sceneState).toBe("ready");
    expect(element.scene.renderer).toBe(made.renderer);
    element.remove();
    expect(made.disposed).toHaveBeenCalledTimes(1);
    expect(element.hasAttribute("data-scene-state")).toBe(false);
  });

  it("can be extended with example-specific members", () => {
    const made = create();
    class Labelled extends sceneElement({ create: () => made.renderer }) {
      get live(): boolean {
        return this.scene.renderer !== undefined;
      }
    }
    customElements.define(`test-scene-${++tag}`, Labelled);
    const element = new Labelled();
    document.body.append(element);
    expect(element.live).toBe(true);
  });
});

describe("module import", () => {
  it("is safe without a DOM: no registration, no globals touched", () => {
    // Happy DOM replaces the global URL; Node's own resolves the module's file address.
    const url = new NodeURL("../src/runtime/visuals/scene.ts", import.meta.url).href;
    const output = execFileSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `const m = await import(${JSON.stringify(url)}); console.log(Object.keys(m).sort().join(","));`,
      ],
      { encoding: "utf8" },
    );
    expect(output.trim()).toBe(
      "animationProgress,createScene,isStillCopy,revealProgress,sceneCommand,sceneElement",
    );
  });
});
