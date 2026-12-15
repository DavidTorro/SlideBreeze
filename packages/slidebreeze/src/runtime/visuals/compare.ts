import { jsx } from "../jsx-runtime.ts";
import { render } from "../render.ts";
import type { Label, PartProps } from "./components.ts";
import { checkNumber, VisualError } from "./geometry.ts";
import { isStillCopy } from "./scene.ts";

export interface CompareProps extends PartProps {
  readonly before: string;
  readonly after: string;
  readonly initial?: number;
  readonly direction?: "horizontal" | "vertical";
  readonly beforeLabel?: Label;
  readonly afterLabel?: Label;
}

/** Native range supplies mouse, touch and keyboard dragging, without animation or dependencies. */
export function Compare(input: CompareProps): HTMLElement {
  const { before, after } = input;
  const {
    initial = 0.5,
    direction = "horizontal",
    beforeLabel,
    afterLabel,
    ...part
  } = { ...input };
  checkNumber(initial, "Compare.initial", 0);
  if (initial > 1) throw new VisualError("Compare.initial must be from 0 to 1.");
  if (!String(before ?? "").trim() || !String(after ?? "").trim())
    throw new VisualError("Compare needs before and after images.");
  if (direction !== "horizontal" && direction !== "vertical")
    throw new VisualError("Compare.direction must be horizontal or vertical.");
  const vertical = direction === "vertical";
  const root = render(
    jsx("figure", {
      "data-visual": "compare",
      class: part.class,
      step: part.step,
      animate: part.animate,
      style: {
        position: "relative",
        margin: "0",
        width: "100%",
        aspectRatio: "16 / 9",
        overflow: "hidden",
      },
      children: [
        jsx("img", {
          src: before,
          alt: beforeLabel ?? "",
          style: { width: "100%", height: "100%", objectFit: "contain" },
        }),
        jsx("img", {
          src: after,
          alt: afterLabel ?? "",
          "data-compare-after": "",
          style: {
            position: "absolute",
            inset: "0",
            width: "100%",
            height: "100%",
            objectFit: "contain",
          },
        }),
        beforeLabel !== undefined &&
          jsx("span", {
            style: { position: "absolute", top: "16px", left: "16px" },
            children: beforeLabel,
          }),
        afterLabel !== undefined &&
          jsx("span", {
            style: { position: "absolute", right: "16px", bottom: "16px" },
            children: afterLabel,
          }),
        jsx("div", {
          "data-compare-divider": "",
          "aria-hidden": "true",
          style: vertical
            ? {
                position: "absolute",
                left: "0",
                width: "100%",
                height: "3px",
                background: "currentColor",
                pointerEvents: "none",
              }
            : {
                position: "absolute",
                top: "0",
                height: "100%",
                width: "3px",
                background: "currentColor",
                pointerEvents: "none",
              },
        }),
        jsx("input", {
          type: "range",
          min: 0,
          max: 1,
          value: initial,
          "aria-label": `${String(beforeLabel ?? "Before")} / ${String(afterLabel ?? "After")}`,
          "aria-orientation": direction,
          style: {
            position: "absolute",
            inset: "0",
            margin: "0",
            width: "100%",
            height: "100%",
            opacity: "0",
            cursor: vertical ? "ns-resize" : "ew-resize",
            ...(vertical ? { writingMode: "vertical-lr" } : {}),
          },
        }),
      ],
    }),
  ).firstElementChild as HTMLElement;
  const control = root.querySelector("input") as HTMLInputElement;
  control.step = "0.01"; // JSX step is the reveal directive, not the native range interval.
  const afterImage = root.querySelector<HTMLElement>("[data-compare-after]") as HTMLElement;
  const divider = root.querySelector<HTMLElement>("[data-compare-divider]") as HTMLElement;
  const update = () => {
    if (isStillCopy(root)) return;
    const percent = control.valueAsNumber * 100;
    afterImage.style.clipPath = vertical ? `inset(${percent}% 0 0 0)` : `inset(0 0 0 ${percent}%)`;
    divider.style.setProperty(vertical ? "top" : "left", `${percent}%`);
    control.setAttribute("value", control.value); // Static copies retain the current comparison.
  };
  update();
  control.addEventListener("input", update);
  for (const event of ["click", "pointerdown", "pointerup", "touchstart", "touchend", "keydown"]) {
    control.addEventListener(event, (e) => e.stopPropagation());
  }
  return root;
}
