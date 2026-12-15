import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type Animations, finalState, startAnimations } from "../src/runtime/animations.ts";
import { createDeck } from "../src/runtime/deck.ts";
import type { Child } from "../src/runtime/jsx-runtime.ts";
import { createNavigator } from "../src/runtime/navigator.ts";
import { render } from "../src/runtime/render.ts";
import { RichText } from "../src/runtime/rich-text.ts";
import { defineSlide } from "../src/runtime/slide.ts";
import { CodePanel } from "../src/runtime/visuals/code-panel.ts";
import { type FakeAnimations, installFakeAnimations } from "./fake-animations.ts";

let fake: FakeAnimations;
const active: Animations[] = [];
beforeEach(() => {
  fake = installFakeAnimations();
});
afterEach(() => {
  for (const animations of active.splice(0)) animations.destroy();
  fake.restore();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function enter(child: Child) {
  const canvas = document.createElement("div");
  document.body.append(canvas);
  const deck = createDeck(
    canvas,
    ["a", "b"].map((id, i) => ({
      id,
      dir: id,
      module: { default: defineSlide(() => (i ? child : "start")) },
      text: { file: "text.yaml", data: {} },
    })),
    { lang: "en" },
  );
  const navigator = createNavigator(deck);
  const animations = startAnimations(deck, navigator);
  active.push(animations);
  const slide = deck.slides[1] as HTMLElement;
  const original = slide.innerHTML;
  navigator.next();
  return { slide, navigator, animations, original };
}

it("updates pop without changing the existing fade defaults", () => {
  enter(
    <section>
      <p animate="pop">Pop</p>
      <p animate="fade">Fade</p>
    </section>,
  );
  expect(fake.inSlides()[0]?.keyframes[0]).toMatchObject({ transform: "scale(0.85)", opacity: 0 });
  expect(fake.inSlides()[0]?.options).toMatchObject({
    duration: 600,
    easing: "cubic-bezier(.3, 1.6, .5, 1)",
  });
  expect(fake.inSlides()[1]?.options).toMatchObject({ duration: 500, delay: 0 });
});

it("adds optional millisecond timing to every preset, retaining stagger", () => {
  enter(
    <section stagger={80}>
      <p animate="fade-up" animate-delay={25} animate-duration={750}>
        A
      </p>
      <p animate="count" animate-delay={25} animate-duration={750}>
        123
      </p>
      <div animate="grow" animate-duration={750} />
      <svg aria-hidden="true" animate="draw" animate-duration={750}>
        <path pathLength={10} />
      </svg>
    </section>,
  );
  expect(fake.inSlides().map((c) => [c.options.delay, c.options.duration])).toEqual([
    [25, 750],
    [105, 750],
    [160, 750],
    [240, 750],
  ]);
});

it.each(["animate-delay", "animate-duration", "animate-speed"])(
  "rejects invalid %s without rendering partial DOM",
  (name) => {
    for (const value of [-1, Number.NaN, Number.POSITIVE_INFINITY, "20"]) {
      expect(() => render(<p {...{ [name]: value }}>Text</p>)).toThrow(`${name}`);
    }
  },
);

it("splits words only in live DOM, preserving rich markup and original nodes on finish", () => {
  const { slide, animations, original } = enter(
    <h1 animate="split-words" animate-delay={20} animate-duration={300}>
      {new RichText("Hello **rich world**")}
    </h1>,
  );
  expect(original).not.toContain('class="w"');
  expect(slide.querySelector("strong")?.textContent).toBe("rich world");
  expect(slide.querySelectorAll(".w")).toHaveLength(3);
  expect(fake.inSlides().map((c) => c.options.delay)).toEqual([20, 75, 130]);
  expect(fake.inSlides()[0]?.keyframes[0]?.transform).toBe("translateY(1.1em)");
  expect(fake.inSlides().every((c) => c.options.duration === 300)).toBe(true);
  animations.finish();
  expect(slide.innerHTML).toBe(original);
  expect(finalState(slide).innerHTML).toBe(original);
  animations.destroy();
});

it("supports configurable word stagger without handing the heading to rich-text children", () => {
  enter(
    <h2 animate="split-words" stagger={90}>
      One <em>two three</em>
    </h2>,
  );
  expect(fake.inSlides().map((c) => c.options.delay)).toEqual([0, 90, 180]);
});

it("types Unicode characters with a managed cursor and restores rich text on navigation", async () => {
  const { slide, navigator, original } = enter(
    <p animate="typewriter" animate-speed={40} animate-delay={25}>
      A<strong>😀B</strong>
    </p>,
  );
  const clock = fake.inSlides().find((c) => c.element.localName === "p");
  expect(clock?.options).toMatchObject({ delay: 25, duration: 1320, easing: "linear" });
  const live = slide.querySelector("[data-typewriter-live]");
  expect(live?.textContent).toBe("");
  if (clock) clock.progress = 80 / 1320;
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await new Promise((resolve) => requestAnimationFrame(resolve));
  expect(live?.textContent).toBe("A😀");
  expect(slide.querySelector("[data-typewriter-cursor]")).not.toBeNull();
  navigator.previous();
  expect(slide.innerHTML).toBe(original);
});

it("uses typewriter defaults and removes the cursor on natural finish or cancellation", () => {
  const { slide, animations, original } = enter(<p animate="typewriter">Hi</p>);
  expect(fake.inSlides().find((c) => c.element.localName === "p")?.options).toMatchObject({
    delay: 900,
    duration: 1276,
  });
  fake.endAll();
  expect(slide.innerHTML).toBe(original);
  animations.destroy();
});

it.each([
  ["zoom-in", "scale(1.06)", "scale(1)"],
  ["zoom-out", "scale(1)", "scale(1.06)"],
  ["pan-left", "translateX(3%)", "translateX(0)"],
  ["pan-right", "translateX(-3%)", "translateX(0)"],
] as const)("plays ken-burns %s through managed motion", (direction, from, to) => {
  enter(<img alt="Landscape" animate="ken-burns" animate-direction={direction} />);
  expect(fake.inSlides()[0]?.keyframes).toEqual([{ transform: from }, { transform: to }]);
  expect(fake.inSlides()[0]?.options).toMatchObject({
    duration: 2200,
    delay: 200,
    easing: "ease-out",
  });
});

it("reveals CodePanel lines and scales a temporary highlight layer, restoring all DOM", () => {
  const { slide, animations, original } = enter(
    <CodePanel
      label="Prompt"
      lines={["first", "second"]}
      activeLines={[2]}
      animate="code-reveal"
    />,
  );
  const lines = fake.inSlides().filter((c) => c.element.hasAttribute("data-slidebreeze-code-line"));
  expect(lines.map((c) => c.options.delay)).toEqual([400, 470]);
  expect(lines[0]?.keyframes[0]).toMatchObject({ opacity: 0, transform: "translateX(-16px)" });
  const wipe = fake.inSlides().find((c) => c.element.hasAttribute("data-code-wipe"));
  expect(wipe?.keyframes).toEqual([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }]);
  expect(wipe?.options.duration).toBe(700);
  animations.destroy();
  expect(slide.innerHTML).toBe(original);
});

it("replaces new effects with 200ms fades and keeps stagger, without temporary DOM", () => {
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
  const { slide, original } = enter(
    <section stagger={70}>
      <h1 animate="split-words">Two words</h1>
      <p animate="typewriter">Text</p>
      <img alt="Landscape" animate="ken-burns" />
      <div animate="code-reveal">Code</div>
    </section>,
  );
  expect(slide.innerHTML).toBe(original);
  expect(fake.inSlides().map((c) => [c.keyframes, c.options.duration, c.options.delay])).toEqual(
    [0, 70, 140, 210].map((delay) => [[{ offset: 0, opacity: 0 }], 200, delay]),
  );
});

it("inherits timing when stagger hands a preset to children, with child overrides", () => {
  enter(
    <ul animate="fade-up" animate-delay={20} animate-duration={700} stagger={80}>
      <li>A</li>
      <li animate-duration={900}>B</li>
    </ul>,
  );
  expect(fake.inSlides().map((c) => [c.options.delay, c.options.duration])).toEqual([
    [20, 700],
    [100, 900],
  ]);
});

it("uses the same word index across an inline emphasis boundary", () => {
  enter(<h3 animate="split-words">{new RichText("A **bold**word next")}</h3>);
  expect(fake.inSlides().map((c) => c.options.delay)).toEqual([0, 55, 55, 110]);
});

it("cleans up on refresh and backward navigation and replays cleanly on a forward return", () => {
  const { slide, navigator, animations, original } = enter(
    <section>
      <h1 animate="split-words">Two words</h1>
      <p animate="typewriter">Text</p>
      <CodePanel label="Code" lines={["line"]} activeLines={[1]} animate="code-reveal" />
    </section>,
  );
  animations.refresh(1);
  expect(slide.innerHTML).toBe(original);
  const before = fake.inSlides().length;
  navigator.previous();
  expect(fake.inSlides()).toHaveLength(before);
  navigator.next();
  expect(slide.querySelectorAll(".w")).toHaveLength(2);
  animations.finish();
  expect(slide.innerHTML).toBe(original);
  expect(animations.motion.running).toBe(0);
});

it("honors explicit zero delays and duration overrides for the new presets", () => {
  enter(
    <section>
      <p animate="typewriter" animate-delay={0} animate-duration={80} animate-speed={999}>
        Hi
      </p>
      <img alt="Landscape" animate="ken-burns" animate-delay={0} animate-duration={100} />
      <CodePanel
        label="Code"
        lines={["one", "two"]}
        activeLines={[1]}
        animate="code-reveal"
        animate-delay={0}
        animate-duration={300}
      />
    </section>,
  );
  expect(fake.inSlides().find((c) => c.element.localName === "p")?.options).toMatchObject({
    delay: 0,
    duration: 1280,
  });
  expect(fake.inSlides().find((c) => c.element.localName === "img")?.options).toMatchObject({
    delay: 0,
    duration: 100,
  });
  expect(
    fake
      .inSlides()
      .filter((c) => c.element.hasAttribute("data-slidebreeze-code-line"))
      .map((c) => [c.options.delay, c.options.duration]),
  ).toEqual([
    [0, 300],
    [70, 300],
  ]);
  expect(
    fake.inSlides().find((c) => c.element.hasAttribute("data-code-wipe"))?.options.duration,
  ).toBe(300);
  for (const call of fake.inSlides())
    for (const frame of call.keyframes) {
      expect(
        Object.keys(frame).every((key) =>
          ["opacity", "transform", "filter", "offset"].includes(key),
        ),
      ).toBe(true);
    }
});

it("reduces explicit duration to 200ms while retaining explicit delay and outer stagger", () => {
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
  enter(
    <section stagger={50}>
      <p animate="fade">First</p>
      <p animate="typewriter" animate-delay={20} animate-duration={800}>
        Second
      </p>
    </section>,
  );
  expect(fake.inSlides().map((c) => [c.options.delay, c.options.duration])).toEqual([
    [0, 200],
    [70, 200],
  ]);
});

it("handles empty words and instantaneous writing without losing original content", () => {
  const { slide, animations, original } = enter(
    <section>
      {/* biome-ignore lint/a11y/useHeadingContent: intentional whitespace-only animation boundary fixture. */}
      <h1 animate="split-words"> </h1>
      <p animate="typewriter" animate-speed={0}>
        Complete
      </p>
    </section>,
  );
  expect(slide.querySelector("[data-typewriter-live]")?.textContent).toBe("Complete");
  expect(slide.querySelectorAll(".w")).toHaveLength(0);
  animations.finish();
  expect(slide.innerHTML).toBe(original);
});

it("validates direction and leaves an existing DOM tree unchanged on rejected timing", () => {
  expect(() => render(<img alt="Landscape" animate-direction={"invalid" as "zoom-in"} />)).toThrow(
    "animate-direction",
  );
  document.body.textContent = "untouched";
  expect(() => render(<p animate-duration={-1}>Text</p>)).toThrow("animate-duration");
  expect(document.body.innerHTML).toBe("untouched");
});

it("restores temporary DOM without Web Animations support", () => {
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    writable: true,
    value: undefined,
  });
  const { slide, original } = enter(
    <section>
      <h1 animate="split-words">Two words</h1>
      <p animate="typewriter">Text</p>
    </section>,
  );
  expect(slide.innerHTML).toBe(original);
});
