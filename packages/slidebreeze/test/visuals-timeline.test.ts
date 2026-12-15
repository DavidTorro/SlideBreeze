import { expect, it } from "vitest";
import { jsx } from "../src/runtime/jsx-runtime.ts";
import { render } from "../src/runtime/render.ts";
import { applySteps, collectSteps } from "../src/runtime/steps.ts";
import { Timeline } from "../src/runtime/visuals/timeline.ts";

const events = [
  { date: "2025", title: "Start" },
  { date: "2026", title: "Launch", description: "Public", icon: "★", color: "red" },
];
it("derives reveal steps from event DOM and animates each connector with its event", () => {
  const root = document.createElement("div");
  root.append(render(jsx(Timeline, { events, revealSteps: true, direction: "vertical" })));
  const items = [...root.querySelectorAll("li")];
  expect(items.map((x) => x.getAttribute("data-step"))).toEqual([null, "1"]);
  const steps = collectSteps(root);
  expect(steps.levels).toEqual([1]);
  applySteps(steps, 0);
  expect(items[1]?.style.visibility).toBe("hidden");
  applySteps(steps, 1);
  expect(items[1]?.style.visibility).toBe("");
  expect(root.querySelector("[data-timeline-connector]")?.getAttribute("data-animate")).toBe(
    "grow",
  );
  expect(root.textContent).toContain("LaunchPublic");
});
it("reveals all events together with stagger unless steps are requested", () => {
  const root = render(jsx(Timeline, { events }));
  expect(root.querySelectorAll("[data-step]")).toHaveLength(0);
  expect(root.querySelector("ol")?.getAttribute("data-stagger")).toBe("100");
  expect(root.querySelectorAll("li[data-animate]")).toHaveLength(2);
  expect(() => Timeline({ events: [], direction: "horizontal" })).toThrow();
  expect(() => Timeline({ events, direction: "diagonal" as never })).toThrow();
});
