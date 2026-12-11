import { execFileSync } from "node:child_process";
import { URL as NodeURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type Cues,
  cameraMatrix,
  cameraStyle,
  direct,
  directedStage,
  mixPose,
  type Pose,
  pose,
  poseStyle,
  project,
} from "../src/runtime/visuals/direction.ts";
import { createScene } from "../src/runtime/visuals/scene.ts";

afterEach(() => {
  document.body.replaceChildren();
});

it("does not feed the scene's style observer when applying the same resolved frame twice", async () => {
  const root = stageRoot();
  document.body.append(root);
  const stage = directedStage({
    viewport: VIEWPORT,
    camera: {
      target: "[data-camera]",
      direction: direct({ from: { x: 500, y: 300 }, moves: [] }),
    },
  });
  stage.apply(root, cues({}));
  const records: MutationRecord[] = [];
  const observer = new MutationObserver((batch) => records.push(...batch));
  observer.observe(root, { attributes: true, subtree: true, attributeFilter: ["style"] });
  try {
    stage.apply(root, cues({}));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(records).toHaveLength(0);
  } finally {
    observer.disconnect();
  }
});

const VIEWPORT = { width: 1000, height: 600 } as const;

/** Reveal progress by selector, as a scene frame would report it. */
function cues(progress: Record<string, number>, entrance?: number): Cues {
  return {
    entrance,
    reveal(element) {
      const key = element?.getAttribute("data-cue") ?? "";
      return progress[key] ?? 0;
    },
  };
}

/** A stage with a camera target, two layers, an annotation and three step cues. */
function stageRoot(): HTMLElement {
  const root = document.createElement("div");
  root.innerHTML = `<div data-camera="">
  <div data-layer="map"></div>
  <div data-layer="detail"></div>
</div>
<p data-note="">Label</p>
<span data-cue="a" data-step="1"></span>
<span data-cue="b" data-step="2"></span>
<span data-cue="c" data-step="3"></span>`;
  document.body.append(root);
  return root;
}

describe("pose", () => {
  it("fills the neutral pose and keeps what is given, frozen", () => {
    expect(pose()).toEqual({ x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, blur: 0 });
    const given = pose({ x: 10, scale: 2, opacity: 0.5 });
    expect(given).toEqual({ x: 10, y: 0, scale: 2, rotate: 0, opacity: 0.5, blur: 0 });
    expect(Object.isFrozen(given)).toBe(true);
  });

  it.each([
    [{ x: Number.NaN }, new RangeError("pose.x must be a finite number; got NaN.")],
    [{ y: "4" }, new RangeError("pose.y must be a finite number; got 4.")],
    [
      { rotate: Number.POSITIVE_INFINITY },
      new RangeError("pose.rotate must be a finite number; got Infinity."),
    ],
    [{ scale: 0 }, new RangeError("pose.scale must be a finite number above 0; got 0.")],
    [
      { opacity: 1.5 },
      new RangeError("pose.opacity must be a finite number from 0 to 1; got 1.5."),
    ],
    [{ blur: -1 }, new RangeError("pose.blur must be a finite number of 0 or more; got -1.")],
    [{ z: 1 }, new TypeError('pose has no "z": use x, y, scale, rotate, opacity or blur.')],
    [5, new TypeError("pose must be an object of x, y, scale, rotate, opacity or blur; got 5.")],
  ])("rejects %j clearly", (input, error) => {
    expect(() => pose(input as never)).toThrow(error);
  });
});

describe("mixPose", () => {
  it("interpolates every field, and lands exactly on both ends", () => {
    const a = pose({ x: 0, scale: 1, opacity: 0 });
    const b = pose({ x: 100, scale: 3, opacity: 1, blur: 4, rotate: 90, y: -50 });
    expect(mixPose(a, b, 0)).toEqual(a);
    expect(mixPose(a, b, 1)).toEqual(b);
    expect(mixPose(a, b, 0.25)).toEqual({
      x: 25,
      y: -12.5,
      scale: 1.5,
      rotate: 22.5,
      opacity: 0.25,
      blur: 1,
    });
  });

  it("clamps progress and refuses a non-finite one", () => {
    const a = pose();
    const b = pose({ x: 10 });
    expect(mixPose(a, b, -1)).toEqual(a);
    expect(mixPose(a, b, 2)).toEqual(b);
    expect(() => mixPose(a, b, Number.NaN)).toThrow(
      new RangeError("progress must be a finite number; got NaN."),
    );
  });
});

