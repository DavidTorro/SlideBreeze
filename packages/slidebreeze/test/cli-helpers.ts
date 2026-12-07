import { spawn, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The `slidebreeze` command, as the `bin` field of the package declares it. */
export const BIN = fileURLToPath(new URL("../src/cli/bin.ts", import.meta.url));

export interface BinResult {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

/** Runs `slidebreeze <args>` in a child process, as a terminal would. */
export function runBin(
  args: readonly string[],
  options: { cwd?: string; nodeArgs?: readonly string[] } = {},
): BinResult {
  const result = spawnSync(process.execPath, [...(options.nodeArgs ?? []), BIN, ...args], {
    cwd: options.cwd ?? process.cwd(),
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
    timeout: 60_000,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

/**
 * Copies a framework fixture to a new temporary folder, outside the repository, as a project of
 * someone who installed SlideBreeze would be. Generated files are left behind.
 *
 * @returns The real path of the copy (on macOS the temp folder is a link).
 */
export function copyFixture(name: string): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), `slidebreeze-${name}-`)));
  const fixture = fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
  cpSync(fixture, root, {
    recursive: true,
    filter: (path) => !/[\\/](?:\.slidebreeze|output)(?:[\\/]|$)/.test(path),
  });
  return root;
}

export interface DevProcess {
  /** The local address `dev` printed. */
  readonly url: string;
  /** Everything `dev` printed so far, on stdout and stderr. */
  readonly output: () => string;
  stop(): Promise<void>;
}

/** Starts `slidebreeze dev` in a child process and waits for the address it prints. */
export function startDev(
  root: string,
  args: readonly string[] = [],
  nodeArgs: readonly string[] = [],
): Promise<DevProcess> {
  const child = spawn(process.execPath, [...nodeArgs, BIN, "dev", ...args], {
    cwd: root,
    env: { ...process.env, NO_COLOR: "1" },
  });
  let output = "";
  const stop = (): Promise<void> =>
    new Promise((done) => {
      if (child.exitCode !== null) return done();
      child.once("exit", () => done());
      child.kill();
    });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`dev did not start:\n${output}`)), 30_000);
    const read = (chunk: Buffer): void => {
      output += chunk.toString();
      const url = output.match(/Local:\s+(http:\/\/\S+)/)?.[1];
      if (url) {
        clearTimeout(timer);
        resolve({ url, output: () => output, stop });
      }
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`dev exited with code ${code}:\n${output}`));
    });
  });
}
