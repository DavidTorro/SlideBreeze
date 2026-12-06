/**
 * The catalogue of named animations (spec §11.1): `animate="fade-up"` says how an element appears;
 * `step` says when. Each preset is the first frame of the animation; the last one is the element as
 * the slide designed it, so a preset never fights the slide's own styles.
 */

/** The basic presets. */
export const BASIC_PRESETS = [
  "fade",
  "fade-up",
  "fade-down",
  "fade-left",
  "fade-right",
  "zoom",
  "blur",
  "pop",
] as const;

/** The presets for data (spec §11.2): they move more than transform, opacity and filter. */
export const SPECIAL_PRESETS = ["draw", "count", "grow", "grow-x"] as const;

export const PRESETS: readonly string[] = [...BASIC_PRESETS, ...SPECIAL_PRESETS];

export type BasicPreset = (typeof BASIC_PRESETS)[number];
export type SpecialPreset = (typeof SPECIAL_PRESETS)[number];
export type PresetName = BasicPreset | SpecialPreset;

/** How far the `fade-*` presets travel, in canvas pixels. */
export const DISTANCE = 48;

/** The frames of a basic preset. The final frame is implicit: the element's own styles. */
export const PRESET_FRAMES: Readonly<Record<BasicPreset, Keyframe[]>> = {
  fade: [{ offset: 0, opacity: 0 }],
  "fade-up": [{ offset: 0, opacity: 0, transform: `translateY(${DISTANCE}px)` }],
  "fade-down": [{ offset: 0, opacity: 0, transform: `translateY(${-DISTANCE}px)` }],
  // Named after the direction they move in: `fade-left` comes in from the right.
  "fade-left": [{ offset: 0, opacity: 0, transform: `translateX(${DISTANCE}px)` }],
  "fade-right": [{ offset: 0, opacity: 0, transform: `translateX(${-DISTANCE}px)` }],
  zoom: [{ offset: 0, opacity: 0, transform: "scale(0.9)" }],
  blur: [{ offset: 0, opacity: 0, filter: "blur(16px)" }],
  // A small overshoot made with frames, so the framework keeps one easing curve.
  pop: [
    { offset: 0, opacity: 0, transform: "scale(0.6)" },
    { offset: 0.6, opacity: 1, transform: "scale(1.06)" },
  ],
};

/**
 * Bars that grow from their base with `transform: scale` (spec §11.2): `grow` upwards from the
 * bottom, `grow-x` rightwards from the left. The pivot stays put during the animation; it is not
 * animated. Since text inside would be squashed too, bars should hold no text.
 */
export const GROW_FRAMES: Readonly<Record<"grow" | "grow-x", Keyframe[]>> = {
  grow: [
    { offset: 0, transform: "scaleY(0)", transformOrigin: "50% 100%" },
    { offset: 1, transformOrigin: "50% 100%" },
  ],
  "grow-x": [
    { offset: 0, transform: "scaleX(0)", transformOrigin: "0% 50%" },
    { offset: 1, transformOrigin: "0% 50%" },
  ],
};

export const isPresetName = (value: string): value is PresetName => PRESETS.includes(value);

export const isSpecialPreset = (value: string): value is SpecialPreset =>
  (SPECIAL_PRESETS as readonly string[]).includes(value);

/** The closest preset to a name that does not exist, if it is close enough to be a typo. */
export function suggestPreset(name: string): string | undefined {
  let best: string | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const preset of PRESETS) {
    const distance = editDistance(name.toLowerCase(), preset);
    if (distance < bestDistance) {
      best = preset;
      bestDistance = distance;
    }
  }
  return bestDistance <= Math.max(2, Math.floor(name.length / 3)) ? best : undefined;
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        (previous[j] as number) + 1,
        (current[j - 1] as number) + 1,
        (previous[j - 1] as number) + cost,
      );
    }
    previous = current;
  }
  return previous[b.length] as number;
}

/** Thrown for an `animate` value that is not a preset (spec §11.1). */
export class AnimateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AnimateError";
  }
}

/** Checks a preset name written in a slide; throws with a suggestion when it does not exist. */
export function checkPresetName(name: string, tag: string): void {
  if (isPresetName(name)) return;
  const suggestion = suggestPreset(name);
  throw new AnimateError(
    `Unknown animation \`animate="${name}"\` on <${tag}>.` +
      (suggestion ? ` Did you mean \`${suggestion}\`?` : "") +
      ` Presets: ${PRESETS.join(", ")}.`,
  );
}
