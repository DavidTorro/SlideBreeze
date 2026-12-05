/** Every slide is designed for this fixed 16:9 canvas, in CSS pixels (spec §9). */
export const CANVAS_WIDTH = 1920;
export const CANVAS_HEIGHT = 1080;

/** The uniform scale that makes the whole canvas fit a window of the given size. */
export function computeScale(width: number, height: number): number {
  return Math.min(width / CANVAS_WIDTH, height / CANVAS_HEIGHT);
}

export interface StageOptions {
  /** Color of the bands around the canvas (spec §9). One color for the whole presentation. */
  readonly letterbox: string;
  /** Theme colors, exposed on the canvas as `--color-<name>` CSS variables. */
  readonly colors?: Readonly<Record<string, string>>;
}

export interface Stage {
  /** The 1920×1080 element slides are mounted into. */
  readonly canvas: HTMLElement;
  /** The scale applied to the canvas right now. */
  readonly scale: number;
  /** Fits the canvas to the current window size. Runs on its own when the window resizes. */
  fit(): void;
  /** Stops following the window size. */
  destroy(): void;
}

/**
 * Turns `container` into a full-window stage: a band-colored backdrop with the fixed-size canvas
 * scaled uniformly and centered inside it, refitted whenever the window size changes (which also
 * happens when entering or leaving fullscreen).
 */
export function createStage(container: HTMLElement, options: StageOptions): Stage {
  const doc = container.ownerDocument;
  const win = doc.defaultView;
  if (!win) throw new Error("The SlideBreeze stage needs a container inside a window.");

  for (const element of [doc.documentElement, doc.body]) {
    setStyles(element, {
      margin: "0",
      height: "100%",
      overflow: "hidden",
      background: options.letterbox,
    });
  }
  setStyles(container, {
    position: "fixed",
    inset: "0",
    overflow: "hidden",
    background: options.letterbox,
  });

  const canvas = doc.createElement("div");
  canvas.setAttribute("data-slidebreeze-canvas", "");
  for (const [name, value] of Object.entries(options.colors ?? {})) {
    canvas.style.setProperty(`--color-${name}`, value);
  }
  setStyles(canvas, {
    position: "absolute",
    left: "0",
    top: "0",
    width: `${CANVAS_WIDTH}px`,
    height: `${CANVAS_HEIGHT}px`,
    overflow: "hidden",
    "transform-origin": "0 0",
    background: "var(--color-bg)",
    color: "var(--color-text)",
  });
  container.replaceChildren(canvas);

  let scale = 1;
  const fit = (): void => {
    const width = win.innerWidth;
    const height = win.innerHeight;
    scale = computeScale(width, height);
    // Whole-pixel offsets: a fractional translate can blur the text. No `will-change` either,
    // so the browser rasterizes the text at the final size instead of scaling a bitmap.
    const x = Math.round((width - CANVAS_WIDTH * scale) / 2);
    const y = Math.round((height - CANVAS_HEIGHT * scale) / 2);
    canvas.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  };
  fit();
  win.addEventListener("resize", fit);

  return {
    canvas,
    get scale() {
      return scale;
    },
    fit,
    destroy: () => win.removeEventListener("resize", fit),
  };
}

function setStyles(element: HTMLElement, styles: Record<string, string>): void {
  for (const [property, value] of Object.entries(styles))
    element.style.setProperty(property, value);
}
