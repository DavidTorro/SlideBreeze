import { defineSlide } from "slidebreeze";

// The data presets: a drawn line chart, a counted number and bars that grow.
export default defineSlide(({ text }) => (
  <section class="p-24 bg-bg text-text">
    <h1 class="text-6xl">{text.title}</h1>
    <div class="flex gap-24 mt-16 items-end">
      <svg
        data-chart
        animate="draw"
        stagger={150}
        width="600"
        height="320"
        viewBox="0 0 600 320"
        fill="none"
        aria-hidden="true"
      >
        <path d="M0 300 L150 200 L300 240 L450 80 L600 40" stroke="#5DCAA5" stroke-width="8" />
        <line x1="0" y1="316" x2="600" y2="316" stroke="#F1EFE8" stroke-width="4" />
      </svg>
      <p data-count animate="count" class="text-8xl">
        {text.total}
      </p>
    </div>
    <div class="flex gap-12 mt-12 items-end h-32">
      <div data-bar animate="grow" stagger={100} class="flex gap-12 items-end h-full">
        <div class="w-24 h-1/3 bg-accent" />
        <div class="w-24 h-2/3 bg-accent" />
        <div class="w-24 h-full bg-accent" />
      </div>
      <div data-bar-x animate="grow-x" class="w-160 h-16 bg-accent" />
    </div>
  </section>
));
