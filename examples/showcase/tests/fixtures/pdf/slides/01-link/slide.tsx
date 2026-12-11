import { defineSlide } from "slidebreeze";

// PDF fixture (odd/tasks/pdf-export.md, S2 and S4): a link the PDF keeps, and notes with marks.
export default defineSlide(({ text }) => (
  <section style={{ padding: "96px" }}>
    <h1 class="text-7xl">{text.title}</h1>
    <a class="mt-16 block text-5xl underline" href={text.url}>
      {text.label}
    </a>
  </section>
));
