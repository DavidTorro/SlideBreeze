import { defineSlide } from "slidebreeze";
import { ArrowRight } from "slidebreeze/icons";

export default defineSlide(({ text }) => (
  <section class="flex p-4">
    <h1 class="text-5xl">{text.title}</h1>
    <ArrowRight class="size-12" />
    <img class="photo" src={text.photo} alt="" />
  </section>
));
