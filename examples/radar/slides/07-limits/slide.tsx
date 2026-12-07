import { defineSlide } from "slidebreeze";
import { Folio } from "../../components/folio.tsx";
import type { Text } from "./text.yaml";

// Editorial list: a narrow statement column, then four numbered limits in a 2×2 grid, one per step.
export default defineSlide<Text>(({ text }) => (
  <section class="relative grid h-full grid-cols-[600px_1fr] gap-[112px] bg-bg px-[112px] pt-[96px] text-text">
    <div>
      <p animate="fade" class="kicker text-accent">
        {text.kicker}
      </p>
      <h1 animate="fade-up" class="display mt-[48px] text-[92px]">
        {text.title}
      </h1>
      <p animate="fade-up" class="mt-[44px] text-[30px] leading-[1.45] text-muted">
        {text.lede}
      </p>
    </div>
    <ol class="mt-[120px] grid grid-cols-2 gap-x-[72px] gap-y-[64px]">
      {text.limits.map((limit, i) => (
        <li step={i + 1} animate="fade-up" class="border-t-2 border-text pt-[24px]">
          <span class="block text-[72px] leading-none font-bold tracking-[-0.04em] text-accent">
            {String(i + 1).padStart(2, "0")}
          </span>
          <h2 class="mt-[20px] text-[38px] leading-[1.1] font-bold tracking-[-0.02em]">
            {limit.title}
          </h2>
          <p class="mt-[14px] text-[25px] leading-[1.4] text-muted">{limit.body}</p>
        </li>
      ))}
    </ol>
    <Folio left={text.folio.left} right={text.folio.right} />
  </section>
));
