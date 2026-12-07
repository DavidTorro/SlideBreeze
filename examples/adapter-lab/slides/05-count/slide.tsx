import { defineSlide } from "slidebreeze";
import type { Text } from "./text.yaml";

// Parameter arithmetic for one d × k layer, then for a hypothetical model. Every number on the
// slide is computed here from the sizes in text.yaml.
const BAR = 1040;
const FORMAT = new Intl.NumberFormat("en");
const GIB = 2 ** 30;
const MIB = 2 ** 20;

export default defineSlide<Text>(({ text }) => {
  const { d, k, r } = text.sizes as { d: number; k: number; r: number };
  const model = text.model.sizes as { layers: number; matrices: number; bytes: number };
  const full = d * k;
  const adapter = r * (d + k);
  const share = ((adapter / full) * 100).toFixed(2);
  const fewer = FORMAT.format(full / adapter);
  const matrices = model.layers * model.matrices;
  const size = (parameters: number): string => {
    const bytes = parameters * model.bytes;
    return bytes >= GIB
      ? `${FORMAT.format(bytes / GIB)} ${text.model.gib}`
      : `${FORMAT.format(bytes / MIB)} ${text.model.mib}`;
  };
  return (
    <section class="lab-slide on-navy bg-navy text-cloud">
      <p class="kicker text-haze">{text.kicker}</p>
      <div class="mt-[48px] grid min-h-0 flex-1 grid-cols-[1040px_600px] gap-[56px]">
        <div class="flex flex-col">
          <p class="chip">{text.chip}</p>
          <h1 class="display mt-[28px] text-[80px]">{text.title}</h1>
          <p class="mt-[20px] text-[28px] text-haze">{text.dimensions}</p>
          <div class="mt-[44px] flex flex-col gap-[40px]">
            <div>
              <p class="flex items-baseline justify-between text-[28px] text-haze">
                <span>{text.full}</span>
                <span animate="count" class="formula text-[56px] text-cloud" data-value="full">
                  {FORMAT.format(full)}
                </span>
              </p>
              <div
                animate="grow-x"
                class="mt-[12px] h-[36px] rounded-[6px] bg-haze"
                style={{ width: `${BAR}px` }}
              />
            </div>
            <div step={1}>
              <p class="flex items-baseline justify-between text-[28px] text-haze">
                <span>{text.adapter}</span>
                <span animate="count" class="formula text-[56px] text-mint" data-value="adapter">
                  {FORMAT.format(adapter)}
                </span>
              </p>
              <div class="mt-[12px] flex h-[36px] items-center gap-[16px]">
                <div
                  animate="grow-x"
                  class="h-[36px] rounded-[3px] bg-mint"
                  style={{ width: `${Math.max(4, (BAR * adapter) / full)}px` }}
                />
                <span class="text-[24px] text-haze">{text.sliver}</span>
              </div>
            </div>
          </div>
          <p step={2} animate="fade-up" class="mt-auto text-[36px] leading-[1.3]">
            <strong class="formula text-[72px] text-mint" data-value="share">
              {share}
              {text.share.percent}
            </strong>{" "}
            {text.share.middle}{" "}
            <strong data-value="fewer">
              {fewer}
              {text.share.times}
            </strong>{" "}
            {text.share.end}
          </p>
        </div>
        <div step={3} animate="fade-left" class="flex flex-col border-l border-rule pl-[48px]">
          <table class="w-full border-collapse text-left text-[26px]">
            <caption class="mb-[24px] text-left text-[26px] leading-[1.4] text-haze">
              {text.model.caption}
            </caption>
            <thead>
              <tr class="border-b border-rule text-[22px] tracking-[2px] text-haze uppercase">
                <th scope="col" class="pb-[12px] font-semibold">
                  {text.model.headers.what}
                </th>
                <th scope="col" class="pb-[12px] text-right font-semibold">
                  {text.model.headers.parameters}
                </th>
                <th scope="col" class="pb-[12px] text-right font-semibold">
                  {text.model.headers.size}
                </th>
              </tr>
            </thead>
            <tbody class="tabular-nums">
              <tr class="border-b border-rule">
                <th scope="row" class="py-[20px] font-semibold">
                  {text.model.rows.full}
                </th>
                <td class="py-[20px] text-right">{FORMAT.format(matrices * full)}</td>
                <td class="py-[20px] pl-[32px] text-right" data-value="full-size">
                  {size(matrices * full)}
                </td>
              </tr>
              <tr>
                <th scope="row" class="py-[20px] font-semibold text-mint">
                  {text.model.rows.adapter}
                </th>
                <td class="py-[20px] text-right text-mint">{FORMAT.format(matrices * adapter)}</td>
                <td class="py-[20px] pl-[32px] text-right text-mint" data-value="adapter-size">
                  {size(matrices * adapter)}
                </td>
              </tr>
            </tbody>
          </table>
          <p class="mt-auto text-[24px] leading-[1.4] text-haze">{text.model.honesty}</p>
        </div>
      </div>
      <footer class="folio text-haze">
        <span>{text.folio.deck}</span>
        <span>{text.folio.page}</span>
      </footer>
    </section>
  );
});
