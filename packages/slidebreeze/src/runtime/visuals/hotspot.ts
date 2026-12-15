import { type Child, jsx } from "../jsx-runtime.ts";
import { render } from "../render.ts";
import type { Label, PartProps } from "./components.ts";
import { checkNumber, VisualError } from "./geometry.ts";
import { isStillCopy } from "./scene.ts";

export interface HotspotProps extends PartProps {
  readonly x: number;
  readonly y: number;
  readonly label: Label;
  readonly body?: Label;
  readonly image?: string;
  readonly icon?: Child;
}

/** Canvas-positioned annotation. No document listeners, timers or unowned animations. */
export function Hotspot(input: HotspotProps): HTMLElement {
  const { x, y, label } = input;
  const { body, image, icon, ...part } = { ...input };
  checkNumber(x, "Hotspot.x", 0);
  checkNumber(y, "Hotspot.y", 0);
  if (x > 1920 || y > 1080) throw new VisualError("Hotspot coordinates must be within 1920×1080.");
  if (!String(label ?? "").trim()) throw new VisualError("Hotspot needs a label.");
  const root = render(
    jsx("div", {
      "data-visual": "hotspot",
      class: part.class,
      step: part.step,
      animate: part.animate ?? "fade",
      style: { position: "absolute", left: `${x}px`, top: `${y}px`, zIndex: "1" },
      children: [
        jsx("button", {
          type: "button",
          "aria-label": label,
          "aria-expanded": "false",
          style: {
            width: "48px",
            height: "48px",
            borderRadius: "50%",
            background: "var(--color-brand, currentColor)",
            transform: "translate(-50%, -50%)",
          },
          children:
            icon ??
            jsx("span", {
              "aria-hidden": "true",
              animate: { from: { scale: 0.75, opacity: 0.4 }, duration: 1200 },
              style: {
                display: "block",
                width: "12px",
                height: "12px",
                margin: "auto",
                borderRadius: "50%",
                background: "currentColor",
              },
            }),
        }),
        jsx("div", {
          role: "tooltip",
          hidden: true,
          style: {
            position: "absolute",
            width: "360px",
            maxHeight: "1048px",
            overflow: "auto",
            boxSizing: "border-box",
            padding: "24px",
            background: "var(--color-bg, white)",
            color: "var(--color-text, black)",
            border: "1px solid currentColor",
          },
          children: [
            jsx("strong", { children: label }),
            body !== undefined && jsx("p", { children: body }),
            image !== undefined && jsx("img", { src: image, alt: "", style: { width: "100%" } }),
          ],
        }),
      ],
    }),
  ).firstElementChild as HTMLElement;
  const button = root.querySelector("button") as HTMLButtonElement;
  const tip = root.querySelector<HTMLElement>("[role=tooltip]") as HTMLElement;
  const show = (visible: boolean) => {
    if (isStillCopy(root)) return;
    tip.hidden = !visible;
    button.setAttribute("aria-expanded", String(visible));
    if (!visible) return;
    const height = Math.min(tip.scrollHeight || 240, 1048);
    const left = Math.max(16, Math.min(x + 24, 1920 - 360 - 16));
    const top = Math.max(16, Math.min(y + 24, 1080 - height - 16));
    tip.style.left = `${left - x}px`;
    tip.style.top = `${top - y}px`;
  };
  let pinned = false;
  button.addEventListener("pointerenter", () => show(true));
  button.addEventListener("pointerleave", () => {
    if (!pinned && root.ownerDocument.activeElement !== button) show(false);
  });
  button.addEventListener("focus", () => show(true));
  button.addEventListener("blur", () => {
    if (!pinned) show(false);
  });
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    pinned = !pinned;
    show(pinned);
  });
  button.addEventListener("keydown", (event) => {
    if (["Escape", " ", "Enter"].includes(event.key)) event.stopPropagation();
    if (event.key === "Escape") {
      pinned = false;
      show(false);
    }
  });
  return root;
}
