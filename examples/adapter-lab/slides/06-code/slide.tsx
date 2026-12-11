import { defineSlide } from "slidebreeze";
import type { Text } from "./text.yaml";

// A semantic code block: <pre><code>, one line per YAML entry, with line numbers that screen
// readers skip. Each step lights the lines its annotation talks about.
const LINE = 40;
const PAD = 24;

export default defineSlide<Text>(({ text }) => {
  const lines = text.code.lines;
  const remarks = text.remarks;
  return (
    <section class="lab-slide on-navy bg-navy text-cloud">
      <p class="kicker text-haze">{text.kicker}</p>
      <p class="chip mt-[32px]">{text.chip}</p>
      <h1 class="display mt-[20px] text-[72px]">{text.title}</h1>
      <div class="mt-[32px] grid min-h-0 flex-1 grid-cols-[1080px_560px] gap-[56px]">
        <div class="flex flex-col">
          <figure>
            <div class="relative rounded-[12px] border-l-[6px] border-sky bg-panel">
              {remarks.map((remark, index) => (
                <div
                  step={index + 1}
                  animate="fade"
                  aria-hidden="true"
                  class="absolute right-0 left-0 bg-sky/20"
                  style={{
                    top: `${PAD + (remark.from - 1) * LINE}px`,
                    height: `${(remark.to - remark.from + 1) * LINE}px`,
                  }}
                />
              ))}
              <pre class="relative m-0 py-[24px] pr-[32px] font-body text-[24px] leading-[40px] tabular-nums">
                <code class="font-body">
                  {lines.map((line, index) => (
                    <span class="block min-h-[40px] whitespace-pre">
                      <span
                        aria-hidden="true"
                        class="inline-block w-[64px] pr-[20px] text-right text-haze select-none"
                      >
                        {index + 1}
                      </span>
                      {line}
                    </span>
                  ))}
                </code>
              </pre>
            </div>
            <figcaption class="mt-[12px] text-[22px] text-haze">{text.code.caption}</figcaption>
          </figure>
        </div>
        <ol class="flex flex-col gap-[32px]">
          {remarks.map((remark, index) => (
            <li step={index + 1} animate="fade-left" class="border-t border-rule pt-[20px]">
              <p
                class="text-[22px] tracking-[2px] text-sky uppercase tabular-nums"
                data-remark-lines=""
              >
                {remark.to === remark.from ? text.lineOne : text.lineLabel} {remark.from}
                {remark.to === remark.from ? null : text.lineRange}
                {remark.to === remark.from ? null : remark.to}
              </p>
              <p class="mt-[8px] text-[32px] font-bold">{remark.title}</p>
              <p class="mt-[8px] text-[26px] leading-[1.4] text-haze">{remark.body}</p>
            </li>
          ))}
        </ol>
      </div>
      <footer class="folio text-haze">
        <span>{text.folio.deck}</span>
        <span>{text.folio.page}</span>
      </footer>
    </section>
  );
});
