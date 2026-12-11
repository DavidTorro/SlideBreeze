/** Optional DOM phase coordination using the existing scene clock and lifetime. */
import { revealProgress, type SceneElementClass, type SceneFrame, sceneElement } from "./scene.ts";

export interface CueStageOptions {
  /** Stable selector for cues, in authored phase order, outside all changing views. */
  readonly cues: string;
  /** Stable selector for non-nested views: base first, then one per cue. */
  readonly views: string;
  readonly onError?: (error: unknown) => void;
}

/**
 * Returns an unregistered custom element class. Author its children before connection.
 * Selectors and structure are checked before changing any phase output. Keep the matched
 * elements stable during a live visit; a revisit (or still copy) resolves its own elements.
 */
export function cueStage(input: CueStageOptions): SceneElementClass {
  const { cues: cueSelector, views: viewSelector, onError } = { ...input };

  function resolve(host: HTMLElement) {
    function select(selector: string): HTMLElement[] {
      if (typeof selector !== "string" || selector.trim() === "") {
        throw new TypeError("cueStage needs nonempty stable cue and view selectors.");
      }
      const nodes = [...host.querySelectorAll<HTMLElement>(selector)];
      if (nodes.some((node) => !node.style || typeof node.hidden !== "boolean")) {
        throw new TypeError("cueStage selectors must match HTML elements.");
      }
      return nodes;
    }
    const cues = select(cueSelector);
    const views = select(viewSelector);
    if (views.length !== cues.length + 1) {
      throw new RangeError("cueStage needs one base view plus one view per cue.");
    }
    if (views.some((view) => cues.some((cue) => view.contains(cue)))) {
      throw new TypeError("cueStage cues must be outside changing views.");
    }
    if (views.some((view) => views.some((other) => view !== other && view.contains(other)))) {
      throw new TypeError("cueStage views must not contain other views.");
    }
    return (frame?: SceneFrame): void => {
      let phase = 0;
      for (const [index, cue] of cues.entries()) {
        // Static copies use their own settled steps, never a renderer or an animation clock.
        if ((frame ? frame.reveal(cue) : revealProgress(cue, true)) > 0) phase = index + 1;
      }
      for (const [index, view] of views.entries()) {
        const hidden = index !== phase;
        if (view.hidden !== hidden) view.hidden = hidden;
      }
      const value = String(phase);
      if (host.dataset.explanationPhase !== value) host.dataset.explanationPhase = value;
    };
  }

  // R4-001: memoize per-host validated resolution so still copies skip O(views²) re-validation.
  const stillCache = new WeakMap<HTMLElement, () => void>();

  return sceneElement({
    ...(onError === undefined ? {} : { onError }),
    create({ host }) {
      const draw = resolve(host);
      return { draw, dispose() {} };
    },
    still({ host }) {
      // R3-001: route invalid structure through onError; R4-001: cache resolved draw.
      try {
        let draw = stillCache.get(host);
        if (!draw) {
          draw = resolve(host);
          stillCache.set(host, draw);
        }
        draw();
      } catch (error) {
        onError?.(error);
      }
    },
  });
}
