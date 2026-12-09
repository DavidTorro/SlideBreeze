import type { Child } from "slidebreeze/jsx-runtime";
import { type SceneFrame, sceneElement } from "slidebreeze/visuals";

/** Stable cues live outside changing views; only the most-recent phase is active. */
function select(host: HTMLElement, frame?: SceneFrame): void {
  const cues = [...host.querySelectorAll<HTMLElement>("[data-bench-cue]")];
  const views = [...host.querySelectorAll<HTMLElement>("[data-bench-phase]")];
  if (views.length !== cues.length + 1)
    throw new Error("Benchmark stage needs one more view than cues");
  let phase = 0;
  cues.forEach((cue, index) => {
    const revealed = frame
      ? frame.reveal(cue) > 0
      : cue.style.visibility !== "hidden" && getComputedStyle(cue).visibility !== "hidden";
    if (revealed) phase = index + 1;
  });
  for (const [index, view] of views.entries())
    if (view.hidden !== (index !== phase)) view.hidden = index !== phase;
  if (host.dataset.phase !== String(phase)) host.dataset.phase = String(phase);
}
class BenchmarkStage extends sceneElement({
  create({ host }) {
    return {
      draw(frame: SceneFrame) {
        select(host, frame);
      },
      dispose() {},
    };
  },
  still({ host }) {
    select(host);
  },
}) {}
if (!customElements.get("benchmark-stage"))
  customElements.define("benchmark-stage", BenchmarkStage);

export function CodeView({
  lines,
  label,
  focus,
}: {
  lines: readonly Child[];
  label: Child;
  focus: readonly number[];
}): Child {
  return (
    <figure class="code-view">
      <figcaption>{label}</figcaption>
      <ol>
        {lines.map((line, index) => (
          <li
            class={focus.includes(index + 1) ? "code-active" : ""}
            {...(focus.includes(index + 1) ? { "data-code-active": "" } : {})}
          >
            <span class="code-number" aria-hidden="true">
              {index + 1}
            </span>
            <code>{String(line)}</code>
          </li>
        ))}
      </ol>
    </figure>
  );
}
