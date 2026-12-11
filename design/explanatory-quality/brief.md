# Explanatory quality benchmark

Feature: `odd/tasks/explanatory-quality.md`, T2, S1–S3.
Audience: programmers without advanced linear-algebra prerequisites.
Job: understand how one output entry is built from a selected row and column, then how increasing the factor width adds independent contributions. This is illustrative arithmetic, not training, latency, accuracy or compression evidence.

Use a demanding matrix/rank/LoRA chapter without replacing existing complete decks. Benchmark-first: demonstrate quality with current public Matrix + Interactive primitives; only then extract proven repeated machinery. A café orders × ingredient recipes chapter must reuse the eventual generic primitives.

## Directions

1. `01-linked-product.html` — all factors and output stay visible; focus is linked through one row, one column, one result and the exact sum. Strong context; greater simultaneous density.
2. `02-rank-layers.html` — show each outer-product contribution and their sum. Strong rank intuition; less emphasis on the original rectangular factors.
3. `03-cell-and-code.html` — enlarge one dot product beside equivalent code, deliberately omitting the whole-product context. Strong tracing; the whole product is secondary.

Fixed 1920×1080 canvas. Self-contained HTML/CSS/JS, system-font design studies only. Production keeps the project’s offline font pipeline and YAML-owned words. Use the existing paper/ink/green/warm palette as source evidence from `examples/showcase/presentation.json`; these are not claimed as a canonical design system (none detected).

Native labelled rank/row/column controls and reset; visible keyboard focus; semantic matrix tables; selected state conveyed by outline/text as well as color. No autoplay, new clock, decorative motion or external assets. Inspect rank 1/2/3, a zero result caused by cancellation, negative cells and keyboard operation. Preserve contrast and explain the assumptions.
