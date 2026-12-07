import { defineSlide } from "slidebreeze";
import { Folio } from "../../components/folio.tsx";
import type { Text } from "./text.yaml";

// Dark slide: the statement on the left; on the right a dashed boundary with the three local steps
// (step 1) and, outside it, what never enters the prompt (step 2).
export default defineSlide<Text>(({ text }) => (
  <section class="on-night relative grid h-full grid-cols-[640px_1fr] gap-[96px] bg-night px-[112px] pt-[96px] text-bg">
    <div>
      <p animate="fade" class="kicker text-glow">
        {text.kicker}
      </p>
      <h1 animate="fade-up" class="display mt-[48px] text-[96px]">
        {text.title}
      </h1>
      <p animate="fade-up" class="mt-[44px] text-[32px] leading-[1.45] text-bg/75">
        {text.lede}
      </p>
    </div>
    <div class="mt-[40px]">
      <div class="relative border-2 border-dashed border-glow px-[44px] pt-[84px] pb-[44px]">
        <p class="absolute top-[28px] left-[44px] kicker text-glow">{text.boundary}</p>
        <ol step={1} animate="fade-left" stagger={160} class="grid grid-cols-3 gap-[40px]">
          {text.steps.map((item, i) => (
            <li
              class={
                i === 1
                  ? "h-[250px] bg-accent px-[26px] py-[24px] text-paper"
                  : "h-[250px] border-2 border-bg/30 px-[26px] py-[24px]"
              }
            >
              <span class="block font-mono text-[18px]">{String(i + 1).padStart(2, "0")}</span>
              <span class="mt-[14px] block text-[32px] leading-[1.1] font-bold">{item.label}</span>
              <span class="mt-[12px] block text-[22px] leading-[1.3]">{item.detail}</span>
            </li>
          ))}
        </ol>
      </div>
      <div step={2} animate="fade-up" class="mt-[48px]">
        <p class="kicker text-bg/75">{text.outsideTitle}</p>
        <ul class="mt-[22px] grid grid-cols-3 gap-[40px]">
          {text.outside.map((item) => (
            <li class="border-t-2 border-dashed border-bg/40 pt-[16px] text-[28px] text-bg/75 line-through decoration-glow decoration-[3px]">
              {item}
            </li>
          ))}
        </ul>
      </div>
      <p class="mt-[56px] w-[880px] text-[22px] leading-[1.45] text-bg/70">{text.network}</p>
    </div>
    <div class="text-bg/70">
      <Folio left={text.folio.left} right={text.folio.right} />
    </div>
  </section>
));
