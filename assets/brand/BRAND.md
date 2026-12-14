# SlideBreeze — Brand specification v1.0

> Ideas in motion.
>
> The open-source presentation framework built for AI agents.

**Status:** implementation-ready visual direction based on the approved Breeze V4 neutral concept. The exact banner compositions and Inter Display wordmark are proposed production choices, not separate user approvals. Do not modify the framework API or presentation defaults as part of this branding task.

## 1. Positioning

- Category: agent-first presentation framework.
- Audience: AI coding-agent users, developers, technical educators, engineering teams and open-source contributors.
- Tone: clear, technically precise, confident, creative, friendly but not childish. English first; maintain Spanish documentation parity.
- Primary claim: `Ideas in motion.`
- Supporting descriptor: `The open-source presentation framework built for AI agents.`
- Secondary copy: `Animated web presentations. Built for AI agents.`
- Product proof: JSX/Tailwind layouts and YAML content, one self-contained offline HTML, visual checks, animation, optional interactive/3D scenes, PDF exports. Do not claim that checks guarantee visual quality or that the framework itself supplies an AI model.
- Differentiation: compared with visual AI editors such as Gamma and Canva, emphasize source ownership and agent-driven code; compared with Marp, Slidev and Reveal.js, emphasize the specific combination of per-slide design/content separation, agent instructions, visual checking and offline artifact. Do not claim competitors cannot support agents, animation or offline export.
- PDF: raster by default (slide text not selectable); `--vector` is an alternative. Verify current CLI and align README/docs before publication.

## 2. Visual identity

| Token              | Value     | Use                                      |
| ------------------ | --------- | ---------------------------------------- |
| `brand-blue`       | `#3458F5` | Primary light-mode mark, links, emphasis |
| `brand-blue-dark`  | `#8299FF` | Accessible light blue on dark surfaces   |
| `brand-ice`        | `#C9F0FF` | Optional secondary accent                |
| `brand-canvas`     | `#F5F6F2` | Light background                         |
| `brand-ink`        | `#151820` | Dark background and light-mode type      |
| `brand-slate`      | `#555C6A` | Muted light-mode text                    |
| `brand-muted-dark` | `#A5ADC0` | Muted dark-mode text                     |
| `brand-eye-light`  | `#FFFFFF` | Neutral eyes on blue                     |
| `brand-eye-dark`   | `#151820` | Neutral eyes on dark-mode blue           |

Use generous whitespace, simple geometric layouts, a single dominant accent, flat fills and purposeful motion. Avoid ornamental gradients, glow, extra facial features in the main mark, or branding every generated deck. The framework identity is independent of users' deck themes.

**Typography:** Inter Display Bold for the supplied outlined wordmark and hero headlines; Inter for body and labels. JetBrains Mono may be used for code in docs/landing. Earlier Space Grotesk direction was a proposal; this delivered kit uses Inter Display for the actual vector artwork. Glyphs are converted to paths in all SVGs; no font files or remote fonts are required by the assets.

## 3. Breeze — the mascot

**Name:** Breeze. Use this name in all copy, docs and social media. Do not call it "the robot", "the mascot" or "the icon" in user-facing text. Examples: "Breeze is thinking...", "say hi to Breeze".

## 3. Breeze mascot (geometry)

Canonical geometry, using the original V4 coordinate system (`viewBox 0 0 96 88`):

```svg
<g stroke="#3458F5" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none">
  <path d="M12 38V21a9 9 0 0 1 9-9h29"/>
  <path d="M24 50V33a9 9 0 0 1 9-9h29"/>
</g>
<rect x="36" y="36" width="48" height="32" rx="9" fill="#3458F5"/>
<g fill="#FFFFFF">
  <rect x="50" y="46" width="5" height="12" rx="2.5"/>
  <rect x="65" y="46" width="5" height="12" rx="2.5"/>
</g>
```

- Main logo: `neutral`, two eyes, no mouth. Never rotate, skew or alter the geometry to imply status.
- Secondary expressions: `thinking`, `success`, `error`, `sleeping`, `curious`, `friendly` (optional small smile only for this secondary state).
- Light variant uses cobalt and white eyes; dark variant uses periwinkle and ink eyes. Transparent dark wordmarks are for dark surfaces.
- Maintain clear space as built into the provided 500×500 assets; do not stretch or crop the artwork.

