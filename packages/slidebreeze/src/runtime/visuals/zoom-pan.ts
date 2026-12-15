import { jsx, type VNode } from "../jsx-runtime.ts";
import type { Label, PartProps } from "./components.ts";
import { checkNumber, checkPositive, VisualError } from "./geometry.ts";

export type InspectRect = readonly [number, number, number, number];
export interface ZoomPanProps extends PartProps {
  readonly file: string;
  readonly label: Label;
  readonly crop: InspectRect;
  readonly zoom_target: InspectRect;
  readonly width?: number;
  readonly height?: number;
  readonly duration?: number;
}
function rect(value: InspectRect, name: string): InspectRect {
  if (!Array.isArray(value) || value.length !== 4)
    throw new VisualError(`${name} needs [x, y, w, h].`);
  checkNumber(value[0], `${name}.x`, 0);
  checkNumber(value[1], `${name}.y`, 0);
  checkPositive(value[2], `${name}.w`);
  checkPositive(value[3], `${name}.h`);
  return value;
}

/** Fit an inspect crop, then pan/zoom to its target using the managed custom-animation path. */
export function ZoomPan(input: ZoomPanProps): VNode {
  const { file, label, crop, zoom_target: target } = input;
  const { width = crop[2], height = crop[3], duration = 1200, ...part } = { ...input };
  rect(crop, "ZoomPan.crop");
  rect(target, "ZoomPan.zoom_target");
  checkPositive(width, "ZoomPan.width");
  checkPositive(height, "ZoomPan.height");
  checkNumber(duration, "ZoomPan.duration", 0);
  if (!String(file ?? "").trim() || !String(label ?? "").trim())
    throw new VisualError("ZoomPan needs a file and label.");
  if (
    target[0] < crop[0] ||
    target[1] < crop[1] ||
    target[0] + target[2] > crop[0] + crop[2] ||
    target[1] + target[3] > crop[1] + crop[3]
  )
    throw new VisualError("ZoomPan.zoom_target must be inside crop.");
  const start = Math.min(width / crop[2], height / crop[3]);
  const end = Math.min(width / target[2], height / target[3]);
  const sx = (width - crop[2] * start) / 2 - crop[0] * start;
  const sy = (height - crop[3] * start) / 2 - crop[1] * start;
  const ex = (width - target[2] * end) / 2 - target[0] * end;
  const ey = (height - target[3] * end) / 2 - target[1] * end;
  return jsx("figure", {
    "data-visual": "zoom-pan",
    class: part.class,
    step: part.step,
    animate: part.animate,
    style: {
      position: "relative",
      overflow: "hidden",
      margin: "0",
      width: `${width}px`,
      height: `${height}px`,
    },
    children: jsx("img", {
      src: file,
      alt: label,
      style: {
        position: "absolute",
        left: "0",
        top: "0",
        maxWidth: "none",
        transformOrigin: "0 0",
        transform: `translate(${ex}px, ${ey}px) scale(${end})`,
      },
      animate: { from: { x: sx, y: sy, scale: start }, duration, easing: "ease-in-out" },
    }),
  });
}
