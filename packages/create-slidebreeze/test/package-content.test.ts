import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("packs the required template dotfile but no generated caches or output (spec §21)", () => {
  // pnpm test supplies its JS entry; invoking it with Node also works with Windows .cmd shims.
  const pnpm = process.env.npm_execpath;
  if (!pnpm) throw new Error("Run this package test through pnpm test, not pnpm exec vitest.");
  const scratch = mkdtempSync(join(tmpdir(), "slidebreeze-package-content-"));
  const source = fileURLToPath(new URL("../", import.meta.url));
  const target = join(scratch, "packages/create-slidebreeze");
  const template = join(scratch, "templates/default");
  try {
    mkdirSync(join(target, "scripts"), { recursive: true });
    mkdirSync(template, { recursive: true });
    for (const file of ["package.json", "LICENSE", "README.md"]) {
      cpSync(join(source, file), join(target, file));
    }
    cpSync(join(source, "scripts/copy-template.js"), join(target, "scripts/copy-template.js"));
    cpSync(
      new URL("../../../templates/default/.gitignore", import.meta.url),
      join(template, ".gitignore"),
    );
    for (const file of [
      "AGENTS.md",
      "CLAUDE.md",
      "presentation.json",
      "slides/01-intro/text.yaml",
    ]) {
      mkdirSync(join(template, file, ".."), { recursive: true });
      writeFileSync(join(template, file), "required template content\n");
    }
    for (const dir of [".slidebreeze/types", ".slidebreeze/check", "output", "node_modules/fake"]) {
      mkdirSync(join(template, dir), { recursive: true });
      writeFileSync(join(template, dir, "generated.txt"), "not for publication\n");
    }
    const copy = spawnSync(process.execPath, ["scripts/copy-template.js"], {
      cwd: target,
      encoding: "utf8",
    });
    expect(copy.status, copy.stderr).toBe(0);
    expect(copy.stderr).toBe("");
    expect(copy.stdout).toBe(
      "Template copied: templates/default → packages/create-slidebreeze/template/\n",
    );
    const pack = spawnSync(process.execPath, [pnpm, "pack", "--pack-destination", scratch], {
      cwd: target,
      encoding: "utf8",
      timeout: 60_000,
    });
    expect(pack.status, pack.stderr).toBe(0);
    const { version } = JSON.parse(readFileSync(join(target, "package.json"), "utf8"));
    const archive = spawnSync("tar", ["-tzf", join(scratch, `create-slidebreeze-${version}.tgz`)], {
      encoding: "utf8",
    });
    expect(archive.status, archive.stderr).toBe(0);
    const names = archive.stdout.trim().split(/\r?\n/);
    expect(names).toEqual(
      expect.arrayContaining([
        "package/LICENSE",
        "package/README.md",
        "package/template/.gitignore",
        "package/template/AGENTS.md",
        "package/template/CLAUDE.md",
        "package/template/presentation.json",
        "package/template/slides/01-intro/text.yaml",
      ]),
    );
    expect(
      names.filter((name) => /\/(?:node_modules|\.slidebreeze|output)(?:\/|$)/.test(name)),
    ).toEqual([]);
    expect(readFileSync(join(template, ".gitignore"), "utf8")).toContain(".slidebreeze/");
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}, 90_000);
