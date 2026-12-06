import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startAnimations } from "../src/runtime/animations.ts";
import { COUNT_DURATION, formatCount, parseCount, separators } from "../src/runtime/count.ts";
import { createDeck } from "../src/runtime/deck.ts";
import { DURATION } from "../src/runtime/motion.ts";
import { createNavigator } from "../src/runtime/navigator.ts";
import { defineSlide } from "../src/runtime/slide.ts";
import { type FakeAnimations, installFakeAnimations } from "./fake-animations.ts";

let fake: FakeAnimations;
beforeEach(() => {
  fake = installFakeAnimations();
});
afterEach(() => {
  fake.restore();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

/** Value read from `text`, and its text half-way through the count; null when not understood. */
const half = (text: string, lang: string) => {
  const count = parseCount(text, lang);
  return count ? [count.value, formatCount(count, count.value / 2)] : null;
};

describe("reading and writing count values", () => {
  it("knows the separators of each language", () => {
    expect(separators("es")).toEqual({ group: ".", decimal: "," });
    expect(separators("en")).toEqual({ group: ",", decimal: "." });
  });

  it.each([
    ["+12.500", "es", [12500, "+6.250"]],
    ["4,8", "es", [4.8, "2,4"]],
    ["98 %", "es", [98, "49 %"]],
    ["1,234.5", "es", null],
    ["-3", "es", [-3, "-2"]],
    ["abc", "es", null],
    ["12.5", "es", null],
    ["+12.500", "en", [12.5, "+6.250"]],
    ["4,8", "en", null],
    ["98 %", "en", [98, "49 %"]],
    ["1,234.5", "en", [1234.5, "617.3"]],
    ["-3", "en", [-3, "-2"]],
    ["abc", "en", null],
    ["12.5", "en", [12.5, "6.3"]],
    ["1234", "es", [1234, "617"]],
  ])("%s in %s", (text, lang, expected) => {
    expect(half(text, lang)).toEqual(expected);
  });

  it("starts at 0 with the same prefix, suffix and decimals", () => {
    const count = parseCount("Revenue: €1.234,50 M", "es");
    expect(count && formatCount(count, 0)).toBe("Revenue: €0,00 M");
    expect(count && formatCount(count, count.value)).toBe("Revenue: €1.234,50 M");
  });

  it("accepts any usual space where the language groups with one", () => {
    expect(parseCount("12 500 €", "fr")?.value).toBe(12500);
  });
});

function enter(text: string, lang = "es") {
  const canvas = document.createElement("div");
  document.body.append(canvas);
  const file = { file: "t.yaml", data: {} };
  const deck = createDeck(
    canvas,
    [
      { id: "x", dir: "slides/x", module: { default: defineSlide(() => "start") }, text: file },
      {
        id: "y",
        dir: "slides/y",
        module: { default: defineSlide(() => <p animate="count">{text}</p>) },
        text: file,
      },
    ],
    { lang },
  );
  const navigator = createNavigator(deck);
  const animations = startAnimations(deck, navigator, { dev: true });
  const p = deck.slides[1]?.querySelector("p") as HTMLElement;
  return { navigator, animations, p };
}

describe("count on a slide", () => {
  it("gives the number digits of one width, even before it counts", () => {
    const { p } = enter("+12.500");
    expect(p.style.fontVariantNumeric).toBe("tabular-nums");
  });

  it("counts for longer than the other animations, over a copy that keeps the final width", () => {
    const { navigator, p } = enter("+12.500");
    navigator.next();
    expect(fake.inSlides()[0]?.options.duration).toBe(COUNT_DURATION);
    expect(COUNT_DURATION).toBeGreaterThan(DURATION);
    const [ghost, live] = [...(p.firstElementChild?.children ?? [])] as HTMLElement[];
    expect(ghost?.textContent).toBe("+12.500");
    expect(ghost?.style.visibility).toBe("hidden");
    expect(live?.textContent).toBe("+0");
  });

  it("shows each value from the animation's progress, and the original text when it ends", async () => {
    const { navigator, p } = enter("+12.500");
    const original = p.firstChild;
    navigator.next();
    const clock = fake.inSlides()[0];
    if (clock) clock.progress = 0.5;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(p.textContent).toContain("+6.250");
    clock?.finish();
    expect(p.innerHTML).toBe("+12.500");
    expect(p.firstChild).toBe(original);
  });

  it("jumps to the final value when someone navigates on", () => {
    const { navigator, p } = enter("4,8");
    navigator.next();
    navigator.previous();
    expect(p.innerHTML).toBe("4,8");
  });

  it("shows a value it cannot read without counting, and warns in dev", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { navigator, p } = enter("lots");
    navigator.next();
    expect(fake.inSlides()).toHaveLength(0);
    expect(p.textContent).toBe("lots");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('cannot read "lots"'));
  });
});
