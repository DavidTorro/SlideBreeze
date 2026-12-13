// @vitest-environment node
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

// Resolve the adapter used by the release CLI, without depending on pnpm's store layout.
const require = createRequire(import.meta.url);
const cli = createRequire(require.resolve("@changesets/cli"));
const release = createRequire(cli.resolve("@changesets/apply-release-plan"));
const formatter = pathToFileURL(release.resolve("@changesets/format")).href;

describe("release formatter", () => {
  it.each([
    { selection: "biome", includeJson: true },
    { selection: undefined, includeJson: true },
    { selection: undefined, includeJson: false },
  ] as const)(
    "runs Biome with formatter=$selection and supported files=$includeJson",
    ({ selection, includeJson }) => {
      const cwd = mkdtempSync(join(tmpdir(), "slidebreeze-release-formatter-"));
      try {
        writeFileSync(join(cwd, "package.json"), '{"packageManager":"pnpm@10.13.1"}\n');
        writeFileSync(
          join(cwd, "biome.json"),
          JSON.stringify({ formatter: { indentStyle: "space", indentWidth: 2 } }),
        );
        const json = join(cwd, "release notes.json");
        const changelog = join(cwd, "CHANGELOG.md");
        const markdown = "# Changelog\n\n- Keep release notes intact.\n";
        writeFileSync(json, '{"release":true}');
        writeFileSync(changelog, markdown);
        const result = spawnSync(
          process.execPath,
          [
            "--input-type=module",
            "--eval",
            `import { format } from ${JSON.stringify(formatter)};
const formatted = await format(${JSON.stringify(includeJson ? [json, changelog] : [changelog])}, ${JSON.stringify({ cwd, formatter: selection })});
console.log(JSON.stringify({ formatted }));`,
          ],
          { cwd, encoding: "utf8", timeout: 20_000 },
        );
        expect(result.error).toBeUndefined();
        expect(result.status, result.stderr).toBe(0);
        expect(result.stdout).toBe('{"formatted":true}\n');
        expect(result.stderr).toBe("");
        // A changed JSON file proves --write ran; Markdown exercises the release's
        // unsupported-file path and must not fail or rewrite the changelog.
        expect(readFileSync(json, "utf8")).toBe(
          includeJson ? '{ "release": true }\n' : '{"release":true}',
        );
        expect(readFileSync(changelog, "utf8")).toBe(markdown);
      } finally {
        rmSync(cwd, { recursive: true, force: true });
      }
    },
    30_000,
  );
});
