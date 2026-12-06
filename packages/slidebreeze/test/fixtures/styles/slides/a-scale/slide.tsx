import { defineSlide } from "slidebreeze";

// Tailwind measures on the 1920 px canvas: everything is twice Tailwind's size (spec §12).
// Screen and dark variants generate nothing: the slide looks the same on every device.
export default defineSlide(({ text }) => (
  <section>
    <p data-measure="text-base" class="text-base">
      {text.label}
    </p>
    <p data-measure="text-8xl" class="text-8xl">
      {text.label}
    </p>
    <div data-measure="p-1" class="p-1" />
    <div data-measure="gap-24" class="flex gap-24">
      <span />
      <span />
    </div>
    <p data-measure="variants" class="text-base md:text-9xl xl:text-9xl dark:bg-white">
      {text.label}
    </p>
    <p data-measure="arbitrary" class="text-[40px]">
      {text.label}
    </p>
  </section>
));
