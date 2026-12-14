// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

// Structural guard: ensure the Release workflow has the correct npm auth wiring
// (registry-url + NODE_AUTH_TOKEN) so changeset publish can authenticate.
// Never reads secrets or contacts the registry.

const workflowPath = fileURLToPath(
  new URL("../../../.github/workflows/release.yml", import.meta.url),
);
const workflow = parse(readFileSync(workflowPath, "utf8"));

type Step = { uses?: string; with?: Record<string, string>; env?: Record<string, string> };
const steps: Step[] = workflow.jobs.release.steps;

function findStep(prefix: string): Step {
  const step = steps.find((s) => typeof s.uses === "string" && s.uses.startsWith(prefix));
  if (!step) throw new Error(`Step ${prefix} not found in release.yml`);
  return step;
}

describe("Release workflow npm authentication (spec §21)", () => {
  it("wires registry-url into the setup-node step", () => {
    const step = findStep("actions/setup-node");
    expect(step.with?.["registry-url"]).toBe("https://registry.npmjs.org/");
  });

  it("passes NODE_AUTH_TOKEN (not NPM_TOKEN) to changesets/action", () => {
    const step = findStep("changesets/action");
    const env = step.env ?? {};
    // The official setup-node contract reads NODE_AUTH_TOKEN, not NPM_TOKEN directly.
    expect(Object.keys(env)).toContain("NODE_AUTH_TOKEN");
    expect(Object.keys(env)).not.toContain("NPM_TOKEN");
  });

  it("retains the publish and version scripts unchanged", () => {
    const step = findStep("changesets/action");
    expect(step.with?.["publish-script"]).toBe("pnpm release");
    expect(step.with?.["version-script"]).toBe("pnpm version-packages");
  });

  it("setup-node appears before changesets/action", () => {
    const setupIndex = steps.findIndex(
      (s) => typeof s.uses === "string" && s.uses.startsWith("actions/setup-node"),
    );
    const changesetsIndex = steps.findIndex(
      (s) => typeof s.uses === "string" && s.uses.startsWith("changesets/action"),
    );
    expect(setupIndex).toBeGreaterThanOrEqual(0);
    expect(changesetsIndex).toBeGreaterThan(setupIndex);
  });
});