describe("direct", () => {
  const moves = [
    { cue: '[data-cue="a"]', to: { x: 100 }, ease: "linear" as const },
    { cue: '[data-cue="b"]', to: { scale: 2 }, ease: "linear" as const },
    { cue: '[data-cue="c"]', to: { opacity: 0.5 } },
  ];

  it("starts at from, ends at the last move, keeping fields a move does not name", () => {
    const direction = direct({ from: { x: 0, y: 40 }, moves });
    expect(direction.start).toEqual(pose({ y: 40 }));
    expect(direction.final).toEqual(pose({ x: 100, y: 40, scale: 2, opacity: 0.5 }));
  });

  it("follows each cue's reveal, in order, deterministically", () => {
    const root = stageRoot();
    const direction = direct({ from: { x: 0 }, moves });
    expect(direction.at(root, cues({}))).toEqual(direction.start);
    expect(direction.at(root, cues({ a: 0.5 }))).toEqual(pose({ x: 50 }));
    expect(direction.at(root, cues({ a: 1, b: 0.5 }))).toEqual(pose({ x: 100, scale: 1.5 }));
    // in-out easing by default: half way is half way, a quarter is slower.
    expect(direction.at(root, cues({ a: 1, b: 1, c: 0.5 })).opacity).toBeCloseTo(0.75);
    expect(direction.at(root, cues({ a: 1, b: 1, c: 0.25 })).opacity).toBeCloseTo(1 - 0.5 * 0.0625);
    expect(direction.at(root, cues({ a: 1, b: 1, c: 1 }))).toEqual(direction.final);
    // The same input, the same pose.
    expect(direction.at(root, cues({ a: 0.3 }))).toEqual(direction.at(root, cues({ a: 0.3 })));
  });

  it("lands on the right pose after a jump that reveals a later cue at once", () => {
    const root = stageRoot();
    const direction = direct({ moves });
    expect(direction.at(root, cues({ a: 1, b: 1 }))).toEqual(pose({ x: 100, scale: 2 }));
  });

  it("a move without a cue follows the entrance, 1 when none runs", () => {
    const root = stageRoot();
    const direction = direct({
      from: { scale: 0.5 },
      moves: [{ to: { scale: 1 }, ease: "linear" }],
    });
    expect(direction.at(root, cues({}, 0.5)).scale).toBe(0.75);
    expect(direction.at(root, cues({}))).toEqual(pose());
  });

  it("still() reads the steps as they are: hidden is 0, shown is 1, never half-way", () => {
    const root = stageRoot();
    const direction = direct({ moves });
    for (const step of root.querySelectorAll<HTMLElement>("[data-step]")) {
      step.style.setProperty("visibility", "hidden");
    }
    expect(direction.still(root)).toEqual(direction.start);
    (root.querySelector('[data-cue="a"]') as HTMLElement).style.removeProperty("visibility");
    expect(direction.still(root)).toEqual(pose({ x: 100 }));
  });

  it("fails clearly when a cue matches nothing", () => {
    const direction = direct({ moves: [{ cue: "[data-missing]", to: { x: 1 } }] });
    expect(() => direction.at(stageRoot(), cues({}))).toThrow(
      new RangeError('moves[0].cue "[data-missing]" matches nothing inside the stage.'),
    );
  });

  it.each([
    [undefined, new TypeError("direct needs { moves: [...] }, an array of { cue?, to, ease? }.")],
    [
      { moves: "x" },
      new TypeError("direct needs { moves: [...] }, an array of { cue?, to, ease? }."),
    ],
    [
      { moves: [{ to: {} }] },
      new TypeError("moves[0].to must set at least one of x, y, scale, rotate, opacity or blur."),
    ],
    [
      { moves: [{ to: { scale: -1 } }] },
      new RangeError("moves[0].to.scale must be a finite number above 0; got -1."),
    ],
    [
      { moves: [{ cue: "", to: { x: 1 } }] },
      new TypeError("moves[0].cue must be a CSS selector; got an empty or non-string value."),
    ],
    [
      { moves: [{ cue: "[[", to: { x: 1 } }] },
      new TypeError('moves[0].cue "[[" is not a valid CSS selector.'),
    ],
    [
      { moves: [{ to: { x: 1 }, ease: "bounce" }] },
      new TypeError('moves[0].ease must be "linear", "in-out" or "out"; got bounce.'),
    ],
    [
      { from: { opacity: 2 }, moves: [] },
      new RangeError("from.opacity must be a finite number from 0 to 1; got 2."),
    ],
  ])("rejects %j", (input, error) => {
    expect(() => direct(input as never)).toThrow(error);
  });

  it("neither changes the caller's input nor follows later changes to it", () => {
    const input = { moves: [{ to: { x: 1 } }] };
    const direction = direct(input);
    expect(input).toEqual({ moves: [{ to: { x: 1 } }] });
    input.moves.push({ to: { x: 2 } });
    (input.moves[0] as { to: { x: number } }).to.x = 99;
    expect(direction.final).toEqual(pose({ x: 1 }));
    expect(direction.moves).toHaveLength(1);
  });
});

