import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { packageVersion } from "./main.ts";

/**
 * Where the template and `slidebreeze` come from (spec §21). Until the packages are published
 * (phase 4), `create-slidebreeze` runs from the repository: it copies `templates/default/` and links
 * the new project to the local `packages/slidebreeze` with `link:`. Published, the template travels
 * inside this package and the project depends on the `slidebreeze` of the same version.
 */
const REPO_TEMPLATE = fileURLToPath(new URL("../../../templates/default", import.meta.url));
const PACKAGED_TEMPLATE = fileURLToPath(new URL("../template", import.meta.url));
const REPO_SLIDEBREEZE = fileURLToPath(new URL("../../slidebreeze", import.meta.url));

/** The template folder to copy. */
export function templateDir(): string {
  return existsSync(PACKAGED_TEMPLATE) ? PACKAGED_TEMPLATE : REPO_TEMPLATE;
}

/** Whether a folder holds the `slidebreeze` package (in the repository, next to this one). */
function isSlidebreeze(folder: string): boolean {
  const manifest = join(folder, "package.json");
  if (!existsSync(manifest)) return false;
  return (JSON.parse(readFileSync(manifest, "utf8")) as { name?: string }).name === "slidebreeze";
}

/**
 * The `slidebreeze` dependency of a new project: from the repository, a link to the local package;
 * published, the same version as this package.
 *
 * @param local Where the local package would be; tests pass another folder.
 */
export function slidebreezeDependency(local: string = REPO_SLIDEBREEZE): string {
  return isSlidebreeze(local) ? `link:${local}` : packageVersion();
}
