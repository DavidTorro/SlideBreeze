#!/usr/bin/env node
/**
 * `pnpm create slidebreeze <name>` (spec §14). Until the package is compiled for publishing
 * (phase 4), it runs from TypeScript with Node's type stripping (Node 22.18+), from the repository.
 */
import { createInterface } from "node:readline/promises";
import { runCreate } from "./main.ts";
import { slidebreezeDependency, templateDir } from "./source.ts";

/** Asks one question in the terminal and closes it. */
async function ask(question: string): Promise<string> {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await terminal.question(question);
  } finally {
    terminal.close();
  }
}

process.exitCode = await runCreate(process.argv.slice(2), {
  cwd: process.cwd(),
  templateDir: templateDir(),
  dependency: slidebreezeDependency(),
  write: (text) => process.stdout.write(text),
  writeError: (text) => process.stderr.write(text),
  // Without a terminal (an AI agent, CI) there is nobody to answer: the name must be given.
  ask: process.stdin.isTTY ? ask : undefined,
});
