import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section style={{ padding: "96px" }}>
    <h1>{text.title}</h1>
    <p step={1}>{text.last}</p>
  </section>
));
