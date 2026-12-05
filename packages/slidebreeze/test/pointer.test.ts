import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bindPointer, type PointerAction } from "../src/runtime/pointer.ts";

let actions: PointerAction[];
let blocked: boolean;
let unbind: () => void;

beforeEach(() => {
  actions = [];
  blocked = false;
  document.body.innerHTML = "<main><p>Some text on the slide</p></main>";
  unbind = bindPointer(
    window,
    (action) => actions.push(action),
    () => blocked,
  );
});

afterEach(() => {
  unbind();
  window.getSelection()?.removeAllRanges();
  document.body.replaceChildren();
});

const half = () => window.innerWidth / 2;

const click = (
  x: number,
  target: Element = document.body.querySelector("p") as Element,
  init = {},
) =>
  target.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, ...init }),
  );

/** A touch event with one finger at (x, y); built by hand because test DOMs lack `Touch`. */
const touch = (type: string, x: number, y: number, target: Element = document.body) => {
  const event = new Event(type, { bubbles: true, cancelable: true });
  const point = [{ clientX: x, clientY: y }];
  Object.defineProperty(event, "touches", { value: type === "touchend" ? [] : point });
  Object.defineProperty(event, "changedTouches", { value: point });
  target.dispatchEvent(event);
};

const swipe = (dx: number, dy: number, target?: Element) => {
  touch("touchstart", 300, 300, target);
  touch("touchend", 300 + dx, 300 + dy, target);
};

describe("clicks", () => {
  it("goes forward on the right half of the window and back on the left half", () => {
    click(half() + 10);
    click(half() - 10);
    expect(actions).toEqual(["next", "previous"]);
  });

  it.each([
    '<a href="#x">link</a>',
    "<button>button</button>",
    "<video></video>",
    "<audio controls></audio>",
    "<input>",
    "<select><option>a</option></select>",
    "<textarea></textarea>",
    "<label>label</label>",
    "<details><summary>more</summary></details>",
    '<div contenteditable="true"><b>editable</b></div>',
    '<a href="#x"><span><b>inside a link</b></span></a>',
  ])("does not navigate on a click in %s", (html) => {
    document.body.innerHTML = html;
    const target = document.body.querySelector("b, summary") ?? document.body.firstElementChild;
    click(half() + 10, target as Element);
    expect(actions).toEqual([]);
  });

  it("does not navigate on the click that ends a text selection", () => {
    const text = document.body.querySelector("p")?.firstChild as Text;
    const range = document.createRange();
    range.setStart(text, 0);
    range.setEnd(text, 4);
    window.getSelection()?.addRange(range);
    click(half() + 10);
    expect(actions).toEqual([]);
  });

  it("ignores other buttons, modified clicks, handled clicks and clicks while blocked", () => {
    click(half() + 10, undefined, { button: 1 });
    click(half() + 10, undefined, { ctrlKey: true });
    click(half() + 10, undefined, { metaKey: true });
    const handled = new MouseEvent("click", { bubbles: true, cancelable: true, clientX: 900 });
    handled.preventDefault();
    document.body.dispatchEvent(handled);
    blocked = true;
    click(half() + 10);
    expect(actions).toEqual([]);
  });
});

describe("swipes", () => {
  it("goes forward when swiping left and back when swiping right", () => {
    swipe(-80, 10);
    swipe(80, -10);
    expect(actions).toEqual(["next", "previous"]);
  });

  it("needs at least 50 px, mostly horizontal", () => {
    swipe(-49, 0);
    swipe(-60, 70);
    swipe(0, -200);
    expect(actions).toEqual([]);
    swipe(-50, 0);
    expect(actions).toEqual(["next"]);
  });

  it("ignores swipes that start on an interactive element or while blocked", () => {
    document.body.innerHTML = "<video></video>";
    swipe(-100, 0, document.body.querySelector("video") as Element);
    blocked = true;
    swipe(-100, 0);
    expect(actions).toEqual([]);
  });

  it("ignores gestures with more than one finger", () => {
    const start = new Event("touchstart", { bubbles: true });
    const points = [
      { clientX: 300, clientY: 300 },
      { clientX: 400, clientY: 300 },
    ];
    Object.defineProperty(start, "touches", { value: points });
    Object.defineProperty(start, "changedTouches", { value: points });
    document.body.dispatchEvent(start);
    touch("touchend", 100, 300);
    expect(actions).toEqual([]);
  });

  it("stops listening after unbind", () => {
    unbind();
    click(half() + 10);
    swipe(-100, 0);
    expect(actions).toEqual([]);
  });
});
