import { defineSlide } from "slidebreeze";
import { Sparkles } from "slidebreeze/icons";
import type { Text } from "./text.yaml";

// Cover: the kicker and the title enter on their own; "next" reveals the subtitle (step 1), then
// the points one after another (step 2). Every word comes from text.yaml.
export default defineSlide<Text>(({ text }) => (
  <section class="flex h-full flex-col justify-center bg-bg px-32 text-text">
    <p
      animate="fade-down"
      class="flex items-center gap-4 text-sm font-semibold tracking-[0.18em] text-accent uppercase"
    >
      <Sparkles class="size-8" />
      {text.kicker}
    </p>
    <h1 animate="fade-up" class="mt-8 font-heading text-8xl leading-none font-semibold">
      {text.title}
    </h1>
    <p step={1} animate="fade-up" class="mt-12 max-w-[1300px] text-2xl leading-snug text-muted">
      {text.subtitle}
    </p>
    <ul step={2} animate="fade-up" stagger={120} class="mt-16 flex gap-5">
      {text.points.map((point) => (
        <li class="rounded-full bg-surface px-7 py-3 text-base whitespace-nowrap">{point}</li>
      ))}
    </ul>
  </section>
));
