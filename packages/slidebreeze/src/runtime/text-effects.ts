/** Temporary live-DOM effects. Every clock and cleanup belongs to managed motion. */
import type { Motion, PlayOptions } from "./motion.ts";
import { readStagger } from "./plan.ts";

/** Snapshot text nodes before wrapping them, preserving authored rich-text elements. */
function textNodes(element: Element): Text[] {
  const walker = element.ownerDocument.createTreeWalker(element, 4);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
  return nodes;
}

export function playWords(motion: Motion, element: Element, options: PlayOptions): void {
  const doc = element.ownerDocument;
  const words: HTMLElement[] = [];
  const restore: (() => void)[] = [];
  let index = -1;
  let boundary = true;
  for (const text of textNodes(element)) {
    const group = doc.createElement("span");
    group.style.display = "contents";
    for (const part of text.data.split(/(\s+)/u)) {
      if (!part) continue;
      if (/^\s+$/u.test(part)) {
        group.append(part);
        boundary = true;
        continue;
      }
      if (boundary) index++;
      boundary = false;
      const mask = doc.createElement("span");
      mask.className = "w";
      mask.style.cssText = "display:inline-block;overflow:hidden;vertical-align:bottom";
      const word = doc.createElement("span");
      word.style.display = "inline-block";
      word.textContent = part;
      word.style.setProperty("--i", String(index));
      mask.append(word);
      group.append(mask);
      words.push(word);
    }
    text.replaceWith(group);
    restore.push(() => group.replaceWith(text));
  }
  if (!words.length) {
    for (const undo of restore) undo();
    return;
  }
  let remaining = words.length;
  words.forEach((word) => {
    motion.play(word, [{ transform: "translateY(1.1em)" }, { transform: "translateY(0)" }], {
      ...options,
      delay:
        (options.delay ?? 0) +
        Number(word.style.getPropertyValue("--i")) * (readStagger(element) ?? 55),
      onEnd: () => {
        if (--remaining === 0) for (const undo of restore) undo();
      },
    });
  });
}

export function playTypewriter(motion: Motion, element: Element, options: PlayOptions): void {
  const doc = element.ownerDocument;
  const original = [...element.childNodes];
  const stack = doc.createElement("span");
  stack.style.cssText = "display:inline-grid";
  const ghost = doc.createElement("span");
  ghost.style.cssText = "grid-area:1 / 1;visibility:hidden";
  ghost.append(...original);
  const live = doc.createElement("span");
  live.dataset.typewriterLive = "";
  live.style.cssText = "grid-area:1 / 1";
  live.append(...original.map((node) => node.cloneNode(true)));
  const nodes = textNodes(live).map((text) => ({ text, chars: [...text.data] }));
  const length = nodes.reduce((sum, { chars }) => sum + chars.length, 0);
  const speed = Number(element.getAttribute("data-animate-speed") ?? 38);
  const writing = options.duration ?? length * speed;
  const duration = writing + 1200;
  const cursor = doc.createElement("span");
  cursor.dataset.typewriterCursor = "";
  cursor.setAttribute("aria-hidden", "true");
  const style = doc.createElement("style");
  style.textContent = '[data-typewriter-cursor]::after{content:"▍"}';
  stack.append(ghost, live);
  element.replaceChildren(stack, style);
  let ended = false;
  let frame: number | undefined;
  const win = doc.defaultView;
  // The cursor is finite too: it blinks while typing, then stays for 1200 ms.
  motion.play(cursor, [{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }], {
    ...options,
    duration: 1000,
    iterations: duration / 1000,
    easing: "steps(1, end)",
  });
  const clock = motion.play(element, [], {
    ...options,
    duration,
    easing: "linear",
    onEnd: () => {
      ended = true;
      if (frame !== undefined) win?.cancelAnimationFrame(frame);
      element.replaceChildren(...original);
    },
  });
  if (!clock || ended) return;
  const tick = (): void => {
    if (ended) return;
    const elapsed = (clock.effect?.getComputedTiming().progress ?? 0) * duration;
    let left = writing === 0 ? length : Math.min(length, Math.floor((elapsed / writing) * length));
    for (const { text, chars } of nodes) {
      text.data = chars.slice(0, Math.max(0, left)).join("");
      left -= chars.length;
    }
    // Put the cursor after the last visible character, including inside rich text.
    const last = nodes.filter(({ text }) => text.length > 0).at(-1)?.text;
    if (last) last.after(cursor);
    else live.prepend(cursor);
    frame = win?.requestAnimationFrame(tick);
  };
  tick();
}

export function playCode(motion: Motion, element: Element, options: PlayOptions): void {
  const lines = [...element.querySelectorAll<HTMLElement>("[data-slidebreeze-code-line]")];
  lines.forEach((line, index) => {
    const delay = (options.delay ?? 0) + index * 70;
    const style = line.getAttribute("style");
    const restore = (): void => {
      if (style === null) line.removeAttribute("style");
      else line.setAttribute("style", style);
    };
    const active = line.hasAttribute("data-code-active");
    line.style.setProperty("--i", String(index));
    motion.play(line, [{ opacity: 0, transform: "translateX(-16px)" }], {
      ...options,
      delay,
      onEnd: () => {
        if (!active) restore();
      },
    });
    if (!active) return;
    const background = line.ownerDocument.defaultView?.getComputedStyle(line).backgroundColor;
    const layer = line.ownerDocument.createElement("span");
    layer.dataset.codeWipe = "";
    layer.setAttribute("aria-hidden", "true");
    // An isolated stacking context places the highlight behind code, not behind the whole panel.
    line.style.position = "relative";
    line.style.isolation = "isolate";
    line.style.backgroundColor = "transparent";
    layer.style.cssText = `position:absolute;inset:0;z-index:-1;pointer-events:none;transform-origin:left;background:${background ?? "transparent"}`;
    line.prepend(layer);
    motion.play(layer, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
      ...options,
      delay,
      duration: options.duration ?? 700,
      onEnd: () => {
        layer.remove();
        restore();
      },
    });
  });
}
