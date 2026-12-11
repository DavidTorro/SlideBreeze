/**
 * Layout geometry for diagrams and zooms, in canvas pixels (spec §9). Every helper is pure: it
 * checks its input, never changes it, and returns new values. Nothing here knows about a deck's
 * content; examples keep their own node positions and words.
 */

/** A point, or an offset, in canvas pixels. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** A rectangle: its top-left corner and its size, in canvas pixels. */
export interface Box extends Point {
  readonly w: number;
  readonly h: number;
}

/** Thrown for visual input that cannot be laid out or drawn truthfully. */
export class VisualError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VisualError";
  }
}

const ORIGIN: Point = { x: 0, y: 0 };

/** Checks that `value` is a finite number (`min: 0` also refuses negatives). */
export function checkNumber(value: unknown, name: string, min?: 0): number {
  if (typeof value !== "number" || !Number.isFinite(value) || (min === 0 && value < 0)) {
    const rule = min === 0 ? "a finite number of 0 or more" : "a finite number";
    throw new VisualError(`\`${name}\` must be ${rule}, got ${String(value)}.`);
  }
  return value;
}

/** Checks that `value` is a finite number above 0, such as a size or a scale. */
export function checkPositive(value: unknown, name: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new VisualError(`\`${name}\` must be a finite number above 0, got ${String(value)}.`);
  }
  return value;
}

function checkPoint(point: Point, name: string): Point {
  checkNumber(point.x, `${name}.x`);
  checkNumber(point.y, `${name}.y`);
  return point;
}

/** Checks a box: a finite corner and a finite size of 0 or more. Returns the same box. */
export function checkBox(box: Box, name = "box"): Box {
  checkPoint(box, name);
  checkNumber(box.w, `${name}.w`, 0);
  checkNumber(box.h, `${name}.h`, 0);
  return box;
}

/** `box` scaled around the origin and then moved by `offset`: a copy laid out at another size. */
export function scaleBox(box: Box, scale: number, offset: Point = ORIGIN): Box {
  checkBox(box);
  checkPositive(scale, "scale");
  checkPoint(offset, "offset");
  return {
    x: box.x * scale + offset.x,
    y: box.y * scale + offset.y,
    w: box.w * scale,
    h: box.h * scale,
  };
}

/** The smallest box around all `boxes`, grown by `margin` on every side. */
export function regionOf(boxes: readonly Box[], margin = 0): Box {
  if (boxes.length === 0) throw new VisualError("regionOf needs at least one box.");
  for (const [index, box] of boxes.entries()) checkBox(box, `boxes[${index}]`);
  checkNumber(margin, "margin", 0);
  const x = Math.min(...boxes.map((b) => b.x)) - margin;
  const y = Math.min(...boxes.map((b) => b.y)) - margin;
  const right = Math.max(...boxes.map((b) => b.x + b.w)) + margin;
  const bottom = Math.max(...boxes.map((b) => b.y + b.h)) + margin;
  return { x, y, w: right - x, h: bottom - y };
}

/** The centre of a box. */
export function centerOf(box: Box): Point {
  checkBox(box);
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
}

/** Absolute-position styles for a box: `style={place(box)}` on an element of a positioned parent. */
export function place(box: Box): {
  readonly left: string;
  readonly top: string;
  readonly width: string;
  readonly height: string;
} {
  const { x, y, w, h } = checkBox(box);
  return { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` };
}

/**
 * An SVG path from the middle of the right edge of `from` to the middle of the left edge of `to`,
 * as a horizontal S-curve. Laid out left to right; scale boxes first with `scaleBox` if needed.
 */
export function edgePath(from: Box, to: Box): string {
  checkBox(from, "from");
  checkBox(to, "to");
  const x1 = from.x + from.w;
  const y1 = from.y + from.h / 2;
  const x2 = to.x;
  const y2 = to.y + to.h / 2;
  const mid = (x1 + x2) / 2;
  return `M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`;
}
