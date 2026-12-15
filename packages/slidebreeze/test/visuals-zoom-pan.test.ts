import { expect, it } from "vitest";
import { render } from "../src/runtime/render.ts";
import { ZoomPan } from "../src/runtime/visuals/zoom-pan.ts";

it("consumes inspect tuples and uses a managed transform-only zoom", () => {
  const root = render(
    ZoomPan({
      file: "data:image/png;base64,AA==",
      label: "Workflow",
      crop: [120, 80, 1600, 820],
      zoom_target: [340, 200, 480, 320],
      step: 1,
    }),
  );
  const viewport = root.querySelector<HTMLElement>("[data-visual=zoom-pan]") as HTMLElement;
  expect(viewport.style.overflow).toBe("hidden");
  expect(viewport.getAttribute("data-step")).toBe("1");
  const img = root.querySelector("img") as HTMLImageElement;
  expect(img.getAttribute("alt")).toBe("Workflow");
  const animation = JSON.parse(img.getAttribute("data-animate") as string);
  expect(animation.from).toEqual({ x: -120, y: -80, scale: 1 });
  expect(img.style.transform).toBe("translate(-686.25px, -512.5px) scale(2.5625)");
  expect(img.style.transformOrigin).toBe("0 0");
  expect(() =>
    ZoomPan({ file: "a", label: "A", crop: [0, 0, 0, 1], zoom_target: [0, 0, 1, 1] }),
  ).toThrow();
});
