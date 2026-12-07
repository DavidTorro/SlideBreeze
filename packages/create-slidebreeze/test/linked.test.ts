import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { packageVersion } from "../src/main.ts";
import { slidebreezeDependency } from "../src/source.ts";

const BIN = fileURLToPath(new URL("../src/bin.ts", import.meta.url));
const LOCAL_SLIDEBREEZE = realpathSync(
  fileURLToPath(new URL("../../slidebreeze", import.meta.url)),
);

/** Runs a command as a terminal would, in a project outside the repository. */
function run(command: string, args: readonly string[], cwd: string) {
  return spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
    shell: process.platform === "win32",
    timeout: 120_000,
  });
}

describe("where slidebreeze comes from (spec §21)", () => {
  it("is the local package, linked, when run from the repository", () => {
    expect(slidebreezeDependency()).toBe(`link:${LOCAL_SLIDEBREEZE}`);
  });

  it("is the same version as create-slidebreeze once published", () => {
    const elsewhere = realpathSync(mkdtempSync(join(tmpdir(), "create-slidebreeze-none-")));
    expect(slidebreezeDependency(elsewhere)).toBe(packageVersion());
    rmSync(elsewhere, { recursive: true, force: true });
  });
});

describe("a project created from the repository, outside it (spec §21)", () => {
  let cwd = "";
  let root = "";

  beforeAll(() => {
    cwd = realpathSync(mkdtempSync(join(tmpdir(), "create-slidebreeze-linked-")));
    root = join(cwd, "linked-talk");
  });

  afterAll(() => {
    rmSync(cwd, { recursive: true, force: true });
  });

  it("is created with slidebreeze linked to the local package", () => {
    const result = run(process.execPath, [BIN, "linked-talk"], cwd);
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    expect(pkg.dependencies.slidebreeze).toBe(`link:${LOCAL_SLIDEBREEZE}`);
  });

  it("installs, validates, type-checks and builds with the linked package", () => {
    // `--prefer-offline`: the store already has what the repository installed.
    const install = run("pnpm", ["install", "--prefer-offline"], root);
    expect(install.status, install.stderr || install.stdout).toBe(0);
    expect(realpathSync(join(root, "node_modules/slidebreeze"))).toBe(LOCAL_SLIDEBREEZE);

    const validate = run("pnpm", ["slidebreeze", "validate"], root);
    expect(validate.stdout).toContain("No problems found.");
    expect(validate.status).toBe(0);

    const typecheck = run("pnpm", ["typecheck"], root);
    expect(typecheck.status, typecheck.stdout + typecheck.stderr).toBe(0);

    const build = run("pnpm", ["build"], root);
    expect(build.status, build.stderr).toBe(0);
    expect(existsSync(join(root, "output/linked-talk.html"))).toBe(true);
  }, 240_000);
});
