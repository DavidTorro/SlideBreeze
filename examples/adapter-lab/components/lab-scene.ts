/**
 * `<lab-scene>`: a custom element that shows the Adapter Lab's real 3D scene (WebGL, through
 * Three.js) and owns its whole lifecycle, without changing the SlideBreeze runtime.
 *
 * - **Readiness.** The first frame is drawn synchronously when the element is connected, before
 *   the browser paints, and `data-scene-state` becomes `ready`. Without WebGL2 it becomes
 *   `fallback` and the static drawing inside the element stays on screen.
 * - **Clock.** It draws only when something changes: the slide's own entrance animation (the
 *   runtime's `animate` on this element), the step that reveals `[data-scene-part="adapter"]`,
 *   Replay, or Rotate. `check`, the PDF and fast navigation finish those animations, so the scene
 *   lands on its final pose like everything else on the slide.
 * - **Pausing.** Frames stop while the slide is hidden or the document is in the background, and
 *   leaving the slide stops Rotate. With reduced motion the entrance and Replay jump to the end;
 *   Rotate only runs when someone presses it, and the same button pauses it.
 * - **Copies.** The overview and print clone slides (`data-slidebreeze-thumbnail`,
 *   `data-slidebreeze-page`). A copy never opens a WebGL context: it drops the cloned canvas,
 *   becomes `still`, and the drawing inside shows instead.
 * - **Cleanup.** Disconnecting frees every Three.js resource and the WebGL context.
 */
import { type AdapterScene, createAdapterScene, type ScenePose } from "./adapter-scene.ts";
import { THREE_LICENSE } from "./three-license.ts";

/** Ancestors that mark a still copy of a slide (overview thumbnails and print pages). */
const COPY = "[data-slidebreeze-thumbnail],[data-slidebreeze-page],[data-slidebreeze-print]";
/** Length of Replay, in ms; the slide's own entrance sets its length with `animate`. */
const REPLAY = 2400;
/** Rotate speed, in radians per second. */
const ORBIT_SPEED = 0.35;

export type SceneState = "loading" | "ready" | "fallback" | "still";

/** How far an element's running animation is, or undefined when nothing runs on it. */
function runningProgress(element: Element): number | undefined {
  const running = element
    .getAnimations()
    .filter((animation) => animation.playState === "running" || animation.pending);
  const last = running.at(-1);
  if (!last) return undefined;
  return last.effect?.getComputedTiming().progress ?? 0;
}

export class LabScene extends HTMLElement {
  /** Notices of the third-party code this element brings into the HTML. */
  static readonly thirdPartyLicenses: readonly string[] = [THREE_LICENSE];

  #scene: AdapterScene | undefined;
  #canvas: HTMLCanvasElement | undefined;
  #frame = 0;
  #frames = 0;
  #visible = false;
  #rotating = false;
  #orbit = 0;
  #last: number | undefined;
  #intersection: IntersectionObserver | undefined;
  #steps: MutationObserver | undefined;
  #motion: MediaQueryList | undefined;

  /** How many frames the scene has drawn since it was connected. */
  get renderedFrames(): number {
    return this.#frames;
  }

  /** Lit meshes in the scene; 0 when there is no scene (fallback or still copy). */
  get meshCount(): number {
    return this.#scene?.meshes ?? 0;
  }

  get rotating(): boolean {
    return this.#rotating;
  }

