import { defineSlide } from "slidebreeze";

// Steps 1, 3 and 3: two steps (gaps do not count). The video and its captions track have no source, so they load nothing.
export default defineSlide(({ text }) => (
  <section style={{ padding: "96px" }}>
    <h1>{text.title}</h1>
    <p step={1}>{text.first}</p>
    <p step={3}>{text.together}</p>
    <p step={3}>{text.again}</p>
    <video controls width="640" height="360" style={{ background: "#333" }}>
      <track kind="captions" />
    </video>
  </section>
));
