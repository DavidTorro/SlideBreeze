import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { slideDir } from "../build/project.ts";
import type { Presentation } from "../schema/presentation.ts";

/**
 * The project file a URL of the `dev` server serves (`/slides/01-intro/slide.tsx?t=1` →
 * `slides/01-intro/slide.tsx`), or undefined for anything else (the runtime, Vite's own modules).
 */
export function projectFile(url: string, origin: string, root: string): string | undefined {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  if (parsed.origin !== origin || parsed.pathname.startsWith("/@")) return undefined;
  const file = decodeURIComponent(parsed.pathname).replace(/^\/+/, "");
  if (file === "" || file.split("/").includes("..")) return undefined;
  return existsSync(resolve(root, file)) ? file : undefined;
}

/** The first project file named in a stack trace or a message. */
export function fileInStack(stack: string, origin: string, root: string): string | undefined {
  for (const match of stack.matchAll(/https?:\/\/[^\s)]+/g)) {
    const url = match[0].replace(/:\d+(?::\d+)?$/, "");
    const file = projectFile(url, origin, root);
    if (file) return file;
  }
  return undefined;
}

/** The id of the slide whose folder holds a project file. */
export function slideOfFile(presentation: Presentation, file: string): string | undefined {
  return presentation.slides.find((slide) => file.startsWith(`${slideDir(slide.dir)}/`))?.id;
}

/** The design file of a slide, where problems without a better place are reported. */
export function slideFile(presentation: Presentation, id: string): string {
  const slide = presentation.slides.find((candidate) => candidate.id === id);
  return slide ? `${slideDir(slide.dir)}/slide.tsx` : "presentation.json";
}
