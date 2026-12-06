import { defineSlide } from "slidebreeze";
import type { Text } from "./text.yaml";

export default defineSlide<Text>(({ text }) => (
  <section class="p-24 bg-bg text-text">
    <h1 class="font-heading text-6xl">{text.title}</h1>
  </section>
));
