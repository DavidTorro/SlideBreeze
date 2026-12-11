# SlideBreeze — an idea made visible

A 36-slide, six-chapter presentation about the framework, based on repository sources. It is also
the product fixture for the four optional capabilities: an editorial plan, shared-entity
continuity, parameter-driven explanations and step-directed scenes.

## Run it

From the repository root:

```bash
pnpm --filter feature-tour dev
pnpm --filter feature-tour outline
pnpm --filter feature-tour typecheck
pnpm --filter feature-tour check
pnpm --filter feature-tour test:visual
pnpm --filter feature-tour build
pnpm --filter feature-tour pdf
```

Open `output/feature-tour.html` without a server or a network. PDF output is
`output/pdf/feature-tour.pdf`. Arrow keys navigate; H opens the overview. Focus a range control
to change it with the keyboard; Space on Reset does not advance the deck.

## Follow the argument

| Slides | Question                                   | Concrete example                                          |
| ------ | ------------------------------------------ | --------------------------------------------------------- |
| 1–6    | What is being built?                       | Content/layout separation and the offline artifact        |
| 7–12   | Why this narrative?                        | A real `outline.yaml`, explicit intents and review limits |
| 13–18  | How does context survive a change of view? | The same artifact travels from pipeline to detail         |
| 19–24  | What changes with the input?               | Operation counts, factor parameters and raw bit storage   |
| 25–30  | Where should the audience look?            | A camera, a detail layer and an unscaled annotation       |
| 31–36  | What survives export?                      | Offline boundaries, static media and verification gates   |

Thirty-six is justified by these distinct questions and demonstrations. It is not a minimum for
other decks. The plan cites the specification and the EN guides; citations remain in the notes,
plan and slide footers. The command checks plan structure, not the truth of the claims.

## Where the behavior lives

- `components/tour.tsx` composes public `slidebreeze/visuals` helpers with the normal slide API.
- Each `slides/<number>-<id>/text.yaml` owns its visible words and speaker notes.
- `styles/global.css` implements the editorial direction from `design/wow-tour/`.
- Shared cards use standalone styles so the continuity overlay does not need the slide ancestor.
- Scene instance counters let the browser tests observe real creation and disposal, not a mock.

The three interactive examples compute stated arithmetic, not measured speed or model quality.
The byte example deliberately excludes container overhead, compression and device support.
The directed stages are DOM/SVG; actual Three.js/WebGL remains a separate Adapter Lab example.

## What to verify

The browser suite opens the built file with network access blocked. It exercises all slides,
intermediate continuity geometry at three scales, interruption, native control keys/reset,
current print snapshots versus fresh CLI PDF defaults, scene poses/lifetime, static copies and
reduced motion. `check` writes every step into `.slidebreeze/check/`; inspect those images too.

A successful local run does not establish Safari/Firefox printing or Windows/Linux support.
Native review and outstanding manual gates remain recorded in
[`odd/tasks/wow-capabilities.md`](../../odd/tasks/wow-capabilities.md).
