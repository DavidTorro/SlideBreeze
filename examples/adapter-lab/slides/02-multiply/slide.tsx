import { defineSlide } from "slidebreeze";
import type { Text } from "./text.yaml";

// Matrix diagram on a 1000×560 SVG frame: W (3×4) · x (4×1) = y (3×1). Every product is computed
// here from the numbers in text.yaml, so the slide can never show wrong arithmetic.
const CELL = 92;
const W_X = 40;
const W_Y = 120;
const X_X = 520;
const X_Y = W_Y - CELL / 2;
const Y_X = 800;
const FORMAT = new Intl.NumberFormat("en");

export default defineSlide<Text>(({ text }) => {
  const weights = text.matrix.weights as readonly (readonly number[])[];
  const input = text.matrix.input as readonly number[];
  const output = weights.map((row) => row.reduce((sum, w, j) => sum + w * (input[j] ?? 0), 0));
  const first = weights[0] ?? [];
  const terms = first
    .map((w, j) => `${w}${text.symbols.times}${input[j]}`)
    .join(` ${text.symbols.plus} `);
  const rows = weights.length;
  const columns = first.length;
  // y has as many cells as W has rows, so it lines up with W.
  const yTop = W_Y;
  const size = text.scale.size as number;
  return (
    <section class="lab-slide bg-bg text-text">
      <p class="kicker text-muted">{text.kicker}</p>
      <div class="mt-[48px] grid min-h-0 flex-1 grid-cols-[600px_1040px] gap-[56px]">
        <div class="flex flex-col">
          <p class="chip">{text.chip}</p>
          <h1 class="display mt-[32px] text-[76px]">{text.title}</h1>
          <p class="lede mt-[32px] text-muted">{text.lede}</p>
          <p
            step={3}
            animate="fade-up"
            class="mt-auto border-l-[6px] border-accent pl-[24px] text-[30px] leading-[1.4]"
          >
            {text.scale.lead} <strong class="tabular-nums">{FORMAT.format(size * size)}</strong>{" "}
            {text.scale.tail}
          </p>
        </div>
        <figure class="flex flex-col">
          <svg viewBox="0 0 1040 560" class="h-[560px] w-[1040px]" role="img">
            <title>{text.matrix.label}</title>
            <g font-size="34" font-weight="600" text-anchor="middle" fill="#15151D">
              <text x={W_X + (columns * CELL) / 2} y={W_Y - 44} fill="#4E5563" font-size="26">
                {text.matrix.wName}
              </text>
              <text x={X_X + CELL / 2} y={X_Y - 28} fill="#4E5563" font-size="26">
                {text.matrix.xName}
              </text>
              <text x={Y_X + CELL / 2} y={W_Y - 44} fill="#4E5563" font-size="26">
                {text.matrix.yName}
              </text>
              <text x={(W_X + columns * CELL + X_X) / 2} y={W_Y + (rows * CELL) / 2 + 12}>
                {text.symbols.product}
              </text>
              <text x={(X_X + CELL + Y_X) / 2} y={W_Y + (rows * CELL) / 2 + 12}>
                {text.symbols.equals}
              </text>
            </g>
            {/* Step 1: the first row of W meets the whole input column. */}
            <g step={1} animate="fade">
              <rect
                x={W_X - 6}
                y={W_Y - 6}
                width={columns * CELL + 12}
                height={CELL + 12}
                rx="14"
                fill="#234ED1"
                fill-opacity="0.12"
                stroke="#234ED1"
                stroke-width="4"
              />
              <rect
                x={X_X - 6}
                y={X_Y - 6}
                width={CELL + 12}
                height={columns * CELL + 12}
                rx="14"
                fill="#234ED1"
                fill-opacity="0.12"
                stroke="#234ED1"
                stroke-width="4"
              />
            </g>
            <g font-size="38" text-anchor="middle" class="tabular-nums">
              {weights.map((row, i) =>
                row.map((w, j) => (
                  <g>
                    <rect
                      x={W_X + j * CELL + 4}
                      y={W_Y + i * CELL + 4}
                      width={CELL - 8}
                      height={CELL - 8}
                      rx="10"
                      fill="#E6ECF7"
                    />
                    <text
                      x={W_X + j * CELL + CELL / 2}
                      y={W_Y + i * CELL + CELL / 2 + 13}
                      fill="#15151D"
                      data-cell="w"
                    >
                      {w}
                    </text>
                  </g>
                )),
              )}
              {input.map((x, j) => (
                <g>
                  <rect
                    x={X_X + 4}
                    y={X_Y + j * CELL + 4}
                    width={CELL - 8}
                    height={CELL - 8}
                    rx="10"
                    fill="#E6ECF7"
                  />
                  <text
                    x={X_X + CELL / 2}
                    y={X_Y + j * CELL + CELL / 2 + 13}
                    fill="#15151D"
                    data-cell="x"
                  >
                    {x}
                  </text>
                </g>
              ))}
              {output.map((_, i) => (
                <rect
                  x={Y_X + 4}
                  y={yTop + i * CELL + 4}
                  width={CELL - 8}
                  height={CELL - 8}
                  rx="10"
                  fill="none"
                  stroke="#C9D3E6"
                  stroke-width="3"
                  stroke-dasharray="6 8"
                />
              ))}
              {output.map((y, i) => (
                <g step={i === 0 ? 1 : 2} animate="pop">
                  <rect
                    x={Y_X + 4}
                    y={yTop + i * CELL + 4}
                    width={CELL - 8}
                    height={CELL - 8}
                    rx="10"
                    fill="#234ED1"
                  />
                  <text
                    x={Y_X + CELL / 2}
                    y={yTop + i * CELL + CELL / 2 + 13}
                    fill="#FFFFFF"
                    font-weight="700"
                    data-cell="y"
                  >
                    {y}
                  </text>
                </g>
              ))}
            </g>
            <text
              step={1}
              animate="fade-up"
              x={W_X}
              y="520"
              font-size="34"
              fill="#234ED1"
              font-weight="600"
              class="tabular-nums"
              data-expression=""
            >
              {text.matrix.firstOutput} {text.symbols.equals} {terms} {text.symbols.equals}{" "}
              {output[0]}
            </text>
          </svg>
          <figcaption class="mt-[4px] text-[22px] text-muted">{text.matrix.caption}</figcaption>
        </figure>
      </div>
      <footer class="folio text-muted">
        <span>{text.folio.deck}</span>
        <span>{text.folio.page}</span>
      </footer>
    </section>
  );
});
