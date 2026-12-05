import { defineSlide } from "slidebreeze";
import type { Text } from "./text.yaml";

export default defineSlide<Text>(({ text }) => (
  <section class="grid grid-cols-[1.3fr_1fr] gap-24 p-32 bg-bg text-text">
    <div>
      <h1 animate="fade-up" class="font-heading text-8xl">
        {text.title}
      </h1>
      <p class="text-muted">{text.subtitle}</p>
      <ul stagger={80}>
        {text.points.map((point, i) => (
          <li step={i + 1} animate="fade-up">
            {point}
          </li>
        ))}
      </ul>
    </div>
    <img step={3} src={text.photo} alt="" />
  </section>
));
