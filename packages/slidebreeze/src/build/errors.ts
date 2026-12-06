import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, relative } from "node:path";
import { toPosix } from "./yaml-module.ts";

/** Where a compile error points: 1-based line, 0-based column, as Rolldown and Vite report them. */
interface Location {
  readonly file?: string;
  readonly line: number;
  readonly column: number;
}

/** The fields of the errors Vite, Rolldown and our plugins raise that the message is built from. */
interface ToolError {
  readonly message?: unknown;
  readonly id?: unknown;
  readonly loc?: Partial<Location>;
}

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");
/** Rolldown and Vite put the plugin name in front of the message: `[plugin slidebreeze] …`. */
const PLUGIN_PREFIX = /^\[(?:plugin[: ])?[\w:@/-]+\]\s*/;
/** Where the tools' own code frame (`╭─[ file ]`) or a stack trace starts inside a message. */
const MESSAGE_END = /\n\s*(?:╭─|at\s)/;

/** A hint line of Oxc and Rolldown messages: `help: …`, sometimes inside their frame. */
const HELP_LINE = /^\s*(?:[│|]\s*)?help:\s*(.+)$/gm;

/**
 * A few lines of `source` around a 1-based line, with a caret under the 0-based column:
 *
 *     1 | export default <div>;
 *       |                     ^
 */
export function codeFrame(source: string, line: number, column: number): string {
  // The newline that ends the file does not start one more line.
  const lines = source.replace(/\r?\n$/, "").split(/\r?\n/);
  const first = Math.max(1, line - 2);
  // An error can point just past the last line (a YAML file that ends too early).
  const last = Math.max(line, Math.min(lines.length, line + 1));
  const width = String(last).length;
  const rows: string[] = [];
  for (let number = first; number <= last; number++) {
    const marker = number === line ? ">" : " ";
    rows.push(`${marker} ${String(number).padStart(width)} | ${lines[number - 1] ?? ""}`.trimEnd());
    if (number === line) rows.push(`  ${" ".repeat(width)} | ${" ".repeat(column)}^`);
  }
  return rows.join("\n");
}

const isToolError = (value: unknown): value is ToolError =>
  typeof value === "object" && value !== null;

/** The message alone: no colors, no plugin name, no frame or stack trace of the tool. */
function cleanMessage(raw: string): { message: string; hints: string[] } {
  const text = raw
    .replace(ANSI, "")
    .replace(PLUGIN_PREFIX, "")
    // Vite names the importing file with a long relative path; the location already says it.
    .replace(/ from "[^"]*"(?=\. Does the file exist\?)/, "");
  const hints = [...text.matchAll(HELP_LINE)].map((match) => (match[1] ?? "").trim());
  const end = text.search(MESSAGE_END);
  const message = (end === -1 ? text : text.slice(0, end)).replace(HELP_LINE, "").trim();
  return { message, hints };
}

/** A path relative to the project, in POSIX form; files outside it keep their full path. */
function projectPath(root: string, file: string): string {
  const path = relative(root, file);
  return path.startsWith("..") || isAbsolute(path) ? toPosix(file) : toPosix(path);
}

/** One error as `file:line:column: message`, then the code frame and any hint of the tool. */
function formatOne(error: unknown, root: string): string {
  if (!isToolError(error) || typeof error.message !== "string") return String(error);
  const { message, hints } = cleanMessage(error.message);
  const rawFile = error.loc?.file ?? (typeof error.id === "string" ? error.id : undefined);
  const file = rawFile?.split("?")[0];
  const { line, column } = error.loc ?? {};
  if (file === undefined) return [message, ...hints.map((hint) => `Hint: ${hint}`)].join("\n");

  const path = projectPath(root, file);
  const hasLocation = typeof line === "number" && typeof column === "number";
  const where = hasLocation ? `${path}:${line}:${column + 1}` : path;
  // Our own messages often name the file already ("slides/01-intro/style.css:2:1: …").
  const head = message.startsWith(path) ? message : `${where}: ${message}`;
  const frame =
    hasLocation && existsSync(file) ? codeFrame(readFileSync(file, "utf8"), line, column) : "";
  return [head, frame, ...hints.map((hint) => `Hint: ${hint}`)].filter(Boolean).join("\n\n");
}

/**
 * The message of a failed build or of a module that does not compile in `dev`, in the same form
 * everywhere (terminal, the slide in `dev`): `file:line:column: message`, a code frame, the hint.
 * Paths are relative to the project; the tools' stack traces are left out.
 *
 * @param root Absolute path of the presentation root.
 */
export function formatBuildError(error: unknown, root: string): string {
  const errors =
    isToolError(error) && Array.isArray((error as { errors?: unknown }).errors)
      ? ((error as { errors: unknown[] }).errors as unknown[])
      : [error];
  return errors.map((item) => formatOne(item, root)).join("\n\n");
}
