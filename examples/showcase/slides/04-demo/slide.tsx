import { defineSlide } from "slidebreeze";
import {
  FileCheck,
  FileCode,
  FileText,
  FolderOpen,
  Laptop,
  Mail,
  Package,
  Palette,
  Projector,
} from "slidebreeze/icons";
import type { Text } from "./text.yaml";

// The diagram is laid out on a fixed 1600×560 frame so boxes and connectors share coordinates.
const WIDTH = 1600;
const HEIGHT = 560;
const FOLDER = { x: 0, y: 20, w: 460, h: 520 };
const BUILD = { x: 560, y: 150, w: 340, h: 260 };
const OUTPUT = { x: 1000, y: 150, w: 290, h: 260 };
const DESTINATIONS = [0, 1, 2].map((i) => ({ x: 1390, y: 60 + i * 160, w: 210, h: 120 }));
const MIDDLE = HEIGHT / 2;
const FILE_ICONS = [FileCode, FileText, Palette];
const PLACE_ICONS = [Laptop, Projector, Mail];

type Box = { x: number; y: number; w: number; h: number };
const place = ({ x, y, w, h }: Box) => ({
  left: `${x}px`,
  top: `${y}px`,
  width: `${w}px`,
  height: `${h}px`,
});
const arrow = (x1: number, x2: number): string => `M${x1 + 16} ${MIDDLE} H${x2 - 16}`;
const head = (x: number, y: number): string =>
  `M${x - 26} ${y - 12} L${x - 14} ${y} L${x - 26} ${y + 12}`;
const fan = (to: Box): string => {
  const x1 = OUTPUT.x + OUTPUT.w + 16;
  const x2 = to.x - 16;
  const y2 = to.y + to.h / 2;
  return `M${x1} ${MIDDLE} C${x1 + 50} ${MIDDLE} ${x2 - 50} ${y2} ${x2} ${y2}`;
};
const STROKE = { fill: "none", stroke: "#5DCAA5", "stroke-width": "4", "stroke-linecap": "round" };

// Pipeline diagram: the slide folder is there from the start; each step draws the next connector
// and brings in the next box.
export default defineSlide<Text>(({ text }) => (
  <section class="flex h-full flex-col bg-bg px-20 py-16 text-text">
    <p animate="fade-down" class="eyebrow">
      {text.eyebrow}
    </p>
    <h1 animate="fade-down" class="display mt-6 text-5xl">
      {text.title}
    </h1>
    <div class="relative mt-auto" style={{ width: `${WIDTH}px`, height: `${HEIGHT}px` }}>
      <div
        animate="fade-up"
        class="absolute flex flex-col rounded-2xl bg-surface px-6 py-6"
        style={place(FOLDER)}
      >
        <p class="flex items-center gap-3 text-sm font-semibold">
          <FolderOpen class="size-6 shrink-0 text-accent" />
          {text.folder.name}
        </p>
        <ul animate="fade-right" stagger={120} class="mt-5 flex flex-1 flex-col justify-between">
          {text.folder.files.map((file, i) => {
            const Icon = FILE_ICONS[i] ?? FileCode;
            return (
              <li class="flex items-center gap-4 border-t border-text/10 pt-5">
                <Icon class="size-7 shrink-0 text-warm" />
                <div>
                  <p class="text-sm font-semibold">{file.name}</p>
                  <p class="text-xs text-muted">{file.role}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <svg
        step={1}
        animate="draw"
        stagger={150}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        aria-hidden="true"
        class="absolute inset-0 size-full"
      >
        <path d={arrow(FOLDER.x + FOLDER.w, BUILD.x)} {...STROKE} />
        <path d={head(BUILD.x, MIDDLE)} {...STROKE} />
      </svg>
      <div
        step={1}
        animate="pop"
        class="absolute flex flex-col justify-center rounded-2xl border-4 border-accent px-5"
        style={place(BUILD)}
      >
        <Package class="size-9 shrink-0 text-accent" />
        <p class="mt-4 text-sm font-semibold">{text.build.name}</p>
        <p class="mt-1 text-xs leading-snug text-muted">{text.build.detail}</p>
      </div>

      <svg
        step={2}
        animate="draw"
        stagger={150}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        aria-hidden="true"
        class="absolute inset-0 size-full"
      >
        <path d={arrow(BUILD.x + BUILD.w, OUTPUT.x)} {...STROKE} />
        <path d={head(OUTPUT.x, MIDDLE)} {...STROKE} />
      </svg>
      <div
        step={2}
        animate="zoom"
        class="absolute flex flex-col justify-center rounded-2xl bg-accent px-5 text-bg"
        style={place(OUTPUT)}
      >
        <FileCheck class="size-9 shrink-0" />
        <p class="mt-4 text-sm font-semibold">{text.output.name}</p>
        <p class="mt-1 text-xs leading-snug">{text.output.detail}</p>
      </div>

      <svg
        step={3}
        animate="draw"
        stagger={120}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        aria-hidden="true"
        class="absolute inset-0 size-full"
      >
        {DESTINATIONS.map((box) => (
          <path d={fan(box)} {...STROKE} />
        ))}
      </svg>
      <ul step={3} animate="fade-left" stagger={120}>
        {text.destinations.map((label, i) => {
          const Icon = PLACE_ICONS[i] ?? Laptop;
          return (
            <li
              class="absolute flex flex-col justify-center gap-2 rounded-2xl bg-surface px-5"
              style={place(DESTINATIONS[i] ?? FOLDER)}
            >
              <Icon class="size-7 shrink-0 text-accent" />
              <span class="text-xs leading-tight">{label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  </section>
));
