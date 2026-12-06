import { type IntrinsicProps, jsx, type VNode } from "./jsx-runtime.ts";

/** A Lucide icon drawing: the SVG elements inside its 24×24 view box. */
export type IconNode = readonly (readonly [tag: string, attributes: Record<string, unknown>])[];

/** Props of an icon: any SVG attribute, plus `class`, `step`, `animate`… like any element. */
export type IconProps = Omit<IntrinsicProps, "children">;

/** An icon component of `slidebreeze/icons`: `<ArrowRight class="size-12 text-accent" />`. */
export type Icon = (props: IconProps) => VNode;

/**
 * Draws an icon as an inline `<svg>` (spec §17). The stroke is `currentColor`, so it takes the text
 * color, and it is as big as the text (1em) unless a class sizes it. It is decorative and hidden
 * from screen readers by default; with `aria-label` it becomes an image with that name (spec §18).
 */
export function icon(node: IconNode, props: IconProps): VNode {
  const { children: _children, ...attributes } = props as IntrinsicProps;
  const label = attributes["aria-label"];
  return jsx("svg", {
    xmlns: "http://www.w3.org/2000/svg",
    width: "1em",
    height: "1em",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 2,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    ...(label ? { role: "img" } : { "aria-hidden": "true" }),
    ...attributes,
    children: node.map(([tag, nodeAttributes]) => jsx(tag, { ...nodeAttributes })),
  });
}