describe("styles: transform, opacity and filter only", () => {
  it("poseStyle writes a layer's pose", () => {
    expect(
      poseStyle(pose({ x: 12.5, y: -4, rotate: 30, scale: 1.25, opacity: 0.4, blur: 2 })),
    ).toEqual({
      transform: "translate(12.5px, -4px) rotate(30deg) scale(1.25)",
      opacity: "0.4",
      filter: "blur(2px)",
    });
    expect(poseStyle(pose()).filter).toBe("none");
  });

  it("cameraStyle frames a stage point at the centre, inverse to the camera", () => {
    expect(cameraStyle(pose({ x: 500, y: 300 }), VIEWPORT)).toEqual({
      transform: "rotate(0deg) scale(1) translate(0px, 0px)",
      opacity: "1",
      filter: "none",
    });
    expect(cameraStyle(pose({ x: 200, y: 100, scale: 2, rotate: 10 }), VIEWPORT).transform).toBe(
      "rotate(-10deg) scale(2) translate(300px, 200px)",
    );
  });

  it("cameraMatrix and project agree: the camera point lands at the viewport centre", () => {
    const camera = pose({ x: 200, y: 100, scale: 2, rotate: 90 });
    expect(project({ x: 200, y: 100 }, camera, VIEWPORT)).toEqual({ x: 500, y: 300 });
    // Rotating the camera by 90° turns the stage by -90°: a point to the right ends up above.
    const right = project({ x: 210, y: 100 }, camera, VIEWPORT);
    expect(right.x).toBeCloseTo(500);
    expect(right.y).toBeCloseTo(280);
    const [a, b, c, d, e, f] = cameraMatrix(camera, VIEWPORT);
    expect(a * 210 + c * 100 + e).toBeCloseTo(right.x);
    expect(b * 210 + d * 100 + f).toBeCloseTo(right.y);
  });

  it("rejects a viewport that is not a positive size", () => {
    expect(() => cameraStyle(pose(), { width: 0, height: 10 })).toThrow(
      new RangeError("viewport.width must be a finite number above 0; got 0."),
    );
  });
});

