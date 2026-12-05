import { defineSlide } from "slidebreeze";

// Two steps and a link (spec §10.2: clicks on links do not navigate).
export default defineSlide(({ text }) => (
  <section style={{ padding: "96px" }}>
    <h1>{text.title}</h1>
    <p step={1}>{text.first}</p>
    <p step={2}>{text.second}</p>
    <p>
      <a href="#details" style={{ color: "inherit", fontSize: "48px" }}>
        {text.link}
      </a>
    </p>
  </section>
));
