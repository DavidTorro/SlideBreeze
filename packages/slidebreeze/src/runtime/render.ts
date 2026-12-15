import { checkCustomAnimation } from "./custom.ts";
import { type Child, isVNode, type VNode } from "./jsx-runtime.ts";
import { isStepNumber } from "./navigation.ts";
import { AnimateError, checkPresetName } from "./presets.ts";
import { isRichText, type RichNode, type TextOrigin } from "./rich-text.ts";

const HTML_NS = "http://www.w3.org/1999/xhtml";
const SVG_NS = "http://www.w3.org/2000/svg";
const MATHML_NS = "http://www.w3.org/1998/Math/MathML";

/** Thrown for a `step` value that is not a whole number above 0 (spec §10.1). */
export class StepError extends Error {
  constructor(value: unknown, tag: string) {
    const written = typeof value === "string" ? JSON.stringify(value) : `{${String(value)}}`;
    super(`\`step=${written}\` on <${tag}> must be a whole number above 0, like step={1}.`);
    this.name = "StepError";
  }
}

/** Slide attributes kept as `data-*`: the runtime reads them back (steps and animations). */
const DATA_PROPS = new Set([
  "step",
  "animate",
  "stagger",
  "animate-delay",
  "animate-duration",
  "animate-speed",
  "animate-direction",
]);

/** Turns a JSX tree into DOM nodes inside a fragment. */
export function render(child: Child, doc: Document = document): DocumentFragment {
  const fragment = doc.createDocumentFragment();
  append(fragment, child, HTML_NS, doc);
  return fragment;
}

/** Replaces the content of `container` with the rendered tree. */
export function mount(child: Child, container: Element): void {
  container.replaceChildren(render(child, container.ownerDocument));
}

function append(parent: Node, child: Child, ns: string, doc: Document): void {
  if (child === null || child === undefined || typeof child === "boolean") return;
  if (Array.isArray(child)) {
    for (const item of child as readonly Child[]) append(parent, item, ns, doc);
  } else if (isVNode(child)) {
    appendVNode(parent, child, ns, doc);
  } else if (isRichText(child)) {
    if (child.origin && parent.nodeType === 1) markText(parent as Element, child.origin);
    appendRich(parent, child.nodes, ns, doc);
  } else if (typeof child === "object") {
    parent.appendChild(child as Node);
  } else {
    parent.appendChild(doc.createTextNode(String(child)));
  }
}

function appendVNode(parent: Node, vnode: VNode, ns: string, doc: Document): void {
  const { type, props } = vnode;
  if (typeof type === "function") {
    append(parent, type(props), ns, doc);
    return;
  }

  const elementNs = type === "svg" ? SVG_NS : type === "math" ? MATHML_NS : ns;
  const element = doc.createElementNS(elementNs, type);
  for (const [name, value] of Object.entries(props)) setProp(element, name, value);

  const childNs = type === "foreignObject" ? HTML_NS : elementNs;
  append(element, props.children as Child, childNs, doc);
  parent.appendChild(element);
}

function setProp(element: Element, name: string, value: unknown): void {
  if (name === "children" || name === "key") return;
  if (name === "className") {
    throw new Error(`Use \`class\` instead of \`className\` on <${element.localName}>.`);
  }
  if (value === null || value === undefined || value === false) return;
  if (name === "step" && !isStepNumber(value)) throw new StepError(value, element.localName);
  if (name === "animate") {
    if (typeof value === "object" && !isRichText(value)) {
      // A custom animation travels in the DOM as JSON, so copies of the slide keep it.
      const custom = checkCustomAnimation(value, element.localName);
      element.setAttribute("data-animate", JSON.stringify(custom));
      return;
    }
    checkPresetName(String(value), element.localName);
  }
  if (name === "stagger" && !(typeof value === "number" && Number.isFinite(value) && value >= 0)) {
    throw new AnimateError(
      `\`stagger={${String(value)}}\` on <${element.localName}> must be a delay in ms of 0 or more, like stagger={80}.`,
    );
  }

  if (
    ["animate-delay", "animate-duration", "animate-speed"].includes(name) &&
    !(typeof value === "number" && Number.isFinite(value) && value >= 0)
  ) {
    throw new AnimateError(
      `\`${name}\` on <${element.localName}> must be a finite number of ms of 0 or more.`,
    );
  }
  if (
    name === "animate-direction" &&
    !["zoom-in", "zoom-out", "pan-left", "pan-right"].includes(String(value))
  ) {
    throw new AnimateError(
      `\`animate-direction\` on <${element.localName}> must be zoom-in, zoom-out, pan-left or pan-right.`,
    );
  }

  if (name.startsWith("on") && typeof value === "function") {
    element.addEventListener(name.slice(2).toLowerCase(), value as EventListener);
    return;
  }
  if (name === "style" && typeof value === "object" && !isRichText(value)) {
    const style = (element as HTMLElement | SVGElement).style;
    for (const [property, styleValue] of Object.entries(value as Record<string, unknown>)) {
      style.setProperty(toKebabCase(property), String(styleValue));
    }
    return;
  }

  if (isRichText(value) && value.origin) markText(element, value.origin);
  const attribute = DATA_PROPS.has(name) ? `data-${name}` : name;
  // RichText becomes plain text here: attributes never contain markup.
  element.setAttribute(attribute, value === true ? "" : String(value));
}

/**
 * Marks an element that shows a YAML value with its file and key (`dev` only, spec §14.2), so
 * `check` can name them for each problem. Several keys are separated by spaces.
 */
function markText(element: Element, origin: TextOrigin): void {
  element.setAttribute("data-slidebreeze-file", origin.file);
  const keys = element.getAttribute("data-slidebreeze-key")?.split(" ") ?? [];
  if (!keys.includes(origin.key)) keys.push(origin.key);
  element.setAttribute("data-slidebreeze-key", keys.join(" "));
}

function toKebabCase(property: string): string {
  return property.startsWith("--")
    ? property
    : property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function appendRich(parent: Node, nodes: readonly RichNode[], ns: string, doc: Document): void {
  for (const node of nodes) {
    if (typeof node === "string") {
      parent.appendChild(doc.createTextNode(node));
      continue;
    }
    let element: Element;
    if (ns === SVG_NS) {
      // <strong>/<em> do not exist in SVG text; a styled <tspan> does the same job.
      element = doc.createElementNS(SVG_NS, "tspan");
      element.setAttribute(
        node.tag === "strong" ? "font-weight" : "font-style",
        node.tag === "strong" ? "bold" : "italic",
      );
    } else {
      element = doc.createElementNS(ns, node.tag);
    }
    appendRich(element, node.children, ns, doc);
    parent.appendChild(element);
  }
}
