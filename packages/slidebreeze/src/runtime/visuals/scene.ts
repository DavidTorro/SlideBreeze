/**
 * A generic lifecycle for live scenes (WebGL, canvas 2D, SVG drawn by script) inside a slide.
 * Optional: only a deck that imports it carries it, and importing it does nothing by itself (no
 * custom element is registered and no document is touched until a scene connects).
 *
 * The caller owns the drawing: `create` builds a renderer (its view, its `draw(frame)` and its
 * `dispose()`), and the slide supplies the semantic fallback, the description and the controls,
 * with their words in `text.yaml`. The scene owns everything else:
 *
 * - **Copies.** Overview thumbnails and print/PDF pages clone slides. A copy never calls `create`
 *   (no GPU context), drops the cloned view and becomes `still`, so its fallback shows instead.
 * - **First frame.** Drawn synchronously on connection, before the browser paints. Without a
 *   renderer, or when it fails (also on context loss), the scene becomes `fallback` for good.
 * - **Clock.** Frames are requested only while something changes: the host's own animation (its
 *   `animate` entrance, or Replay), a step revealed inside the host, or explicit play. The runtime
 *   finishes those animations for fast navigation, the overview and print, so the drawing lands on
 *   the final pose like everything else.
 * - **Pausing.** No frames while the host is off screen (another slide) or the tab is in the
 *   background; leaving the slide also stops play and ends Replay. Reduced motion draws the final explanation at
 *   once; play only ever starts from an explicit command.
 * - **Cleanup.** Disconnection cancels the pending frame and the replay clock, removes every
 *   observer and listener, disposes the renderer and removes its view, once.
 */

/** `loading` while `create` runs; `ready` once drawn; `fallback` without a renderer; `still` in a copy. */
export type SceneState = "loading" | "ready" | "fallback" | "still";

/** What a control inside the scene does when it is clicked (see `sceneCommand`). */
export type SceneCommand = "play" | "pause" | "toggle" | "replay";

/** What a renderer receives on every frame. */
export interface SceneFrame {
  /** Progress of the host's own animation (entrance or Replay), 0 to 1; 1 when none runs. */
  readonly entrance: number;
  /** Milliseconds since the previous frame while playing; 0 otherwise, and after a pause. */
  readonly delta: number;
  /** Whether persistent play is on. */
  readonly playing: boolean;
  /** Whether the person asked for reduced motion. */
  readonly reduced: boolean;
  /** How revealed an element inside the scene is: see `revealProgress`. */
  reveal(element: Element | null | undefined): number;
}

/** The part the caller supplies: it draws, and frees its resources. */
export interface SceneRenderer {
  /** The element that shows the drawing (usually a canvas); the scene inserts and removes it. */
  readonly view?: Element | undefined;
  /** Draws one frame. Throwing turns the scene into its fallback. */
  draw(frame: SceneFrame): void;
  /** Called by Replay, before the new entrance starts (reset an orbit, a camera…). */
  reset?(): void;
  /** Frees every resource (geometry, textures, the context). Called once. */
  dispose(): void;
}

export interface SceneContext {
  readonly host: HTMLElement;
  readonly document: Document;
}

export interface SceneOptions<R extends SceneRenderer = SceneRenderer> {
  /**
   * Builds the renderer. Return nothing when the scene cannot draw here (no WebGL): the fallback
   * stays. A throw also leaves the fallback; free what was allocated before throwing.
   */
  create(context: SceneContext): R | null | undefined;
  /** Length of Replay's entrance, in ms; 2000 when missing. */
  readonly replayDuration?: number;
  /** Told why the scene fell back: a thrown error, a failed draw or a lost context. */
  onError?(error: unknown): void;
}

