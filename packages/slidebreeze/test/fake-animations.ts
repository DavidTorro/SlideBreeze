/**
 * A stand-in for `Element.prototype.animate` in Vitest: records every call and returns an animation
 * whose clock the test moves by hand. Real browsers are covered by the Playwright tests.
 */
export interface FakeAnimation {
  readonly element: Element;
  readonly keyframes: Keyframe[];
  readonly options: KeyframeAnimationOptions;
  playState: "running" | "finished" | "idle";
  /** Eased progress the next `getComputedTiming()` reports (0 to 1). */
  progress: number;
  finish(): void;
  cancel(): void;
  addEventListener(type: "finish" | "cancel", listener: () => void): void;
  readonly effect: { getComputedTiming(): { progress: number } };
}

export interface FakeAnimations {
  readonly calls: FakeAnimation[];
  /** The calls on elements inside slides, leaving out the transitions of the slides themselves. */
  readonly inSlides: () => FakeAnimation[];
  /** The calls still running. */
  readonly running: () => FakeAnimation[];
  /** Ends every running animation on its own, as time passing would. */
  readonly endAll: () => void;
  readonly restore: () => void;
}

export function installFakeAnimations(): FakeAnimations {
  const original = Element.prototype.animate;
  const calls: FakeAnimation[] = [];
  Element.prototype.animate = function (
    this: Element,
    keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
    options?: number | KeyframeAnimationOptions,
  ): Animation {
    const listeners = { finish: [] as (() => void)[], cancel: [] as (() => void)[] };
    const animation: FakeAnimation = {
      element: this,
      keyframes: (keyframes ?? []) as Keyframe[],
      options: (typeof options === "number" ? { duration: options } : options) ?? {},
      playState: "running",
      progress: 0,
      finish() {
        if (animation.playState !== "running") return;
        animation.playState = "finished";
        animation.progress = 1;
        for (const listener of listeners.finish) listener();
      },
      cancel() {
        if (animation.playState !== "running") return;
        animation.playState = "idle";
        for (const listener of listeners.cancel) listener();
      },
      addEventListener(type, listener) {
        listeners[type].push(listener);
      },
      effect: { getComputedTiming: () => ({ progress: animation.progress }) },
    };
    calls.push(animation);
    return animation as unknown as Animation;
  };
  const running = () => calls.filter((call) => call.playState === "running");
  return {
    calls,
    inSlides: () => calls.filter((call) => !call.element.hasAttribute("data-slide")),
    running,
    endAll: () => {
      for (const call of running()) call.finish();
    },
    restore: () => {
      Element.prototype.animate = original;
    },
  };
}
