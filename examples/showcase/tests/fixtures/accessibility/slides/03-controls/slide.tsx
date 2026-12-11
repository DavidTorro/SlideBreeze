import { defineSlide } from "slidebreeze";

// The first control of the slide is a link that Enter opens (a11y-performance S1, S3).
export default defineSlide(({ text }) => (
  <section class="p-24">
    <h1>{text.title}</h1>
    <a href={text.link.url} class="mt-16 block text-accent underline">
      {text.link.label}
    </a>
    <button type="button" class="mt-8 rounded-lg bg-accent px-12 py-6 text-bg">
      {text.button}
    </button>
  </section>
));