export interface SceneController<R extends SceneRenderer = SceneRenderer> {
  readonly host: HTMLElement;
  /** Also on the host as `data-scene-state`; undefined while disconnected. */
  readonly state: SceneState | undefined;
  /** The live renderer, when there is one. */
  readonly renderer: R | undefined;
  /** Also on the host as `data-scene-playing` while the scene is ready. */
  readonly playing: boolean;
  /** Frames drawn since the controller was made. */
  readonly frames: number;
  connect(): void;
  disconnect(): void;
  /** These return false, changing nothing, unless the scene is ready. */
  play(): boolean;
  pause(): boolean;
  toggle(): boolean;
  replay(): boolean;
  /** Asks for one redraw (after the caller changed something the drawing reads). */
  request(): void;
}

export interface SceneElement<R extends SceneRenderer = SceneRenderer> extends HTMLElement {
  readonly scene: SceneController<R>;
}

export type SceneElementClass<R extends SceneRenderer = SceneRenderer> = new () => SceneElement<R>;

/** Ancestors that mark a still copy of a slide: overview thumbnails, print pages, print layer. */
const COPY = "[data-slidebreeze-thumbnail],[data-slidebreeze-page],[data-slidebreeze-print]";
const STEP = "[data-step]";
const VIEW = "data-scene-view";
const COMMAND = "data-scene-command";
const COMMANDS: readonly SceneCommand[] = ["play", "pause", "toggle", "replay"];
const REPLAY_DURATION = 2000;
const LOST = ["webglcontextlost", "contextlost"];

/** Whether an element is inside a still copy of a slide (overview thumbnail or print page). */
export function isStillCopy(element: Element): boolean {
  return element.closest(COPY) !== null;
}

/** How far the last running animation on an element is (0 to 1), or undefined when none runs. */
export function animationProgress(element: Element): number | undefined {
  if (typeof element.getAnimations !== "function") return undefined;
  const last = element
    .getAnimations()
    .filter((animation) => animation.playState === "running" || animation.pending)
    .at(-1);
  if (!last) return undefined;
  return last.effect?.getComputedTiming().progress ?? 0;
}

/** Whether a step hides the element: steps hide with `visibility` in their style attribute. */
function hidden(element: Element): boolean {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if ((node as HTMLElement).style?.getPropertyValue("visibility") === "hidden") return true;
  }
  return false;
}

/**
 * How revealed an element is: 0 while a step hides it, the progress of its reveal animation while
 * that runs, and 1 otherwise. A missing element counts as always there. With `reduced`, a revealed
 * element is always 1, never part-way.
 */
export function revealProgress(element: Element | null | undefined, reduced = false): number {
  if (!element) return 1;
  if (hidden(element)) return 0;
  return reduced ? 1 : (animationProgress(element) ?? 1);
}

/** The attribute that makes an element inside a scene a control: `<button {...sceneCommand("toggle")}>`. */
export function sceneCommand(command: SceneCommand): {
  readonly "data-scene-command": SceneCommand;
} {
  if (!COMMANDS.includes(command)) {
    throw new TypeError(
      `There is no scene command "${String(command)}": use play, pause, toggle or replay.`,
    );
  }
  return { [COMMAND]: command } as { readonly "data-scene-command": SceneCommand };
}

function checkOptions(options: SceneOptions<SceneRenderer>): number {
  if (typeof options?.create !== "function") {
    throw new TypeError(
      "createScene needs a create(context) function that returns the scene's renderer.",
    );
  }
  const duration = options.replayDuration ?? REPLAY_DURATION;
  if (typeof duration !== "number" || !Number.isFinite(duration) || duration < 0) {
    throw new RangeError(
      `replayDuration must be a number of milliseconds, 0 or more; got ${String(duration)}.`,
    );
  }
  return duration;
}

const isRenderer = (value: unknown): value is SceneRenderer =>
  typeof (value as SceneRenderer | null)?.draw === "function" &&
  typeof (value as SceneRenderer).dispose === "function";

