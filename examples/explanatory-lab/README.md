# Make the multiplication visible

A reference chapter for explanatory quality: eight lessons about matrix construction, factor
width and low-rank updates. It sits alongside the complete product decks; eight is a chapter
boundary, not a recommended presentation length.

## Run the chapter

```bash
pnpm --filter explanatory-lab dev
pnpm --filter explanatory-lab outline
pnpm --filter explanatory-lab typecheck
pnpm --filter explanatory-lab test:visual
pnpm --filter explanatory-lab check
pnpm --filter explanatory-lab build
pnpm --filter explanatory-lab pdf
```

The build writes `output/explanatory-lab.html`; the default PDF is
`output/pdf/explanatory-lab.pdf`. Both are portable artifacts. Arrow keys move through stable
lesson cues. Focus a range to change its value without navigating; Space on Reset stays on the
same slide.

## What the learner should be able to explain

- One output entry is a selected row–column sum, not a resized image.
- Width one constructs an outer product; additional inner terms add contributions.
- Nonzero contributions can cancel to a real zero, and negative results are not missing data.
- Inner width bounds rank; it need not equal rank or guarantee storage savings.
- The factors describe an update. With scale one, `W′ = W + BA`; the base is not mutated.
- A zero factor makes the update zero even if the other factor is nonzero.

The 4×4 integer data is illustrative. No training, prediction-quality, hardware-memory or
latency result is asserted. Code is equivalent Python with authored line focus, not a Python
interpreter or execution tracer.

## Benchmark before abstraction

The first version deliberately composes the existing public `Matrix`, `Interactive` and
`sceneElement` APIs. `components/product.tsx` holds benchmark-local matrix/trace machinery;
`components/steps.tsx` holds benchmark-local phase/code coordination. These are not new public
SlideBreeze APIs yet. Extraction must be justified by this chapter and by a second, non-LoRA
example—not by renaming local code and calling that reuse.

All visible prose and code lines live in each slide's `text.yaml`; arithmetic and coordinate
indices are derived values. Cues remain outside replacement views. Inactive phase content is
hidden, so focus is replaced rather than accumulated. Existing complete decks and the default
runtime graph are unchanged.

## Evidence and limits

Browser checks exercise exact multi-term arithmetic, zero/negative results, native selection and
reset, width boundaries, actual scaled hit areas, backward/jump phase restoration and offline
loading. `check` captures every authored step; inspect those images as well. A passing test does
not establish that a learner understood the explanation.

Status and the planned cross-domain reuse are tracked in
[`odd/tasks/explanatory-quality.md`](../../odd/tasks/explanatory-quality.md). Native review,
independent verification and previous manual/platform gates remain separate; this chapter is
not a claim that the full MVP is closed.
