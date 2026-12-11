import { defineSlide } from "slidebreeze";
import { Folio } from "../../components/folio.tsx";
import type { Text } from "./text.yaml";

// Faint dots on the radar, in the 720×720 frame of the mark: an original drawing, no capture.
const DOTS = [
  [212, 168],
  [520, 214],
  [268, 452],
  [470, 560],
  [150, 330],
  [600, 402],
  [372, 120],
  [330, 600],
  [560, 300],
  [188, 520],
];
const RINGS = [340, 250, 160, 70];

// Editorial cover: the promise in big type on the left, an original radar mark on the right and a
// magenta rail on the edge.
export default defineSlide<Text>(({ text }) => (
  <section class="relative h-full overflow-hidden bg-bg px-[112px] pt-[96px] text-text">
    <div class="absolute top-0 right-0 h-full w-[32px] bg-accent" />
    <p animate="fade" class="kicker">
      {text.kicker}
    </p>
    <h1 animate="fade-up" class="display mt-[150px] w-[1000px] text-[132px]">
      {text.title.map((line) => (
        <span class="block">{line} </span>
      ))}
    </h1>
    <p
      animate={{ from: { opacity: 0, y: 32 }, duration: 700, delay: 150 }}
      class="mt-[52px] w-[820px] text-[36px] leading-[1.42] text-muted"
    >
      {text.lede}
    </p>
    <p
      animate="fade"
      class="absolute top-[100px] right-[150px] font-mono text-[19px] tracking-[0.04em] text-muted"
    >
      {text.meta}
    </p>
    <svg
      role="img"
      aria-label={text.markAlt}
      viewBox="0 0 720 720"
      class="absolute top-[200px] right-[150px] size-[660px]"
    >
      <g animate="draw" stagger={120} fill="none" stroke="#D7D0C4" stroke-width="2">
        {RINGS.map((r) => (
          <circle cx="360" cy="360" r={r} />
        ))}
        <path d="M20 360 H700 M360 20 V700" />
      </g>
      <path
        animate={{ from: { opacity: 0, rotate: -40 }, duration: 1200, delay: 300 }}
        d="M360 360 L360 20 A340 340 0 0 1 600 120 Z"
        fill="#C8234F"
        fill-opacity="0.12"
        style={{ transformOrigin: "360px 360px" }}
      />
      <g animate="fade" stagger={60} fill="#8A8178">
        {DOTS.map(([x, y]) => (
          <circle cx={x} cy={y} r="7" />
        ))}
      </g>
      <g animate="pop" style={{ transformOrigin: "452px 196px" }}>
        <circle cx="452" cy="196" r="34" fill="none" stroke="#C8234F" stroke-width="4" />
        <circle cx="452" cy="196" r="14" fill="#C8234F" />
      </g>
    </svg>
    <Folio left={text.folio.left} right={text.folio.right} />
  </section>
));
