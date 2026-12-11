import type { Child } from "slidebreeze/jsx-runtime";
import { Interactive, type Label } from "slidebreeze/visuals";
import { cafeChapter } from "./cafe.tsx";
import {
  addValues,
  matrixView,
  type ProductModel,
  ProductView,
  type ProductWords,
  productModel,
} from "./product.tsx";
import { CodeView } from "./steps.tsx";

type Text = Readonly<Record<string, unknown>>;
type Grid = readonly (readonly number[])[];
const word = (t: Text, key: string): Child => t[key] as Child;
const label = (t: Text, key: string): Label => t[key] as Label;
const lines = (t: Text): readonly Child[] => t.code as readonly Child[];
function words(t: Text): ProductWords {
  return {
    left: label(t, "leftName"),
    right: label(t, "rightName"),
    result: label(t, "resultName"),
    selected: label(t, "selected"),
    contributions: label(t, "contributions"),
    pending: label(t, "pending"),
    shape: label(t, "shape"),
  };
}
function model(t: Text, width: number, row = 2, column = 2, zero = false): ProductModel {
  const left = (t.leftValues as Grid).map((values) =>
    values.slice(0, width).map((value) => (zero ? 0 : value)),
  );
  const right = (t.rightValues as Grid).slice(0, width);
  return productModel(left, right, row, column);
}
function product(t: Text, width: number): Child {
  return (
    <div>
      <ProductView model={model(t, width)} words={words(t)} />
      <CodeView lines={lines(t)} label={word(t, "codeLabel")} focus={[4]} />
    </div>
  );
}
function stage(t: Text, width: number): Child {
  const current = model(t, width),
    count = width === 1 ? 2 : 3;
  return (
    <benchmark-stage class="benchmark-stage">
      {Array.from({ length: count + 1 }, (_, phase) => (
        <div data-bench-phase={phase} hidden={phase !== 0}>
          <ProductView
            model={current}
            words={words(t)}
            visibleTerms={phase === count ? width : Math.min(phase, width)}
            activeTerm={phase > 0 && phase < count ? phase - 1 : null}
            {...(phase < count ? { pending: label(t, "pending") } : {})}
          />
          <CodeView
            lines={lines(t)}
            label={word(t, "codeLabel")}
            focus={phase === 0 ? [1] : phase === count ? [4] : [2, 3]}
          />
          <p class="phase-explanation">{(t.phaseWords as readonly Child[])[phase]}</p>
        </div>
      ))}
      <div class="benchmark-cues">
        {Array.from({ length: count }, (_, index) => (
          <span data-bench-cue="" step={index + 1} animate="fade" aria-hidden="true" />
        ))}
      </div>
    </benchmark-stage>
  );
}
function explore(t: Text): Child {
  return Interactive({
    id: "bench-explore",
    label: label(t, "controlGroup"),
    class: "benchmark-interactive",
    resetLabel: label(t, "reset"),
    parameters: [
      { name: "width", label: label(t, "widthLabel"), min: 1, max: 3, value: 2, step: 1 },
      { name: "row", label: label(t, "rowLabel"), min: 1, max: 4, value: 3, step: 1 },
      { name: "column", label: label(t, "columnLabel"), min: 1, max: 4, value: 3, step: 1 },
    ],
    compute: ({ width, row, column }) => model(t, width, row - 1, column - 1),
    view: (current) => (
      <div>
        <ProductView model={current} words={words(t)} />
        <CodeView lines={lines(t)} label={word(t, "codeLabel")} focus={[3, 4]} />
      </div>
    ),
  });
}
function capacity(t: Text): Child {
  return (
    <div class="capacity">
      <section>
        <h3>{word(t, "firstWidth")}</h3>
        {matrixView(model(t, 1).values, label(t, "firstWidth"), "result", model(t, 1))}
        <p class="capacity-description">
          <strong>8</strong> {word(t, "factorCount")}
        </p>
      </section>
      <section>
        <h3>{word(t, "secondWidth")}</h3>
        {matrixView(model(t, 2).values, label(t, "secondWidth"), "result", model(t, 2))}
        <p class="capacity-description">
          <strong>16</strong> {word(t, "factorCount")}
        </p>
      </section>
      <aside>
        <p class="capacity-description">{word(t, "capacityExplanation")}</p>
        <p class="capacity-description">
          <strong>16</strong> {word(t, "denseCount")}
        </p>
        <p class="capacity-description">{word(t, "capacityLimit")}</p>
      </aside>
    </div>
  );
}
function update(t: Text, zero: boolean): Child {
  const current = model(t, 2, 2, 2, zero),
    base = t.baseValues as Grid,
    updated = addValues(base, current.values);
  return (
    <div>
      <div class="matrix-equation">
        {matrixView(base, label(t, "baseName"), "plain", current)}
        <span class="operator" aria-hidden="true">
          +
        </span>
        {matrixView(current.values, label(t, "updateName"), "result", current)}
        <span class="operator" aria-hidden="true">
          =
        </span>
        {matrixView(updated, label(t, "updatedName"), "result", current)}
      </div>
      <p class="update-explanation">{word(t, zero ? "zeroExplanation" : "updateExplanation")}</p>
      <CodeView lines={lines(t)} label={word(t, "codeLabel")} focus={zero ? [1, 2] : [3, 4]} />
    </div>
  );
}
export function chapterSlide(t: Text): Child {
  const kind = String(t.kind);
  const body =
    kind === "cafe" || kind === "cafe-explore" ? (
      cafeChapter(t)
    ) : kind === "product" ? (
      product(t, 2)
    ) : kind === "rank-one" ? (
      stage(t, 1)
    ) : kind === "cancellation" ? (
      stage(t, 2)
    ) : kind === "capacity" ? (
      capacity(t)
    ) : kind === "lora-update" ? (
      update(t, false)
    ) : kind === "zero-update" ? (
      update(t, true)
    ) : kind === "explore" ? (
      explore(t)
    ) : (
      <ul class="limits">
        {(t.items as readonly Child[]).map((item) => (
          <li>{item}</li>
        ))}
      </ul>
    );
  return (
    <section class={`benchmark kind-${kind}`}>
      <header>
        <h2>{word(t, "heading")}</h2>
        <p>{word(t, "lead")}</p>
      </header>
      <div class="benchmark-content">{body}</div>
      <footer>
        <span>{word(t, "source")}</span>
        <span>
          {word(t, "number")} / {word(t, "total")}
        </span>
      </footer>
    </section>
  );
}
