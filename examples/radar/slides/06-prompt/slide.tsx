import { defineSlide } from "slidebreeze";
import { ArrowRight } from "slidebreeze/icons";
import { Folio } from "../../components/folio.tsx";
import type { Text } from "./text.yaml";

// Prompt and output side by side: a dark template panel, the local model as the hinge, and a paper
// email draft revealed on step 1 with its bullets on step 2.
export default defineSlide<Text>(({ text }) => (
  <section class="relative h-full bg-bg px-[112px] pt-[96px] text-text">
    <p animate="fade" class="kicker text-accent">
      {text.kicker}
    </p>
    <h1 animate="fade-up" class="display mt-[28px] text-[80px]">
      {text.title}
    </h1>
    <div class="mt-[64px] grid grid-cols-[700px_196px_1fr] items-stretch">
      <div animate="fade-right" class="h-[600px] bg-night px-[48px] py-[40px] text-bg">
        <p class="kicker text-glow">{text.promptTitle}</p>
        <ol class="mt-[30px] flex flex-col gap-[18px] font-mono text-[24px] leading-[1.4]">
          {text.prompt.map((line, i) => (
            <li class={i >= text.prompt.length - 2 ? "text-glow" : ""}>{line}</li>
          ))}
        </ol>
      </div>
      <div
        step={1}
        animate="fade-right"
        class="flex flex-col items-center justify-center gap-[16px]"
      >
        <ArrowRight class="size-[64px] text-accent" />
        <p class="text-center text-[20px] font-bold tracking-[0.14em] text-accent uppercase">
          {text.via}
        </p>
      </div>
      <article
        step={1}
        animate="fade-left"
        class="relative h-[600px] border-2 border-line bg-paper px-[48px] py-[40px]"
      >
        <div class="flex items-baseline justify-between">
          <p class="kicker">{text.outputTitle}</p>
          <p
            data-illustrative=""
            class="bg-accent px-[12px] py-[4px] font-mono text-[17px] text-paper"
          >
            {text.illustrative}
          </p>
        </div>
        <p class="mt-[30px] border-b border-line pb-[22px] text-[30px] leading-[1.25]">
          <span class="mr-[16px] font-mono text-[20px] text-muted uppercase">
            {text.subjectLabel}
          </span>
          <strong>{text.subject}</strong>
        </p>
        <ul step={2} animate="fade-up" stagger={140} class="mt-[26px] flex flex-col gap-[20px]">
          {text.bullets.map((bullet) => (
            <li class="border-l-4 border-accent pl-[22px] text-[27px] leading-[1.35]">{bullet}</li>
          ))}
        </ul>
        <p step={2} class="absolute bottom-[36px] left-[48px] text-[20px] text-muted">
          {text.footer}
        </p>
      </article>
    </div>
    <Folio left={text.folio.left} right={text.folio.right} />
  </section>
));