/** Makes the lifecycle of one scene host. Nothing happens until `connect()`. */
export function createScene<R extends SceneRenderer>(
  host: HTMLElement,
  options: SceneOptions<R>,
): SceneController<R> {
  if (typeof (host as HTMLElement | null)?.closest !== "function") {
    throw new TypeError("createScene needs an HTML element as its host.");
  }
  const replayDuration = checkOptions(options as SceneOptions<SceneRenderer>);
  let state: SceneState | undefined;
  let renderer: R | undefined;
  let view: Element | undefined;
  let frames = 0;
  let frame = 0;
  let playing = false;
  let visible = false;
  let last: number | undefined;
  let clock: Animation | undefined;
  let win: (Window & typeof globalThis) | undefined;
  let motion: MediaQueryList | undefined;
  let intersection: IntersectionObserver | undefined;
  let steps: MutationObserver | undefined;

  const setState = (next: SceneState | undefined): void => {
    state = next;
    if (next) host.dataset.sceneState = next;
    else delete host.dataset.sceneState;
  };
  const setPlaying = (next: boolean): void => {
    playing = next;
    last = undefined;
    if (renderer) host.dataset.scenePlaying = String(next);
    else delete host.dataset.scenePlaying;
  };
  const reduced = (): boolean => motion?.matches ?? false;
  const active = (): boolean => visible && host.ownerDocument.visibilityState !== "hidden";

  /** Whether the host or a step inside it is still animating. */
  const moving = (): boolean => {
    if (reduced()) return false;
    if (animationProgress(host) !== undefined) return true;
    for (const step of host.querySelectorAll(STEP)) {
      if (animationProgress(step) !== undefined) return true;
    }
    return false;
  };

  const draw = (delta: number): boolean => {
    if (!renderer) return false;
    const still = reduced();
    try {
      renderer.draw({
        entrance: still ? 1 : (animationProgress(host) ?? 1),
        delta,
        playing,
        reduced: still,
        reveal: (element) => revealProgress(element, still),
      });
    } catch (error) {
      fail(error);
      return false;
    }
    frames++;
    return true;
  };

  const cancelFrame = (): void => {
    if (frame) win?.cancelAnimationFrame(frame);
    frame = 0;
    last = undefined;
  };

  const tick = (time: number): void => {
    frame = 0;
    if (!renderer || !active()) return;
    const delta = playing && last !== undefined ? time - last : 0;
    last = playing ? time : undefined;
    if (!draw(delta)) return;
    if (playing || moving()) frame = win?.requestAnimationFrame(tick) ?? 0;
  };

  const request = (): void => {
    if (frame || !renderer || !win || !active()) return;
    frame = win.requestAnimationFrame(tick);
  };

  const onVisibility = (): void => {
    if (host.ownerDocument.visibilityState === "hidden") cancelFrame();
    else request();
  };

  const onLost = (event: Event): void => {
    event.preventDefault();
    fail(new Error("The scene's drawing context was lost."));
  };

  const onClick = (event: Event): void => {
    const target = event.target as Element | null;
    const control = target?.closest?.(`[${COMMAND}]`);
    if (!control || !host.contains(control)) return;
    const command = control.getAttribute(COMMAND);
    if (command === "play") controller.play();
    else if (command === "pause") controller.pause();
    else if (command === "toggle") controller.toggle();
    else if (command === "replay") controller.replay();
  };

  /** Frees everything the live scene holds; the state is the caller's to set. */
  const release = (): void => {
    cancelFrame();
    clock?.cancel();
    clock = undefined;
    intersection?.disconnect();
    intersection = undefined;
    steps?.disconnect();
    steps = undefined;
    motion?.removeEventListener("change", request);
    motion = undefined;
    host.ownerDocument.removeEventListener("visibilitychange", onVisibility);
    host.removeEventListener("click", onClick);
    for (const type of LOST) view?.removeEventListener(type, onLost);
    const done = renderer;
    renderer = undefined;
    view?.remove();
    view = undefined;
    visible = false;
    setPlaying(false);
    try {
      done?.dispose();
    } catch (error) {
      options.onError?.(error);
    }
  };

  const fail = (error: unknown): void => {
    release();
    setState("fallback");
    options.onError?.(error);
  };

  const start = (): void => {
    const doc = host.ownerDocument;
    setState("loading");
    let made: R | null | undefined;
    try {
      made = options.create({ host, document: doc });
    } catch (error) {
      fail(error);
      return;
    }
    if (made === null || made === undefined) {
      setState("fallback");
      return;
    }
    if (!isRenderer(made)) {
      fail(
        new TypeError(
          "create(context) must return a renderer with draw(frame) and dispose(), or nothing when the scene cannot draw.",
        ),
      );
      return;
    }
    renderer = made;
    win = (doc.defaultView ?? globalThis) as Window & typeof globalThis;
    motion = win.matchMedia?.("(prefers-reduced-motion: reduce)");
    view = made.view;
    if (view) {
      view.setAttribute(VIEW, "");
      if (!view.hasAttribute("aria-hidden")) view.setAttribute("aria-hidden", "true");
      for (const type of LOST) view.addEventListener(type, onLost);
      host.prepend(view);
    }
    setPlaying(false);
    // The first frame now, so the slide never shows an empty view.
    if (!draw(0)) return;
    setState("ready");

    motion?.addEventListener("change", request);
    doc.addEventListener("visibilitychange", onVisibility);
    host.addEventListener("click", onClick);
    const Intersection = win.IntersectionObserver;
    if (Intersection) {
      intersection = new Intersection((entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        visible = entry.isIntersecting;
        if (visible) request();
        else {
          // Leaving the slide: like the runtime's own animations, Replay ends; play stops.
          cancelFrame();
          clock?.finish();
          clock = undefined;
          setPlaying(false);
        }
      });
      intersection.observe(host);
    } else visible = true;
    // Steps show and hide their elements through `visibility` in the style attribute.
    if (win.MutationObserver) {
      // Changes the renderer makes to its own view are not steps: ignoring them avoids a loop.
      steps = new win.MutationObserver((records) => {
        if (records.some((record) => !view?.contains(record.target))) request();
      });
      steps.observe(host, { subtree: true, attributes: true, attributeFilter: ["style"] });
    }
  };

  const ready = (): boolean => state === "ready" && renderer !== undefined;

  const controller: SceneController<R> = {
    host,
    get state() {
      return state;
    },
    get renderer() {
      return renderer;
    },
    get playing() {
      return playing;
    },
    get frames() {
      return frames;
    },
    connect() {
      if (isStillCopy(host)) {
        // A copy: never a renderer or a GPU context, and never a blank cloned view.
        for (const stale of host.querySelectorAll(`:scope > [${VIEW}]`)) stale.remove();
        delete host.dataset.scenePlaying;
        setState("still");
        return;
      }
      if (renderer || state === "fallback") return;
      start();
    },
    disconnect() {
      if (!renderer) return;
      release();
      setState(undefined);
    },
    play() {
      if (!ready()) return false;
      if (!playing) setPlaying(true);
      request();
      return true;
    },
    pause() {
      if (!ready()) return false;
      setPlaying(false);
      cancelFrame();
      return true;
    },
    toggle() {
      return playing ? controller.pause() : controller.play();
    },
    replay() {
      if (!ready()) return false;
      setPlaying(false);
      cancelFrame();
      clock?.cancel();
      clock = undefined;
      renderer?.reset?.();
      // An empty effect is only a clock: `entrance` reads its progress, nothing else animates.
      if (!reduced() && typeof host.animate === "function") {
        clock = host.animate([], { duration: replayDuration, easing: "linear" });
      }
      request();
      return true;
    },
    request,
  };
  return controller;
}

/**
 * A custom element class whose connection drives a scene. It is not registered: the caller picks
 * the tag, `customElements.define("my-scene", sceneElement({ create }))`, and may extend the class.
 */
export function sceneElement<R extends SceneRenderer>(
  options: SceneOptions<R>,
): SceneElementClass<R> {
  checkOptions(options as SceneOptions<SceneRenderer>);
  const Base = globalThis.HTMLElement;
  if (typeof Base !== "function") {
    throw new TypeError("sceneElement needs a browser: HTMLElement is not available.");
  }
  return class extends Base {
    readonly scene: SceneController<R> = createScene(this, options);
    connectedCallback(): void {
      this.scene.connect();
    }
    disconnectedCallback(): void {
      this.scene.disconnect();
    }
  };
}
