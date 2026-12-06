import { defineSlide } from "slidebreeze";
import { ArrowRight } from "slidebreeze/icons";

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
    {/* The base (spec §12): sizes for elements without classes; any class replaces them. */}
    <h1 data-measure="h1">{text.label}</h1>
    <h2 data-measure="h2">{text.label}</h2>
    <h3 data-measure="h3">{text.label}</h3>
    <p data-measure="p">{text.label}</p>
    <h1 data-measure="h1-class" class="text-base">
      {text.label}
    </h1>
    {/* A Lucide icon: inline SVG in the text color, sized by its class (spec §17). */}
    <ArrowRight data-measure="icon" class="size-12 text-[rgb(255,0,0)]" />
  </section>
));
