import { defineSlide } from "slidebreeze";
import { Wind } from "slidebreeze/icons";
import type { Text } from "./text.yaml";

// Editorial cover: a soft glow on the right, the title on the left, entering one piece after another.
export default defineSlide<Text>(({ text }) => (
  <section class="relative h-full overflow-hidden bg-bg text-text">
    <img
      animate="blur"
      src={text.photo}
      alt=""
      class="absolute inset-y-0 right-0 h-full w-[1300px] object-cover"
    />
    <div class="absolute inset-0 bg-linear-to-r from-bg from-30% via-bg/70 via-55% to-bg/0" />
    <div stagger={120} class="relative flex h-full flex-col px-20 py-16">
      <p animate="fade-down" class="eyebrow flex items-center gap-4">
        <Wind class="size-9" />
        {text.kicker}
      </p>
      <h1 animate="fade-up" class="display mt-auto max-w-[1240px] text-8xl">
        {text.title}
      </h1>
      <p animate="fade-up" class="mt-8 max-w-[1100px] text-2xl leading-snug text-muted">
        {text.subtitle}
      </p>
      <ul
        animate="fade-up"
        stagger={80}
        class="mt-auto flex gap-16 border-t border-text/15 pt-8 text-lg"
      >
        {text.points.map((point) => (
          <li class="flex items-center gap-4">
            <span class="size-3 rounded-full bg-accent" />
            {point}
          </li>
        ))}
      </ul>
    </div>
  </section>
));
