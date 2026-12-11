import type { Child } from "slidebreeze/jsx-runtime";
import {
  CodePanel,
  cueStage,
  Interactive,
  type Label,
  MatrixProduct,
  type MatrixProductModel,
  matrixProduct,
} from "slidebreeze/visuals";

type Text = Readonly<Record<string, unknown>>;
type Grid = readonly (readonly number[])[];
class CafeStage extends cueStage({ cues: "[data-cafe-cue]", views: "[data-cafe-view]" }) {}
if (!customElements.get("cafe-stage")) customElements.define("cafe-stage", CafeStage);
const label = (t: Text, key: string): Label => t[key] as Label;
function demand(t: Text, row = 0, column = 0): MatrixProductModel {
  return matrixProduct(t.orders as Grid, t.recipes as Grid, row, column);
}
function product(
  t: Text,
  model: MatrixProductModel,
  visibleTerms = model.inner,
  activeTerm: number | null = null,
  pending = false,
): Child {
  const rows = t.rowHeaders as readonly Label[],
    columns = t.columnHeaders as readonly Label[];
  return (
    <MatrixProduct
      model={model}
      class="product-view"
      visibleTerms={visibleTerms}
      activeTerm={activeTerm}
      {...(pending ? { pending: label(t, "pending") } : {})}
      rowHeaders={rows}
      innerHeaders={t.innerHeaders as readonly Label[]}
      columnHeaders={columns}
      labels={{
        left: label(t, "leftName"),
        right: label(t, "rightName"),
        result: label(t, "resultName"),
        selected: `${String(t.selected)} ${String(rows[model.row])} / ${String(columns[model.column])}`,
        contributions: label(t, "contributions"),
        pending: label(t, "pending"),
        shape: label(t, "shape"),
      }}
    />
  );
}
function code(t: Text, activeLines: readonly number[]): Child {
  return (
    <CodePanel
      class="code-view"
      label={String(t.codeLabel)}
      lines={(t.code as readonly unknown[]).map(String)}
      activeLines={activeLines}
    />
  );
}
export function cafeChapter(t: Text): Child {
  // R4-002: validate code lines before using hardcoded active-line indices (max = 4).
  const codeLines = (t.code as readonly unknown[]).map(String);
  if (codeLines.length < 4) {
    throw new RangeError(`cafeChapter needs at least 4 code lines (got ${codeLines.length}).`);
  }
  if (String(t.kind) === "cafe-explore")
    return Interactive({
      id: "cafe-demand",
      label: label(t, "controlGroup"),
      resetLabel: label(t, "reset"),
      class: "benchmark-interactive",
      parameters: [
        { name: "cafe", label: label(t, "cafeLabel"), min: 1, max: 2, value: 1, step: 1 },
        {
          name: "ingredient",
          label: label(t, "ingredientLabel"),
          min: 1,
          max: 2,
          value: 1,
          step: 1,
        },
      ],
      compute: ({ cafe, ingredient }) => demand(t, cafe - 1, ingredient - 1),
      view: (model) => (
        <div>
          {product(t, model)}
          {code(t, [4])}
        </div>
      ),
    });
  // R2-001: renamed count → cueCount (equals model.inner + 1, the number of cues, not of views).
  const model = demand(t),
    cueCount = model.inner + 1;
  // R2-004 / R3-002 / R4-003: validate phaseWords length before indexing.
  const phaseWords = t.phaseWords as readonly Child[];
  if (phaseWords.length < cueCount + 1) {
    throw new RangeError(
      `cafeChapter needs ${cueCount + 1} phaseWords entries (got ${phaseWords.length}).`,
    );
  }
  return (
    <cafe-stage class="benchmark-stage">
      {Array.from({ length: cueCount + 1 }, (_, phase) => (
        <div data-cafe-view={phase} hidden={phase !== 0}>
          {product(
            t,
            model,
            Math.min(phase, model.inner),
            phase > 0 && phase < cueCount ? phase - 1 : null,
            phase < cueCount,
          )}
          {code(t, phase === 0 ? [1] : phase === cueCount ? [4] : [2, 3])}
          <p class="phase-explanation">{phaseWords[phase]}</p>
        </div>
      ))}
      <div class="benchmark-cues">
        {Array.from({ length: cueCount }, (_, index) => (
          <span data-cafe-cue="" step={index + 1} animate="fade" aria-hidden="true" />
        ))}
      </div>
    </cafe-stage>
  );
}
