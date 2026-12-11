import { defineSlide } from "slidebreeze";

// PDF fixture: no notes, so its notes page has an empty space below the slide (S4).
export default defineSlide(({ text }) => (
  <section style={{ padding: "96px" }}>
    <h1 class="text-7xl">{text.title}</h1>
  </section>
));
