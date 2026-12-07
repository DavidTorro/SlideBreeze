import { defineSlide } from "slidebreeze";

// A button with no focus style of its own: the default ring shows it (a11y-performance S2).
export default defineSlide(({ text }) => (
  <section class="p-24">
    <h1>{text.title}</h1>
    <button type="button" class="mt-16 rounded-lg bg-accent px-12 py-6 text-bg">
      {text.button}
    </button>
  </section>
));
