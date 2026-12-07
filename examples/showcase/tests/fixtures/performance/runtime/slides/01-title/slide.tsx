import { defineSlide } from "slidebreeze";

// The smallest deck: its script is the runtime and almost nothing else (a11y-performance S9).
export default defineSlide(({ text }) => <h1>{text.title}</h1>);
