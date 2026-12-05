/**
 * Builds a presentation into one self-contained HTML file: `node build.ts [root]`.
 * Phase 0 repo script; the `slidebreeze build` command replaces it in phase 2.
 */
import { relative, resolve } from "node:path";
import { buildHtml } from "../build/build-html.ts";

const root = resolve(process.argv[2] ?? ".");
const { file, html } = await buildHtml(root);
const size = (Buffer.byteLength(html) / 1024).toFixed(1);
console.log(`slidebreeze: wrote ${relative(process.cwd(), file)} (${size} KB)`);
