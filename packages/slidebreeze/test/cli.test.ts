// @vitest-environment node
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runBin } from "./cli-helpers.ts";

const version = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
).version;
// Real path: on macOS the temp folder is a link, and the command reports real paths.
const empty = realpathSync(mkdtempSync(join(tmpdir(), "slidebreeze-cli-empty-")));

afterAll(() => {
  rmSync(empty, { recursive: true, force: true });
});

describe("the slidebreeze command", () => {
  it("prints the package version", () => {
    const result = runBin(["--version"]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain(`slidebreeze/${version}`);
  });

  it("lists its commands in --help", () => {
    const result = runBin(["--help"]);
    expect(result.status).toBe(0);
    for (const command of ["dev", "build", "add"]) {
      expect(result.stdout).toMatch(new RegExp(`^\\s+${command}\\b`, "m"));
    }
  });

  it("shows the help of one command", () => {
    const result = runBin(["build", "--help"]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("slidebreeze build [folder]");
  });

  it("suggests the command meant by a typo and fails", () => {
    const result = runBin(["biuld"]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("`biuld` is not a slidebreeze command. Did you mean `build`?");
  });

  it("fails outside a project with a clear message and no stack trace", () => {
    const result = runBin(["build"], { cwd: empty });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`No presentation.json in ${empty}`);
    expect(result.stderr).toContain("pnpm create slidebreeze");
    expect(result.stderr).not.toMatch(/^\s+at /m);
  });

  it("fails on an unknown option", () => {
    const result = runBin(["build", "--fast"], { cwd: empty });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("--fast");
  });
});
