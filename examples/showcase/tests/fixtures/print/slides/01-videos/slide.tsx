import { defineSlide } from "slidebreeze";

// Print fixture (odd/tasks/print-styles.md, S4): the same clip with a poster, and without one (the
// test plays it past its first frame). Printed, the first shows its poster and the second its first
// frame. The captions tracks have no source, so they load nothing.
export default defineSlide(({ text }) => (
  <section style={{ padding: "96px" }}>
    <h1>{text.title}</h1>
    <div style={{ display: "flex", gap: "64px", marginTop: "64px" }}>
      <video
        data-print="poster"
        controls
        poster={text.poster}
        src={text.clip}
        width="640"
        height="360"
      >
        <track kind="captions" />
      </video>
      <video data-print="frame" loop src={text.clip} width="640" height="360">
        <track kind="captions" />
      </video>
    </div>
  </section>
));
