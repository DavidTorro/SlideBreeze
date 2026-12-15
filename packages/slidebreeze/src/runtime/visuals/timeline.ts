import { type Child, jsx, type VNode } from "../jsx-runtime.ts";
import type { Label, PartProps } from "./components.ts";
import { VisualError } from "./geometry.ts";

export interface TimelineEvent extends PartProps {
  readonly date: Label;
  readonly title: Label;
  readonly description?: Label;
  readonly icon?: Child;
  readonly color?: string;
}
export interface TimelineProps extends PartProps {
  readonly events: readonly TimelineEvent[];
  readonly direction?: "horizontal" | "vertical";
  readonly activeColor?: string;
  /** First event is visible on entrance; later events get step={index}. */
  readonly revealSteps?: boolean;
  readonly stagger?: number;
}

/** An ordinary ordered list: navigation owns every reveal and connector animation. */
export function Timeline(input: TimelineProps): VNode {
  const { events: raw } = input;
  const {
    direction = "horizontal",
    activeColor = "var(--color-brand)",
    revealSteps,
    stagger = 100,
    ...part
  } = { ...input };
  if (!raw.length) throw new VisualError("Timeline needs at least one event.");
  if (direction !== "horizontal" && direction !== "vertical")
    throw new VisualError("Timeline.direction must be horizontal or vertical.");
  const events = raw.map((event) => {
    const date = event.date;
    const title = event.title;
    if (!String(date ?? "").trim() || !String(title ?? "").trim())
      throw new VisualError("Timeline events need a date and title.");
    return { ...event, date, title };
  });
  const vertical = direction === "vertical";
  return jsx("div", {
    class: part.class,
    step: part.step,
    animate: part.animate,
    "data-visual": "timeline",
    children: [
      // The runtime's visibility marker survives backwards navigation and static clones.
      jsx("style", {
        children:
          '[data-visual="timeline"] li:not([style*="visibility: hidden"]):has(~ li:not([style*="visibility: hidden"])) { color: var(--color-muted, #888) !important; }',
      }),
      jsx("ol", {
        stagger: revealSteps ? undefined : stagger,
        style: {
          display: "flex",
          flexDirection: vertical ? "column" : "row",
          margin: "0",
          padding: "0",
          listStyle: "none",
          gap: "48px",
        },
        children: events.map((event, index) =>
          jsx("li", {
            class: event.class,
            step: event.step ?? (revealSteps && index > 0 ? index : undefined),
            animate: event.animate ?? "fade",
            style: { position: "relative", flex: "1", color: event.color ?? activeColor },
            children: [
              index > 0 &&
                jsx("span", {
                  "data-timeline-connector": "",
                  "aria-hidden": "true",
                  animate: vertical ? "grow" : "grow-x",
                  style: vertical
                    ? {
                        position: "absolute",
                        left: "0",
                        top: "-48px",
                        width: "3px",
                        height: "48px",
                        background: "currentColor",
                        transformOrigin: "50% 0%",
                      }
                    : {
                        position: "absolute",
                        left: "-48px",
                        top: "12px",
                        width: "48px",
                        height: "3px",
                        background: "currentColor",
                        transformOrigin: "0% 50%",
                      },
                }),
              event.icon !== undefined &&
                jsx("span", { "aria-hidden": "true", children: event.icon }),
              jsx("time", { children: event.date }),
              jsx("h3", { children: event.title }),
              event.description !== undefined && jsx("p", { children: event.description }),
            ],
          }),
        ),
      }),
    ],
  });
}
