import { defineSlide } from "slidebreeze";

// A link that has the focus when the slide is left (a11y-performance S3).
export default defineSlide(({ text }) => (
  <section class="p-24">
    <h1>{text.title}</h1>
    <a href={text.link.url} class="mt-16 block text-accent underline">
      {text.link.label}
    </a>
  </section>
));
