import { defineSlide } from "slidebreeze";
import { Folio } from "../../components/folio.tsx";
import type { Text } from "./text.yaml";

// Closing handoff: a full-height magenta block with the call to the demo, and a checklist of what
// to watch on the cream side, revealed on step 1.
export default defineSlide<Text>(({ text }) => (
  <section class="grid h-full grid-cols-[860px_1fr] bg-bg text-text">
    <div class="flex flex-col justify-between bg-accent px-[112px] pt-[96px] pb-[120px] text-paper">
      <p animate="fade" class="kicker">
        {text.kicker}
      </p>
      <h1
        animate={{ from: { opacity: 0, scale: 0.94, blur: 6 }, duration: 800 }}
        class="font-heading text-[128px] leading-[0.98] font-bold tracking-[-0.05em] [&_em]:not-italic"
      >
        {text.title}
      </h1>
    </div>
    <div class="relative px-[112px] pt-[96px]">
      <p animate="fade" class="kicker text-accent">
        {text.watchTitle}
      </p>
      <ol step={1} animate="fade-left" stagger={140} class="mt-[56px] flex flex-col">
        {text.watch.map((item, i) => (
          <li class="flex items-baseline gap-[28px] border-t border-line py-[26px]">
            <span class="font-mono text-[22px] text-accent">{String(i + 1).padStart(2, "0")}</span>
            <span class="text-[36px] leading-[1.2] font-bold tracking-[-0.02em]">{item}</span>
          </li>
        ))}
      </ol>
      <p animate="fade" class="mt-[40px] w-[760px] text-[24px] leading-[1.45] text-muted">
        {text.closing}
      </p>
      <div class="absolute inset-0">
        <Folio left={text.folio.left} right={text.folio.right} />
      </div>
    </div>
  </section>
));
