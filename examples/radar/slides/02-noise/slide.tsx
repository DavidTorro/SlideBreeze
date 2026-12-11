import { defineSlide } from "slidebreeze";
import { Folio } from "../../components/folio.tsx";
import type { Text } from "./text.yaml";

// Which sources of the wall Radar keeps: the second row's first item and the fourth row's second.
const KEPT = new Set([4, 9]);

// A dense typographic wall of sources on the right. Step 1 veils every source but the two Radar
// keeps, which get an accent rule and a tag; step 2 states the decision. Nothing is drawn twice.
export default defineSlide<Text>(({ text }) => (
  <section class="relative grid h-full grid-cols-[700px_1fr] gap-[120px] bg-bg px-[112px] pt-[96px] text-text">
    <div class="flex flex-col">
      <p animate="fade" class="kicker text-accent">
        {text.kicker}
      </p>
      <h1 animate="fade-up" class="display mt-[48px] text-[96px]">
        {text.title}
      </h1>
      <p animate="fade-up" class="mt-[44px] text-[32px] leading-[1.45] text-muted">
        {text.lede}
      </p>
      <p
        step={2}
        animate="fade-up"
        class="mt-[56px] border-l-[6px] border-accent pl-[28px] text-[34px] leading-[1.35]"
      >
        {text.verdict}
      </p>
    </div>
    <div class="mt-[110px]">
      <ul animate="fade" stagger={50} class="grid grid-cols-3 gap-x-[48px] gap-y-[64px]">
        {text.sources.map((source, i) => (
          <li class="relative border-t border-line pt-[20px]">
            <span class="flex justify-between font-mono text-[18px] text-muted">
              <span>{String(i + 1).padStart(2, "0")}</span>
              {KEPT.has(i) && (
                <span step={1} animate="fade-left" class="font-bold text-accent uppercase">
                  {text.kept}
                </span>
              )}
            </span>
            <span class="mt-[10px] block text-[34px] leading-[1.1] font-bold tracking-[-0.02em]">
              {source}
            </span>
            {KEPT.has(i) ? (
              <span
                step={1}
                animate="grow-x"
                class="absolute top-[-3px] left-0 h-[6px] w-full bg-accent"
              />
            ) : (
              <span step={1} class="absolute inset-[-6px] bg-bg/85" />
            )}
          </li>
        ))}
      </ul>
      <p
        data-illustrative=""
        class="mt-[56px] text-right font-mono text-[19px] tracking-[0.04em] text-muted"
      >
        {text.illustrative}
      </p>
    </div>
    <Folio left={text.folio.left} right={text.folio.right} />
  </section>
));
