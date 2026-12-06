import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { type ParsedYaml, parseYaml, TextYamlError } from "../build/yaml-module.ts";
import type { ReportIssue } from "../cli/report.ts";
import { CODE_EXTENSIONS, type CodeFile, parseCode } from "./code.ts";
import type { SlideRef } from "./manifest.ts";
import { type TextUsage, textUsage } from "./text-usage.ts";

/** A slide folder read once for every rule. */
export interface LoadedSlide {
  readonly ref: SlideRef;
  /** `slides/01-intro/text.yaml`. */
  readonly yamlFile: string;
  /** The YAML and where its keys are; undefined when it cannot be read (already reported). */
  readonly yaml: ParsedYaml | undefined;
  /** Every code file of the folder that parses: `slide.tsx` and any helper next to it. */
  readonly code: readonly CodeFile[];
  /** The texts `slide.tsx` reads; undefined when it does not parse or has no `defineSlide`. */
  readonly usage: TextUsage | undefined;
  /** `slide.tsx`, when it parses. */
  readonly main: CodeFile | undefined;
  /** Syntax errors of the YAML and the code. */
  readonly issues: readonly ReportIssue[];
}

/** Code files under a folder, like Tailwind's `**\/*.{tsx,ts,jsx,js}` (styles.ts). */
function codeFiles(folder: string, prefix = ""): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith(".") || entry.name === "node_modules") return [];
    const path = `${prefix}${entry.name}`;
    if (entry.isDirectory()) return codeFiles(join(folder, entry.name), `${path}/`);
    return CODE_EXTENSIONS.some((extension) => entry.name.endsWith(extension)) ? [path] : [];
  });
}

/** Reads and parses a slide's `text.yaml` and code files. */
export function loadSlide(root: string, ref: SlideRef): LoadedSlide {
  const issues: ReportIssue[] = [];
  const folder = resolve(root, ref.dir);
  const yamlFile = `${ref.dir}/text.yaml`;

  let yaml: ParsedYaml | undefined;
  try {
    yaml = parseYaml(readFileSync(resolve(root, yamlFile), "utf8"), yamlFile);
  } catch (error) {
    if (!(error instanceof TextYamlError)) throw error;
    issues.push({
      severity: "error",
      rule: "yaml-syntax",
      file: yamlFile,
      ...(error.line === undefined ? {} : { line: error.line }),
      ...(error.column === undefined ? {} : { column: error.column + 1 }),
      slide: ref.id,
      message: error.message,
    });
  }

  const code: CodeFile[] = [];
  for (const name of codeFiles(folder).sort()) {
    const file = `${ref.dir}/${name}`;
    const parsed = parseCode(file, readFileSync(resolve(root, file), "utf8"), ref.id);
    if ("issue" in parsed) issues.push(parsed.issue);
    else code.push(parsed.code);
  }
  const main = code.find((each) => each.file === `${ref.dir}/slide.tsx`);
  const usage = main === undefined ? undefined : textUsage(main.ast);
  return { ref, yamlFile, yaml, code, usage, main, issues };
}
