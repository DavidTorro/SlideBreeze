// Copies templates/default/ → packages/create-slidebreeze/template/ as part of `pnpm build`.
// The compiled bin looks for `../template` (relative to dist/) when running from npm.
import { cpSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const src = join(root, "templates", "default");
const dest = fileURLToPath(new URL("../template", import.meta.url));

if (existsSync(dest)) rmSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
console.log(`Template copied: templates/default → packages/create-slidebreeze/template/`);
