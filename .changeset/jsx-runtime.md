---
"slidebreeze": patch
---

Add the JSX runtime (JSX → DOM without React), `defineSlide` with `text` loaded from each slide's
`text.yaml`, rich text (`**bold**`, `*italic*`), image paths resolved from the slide folder, and a
Vite plugin that serves the first slide of `presentation.json` in `dev`.
Slides can type their texts with `import type { Text } from "./text.yaml"` and
`defineSlide<Text>(...)`: types are generated from each `text.yaml` into `.slidebreeze/types/`.
