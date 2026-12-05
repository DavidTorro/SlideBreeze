// Public API used inside slides. Everything here ships in the final HTML.
export type { Child, Component, JSX, VNode } from "./runtime/jsx-runtime.ts";
export { Fragment } from "./runtime/jsx-runtime.ts";
export type { RichText } from "./runtime/rich-text.ts";
export {
  defineSlide,
  type SlideDefinition,
  type SlideProps,
  type SlideText,
} from "./runtime/slide.ts";
