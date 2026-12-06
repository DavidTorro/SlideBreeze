---
"slidebreeze": patch
---

Styles, theme, fonts and icons. Tailwind v4 is built in: classes are read from each slide's code
and only the ones used are embedded in the single HTML. The theme of `presentation.json` becomes
Tailwind theme variables, so `bg-accent`, `text-muted` or `font-heading` paint its values. Sizes
are doubled for the 1920 px canvas (1 rem = 32 px: `text-base` is 32 px, `p-1` 8 px), and screen
variants (`sm:` to `2xl:`) and `dark:` generate nothing, so a slide looks the same everywhere.
Slides start from Tailwind's reset, with 96/72/48 px `h1`–`h3` and 32 px text when they have no
classes. A slide's optional `style.css` applies only to that slide, `@keyframes` included, and
`styles/global.css` goes through Tailwind (`@apply`, `@utility`) inside the canvas; neither may
style `html`, `body` or `:root`, nor use `@theme`. Inter (OFL) is bundled as the default font.
Icons come from Lucide: `import { ArrowRight } from "slidebreeze/icons"`, inline SVG in the text
color, only the imported ones embedded.
