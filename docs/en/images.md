# Image coordinates workflow

Keep slide images and their coordinates together in `text.yaml`. The inspector is local authoring
software: its server, UI and SVG annotations never ship in the presentation runtime.

## 1. Add an image

From the presentation folder:

```bash
pnpm slidebreeze add image intro ./screenshots/workflow.png --key workflow_screenshot
```

This copies `workflow.png` into the folder of slide `intro` and adds:

```yaml
workflow_screenshot:
  file: workflow.png
```

Without `--key`, the key is `image`. A missing slide, occupied key or existing destination filename
is an error; nothing is overwritten. Choose another key or rename the source file first. The
manifest is unchanged. Existing YAML comments and other keys are preserved. `validate` checks
nested `file` paths too; the build embeds them just like other YAML image paths.

## 2. Inspect at original size

```bash
pnpm slidebreeze inspect intro --key workflow_screenshot
```

A loopback server starts on a free port and opens your browser. The image is shown at its original
pixel size on a neutral background, not scaled to the slide canvas. Scroll for large images.
Only the chosen image is served, not the project folder. Keep the terminal open; Ctrl+C stops it.

- **Crop:** drag a rectangle. Coordinates are `[x, y, width, height]` in original image pixels.
- **Zoom target:** drag a smaller rectangle inside the crop. Changing crop clears the old target.
- **Hotspot:** type a label, select Hotspot, then click a point.
- **Group:** type a label and drag a rectangle. At most eight groups are allowed.
- **Reset:** clears annotations and restores the crop to the full image.
- **C / Copy:** prints YAML in the terminal without modifying the file.
- **S / Save:** saves coordinates inside the selected image object in `text.yaml`, retaining
  `file`, other fields, unrelated content and comments. Each save re-reads the file to preserve
  edits made while the inspector was open. If the file reference changed, reopen inspect.

C/S shortcuts do not fire while typing in an input. Coordinates must stay inside the image;
zoom must be smaller than and contained in crop. Hotspots and groups need labels.

You can also inspect a standalone image, even outside a presentation:

```bash
pnpm slidebreeze inspect ./screenshot.png
```

Standalone mode supports terminal copy. It has no YAML target, so Save explains that you must
use slide mode to save automatically. Copy the printed YAML yourself if needed.

## 3. Use the coordinates

The saved object has this shape (no extra `inspect` nesting):

```yaml
workflow_screenshot:
  file: screenshot.png
  crop: [120, 80, 1600, 820]
  zoom_target: [340, 200, 480, 320]
  hotspots:
    - { x: 450, y: 310, label: "Schedule node" }
    - { x: 820, y: 310, label: "GET GitHub" }
  groups:
    - { box: [340, 200, 480, 320], label: "Read" }
    - { box: [860, 180, 520, 360], label: "Local AI" }
```

`zoom_target` is optional until drawn; hotspots and groups may be empty lists. Read these values
from `text.workflow_screenshot` in `slide.tsx`. For example, an image uses
`<img src={text.workflow_screenshot.file} alt={text.workflow_screenshot.alt} />` after adding an
`alt` description to the YAML. Pass crop and zoom tuples to `ZoomPan` or use the labelled points
and boxes for your own overlay; see the [visual components](visuals.md). Image coordinates are
not slide-canvas coordinates: scale/translate any custom overlay along with the image.

Run `pnpm slidebreeze validate` and `pnpm slidebreeze check` after integrating the image.
See the [CLI reference](cli.md) for all command options and thumbnail previews.
