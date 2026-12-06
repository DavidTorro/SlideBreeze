import { defineSlide } from "slidebreeze";
import type { Text } from "./text.yaml";

// Chart frame of the easing curve, in SVG units: x is time, y is progress.
const LEFT = 24;
const RIGHT = 536;
const TOP = 24;
const BOTTOM = 312;
const VIEW_BOX = "0 0 560 336";
const at = (x: number, y: number): string =>
  `${LEFT + x * (RIGHT - LEFT)} ${BOTTOM - y * (BOTTOM - TOP)}`;

// Data dashboard: counted metrics on the left, two chart cards revealed one per step.
export default defineSlide<Text>(({ text }) => {
  const longest = Math.max(...text.timing.bars.map((bar) => bar.ms));
  return (
    <section class="flex h-full flex-col bg-bg px-20 py-16 text-text">
      <p animate="fade-down" class="eyebrow">
        {text.eyebrow}
      </p>
      <h1 animate="fade-down" class="display mt-6 text-5xl">
        {text.title}
      </h1>
      <div class="mt-12 grid min-h-0 flex-1 grid-cols-[400px_minmax(0,1fr)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-8">
        <dl class="flex flex-col justify-between border-r border-text/15 pr-6">
          {text.metrics.map((metric) => (
            <div>
              <dd
                animate="count"
                class="font-heading text-5xl leading-none whitespace-nowrap text-accent"
              >
                {metric.value}
              </dd>
              <dt animate="fade" class="mt-2 text-base text-muted">
                {metric.label}
              </dt>
            </div>
          ))}
        </dl>
        <figure class="flex flex-col rounded-2xl bg-surface p-7">
          <figcaption class="text-sm font-semibold">{text.timing.title}</figcaption>
          <div
            step={1}
            animate="grow"
            stagger={100}
            class="mt-6 flex min-h-0 flex-1 items-end gap-4 border-b border-text/30"
          >
            {text.timing.bars.map((bar) => (
              <div
                class="flex-1 rounded-t-lg bg-warm"
                style={{ height: `${(bar.ms / longest) * 100}%` }}
              />
            ))}
          </div>
          <div class="mt-3 flex gap-4">
            {text.timing.bars.map((bar) => (
              <p class="flex-1 text-xs leading-tight">
                <span class="block font-semibold tabular-nums">{bar.value}</span>
                <span class="text-muted">{bar.label}</span>
              </p>
            ))}
          </div>
        </figure>
        <figure class="flex flex-col rounded-2xl bg-surface p-7">
          <figcaption class="text-sm font-semibold">{text.curve.title}</figcaption>
          <div class="relative mt-6 min-h-0 flex-1">
            <svg
              viewBox={VIEW_BOX}
              fill="none"
              aria-hidden="true"
              class="absolute inset-0 size-full"
            >
              <path
                d={`M${at(0, 1)} L${at(0, 0)} L${at(1, 0)}`}
                stroke="#B4B2A9"
                stroke-width="3"
              />
              <text x={LEFT + 16} y={TOP + 12} fill="#B4B2A9" font-size="28">
                {text.curve.progress}
              </text>
              <text x={RIGHT} y={BOTTOM - 16} fill="#B4B2A9" font-size="28" text-anchor="end">
                {text.curve.time}
              </text>
            </svg>
            <svg
              step={2}
              animate="draw"
              stagger={250}
              viewBox={VIEW_BOX}
              fill="none"
              stroke-linecap="round"
              aria-hidden="true"
              class="absolute inset-0 size-full"
            >
              <path
                d={`M${at(0, 0)} L${at(1, 1)}`}
                stroke="#B4B2A9"
                stroke-width="3"
                stroke-dasharray="4 12"
              />
              <path
                d={`M${at(0, 0)} C${at(0.33, 1)} ${at(0.68, 1)} ${at(1, 1)}`}
                stroke="#5DCAA5"
                stroke-width="8"
              />
            </svg>
          </div>
          <p class="mt-3 text-xs tabular-nums text-accent">{text.curve.formula}</p>
          <p class="mt-1 text-xs text-muted">{text.curve.legend}</p>
        </figure>
      </div>
    </section>
  );
});