## 4. Motion

Animate only the eyes. HTML variants contain an autonomous, dependency-free random scheduler: blink after 2.3–6.7 s, occasional double blink (13%), smooth gaze offsets up to ±5.5 local units horizontally / ±3.4 vertically, return to center, independent idle durations. Suspend scheduling in hidden tabs and respect `prefers-reduced-motion`.

GIF, animated WebP and animated SVG use a fixed, approximately 16-second repeating sequence generated from randomized timings. They are NOT continuously random. Animated SVG has CSS reduced-motion fallback; GIF/WebP cannot implement that preference themselves. Use static alternatives on the website for reduced motion. GitHub README should use GIF, not HTML or JS. WebP is preferred for smooth alpha transparency on modern websites. GIF transparency is binary.

## 5. Asset index

```
01-static/{icon,wordmark}/{light,dark}/{background,transparent}/
02-animated/{icon,wordmark}/{light,dark}/{background,transparent}/
03-banners/{banner,readme}/
```

- Static: 7 expressions × 2 lockups × 2 themes × 2 backgrounds = 56 designs in SVG and PNG.
- Animated logos: neutral × 2 lockups × 2 themes × 2 backgrounds = 8 designs in GIF, WebP, SVG, HTML.
- General banner: 1600×600, two themes, static PNG/SVG and animated GIF/WebP/SVG/HTML.
- README banner: 1280×480, same theme/format coverage.
- All icon and wordmark exports: exactly 500×500 px (SVG width/height and viewBox also 500×500).

## 6. Implementation instructions for coding agents

1. Read the root `AGENTS.md` in the SlideBreeze repository. Audit existing asset, documentation and publishing conventions first. Do not commit the entire kit automatically; select only assets needed in the repository. Suggested location: `assets/brand/` (adapt if existing convention differs).
2. Redesign `README.md` and `README.es.md`: start with responsive light/dark animated README banner, existing status and installation instructions, clear descriptor, quickstart, agent workflow, product demos (Feature Tour, Radar, Adapter Lab), capabilities, docs, license. Use actual relative paths. Preserve existing links and accurate early-release/cross-platform caveats.
3. Keep quickstart copy functional and test commands on the current checkout. The root README mentions published packages, while the existing getting-started guide includes pre-release instructions; reconcile version-dependent statements. Check CLI PDF flags against source, not stale prose.
4. Landing: use the general hero composition as direction; add real procedural eyes with the supplied HTML as source, preferably a reusable component with timer cleanup on unmount. Include CTA to get started and see examples, a real offline HTML demo, a code/content pair and quality loop (`validate` → `check` → fix). Avoid fake benchmarks and fabricated testimonials.
5. Keep static icon for favicon/avatar/social preview. Generate extra small favicons only if needed. Avoid forcing SlideBreeze branding onto user presentations.
6. Test images, theme switching, responsive layout, motion preference, keyboard accessibility and all links; inspect actual GitHub rendering after push. Run repository lint/tests relevant to changed files. No push or npm publish without explicit authorization.

## 7. GitHub README snippet

Copy the two README GIF files to `assets/brand/` first. The markup below supports light/dark GitHub themes; verify the paths once installed.

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/slidebreeze-readme-dark-animated.gif">
  <source media="(prefers-color-scheme: light)" srcset="assets/brand/slidebreeze-readme-light-animated.gif">
  <img alt="SlideBreeze — Ideas in motion. The open-source presentation framework built for AI agents." src="assets/brand/slidebreeze-readme-light-animated.gif" width="1280">
</picture>
```

## 8. Sources and limits

- https://github.com/DavidTorro/SlideBreeze
- https://github.com/DavidTorro/SlideBreeze/blob/main/packages/slidebreeze/src/cli/commands/pdf.ts
- https://github.com/DavidTorro/SlideBreeze/blob/main/examples/feature-tour/README.md
- https://github.com/DavidTorro/SlideBreeze/blob/main/examples/radar/README.md
- https://github.com/DavidTorro/SlideBreeze/blob/main/examples/adapter-lab/README.md

Asset verification: file dimensions, transparency and GIF/WebP frame counts are checked locally; motion and reduced-motion behavior sampled in Chromium with inline document content. GitHub deployment has not been performed or verified. Brand trademark clearance is outside this kit.
