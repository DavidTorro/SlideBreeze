import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section class="flex p-4">
    <h1 class="text-5xl">{text.title}</h1>
    <img class="photo" src={text.photo} alt="" />
  </section>
));
