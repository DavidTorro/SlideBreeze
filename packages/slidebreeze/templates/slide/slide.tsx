import { defineSlide } from "slidebreeze";
import type { Text } from "./text.yaml";

// Base slide made by `slidebreeze add slide`: the design lives here, every text in text.yaml.
export default defineSlide<Text>(({ text }) => (
  <section class="flex h-full flex-col justify-center p-32">
    <h1 animate="fade-up" class="font-heading text-8xl font-bold">
      {text.title}
    </h1>
  </section>
));
