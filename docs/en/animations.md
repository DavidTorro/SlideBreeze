# Animations

`animate` says **how** an element appears; `step` says **when**. Without a step,
entrances play when entering a slide forward. A step without `animate` fades in.

The existing presets remain available: `fade`, `fade-up`, `fade-down`, `fade-left`,
`fade-right`, `zoom`, `blur`, `pop`, `draw`, `count`, `grow`, `grow-x`.
`fade-up` moves up 48 canvas pixels; `pop` now springs from scale .85 to the
original design with `cubic-bezier(.3, 1.6, .5, 1)` (600 ms scale, 500 ms opacity).
Use fade-up for a quiet entrance and pop for cards, logos or a key number.

## Timing

Every preset accepts optional JSX attributes `animate-delay={ms}` and
`animate-duration={ms}`: finite, nonnegative numbers in milliseconds. Explicit
delay replaces that preset's default delay and adds to `stagger`. Duration replaces
the preset's default duration (for typewriter, the writing time, excluding the cursor tail).
Without overrides, existing timing stays unchanged except for the revised pop.

`stagger={80}` delays direct animated children by 80 ms. A container with both
`animate` and `stagger` hands its animation and timing to its children; a child's
own animation or timing wins. Split-words and code-reveal manage their own words
and lines rather than handing the effect to rich-text children.

## Words and typing

```tsx
// Inside defineSlide(({ text }) => ...); content stays in text.yaml.
<section>
  <h1 animate="split-words" stagger={55}>
    {text.title}
  </h1>
  <h2 step={1} animate="split-words" animate-duration={700}>
    {text.section}
  </h2>
  <p step={2} animate="typewriter" animate-speed={38} animate-delay={900}>
    {text.quote}
  </p>
</section>;
```

- **split-words**: headings (`h1`–`h3`) rise word by word from overflow-hidden
  masks, `translateY(1.1em)` to zero. Word spacing is 55 ms by default;
  `stagger` configures it. Wrapping happens only in the live runtime DOM, keeps
  YAML bold/italic markup, and is removed when the effect ends.
- **typewriter**: text is revealed one Unicode character at a time (38 ms per
  character, default start delay 900 ms). `animate-speed` changes the speed;
  `animate-duration` overrides the total writing time. A blinking `▍` cursor
  disappears 1200 ms after writing. A hidden copy reserves the final text size.

## Photography

```tsx
<img
  src={text.photo}
  alt={text.description}
  animate="ken-burns"
  animate-direction="zoom-in"
  animate-duration={2200}
/>;
```

**ken-burns** starts after 200 ms, runs for 2200 ms with `ease-out`, and accepts:

| `animate-direction` | Motion             |
| ------------------- | ------------------ |
| `zoom-in` (default) | scale 1.06 → 1     |
| `zoom-out`          | scale 1 → 1.06     |
| `pan-left`          | translateX 3% → 0  |
| `pan-right`         | translateX −3% → 0 |

Use a clipping wrapper around full-bleed photographs if needed.

## Code and prompts

```tsx
import { CodePanel } from "slidebreeze/visuals";

<CodePanel
  label={text.promptLabel}
  lines={text.promptLines}
  activeLines={[2]}
  animate="code-reveal"
  animate-delay={400}
/>;
```

**code-reveal** works on CodePanel or its wrapper. Lines enter from −16 px with
opacity, starting at 400 ms and spaced 70 ms apart. Highlighted lines receive a
700 ms background wipe using a temporary `scaleX` layer, never background-size.
The authored code and highlighting remain intact after cleanup.

## Navigation and accessibility

All effects use the managed Web Animations lifecycle: rapid navigation finishes
immediately; backward navigation, overview thumbnails and cleanup show original
content. Temporary text and layers are restored on finish, cancellation and refresh.
The exported HTML is not pre-split or rewritten. No build-time dependency enters
the runtime. New effects animate only transform, opacity and filter.

With reduced motion, every effect becomes an opacity-only **200 ms fade**, retaining
stagger and explicit delays, with complete text and no cursor, masks or wipe layers.
Without Web Animations support, the original final content is shown immediately.
