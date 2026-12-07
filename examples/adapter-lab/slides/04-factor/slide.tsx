import { defineSlide } from "slidebreeze";
import type { Text } from "./text.yaml";

// Outer-product table on a 940×640 SVG frame: A runs along the top, B down the left side, and each
// cell of ΔW sits where its row of B meets its column of A. Every cell is computed here as b_i·a_j.
const CELL = 100;
const GRID_X = 250;
const GRID_Y = 200;
const ROW_Y = 70;
const COLUMN_X = 100;

export default defineSlide<Text>(({ text }) => {
  const b = text.factors.b as readonly number[];
  const a = text.factors.a as readonly number[];
  const delta = b.map((bi) => a.map((aj) => bi * aj));
  const focus = text.factors.focus as { row: number; column: number };
  const stored = b.length + a.length;
  const described = b.length * a.length;
  const cellBox = (i: number, j: number) => ({
    x: GRID_X + j * CELL + 5,
    y: GRID_Y + i * CELL + 5,
    width: CELL - 10,
    height: CELL - 10,
  });
  return (
    <section class="lab-slide bg-bg text-text">
      <p class="kicker text-muted">{text.kicker}</p>
      <div class="mt-[48px] grid min-h-0 flex-1 grid-cols-[680px_940px] gap-[76px]">
        <div class="flex flex-col">
          <p class="chip">{text.chip}</p>
          <h1 class="display mt-[32px] text-[80px]">{text.title}</h1>
          <p class="lede mt-[32px] text-muted">{text.lede}</p>
          <div step={3} animate="fade-up" class="mt-auto border-l-[6px] border-accent pl-[24px]">
            <p class="text-[40px] leading-[1.2] font-bold">
              <span class="text-accent tabular-nums">{stored}</span> {text.callout.middle}{" "}
              <span class="tabular-nums">{described}</span>
              {text.callout.end}
            </p>
            <p class="formula mt-[12px] text-[30px] leading-[1.4] text-muted">
              {text.callout.general}
            </p>
          </div>
        </div>
        <figure class="flex flex-col">
          <svg viewBox="0 0 940 640" class="h-[640px] w-[940px]" role="img">
            <title>{text.factors.label}</title>
            <g font-size="26" font-weight="600" fill="#4E5563">
              <text x={GRID_X} y={ROW_Y - 22}>
                {text.factors.aName}
              </text>
              <text x={COLUMN_X - 40} y={GRID_Y - 22}>
                {text.factors.bName}
              </text>
              <text x={GRID_X + a.length * CELL + 28} y={GRID_Y + 40} fill="#234ED1">
                {text.factors.deltaName}
              </text>
              <text x={GRID_X + a.length * CELL + 28} y={GRID_Y + 78}>
                {text.factors.deltaShape}
              </text>
            </g>
            {/* The empty ΔW frame, there from the start. */}
            <g fill="none" stroke="#C9D3E6" stroke-width="3" stroke-dasharray="6 8">
              {delta.map((row, i) => row.map((_, j) => <rect {...cellBox(i, j)} rx="10" />))}
            </g>
            <g step={1} animate="fade" font-size="40" text-anchor="middle" class="tabular-nums">
              {a.map((value, j) => (
                <g>
                  <rect
                    x={GRID_X + j * CELL + 5}
                    y={ROW_Y + 5}
                    width={CELL - 10}
                    height={CELL - 10}
                    rx="10"
                    fill="#5C80F2"
                  />
                  <text
                    x={GRID_X + j * CELL + CELL / 2}
                    y={ROW_Y + CELL / 2 + 14}
                    fill="#FFFFFF"
                    font-weight="700"
                    data-cell="a"
                  >
                    {value}
                  </text>
                </g>
              ))}
              {b.map((value, i) => (
                <g>
                  <rect
                    x={COLUMN_X + 5}
                    y={GRID_Y + i * CELL + 5}
                    width={CELL - 10}
                    height={CELL - 10}
                    rx="10"
                    fill="#234ED1"
                  />
                  <text
                    x={COLUMN_X + CELL / 2}
                    y={GRID_Y + i * CELL + CELL / 2 + 14}
                    fill="#FFFFFF"
                    font-weight="700"
                    data-cell="b"
                  >
                    {value}
                  </text>
                </g>
              ))}
            </g>
            <g step={2} animate="zoom" stagger={40} font-size="40" text-anchor="middle">
              {delta.flatMap((row, i) =>
                row.map((value, j) => (
                  <g>
                    {/* The stroke in the fill color covers the dashed frame below. */}
                    <rect
                      {...cellBox(i, j)}
                      rx="10"
                      fill={value === 0 ? "#EAEFF9" : "#C9D5F5"}
                      stroke={value === 0 ? "#EAEFF9" : "#C9D5F5"}
                      stroke-width="5"
                    />
                    <text
                      x={GRID_X + j * CELL + CELL / 2}
                      y={GRID_Y + i * CELL + CELL / 2 + 14}
                      fill="#15151D"
                      class="tabular-nums"
                      data-cell="delta"
                    >
                      {value}
                    </text>
                  </g>
                )),
              )}
            </g>
            {/* Step 3: one cell, traced back to its row of B and its column of A. */}
            <g step={3} animate="fade" fill="none" stroke="#234ED1" stroke-width="5">
              <rect
                x={COLUMN_X}
                y={GRID_Y + focus.row * CELL}
                width={GRID_X - COLUMN_X + (focus.column + 1) * CELL}
                height={CELL}
                rx="14"
              />
              <rect
                x={GRID_X + focus.column * CELL}
                y={ROW_Y}
                width={CELL}
                height={GRID_Y - ROW_Y + (focus.row + 1) * CELL}
                rx="14"
              />
            </g>
          </svg>
          <figcaption class="text-[22px] text-muted">{text.factors.caption}</figcaption>
        </figure>
      </div>
      <footer class="folio text-muted">
        <span>{text.folio.deck}</span>
        <span>{text.folio.page}</span>
      </footer>
    </section>
  );
});
