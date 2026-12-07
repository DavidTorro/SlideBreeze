import { defineSlide } from "slidebreeze";
import type { Text } from "./text.yaml";

// Chart frame, in SVG units: ranks on a doubling axis, adapter size as a share of the full update.
const LEFT = 110;
const RIGHT = 980;
const TOP = 40;
const BOTTOM = 420;
const Y_MAX = 3.5;

export default defineSlide<Text>(({ text }) => {
  const { d, k } = text.sizes as { d: number; k: number };
  const ranks = text.chart.ranks as readonly number[];
  const ticks = text.chart.yTicks as readonly number[];
  const highlight = text.chart.highlight as number;
  const share = (r: number): number => ((r * (d + k)) / (d * k)) * 100;
  const xOf = (index: number): number =>
    LEFT + 40 + (index * (RIGHT - LEFT - 80)) / (ranks.length - 1);
  const yOf = (value: number): number => BOTTOM - (value / Y_MAX) * (BOTTOM - TOP);
  const points = ranks.map((r, index) => ({ r, x: xOf(index), y: yOf(share(r)), value: share(r) }));
  const path = points.map((p, index) => `${index === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
  const marked = points.find((p) => p.r === highlight);
  const last = points.at(-1);
  return (
    <section class="lab-slide on-navy bg-navy text-cloud">
      <p class="kicker text-haze">{text.kicker}</p>
      <p class="chip mt-[32px]">{text.chip}</p>
      <h1 class="display mt-[20px] text-[72px]">{text.title}</h1>
      <div class="mt-[28px] grid min-h-0 flex-1 grid-cols-[1040px_600px] gap-[56px]">
        <figure class="flex flex-col">
          <svg viewBox="0 0 1040 500" class="h-[500px] w-[1040px]" aria-hidden="true">
            <g stroke="#334159" stroke-width="2" stroke-dasharray="4 10">
              {ticks.map((tick) => (
                <path d={`M${LEFT} ${yOf(tick)} H${RIGHT}`} />
              ))}
            </g>
            <path
              d={`M${LEFT} ${TOP} V${BOTTOM} H${RIGHT}`}
              fill="none"
              stroke="#71819C"
              stroke-width="2"
            />
            <g fill="#B4C6EC" font-size="24" class="tabular-nums">
              {ticks.map((tick) => (
                <text x={LEFT - 16} y={yOf(tick) + 8} text-anchor="end">
                  {tick}
                  {text.chart.percent}
                </text>
              ))}
              {points.map((p) => (
                <text x={p.x} y={BOTTOM + 40} text-anchor="middle">
                  {p.r}
                </text>
              ))}
              <text x={RIGHT} y={BOTTOM + 70} text-anchor="end">
                {text.chart.xTitle}
              </text>
              <text x={LEFT} y={TOP - 6} dx="12">
                {text.chart.yTitle}
              </text>
            </g>
            <path step={1} animate="draw" d={path} fill="none" stroke="#87A9FF" stroke-width="6" />
            <g step={1} animate="pop" stagger={70} fill="#87A9FF" stroke="#111B30" stroke-width="6">
              {points.map((p) => (
                <circle cx={p.x} cy={p.y} r="13" data-rank={p.r} data-share={p.value} />
              ))}
            </g>
            {marked && last ? (
              <g step={2} animate="fade" font-size="28" font-weight="700" class="tabular-nums">
                <path
                  d={`M${marked.x} ${marked.y - 22} V${yOf(1.5)}`}
                  stroke="#A7E9CA"
                  stroke-width="3"
                  stroke-dasharray="6 8"
                />
                <text x={marked.x} y={yOf(1.5) - 16} text-anchor="middle" fill="#A7E9CA">
                  {text.chart.rankPrefix}
                  {marked.r}
                  {text.chart.separator}
                  {marked.value.toFixed(2)}
                  {text.chart.percent}
                </text>
                <text x={last.x - 24} y={last.y + 8} text-anchor="end" fill="#F1F5FF">
                  {last.value.toFixed(2)}
                  {text.chart.percent}
                </text>
              </g>
            ) : null}
          </svg>
          <figcaption class="mt-[12px] text-[22px] leading-[1.4] text-haze">
            {text.chart.caption}
          </figcaption>
          {/* A wrapper, not the table, is visually hidden: a table never shrinks to 1 px. */}
          <div class="sr-only">
            <table>
              <caption>{text.chart.tableCaption}</caption>
              <thead>
                <tr>
                  <th scope="col">{text.chart.xTitle}</th>
                  <th scope="col">{text.chart.yTitle}</th>
                </tr>
              </thead>
              <tbody>
                {points.map((p) => (
                  <tr>
                    <th scope="row">{p.r}</th>
                    <td>
                      {p.value.toFixed(2)}
                      {text.chart.percent}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </figure>
        <div class="flex flex-col">
          <p class="lede text-haze">{text.lede}</p>
          <dl step={3} animate="fade-left" stagger={120} class="mt-[32px] flex flex-col gap-[28px]">
            {text.sides.map((side) => (
              <div class="border-t border-rule pt-[20px]">
                <dt class="text-[34px] font-bold text-mint">{side.name}</dt>
                <dd class="mt-[8px] text-[27px] leading-[1.4] text-haze">{side.detail}</dd>
              </div>
            ))}
          </dl>
          <p step={3} animate="fade-up" class="mt-auto text-[30px] leading-[1.35] font-semibold">
            {text.verdict}
          </p>
        </div>
      </div>
      <footer class="folio text-haze">
        <span>{text.folio.deck}</span>
        <span>{text.folio.page}</span>
      </footer>
    </section>
  );
});
