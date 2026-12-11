import { describe, expect, expectTypeOf, it } from "vitest";
import type { CustomAnimation } from "../src/runtime/custom.ts";
import { jsx } from "../src/runtime/jsx-runtime.ts";
import { planSlide } from "../src/runtime/plan.ts";
import { render } from "../src/runtime/render.ts";
import { type Box, regionOf, scaleBox } from "../src/runtime/visuals/geometry.ts";
import { sequence, zoomFrom } from "../src/runtime/visuals/story.ts";

// Radar's contextual zoom (examples/radar/slides/04-zoom): the focus frame of the previous slide,
// laid out again at twice the size with its centre on the centre of the 1696×640 stage.
const FRAME = regionOf(
  [
    { x: 584, y: 245, w: 236, h: 150 },
    { x: 876, y: 245, w: 236, h: 150 },
    { x: 1168, y: 245, w: 236, h: 150 },
  ],
  22,
);
const TARGET = scaleBox(FRAME, 2, { x: 848 - 2 * 994, y: 320 - 2 * 320 });
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

it("preserves tuple length so authors can destructure animations without undefined", () => {
  const result = sequence([{ from: { opacity: 0 } }, { from: { x: 20 } }], { after: 0 });
  expectTypeOf(result).toEqualTypeOf<readonly [CustomAnimation, CustomAnimation]>();
  expect(result).toHaveLength(2);
});

it("rejects unknown sequence options instead of ignoring author typos", () => {
  expect(() => sequence([{ from: { opacity: 0 } }], { every: 100, stat: 500 } as never)).toThrow(
    /unknown option `stat`/,
  );
});

describe("zoomFrom", () => {
  it("reproduces Radar's zoom: half size, over the old frame, pivoting on the stage centre", () => {
    expect(zoomFrom(FRAME, TARGET, { duration: 900, easing: EASE })).toEqual({
      animate: { from: { scale: 0.5, x: 146, y: 0 }, duration: 900, easing: EASE },
      style: { transformOrigin: "848px 320px" },
    });
  });

  it("maps the target box exactly onto the frame at its first frame", () => {
    const frame: Box = { x: 100, y: 50, w: 200, h: 100 };
    const target: Box = { x: 400, y: 300, w: 800, h: 400 };
    const { animate, style } = zoomFrom(frame, target);
    const [ox, oy] = style.transformOrigin.split(" ").map((v) => Number.parseFloat(v));
    const { scale = 1, x = 0, y = 0 } = animate.from;
    // translate(x, y) scale(s) around the origin, as the runtime writes it (spec §11.1).
    const map = (px: number, py: number) => [
      (ox ?? 0) + x + scale * (px - (ox ?? 0)),
      (oy ?? 0) + y + scale * (py - (oy ?? 0)),
    ];
    expect(map(target.x, target.y)).toEqual([frame.x, frame.y]);
    expect(map(target.x + target.w, target.y + target.h)).toEqual([
      frame.x + frame.w,
      frame.y + frame.h,
    ]);
    expect(animate).toEqual({ from: { scale: 0.25, x: -600, y: -400 } });
  });

  it("is accepted by the slide renderer as an ordinary custom animation", () => {
    const zoom = zoomFrom(FRAME, TARGET, { delay: 100 });
    const container = document.createElement("div");
    container.append(render(jsx("div", { animate: zoom.animate, style: zoom.style })));
    const layer = container.firstElementChild as HTMLElement;
    expect(layer.style.transformOrigin).toBe("848px 320px");
    expect(planSlide(container)[0]?.animation).toEqual({ custom: zoom.animate });
  });

  it("rejects boxes that cannot be zoomed between, and unknown options", () => {
    const cases: [() => unknown, string][] = [
      [() => zoomFrom({ ...FRAME, w: 0 }, TARGET), "zoomFrom needs boxes with a width and height"],
      [() => zoomFrom(FRAME, { ...TARGET, h: 0 }), "zoomFrom needs boxes with a width and height"],
      [() => zoomFrom(FRAME, { ...TARGET, h: 194 }), "need the same proportions"],
      [() => zoomFrom({ ...FRAME, x: Number.NaN }, TARGET), "`frame.x` must be a finite number"],
      [() => zoomFrom(FRAME, TARGET, { delay: -1 }), "`delay` must be a number of ms"],
      [() => zoomFrom(FRAME, TARGET, { from: {} } as never), "zoomFrom: unknown option `from`"],
    ];
    for (const [call, message] of cases) expect(call).toThrow(message);
  });
});

describe("sequence", () => {
  const zoom = zoomFrom(FRAME, TARGET, { duration: 900, easing: EASE }).animate;
  const locator: CustomAnimation = { from: { opacity: 0 }, duration: 400 };

  it("chains Radar's locator 200 ms before the 900 ms zoom ends", () => {
    expect(sequence([zoom, locator], { after: -200 })).toEqual([
      { ...zoom, delay: 0 },
      { from: { opacity: 0 }, duration: 400, delay: 700 },
    ]);
  });

  it("spaces starts evenly with `every`, from `start`, keeping each own delay as an offset", () => {
    const fade: CustomAnimation = { from: { opacity: 0, y: 24 } };
    expect(
      sequence([fade, { ...fade, delay: 30 }, fade], { every: 120, start: 200 }).map(
        (item) => item.delay,
      ),
    ).toEqual([200, 350, 440]);
  });

  it("chains with the default 500 ms duration and supports zero gaps", () => {
    const fade: CustomAnimation = { from: { opacity: 0 } };
    expect(sequence([fade, fade, fade], { after: 0 }).map((item) => item.delay)).toEqual([
      0, 500, 1000,
    ]);
    expect(sequence([fade, fade], { every: 0 }).map((item) => item.delay)).toEqual([0, 0]);
    expect(sequence([], { every: 80 })).toEqual([]);
  });

  it("never mutates its inputs", () => {
    const items = Object.freeze([Object.freeze({ from: Object.freeze({ opacity: 0 }) })]);
    const options = Object.freeze({ every: 80, start: 40 });
    const result = sequence(items, options);
    expect(result).toEqual([{ from: { opacity: 0 }, delay: 40 }]);
    expect(items).toEqual([{ from: { opacity: 0 } }]);
    expect(result[0]).not.toBe(items[0]);
  });

  it("rejects timing it cannot honour before returning anything", () => {
    const fade: CustomAnimation = { from: { opacity: 0 } };
    const cases: [() => unknown, string][] = [
      [() => sequence([fade], {}), "sequence needs exactly one of `every` or `after`."],
      [() => sequence([fade], { every: 10, after: 10 }), "sequence needs exactly one of"],
      [() => sequence([fade], { every: -5 }), "`every` must be a finite number of 0 or more"],
      [() => sequence([fade], { after: Number.NaN }), "`after` must be a finite number, got NaN"],
      [() => sequence([fade], { every: 1, start: -1 }), "`start` must be a finite number of 0"],
      [
        () => sequence([fade, fade], { after: -600 }),
        "sequence: animation 2 would start 100 ms before its trigger",
      ],
      [
        () => sequence([fade, { from: { width: 1 } } as never], { every: 1 }),
        "`animate` on <sequence item 2>: `width` cannot be animated",
      ],
    ];
    for (const [call, message] of cases) expect(call).toThrow(message);
  });
});
