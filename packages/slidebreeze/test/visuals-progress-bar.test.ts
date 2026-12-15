import { expect, it, vi } from "vitest";
import { playTarget } from "../src/runtime/effects.ts";
import { jsx } from "../src/runtime/jsx-runtime.ts";
import type { Motion } from "../src/runtime/motion.ts";
import { planSlide } from "../src/runtime/plan.ts";
import { render } from "../src/runtime/render.ts";
import { ProgressBar } from "../src/runtime/visuals/progress-bar.ts";

it("renders an accessible percentage, scaleX fill and existing count animation", () => {
  const root = render(
    jsx(ProgressBar, {
      value: 75,
      label: "Delivery",
      sublabel: "This quarter",
      showValue: true,
      step: 2,
    }),
  );
  const bar = root.querySelector('[role="progressbar"]') as HTMLElement;
  expect(bar.getAttribute("aria-valuenow")).toBe("75");
  expect(bar.getAttribute("aria-label")).toBe("Delivery");
  expect(bar.getAttribute("data-step")).toBe("2");
  const fill = root.querySelector<HTMLElement>("[data-progress-fill]") as HTMLElement;
  expect(fill.style.width).toBe("75%");
  expect(fill.style.transformOrigin).toBe("0% 50%");
  expect(fill.getAttribute("data-animate")).toBe("grow-x");
  expect(fill.getAttribute("data-animate-duration")).toBe("1200");
  expect(root.querySelector('[data-animate="count"]')?.textContent).toBe("75%");
  expect(root.textContent).toContain("This quarter");
});
it("keeps stagger on managed fill/count effects and replaces motion with 200ms fades", () => {
  const root = document.createElement("section");
  root.append(
    render(
      jsx("div", {
        stagger: 80,
        children: [
          jsx(ProgressBar, { value: 40, label: "A", showValue: true }),
          jsx(ProgressBar, { value: 60, label: "B", showValue: true }),
        ],
      }),
    ),
  );
  const targets = planSlide(root);
  const fills = targets.filter((t) => t.element.hasAttribute("data-progress-fill"));
  expect(fills.map((t) => t.delay)).toEqual([0, 80]);
  const play = vi.fn();
  const motion = { reduced: true, play, finish: vi.fn(), cancel: vi.fn(), running: 0 } as Motion;
  for (const target of targets) playTarget(motion, target, root, { lang: "en", warn: false });
  expect(
    play.mock.calls.every(
      ([, frames, options]) =>
        JSON.stringify(frames) === '[{"offset":0,"opacity":0}]' && options.duration === 200,
    ),
  ).toBe(true);
  expect(play.mock.calls.map(([, , options]) => options.delay)).toContain(80);
});
it("accepts endpoints and rejects invalid input before replacing existing content", () => {
  for (const value of [0, 100])
    expect(() => render(jsx(ProgressBar, { value, label: "Metric" }))).not.toThrow();
  for (const value of [-1, 101, NaN, Infinity]) {
    const root = document.createElement("div");
    root.textContent = "before";
    expect(() =>
      root.replaceChildren(render(jsx(ProgressBar, { value, label: "Metric" }))),
    ).toThrow();
    expect(root.textContent).toBe("before");
  }
  expect(() => ProgressBar({ value: 20, label: "", duration: -1 })).toThrow();
});
