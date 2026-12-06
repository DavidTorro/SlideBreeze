import { type ChildProcess, spawn } from "node:child_process";
import { cpSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The `slidebreeze` command of the framework package (its `bin`). */
export const CLI = fileURLToPath(
  new URL("../../../packages/slidebreeze/src/cli/bin.ts", import.meta.url),
);

export interface DevServer {
  /** The temporary copy of the fixture that `dev` serves; tests may change its files. */
  readonly root: string;
  readonly url: string;
  /** Everything `dev` printed so far: what an AI reads in its terminal. */
  readonly output: () => string;
  stop(): Promise<void>;
}

/**
 * Copies a framework fixture to a temporary folder and runs `slidebreeze dev` on it, so tests can
 * break and fix its files without touching the repository.
 */
export async function startDev(fixture: string, port: number): Promise<DevServer> {
  const source = fileURLToPath(
    new URL(`../../../packages/slidebreeze/test/fixtures/${fixture}`, import.meta.url),
  );
  const root = realpathSync(mkdtempSync(join(tmpdir(), `slidebreeze-dev-${fixture}-`)));
  cpSync(source, root, {
    recursive: true,
    filter: (path) => !/[\\/](?:\.slidebreeze|output)(?:[\\/]|$)/.test(path),
  });
  const child: ChildProcess = spawn(process.execPath, [CLI, "dev", "--port", String(port)], {
    cwd: root,
    env: { ...process.env, NO_COLOR: "1" },
  });
  let output = "";
  const stop = (): Promise<void> =>
    new Promise((done) => {
      const finish = (): void => {
        rmSync(root, { recursive: true, force: true });
        done();
      };
      if (child.exitCode !== null) return finish();
      child.once("exit", finish);
      child.kill();
    });
  const url = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`dev did not start:\n${output}`)), 30_000);
    const read = (chunk: Buffer): void => {
      output += chunk.toString();
      const found = output.match(/Local:\s+(http:\/\/\S+)/)?.[1];
      if (found) {
        clearTimeout(timer);
        resolve(found);
      }
    };
    child.stdout?.on("data", read);
    child.stderr?.on("data", read);
    child.once("exit", (code) => reject(new Error(`dev exited with code ${code}:\n${output}`)));
  });
  return { root, url, output: () => output, stop };
}
