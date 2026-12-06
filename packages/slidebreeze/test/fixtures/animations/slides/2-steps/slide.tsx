import { defineSlide } from "slidebreeze";

// Step 1 has no animate (default fade); step 2 pops; both are revealed one by one.
export default defineSlide(({ text }) => (
  <section class="p-24 bg-bg text-text">
    <h1 animate="fade-up" class="text-6xl">
      {text.title}
    </h1>
    <p data-step-one step={1} class="mt-16 text-5xl">
      {text.first}
    </p>
    <p data-step-two step={2} animate="pop" class="mt-16 text-5xl">
      {text.second}
    </p>
  </section>
));
