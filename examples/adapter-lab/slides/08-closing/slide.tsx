import { defineSlide } from "slidebreeze";
import type { Text } from "./text.yaml";

// Closing: the three ideas of the deck as a numbered recap, on the mist page of the opening.
export default defineSlide<Text>(({ text }) => (
  <section class="lab-slide bg-bg text-text">
    <p class="kicker text-muted">{text.kicker}</p>
    <div class="mt-[40px] grid min-h-0 flex-1 grid-cols-[860px_780px] gap-[56px]">
      <div class="flex flex-col justify-center">
        <h1 animate="fade-up" class="display text-[104px]">
          {text.title}
        </h1>
        <p animate="fade-up" class="lede mt-[40px] max-w-[760px] text-muted">
          {text.lede}
        </p>
      </div>
      <ol animate="fade-left" stagger={140} class="flex flex-col justify-center gap-[40px]">
        {text.takeaways.map((takeaway, index) => (
          <li class="grid grid-cols-[96px_1fr] items-baseline border-t-2 border-line pt-[24px]">
            <span
              aria-hidden="true"
              class="text-[56px] leading-none font-bold text-accent tabular-nums"
            >
              {index + 1}
            </span>
            <span>
              <strong class="block text-[36px] leading-[1.2]">{takeaway.title}</strong>
              <span class="mt-[8px] block text-[27px] leading-[1.4] text-muted">
                {takeaway.detail}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
    <p class="absolute right-[112px] bottom-[108px] left-[112px] text-[22px] text-muted">
      {text.honesty}
    </p>
    <footer class="folio text-muted">
      <span>{text.folio.deck}</span>
      <span>{text.folio.page}</span>
    </footer>
  </section>
));
