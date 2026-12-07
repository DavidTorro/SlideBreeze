# My Talk

A presentation made with SlideBreeze: each slide is a folder in `slides/` with its design
(`slide.tsx`) and its words (`text.yaml`). The result is one HTML file that opens anywhere, even
offline.

## Start

```bash
pnpm install
pnpm dev
```

`pnpm dev` prints a local address: open it and the slides update each time you save. Use → and ←
to move, F for full screen and H for an overview of every slide.

## Change the words

Open the `text.yaml` of a slide, change the text and save. `**bold**` and `*italic*` work. `notes`
are your speaker notes: they are never shown on the slide.

## Make it with an AI agent

Open this folder with your AI coding agent (Claude Code, Codex, Cursor…) and describe the talk you
want. `AGENTS.md` tells it how SlideBreeze works and how to check its own slides.

## Commands

| Command                           | What it does                                            |
| --------------------------------- | ------------------------------------------------------- |
| `pnpm dev`                        | Live preview                                            |
| `pnpm slidebreeze add slide data` | Adds a slide called `data` at the end                   |
| `pnpm validate`                   | Reviews the files in under a second                     |
| `pnpm check`                      | Takes a screenshot of every step and looks for problems |
| `pnpm build`                      | Writes `output/<id>.html`, the file you share           |
