/**
 * SlideBreeze JSX runtime. TypeScript compiles `<h1 class="x">Hi</h1>` into `jsx("h1", {...})`
 * because slides set `jsxImportSource: "slidebreeze"`.
 *
 * JSX only builds a light tree of `VNode`s; `render()` turns it into real DOM from the top down.
 * Building top-down lets every element know whether it lives inside `<svg>`, so SVG children are
 * created in the SVG namespace. There is no React, no virtual-DOM diffing and no re-rendering.
 */

import type { CustomAnimation } from "./custom.ts";
import type { PresetName } from "./presets.ts";
import type { RichText } from "./rich-text.ts";

const VNODE = Symbol.for("slidebreeze.vnode");

// biome-ignore lint/suspicious/noExplicitAny: components accept any props shape.
export type Component<P = any> = (props: P) => Child;

export interface VNode {
  readonly [VNODE]: true;
  readonly type: string | Component;
  readonly props: Readonly<Record<string, unknown>>;
}

/** Anything that can appear as a child in JSX. */
export type Child =
  | VNode
  | RichText
  | Node
  | string
  | number
  | bigint
  | boolean
  | null
  | undefined
  | readonly Child[];

export function isVNode(value: unknown): value is VNode {
  return typeof value === "object" && value !== null && VNODE in value;
}

export function jsx(
  type: string | Component,
  props: Record<string, unknown>,
  _key?: unknown,
): VNode {
  return { [VNODE]: true, type, props };
}

export { jsx as jsxs };

/** `<>...</>`: renders its children with no wrapper element. */
export function Fragment(props: { children?: Child }): Child {
  return props.children;
}

type EventProps = {
  [K in keyof GlobalEventHandlersEventMap as `on${Capitalize<K>}`]?: (
    event: GlobalEventHandlersEventMap[K],
  ) => void;
};

/** Attributes accepted by every element. Any other attribute is passed through to the DOM. */
export interface IntrinsicProps extends EventProps {
  class?: string | RichText;
  /** SlideBreeze uses `class`, as in HTML. */
  className?: never;
  style?: string | Record<string, string | number>;
  /** Step that reveals this element: a whole number above 0 (spec §10.1). */
  step?: number;
  /**
   * How the element appears (spec §11.1): a preset such as `"fade-up"`, or a custom animation like
   * `{{ from: { opacity: 0, rotate: -8, scale: 1.2 }, duration: 800 }}`. `step` says when.
   */
  animate?: PresetName | CustomAnimation;
  /** Optional preset timing, in milliseconds. Delay is added to stagger. */
  "animate-delay"?: number;
  "animate-duration"?: number;
  /** Typewriter milliseconds per Unicode character (38 by default). */
  "animate-speed"?: number;
  "animate-direction"?: "zoom-in" | "zoom-out" | "pan-left" | "pan-right";
  /** Delay in ms between direct children that appear together (spec §11.1). */
  stagger?: number;
  children?: Child;
  [attribute: string]: unknown;
}

export declare namespace JSX {
  type Element = VNode;
  type ElementType = string | Component;
  interface ElementChildrenAttribute {
    // biome-ignore lint/complexity/noBannedTypes: TypeScript requires this exact shape.
    children: {};
  }
  interface IntrinsicAttributes {
    key?: string | number;
  }
  interface IntrinsicElements {
    [tag: string]: IntrinsicProps;
  }
}
