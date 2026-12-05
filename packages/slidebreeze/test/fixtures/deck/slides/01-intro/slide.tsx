import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section>
    <h1>{text.title}</h1>
    <img src={text.photo} alt="" />
  </section>
));
