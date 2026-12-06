import { defineSlide } from "slidebreeze";

// Its style.css gives .card its own color and its own @keyframes pulse (spec §12).
// The rule wins over the bg-black class: slide styles sit outside Tailwind's layers.
// .badge comes from styles/global.css.
export default defineSlide(({ text }) => (
  <div data-measure="card-b" class="card bg-black">
    {text.label}
    <span data-measure="badge-b" class="badge">
      {text.label}
    </span>
  </div>
));
