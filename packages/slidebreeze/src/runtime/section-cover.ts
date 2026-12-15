import type { DeckSlide } from "./deck.ts";
import { jsx } from "./jsx-runtime.ts";
import { defineSlide } from "./slide.ts";

/** Generated covers are normal zero-step slides: hashes, thumbnails and print need no exceptions. */
export function sectionCover(title: string, id: string): DeckSlide {
  return {
    id,
    cover: true,
    dir: "",
    text: { file: "presentation.json", data: { title } },
    module: {
      default: defineSlide<{ title: string }>(({ text }) =>
        jsx("section", {
          style:
            "width:100%;height:100%;box-sizing:border-box;padding:144px;display:flex;align-items:center;background:var(--color-bg);color:var(--color-text);font-family:var(--font-heading,var(--font-body))",
          children: jsx("h1", { children: text.title }),
        }),
      ),
    },
  };
}
