import { defineSlide } from "slidebreeze";

const PRESETS = [
  "fade",
  "fade-up",
  "fade-down",
  "fade-left",
  "fade-right",
  "zoom",
  "blur",
  "pop",
] as const;

// Every basic preset when the slide is entered, a staggered list and a custom animation.
export default defineSlide(({ text }) => (
  <section class="p-24 bg-bg text-text">
    <h1 class="text-6xl">{text.title}</h1>
    <div class="grid grid-cols-4 gap-12 mt-16">
      {PRESETS.map((preset) => (
        <div
          data-preset={preset}
          animate={preset}
          class="h-40 rounded-2xl bg-accent text-bg p-8 text-4xl"
        >
          {preset}
        </div>
      ))}
    </div>
    <ul data-list animate="fade-up" stagger={80} class="flex gap-12 mt-16 text-4xl">
      {text.points.map((point: string) => (
        <li>{point}</li>
      ))}
    </ul>
    <p
      data-custom
      animate={{ from: { opacity: 0, rotate: -8, scale: 1.2 }, duration: 800 }}
      class="mt-16 text-5xl"
    >
      {text.custom}
    </p>
  </section>
));
