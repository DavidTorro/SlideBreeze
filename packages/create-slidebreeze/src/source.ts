import { existsSync, readFileSync } from "node:fs";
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

/** Whether this command runs from the SlideBreeze repository, next to `packages/slidebreeze`. */
function inRepository(): boolean {
  const manifest = `${REPO_SLIDEBREEZE}/package.json`;
  if (!existsSync(manifest)) return false;
  return (JSON.parse(readFileSync(manifest, "utf8")) as { name?: string }).name === "slidebreeze";
}

/** The `slidebreeze` dependency of a new project: the local package, or this same version. */
export function slidebreezeDependency(): string {
  return inRepository() ? `link:${REPO_SLIDEBREEZE}` : packageVersion();
}
