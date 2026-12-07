import { defineSlide } from "slidebreeze";

// PDF fixture: notes too long for one A4 page go on to the next one without the slide (S4).
export default defineSlide(({ text }) => (
  <section style={{ padding: "96px" }}>
    <h1 class="text-7xl">{text.title}</h1>
  </section>
));
