import type { Child } from "slidebreeze/jsx-runtime";
import { CodePanel, cueStage } from "slidebreeze/visuals";

// The project owns registration and markup; the SDK owns phase/code coordination.
class BenchmarkStage extends cueStage({ cues: "[data-bench-cue]", views: "[data-bench-phase]" }) {}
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
    <CodePanel
      label={String(label)}
      lines={lines.map(String)}
      activeLines={focus}
      class="code-view"
    />
  );
}
