import { defineSlide } from "slidebreeze";
import { Wind } from "slidebreeze/icons";
import type { Text } from "./text.yaml";

// Centered closing: the glow of the cover comes back, and the title settles in slowly and softly
// with a custom animation. The zoom transition into this slide is set in presentation.json.
export default defineSlide<Text>(({ text }) => (
  <section class="relative flex h-full flex-col items-center justify-center bg-bg text-center text-text">
    <div animate="zoom" class="glow absolute inset-0" />
    <div class="relative flex flex-col items-center">
      <p animate="fade-down" class="eyebrow">
        {text.eyebrow}
      </p>
      <h1
        animate={{
          from: { opacity: 0, y: 40, scale: 0.94, blur: 12 },
          duration: 1200,
          delay: 150,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        class="display mt-8 max-w-[1400px] text-7xl text-balance"
      >
        {text.title}
      </h1>
      <p animate={{ from: { opacity: 0, y: 24 }, delay: 700 }} class="mt-8 text-xl text-muted">
        {text.subtitle}
      </p>
      <ul animate="pop" stagger={100} class="mt-12 flex gap-5">
        {text.chips.map((chip) => (
          <li class="chip rounded-full px-7 py-2 text-sm">{chip}</li>
        ))}
      </ul>
    </div>
    <p animate="fade" class="absolute bottom-14 flex items-center gap-3 text-sm text-muted">
      <Wind class="size-6 text-accent" />
      {text.site}
    </p>
  </section>
));
