import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bindKeyboard, type KeyAction, toggleFullscreen } from "../src/runtime/keyboard.ts";

let actions: KeyAction[];
let unbind: () => void;

beforeEach(() => {
  actions = [];
  unbind = bindKeyboard(window, (action) => {
    actions.push(action);
    return true;
  });
});

afterEach(() => {
  unbind();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const press = (key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};

describe("bindKeyboard", () => {
  it.each([
    ["ArrowRight", "next"],
    ["PageDown", "next"],
    ["ArrowLeft", "previous"],
    ["PageUp", "previous"],
    ["f", "fullscreen"],
    ["F", "fullscreen"],
    ["h", "overview"],
    ["H", "overview"],
    ["Escape", "close"],
    ["ArrowUp", "up"],
    ["ArrowDown", "down"],
    ["Enter", "enter"],
    [" ", "enter"],
    ["t", "theme"],
    ["T", "theme"],
  ] as const)("maps %s to %s", (key, action) => {
    press(key);
    expect(actions).toEqual([action]);
  });

  it("stops the browser's own handling of a key it uses", () => {
    expect(press("PageDown").defaultPrevented).toBe(true);
  });

  it("leaves a key alone when its action does nothing", () => {
    unbind();
    unbind = bindKeyboard(window, () => false);
    expect(press("Enter").defaultPrevented).toBe(false);
  });

  it.each(["Home", "End", "a", "Tab"])("ignores %j", (key) => {
    expect(press(key).defaultPrevented).toBe(false);
    expect(actions).toEqual([]);
  });

  it.each([{ ctrlKey: true }, { metaKey: true }, { altKey: true }])(
    "leaves the browser shortcuts alone (%o)",
    (modifier) => {
      press("ArrowRight", modifier);
      press("f", modifier);
      expect(actions).toEqual([]);
    },
  );

  it.each([
    "<input>",
    "<textarea></textarea>",
    "<select><option>a</option></select>",
    '<div contenteditable="true"><b>x</b></div>',
  ])("does not navigate while typing in %s", (html) => {
    document.body.innerHTML = html;
    const field = document.body.querySelector("b") ?? (document.body.firstElementChild as Element);
    press("ArrowRight", {}, field);
    expect(actions).toEqual([]);
  });

  it("ignores a key that something on the slide already handled", () => {
    const event = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
      cancelable: true,
    });
    event.preventDefault();
    document.body.dispatchEvent(event);
    expect(actions).toEqual([]);
  });

  it("stops listening after unbind", () => {
    unbind();
    press("ArrowRight");
    expect(actions).toEqual([]);
  });
});

describe("toggleFullscreen", () => {
  it("asks for fullscreen, then leaves it", () => {
    const request = vi.fn(() => Promise.resolve());
    const exit = vi.fn(() => Promise.resolve());
    const doc = {
      fullscreenElement: null as Element | null,
      documentElement: { requestFullscreen: request },
      exitFullscreen: exit,
    };
    toggleFullscreen(doc as unknown as Document);
    expect(request).toHaveBeenCalledOnce();
    doc.fullscreenElement = {} as Element;
    toggleFullscreen(doc as unknown as Document);
    expect(exit).toHaveBeenCalledOnce();
  });

  it("does nothing when the browser refuses or has no fullscreen", async () => {
    const refused = Promise.reject(new Error("not allowed"));
    const doc = {
      fullscreenElement: null,
      documentElement: { requestFullscreen: () => refused },
    };
    expect(() => toggleFullscreen(doc as unknown as Document)).not.toThrow();
    await expect(refused).rejects.toThrow();
    const none = { fullscreenElement: null, documentElement: {} };
    expect(() => toggleFullscreen(none as unknown as Document)).not.toThrow();
  });
});