  connectedCallback(): void {
    if (this.closest(COPY)) {
      // A still copy: never a second WebGL context, and never a blank canvas.
      for (const canvas of this.querySelectorAll(":scope > canvas")) canvas.remove();
      this.#setState("still");
      return;
    }
    if (this.#scene || this.dataset.sceneState === "fallback") return;
    this.addEventListener("click", this.#onClick);
    this.#start();
  }

  disconnectedCallback(): void {
    this.removeEventListener("click", this.#onClick);
    this.#stop();
  }

  #setState(state: SceneState): void {
    this.dataset.sceneState = state;
  }

  #start(): void {
    this.#setState("loading");
    const width = Number(this.getAttribute("width")) || 860;
    const height = Number(this.getAttribute("height")) || 700;
    const canvas = this.ownerDocument.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const context = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: "low-power",
    });
    if (!context) {
      this.#setState("fallback");
      return;
    }
    try {
      this.#scene = createAdapterScene({
        canvas,
        context,
        width,
        height,
        pixelRatio: Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1)),
      });
    } catch {
      this.#setState("fallback");
      return;
    }
    this.#canvas = canvas;
    canvas.addEventListener("webglcontextlost", this.#onLost);
    this.prepend(canvas);
    // First frame now, so the slide never shows an empty canvas.
    this.#draw();
    this.#setState("ready");

    const win = this.ownerDocument.defaultView ?? window;
    this.#motion = win.matchMedia("(prefers-reduced-motion: reduce)");
    this.#motion.addEventListener("change", this.#request);
    this.ownerDocument.addEventListener("visibilitychange", this.#onVisibility);
    this.#intersection = new IntersectionObserver((entries) => {
      const entry = entries.at(-1);
      if (!entry) return;
      this.#visible = entry.isIntersecting;
      if (this.#visible) this.#request();
      else this.#pause(true);
    });
    this.#intersection.observe(this);
    // Steps show and hide their elements through `visibility` in the style attribute.
    this.#steps = new MutationObserver(this.#request);
    for (const part of this.querySelectorAll("[data-scene-part]")) {
      this.#steps.observe(part, { attributes: true, attributeFilter: ["style"] });
    }
  }

  #stop(): void {
    if (this.#frame) cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#intersection?.disconnect();
    this.#steps?.disconnect();
    this.#motion?.removeEventListener("change", this.#request);
    this.ownerDocument.removeEventListener("visibilitychange", this.#onVisibility);
    this.#intersection = undefined;
    this.#steps = undefined;
    this.#canvas?.removeEventListener("webglcontextlost", this.#onLost);
    this.#scene?.dispose();
    this.#scene = undefined;
    this.#canvas?.remove();
    this.#canvas = undefined;
    this.#setRotating(false);
    if (this.dataset.sceneState !== "fallback") delete this.dataset.sceneState;
  }

  get #reduced(): boolean {
    return this.#motion?.matches ?? false;
  }

  /** The pose the slide asks for right now, and whether it is still changing. */
  #target(): { pose: ScenePose; moving: boolean } {
    const entering = this.#reduced ? undefined : runningProgress(this);
    const entrance = entering ?? 1;
    let adapter = 1;
    let adapterMoving = false;
    const part = this.querySelector<HTMLElement>('[data-scene-part="adapter"]');
    if (this.getAttribute("variant") === "cover") {
      adapter = Math.min(1, Math.max(0, (entrance - 0.5) / 0.5));
    } else if (part) {
      const revealed = part.style.visibility !== "hidden";
      const revealing = revealed && !this.#reduced ? runningProgress(part) : undefined;
      adapterMoving = revealing !== undefined;
      adapter = revealed ? (revealing ?? 1) : 0;
    }
    return {
      pose: { entrance, adapter, orbit: this.#orbit },
      moving: entering !== undefined || adapterMoving,
    };
  }

  #draw(): boolean {
    if (!this.#scene) return false;
    const { pose, moving } = this.#target();
    this.#scene.pose(pose);
    this.#frames++;
    return moving;
  }

  get #active(): boolean {
    return this.#visible && this.ownerDocument.visibilityState === "visible";
  }

  #request = (): void => {
    if (this.#frame || !this.#scene || !this.#active) return;
    this.#frame = requestAnimationFrame(this.#tick);
  };

  #tick = (time: number): void => {
    this.#frame = 0;
    if (!this.#active) return;
    if (this.#rotating) {
      const seconds = (time - (this.#last ?? time)) / 1000;
      this.#orbit = (this.#orbit + seconds * ORBIT_SPEED) % (2 * Math.PI);
      this.#last = time;
    }
    const moving = this.#draw();
    if (moving || this.#rotating) this.#frame = requestAnimationFrame(this.#tick);
  };

  /** Stops drawing; leaving the slide (`stopRotation`) also releases Rotate. */
  #pause(stopRotation: boolean): void {
    if (this.#frame) cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#last = undefined;
    if (stopRotation) this.#setRotating(false);
  }

  #setRotating(rotating: boolean): void {
    this.#rotating = rotating;
    this.#last = undefined;
    for (const button of this.querySelectorAll<HTMLElement>('[data-scene-command="rotate"]')) {
      button.dataset.rotating = String(rotating);
    }
  }

  #onVisibility = (): void => {
    if (this.ownerDocument.visibilityState === "visible") this.#request();
    else this.#pause(false);
  };

  #onLost = (event: Event): void => {
    event.preventDefault();
    this.#stop();
    this.#setState("fallback");
  };

  #onClick = (event: Event): void => {
    const button = (event.target as Element | null)?.closest<HTMLElement>("[data-scene-command]");
    if (!button || !this.#scene) return;
    if (button.dataset.sceneCommand === "rotate") {
      this.#setRotating(!this.#rotating);
    } else if (button.dataset.sceneCommand === "replay") {
      this.#setRotating(false);
      this.#orbit = 0;
      // An empty effect is only a clock: the pose reads its progress, nothing else animates.
      if (!this.#reduced) this.animate([], { duration: REPLAY, easing: "linear" });
    }
    this.#request();
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "lab-scene": LabScene;
  }
}

if (!customElements.get("lab-scene")) customElements.define("lab-scene", LabScene);