describe("directedStage", () => {
  const options = () => ({
    viewport: VIEWPORT,
    camera: {
      target: "[data-camera]",
      direction: direct({
        from: { x: 500, y: 300 },
        moves: [
          { cue: '[data-cue="a"]', to: { x: 200, y: 100, scale: 2 }, ease: "linear" as const },
        ],
      }),
    },
    layers: [
      {
        target: '[data-layer="detail"]',
        direction: direct({
          from: { opacity: 0 },
          moves: [{ cue: '[data-cue="b"]', to: { opacity: 1 } }],
        }),
      },
    ],
    annotations: [{ target: "[data-note]", at: { x: 200, y: 100 }, cue: '[data-cue="c"]' }],
  });

  it("poses camera, layers and annotations from the frame, with only three properties", () => {
    const root = stageRoot();
    const stage = directedStage(options());
    const frame = stage.apply(root, cues({ a: 1, b: 1, c: 0.5 }));
    expect(frame.camera).toEqual(pose({ x: 200, y: 100, scale: 2 }));
    const camera = root.querySelector("[data-camera]") as HTMLElement;
    expect(camera.style.getPropertyValue("transform")).toBe(
      "rotate(0deg) scale(2) translate(300px, 200px)",
    );
    const detail = root.querySelector('[data-layer="detail"]') as HTMLElement;
    expect(detail.style.getPropertyValue("opacity")).toBe("1");
    const note = root.querySelector("[data-note]") as HTMLElement;
    // The annotation follows its stage point through the camera, unscaled, and fades with its cue.
    expect(note.style.getPropertyValue("transform")).toBe("translate(500px, 300px)");
    expect(note.style.getPropertyValue("opacity")).toBe("0.5");
    for (const element of [camera, detail, note]) {
      const names = Array.from({ length: element.style.length }, (_, i) => element.style.item(i));
      expect(names.every((name) => ["filter", "opacity", "transform"].includes(name))).toBe(true);
    }
  });

  it("still() poses a copy for its own steps", () => {
    const root = stageRoot();
    const stage = directedStage(options());
    for (const step of root.querySelectorAll<HTMLElement>("[data-step]")) {
      step.style.setProperty("visibility", "hidden");
    }
    stage.still({ host: root, document });
    const note = root.querySelector("[data-note]") as HTMLElement;
    expect(note.style.getPropertyValue("opacity")).toBe("0");
    expect((root.querySelector('[data-layer="detail"]') as HTMLElement).style.opacity).toBe("0");
  });

  it("fails clearly for a missing target, a bad point or a bad viewport", () => {
    const root = stageRoot();
    expect(() =>
      directedStage({ ...options(), camera: { ...options().camera, target: "[data-nope]" } }).apply(
        root,
        cues({}),
      ),
    ).toThrow(new RangeError('camera.target "[data-nope]" matches nothing inside the stage.'));
    expect(() =>
      directedStage({
        ...options(),
        annotations: [{ target: "[data-note]", at: { x: Number.NaN, y: 0 } }],
      }),
    ).toThrow(new RangeError("annotations[0].at.x must be a finite number; got NaN."));
    expect(() => directedStage({ ...options(), viewport: { width: 10, height: -1 } })).toThrow(
      new RangeError("viewport.height must be a finite number above 0; got -1."),
    );
    expect(() =>
      directedStage({ ...options(), layers: [{ target: "x", direction: {} as never }] }),
    ).toThrow(new TypeError("layers[0].direction must come from direct()."));
  });

  it("drives a scene: first frame on connect, final still on dispose, nothing allocated", () => {
    const root = stageRoot();
    const slide = document.createElement("div");
    slide.setAttribute("data-slide-index", "0");
    slide.append(root);
    document.body.append(slide);
    const stage = directedStage(options());
    const onError = vi.fn();
    const scene = createScene(root, { create: stage.create, still: stage.still, onError });
    scene.connect();
    expect(scene.state).toBe("ready");
    expect(root.querySelector("[data-scene-view]")).toBeNull();
    const camera = root.querySelector("[data-camera]") as HTMLElement;
    // No step is hidden here, so the frame (reveal 1, entrance 1) is the final pose.
    expect(camera.style.transform).toBe("rotate(0deg) scale(2) translate(300px, 200px)");
    (root.querySelector('[data-cue="a"]') as HTMLElement).style.setProperty("visibility", "hidden");
    scene.disconnect();
    // Disposing leaves the stage still on its current steps, never half-way.
    expect(camera.style.transform).toBe("rotate(0deg) scale(1) translate(0px, 0px)");
    expect(onError).not.toHaveBeenCalled();
  });
});

describe("module import", () => {
  it("is safe without a DOM", () => {
    const url = new NodeURL("../src/runtime/visuals/direction.ts", import.meta.url).href;
    const output = execFileSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `const m = await import(${JSON.stringify(url)}); const d = m.direct({ moves: [{ cue: "[a]", to: { x: 1 } }] }); console.log(Object.keys(m).sort().join(","), d.final.x);`,
      ],
      { encoding: "utf8" },
    );
    expect(output.trim()).toBe(
      "cameraMatrix,cameraStyle,direct,directedStage,mixPose,pose,poseStyle,project 1",
    );
  });
});

// Type-level: a Pose is plain readonly data.
const _check: Pose = pose();
void _check;
