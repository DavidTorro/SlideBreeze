import { writeFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { Document, isSeq, visit } from "yaml";
import { z } from "zod";
import { CliError } from "../cli/errors.ts";
import { type ImageTarget, imageDocument } from "./image.ts";

const pixel = z.number().int().nonnegative();
const box = z.tuple([pixel, pixel, z.number().int().positive(), z.number().int().positive()]);
const label = z.string().trim().min(1).max(200);
const schema = z
  .object({
    crop: box,
    zoom_target: box.optional(),
    hotspots: z.array(z.object({ x: pixel, y: pixel, label }).strict()),
    groups: z.array(z.object({ box, label }).strict()).max(8),
  })
  .strict();
export type Coordinates = z.infer<typeof schema>;
type Box = Coordinates["crop"];

const inside = (a: Box, b: Box): boolean =>
  a[0] >= b[0] && a[1] >= b[1] && a[0] + a[2] <= b[0] + b[2] && a[1] + a[3] <= b[1] + b[3];

/** Validate at the server boundary too: the UI is not a trusted writer of the YAML. */
export function coordinates(input: unknown, size: { width: number; height: number }): Coordinates {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new CliError(`Invalid coordinates: ${parsed.error.message}`);
  const data = parsed.data;
  const image: Box = [0, 0, size.width, size.height];
  if (
    !inside(data.crop, image) ||
    data.groups.some((g) => !inside(g.box, image)) ||
    data.hotspots.some((h) => h.x >= size.width || h.y >= size.height)
  ) {
    throw new CliError("Coordinates must stay inside the image.");
  }
  if (
    data.zoom_target &&
    (!inside(data.zoom_target, data.crop) ||
      data.zoom_target[2] * data.zoom_target[3] >= data.crop[2] * data.crop[3])
  ) {
    throw new CliError("zoom_target must be smaller than and inside crop.");
  }
  return data;
}

/** Keep pixel tuples compact, matching the documented S5 shape. */
function compact<T>(node: T): T {
  visit(node as Parameters<typeof visit>[0], {
    Seq(_key, seq) {
      if (
        seq.items.every(
          (item) => !isSeq(item) && typeof (item as { value?: unknown })?.value === "number",
        )
      ) {
        seq.flow = true;
      }
    },
  });
  return node;
}

/** Re-read on copy/save so stale coordinates cannot silently attach to a different file. */
function currentDocument(target: ImageTarget) {
  if (!target.yaml) return undefined;
  const doc = imageDocument(target.yaml);
  const file = doc.getIn([target.key, "file"]);
  if (typeof file !== "string" || resolve(dirname(target.yaml), file) !== target.image) {
    throw new CliError("The image key changed while inspect was open; reopen inspect.");
  }
  return doc;
}

export function saveCoordinates(target: ImageTarget, data: Coordinates): void {
  const doc = currentDocument(target);
  if (!target.yaml || !doc) {
    throw new CliError(
      "This image has no text.yaml target. Use inspect <slide-id> [--key <key>] to save; C prints YAML.",
    );
  }
  for (const field of ["crop", "zoom_target", "hotspots", "groups"] as const) {
    const value = data[field];
    if (value === undefined) doc.deleteIn([target.key, field]);
    else doc.setIn([target.key, field], compact(doc.createNode(value)));
  }
  writeFileSync(target.yaml, doc.toString());
}

export function coordinatesYaml(target: ImageTarget, data: Coordinates): string {
  const file = currentDocument(target)?.getIn([target.key, "file"]) ?? basename(target.image);
  const doc = new Document();
  doc.set(target.key, compact(doc.createNode({ file, ...data })));
  return doc.toString();
}
