# Themes

Set theme tokens in `presentation.json`. Each color creates `--color-<name>` and Tailwind utilities such as `bg-bg` and `text-accent`; each font role creates `--font-<role>` and `font-<role>`. The canvas uses `bg`, `text` and the `body` font. Without a body font, SlideBreeze embeds Inter.

## Optional dark/light toggle

Keep the existing `colors`, `fonts` and `letterbox` as the base theme and add `dark` token overrides:

```json
{
  "theme": {
    "colors": { "bg": "#FFFFFF", "text": "#111111", "accent": "#2563EB" },
    "fonts": { "body": "Inter", "heading": "Inter" },
    "letterbox": "#DDDDDD",
    "dark": {
      "colors": { "bg": "#14141F", "text": "#F1EFE8", "accent": "#5DCAA5" },
      "letterbox": "#0B0B12"
    }
  }
}
```

Only decks with `theme.dark` show the accessible ☀/🌙 button at the top-right. Click it or press **T** to toggle the root `dark` class. The choice is saved in localStorage per presentation ID and restored on reopening; if browser storage is unavailable, toggling still works for that session. The initial mode is the base theme, not the operating system's preference.

Dark values override only the specified tokens; other colors and font roles inherit the base theme. `dark.fonts` uses the same role-to-family object as `fonts`; fonts for both modes are embedded in the offline HTML. Put custom font files and their free licenses in `assets/fonts/`, or let the build resolve the named families as usual.

An explicit `dark.letterbox` overrides the bands. Otherwise the base `letterbox` is inherited; if neither is set, the bands derive from the effective background, which must be hexadecimal. Token-based slide designs and automatic chapter covers follow the chosen theme. Hardcoded colors do not change automatically.

`dark:` Tailwind variants use the explicit root class only when `theme.dark` exists. Without it, those variants remain disabled and existing decks keep their appearance.

Build with `pnpm slidebreeze build --no-toggle` to remove both the button and the T shortcut. The deck then stays in its base theme, ignoring saved preferences. The button is excluded from print and PDF pages.
