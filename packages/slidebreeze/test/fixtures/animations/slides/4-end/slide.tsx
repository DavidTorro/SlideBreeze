import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section class="p-24 bg-bg text-text">
    <h1 class="text-6xl">{text.title}</h1>
  </section>
));
