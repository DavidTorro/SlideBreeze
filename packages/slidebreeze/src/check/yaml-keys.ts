import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { LineCounter, parseDocument } from "yaml";

/** Where a key's value starts in a `text.yaml`: `line` and `column` from 1, as in reports. */
export type KeyPosition = { readonly line: number; readonly column: number };

/**
 * Finds the place of a key path (`title`, `points.0`, `a.b`) in a slide's `text.yaml`, to report it
 * as `file:line:column`. Each file is read once per run.
 */
export function createKeyFinder(
  root: string,
): (file: string, key: string) => KeyPosition | undefined {
  const files = new Map<string, ((path: string[]) => KeyPosition | undefined) | null>();
  const load = (file: string) => {
    try {
      const lineCounter = new LineCounter();
      const doc = parseDocument(readFileSync(resolve(root, file), "utf8"), { lineCounter });
      return (path: string[]): KeyPosition | undefined => {
        const segments = path.map((segment) => (/^\d+$/.test(segment) ? Number(segment) : segment));
        const node = doc.getIn(segments, true) as { range?: [number, number, number] } | undefined;
        if (!node?.range) return undefined;
        const { line, col } = lineCounter.linePos(node.range[0]);
        return { line, column: col };
      };
    } catch {
      return null;
    }
  };
  return (file, key) => {
    if (!files.has(file)) files.set(file, load(file));
    return files.get(file)?.(key.split(".")) ?? undefined;
  };
}
