import { defineSlide } from "slidebreeze";
import { Hourglass, LayoutTemplate, Unplug } from "slidebreeze/icons";
import type { Text } from "./text.yaml";

const ICONS = [LayoutTemplate, Hourglass, Unplug];

// Asymmetric split: a wide statement on the left, the pains revealed one per step on a narrow panel.
export default defineSlide<Text>(({ text }) => (
  <section class="grid h-full grid-cols-[1.35fr_1fr] bg-bg text-text">
    <div class="flex flex-col py-16 pr-16 pl-20">
      <p animate="fade" class="eyebrow">
        {text.eyebrow}
      </p>
      <h1 animate="fade-right" class="display mt-8 text-6xl">
        {text.title}
      </h1>
      <p animate="fade-right" class="mt-10 max-w-[780px] text-xl leading-snug text-muted">
        {text.lead}
      </p>
      <p
        step={3}
        animate="fade-up"
        class="mt-auto max-w-[720px] font-heading text-3xl text-balance text-warm"
      >
        {text.verdict}
      </p>
    </div>
    <ul class="flex flex-col justify-center gap-14 bg-surface px-16">
      {text.pains.map((pain, i) => {
        const Icon = ICONS[i] ?? LayoutTemplate;
        return (
          <li step={i + 1} animate="fade-left" class="flex gap-7">
            <span class="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-bg">
              <Icon class="size-7 text-warm" />
            </span>
            <div>
              <h2 class="text-lg font-semibold leading-tight text-balance">{pain.title}</h2>
              <p class="mt-2 text-base leading-snug text-pretty text-muted">{pain.body}</p>
            </div>
          </li>
        );
      })}
    </ul>
  </section>
));
