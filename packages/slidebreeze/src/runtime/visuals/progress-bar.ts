import { jsx, type VNode } from "../jsx-runtime.ts";
import type { Label, PartProps } from "./components.ts";
import { checkNumber, VisualError } from "./geometry.ts";

export interface ProgressBarProps extends PartProps {
  readonly value: number;
  readonly label: Label;
  readonly sublabel?: Label;
  readonly color?: string;
  readonly duration?: number;
  readonly showValue?: boolean;
}

/** Managed grow-x/count effects inherit the parent's stagger, including reduced motion. */
export function ProgressBar(input: ProgressBarProps): VNode {
  const { value, label } = input;
  const {
    sublabel,
    color = "var(--color-brand)",
    duration = 1200,
    showValue,
    ...part
  } = { ...input };
  checkNumber(value, "ProgressBar.value", 0);
  checkNumber(duration, "ProgressBar.duration", 0);
  if (value > 100) throw new VisualError("ProgressBar.value must be from 0 to 100.");
  if (!String(label ?? "").trim()) throw new VisualError("ProgressBar needs a label.");
  return jsx("div", {
    class: part.class,
    step: part.step,
    animate: part.animate ?? "fade",
    "data-visual": "progress-bar",
    role: "progressbar",
    "aria-label": label,
    "aria-valuemin": 0,
    "aria-valuemax": 100,
    "aria-valuenow": value,
    children: [
      jsx("div", { children: label }),
      sublabel !== undefined && jsx("div", { children: sublabel }),
      jsx("div", {
        style: { background: "var(--color-muted, #8883)", height: "20px", overflow: "hidden" },
        children: jsx("div", {
          "data-progress-fill": "",
          animate: "grow-x",
          "data-animate-duration": duration,
          style: {
            width: `${value}%`,
            height: "100%",
            background: color,
            transformOrigin: "0% 50%",
          },
        }),
      }),
      showValue && jsx("span", { animate: "count", "aria-hidden": "true", children: `${value}%` }),
    ],
  });
}
