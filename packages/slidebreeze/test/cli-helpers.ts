import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

/** The `slidebreeze` command, as the `bin` field of the package declares it. */
export const BIN = fileURLToPath(new URL("../src/cli/bin.ts", import.meta.url));

export interface BinResult {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

/** Runs `slidebreeze <args>` in a child process, as a terminal would. */
export function runBin(args: readonly string[], options: { cwd?: string } = {}): BinResult {
  const result = spawnSync(process.execPath, [BIN, ...args], {
    cwd: options.cwd ?? process.cwd(),
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
    timeout: 60_000,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}
