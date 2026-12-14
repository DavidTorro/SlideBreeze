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
const steps: Array<Record<string, unknown>> = workflow.jobs.release.steps;

describe("Release workflow npm authentication (spec §21)", () => {
  it("wires registry-url into the setup-node step", () => {
    const setupNode = steps.find(
      (s) => typeof s.uses === "string" && s.uses.startsWith("actions/setup-node"),
    );
    expect(setupNode, "setup-node step must exist").toBeDefined();
    const withConfig = (setupNode as Record<string, Record<string, string>>).with;
    expect(withConfig["registry-url"]).toBe("https://registry.npmjs.org/");
  });

  it("passes NODE_AUTH_TOKEN (not NPM_TOKEN) to changesets/action", () => {
    const changesets = steps.find(
      (s) => typeof s.uses === "string" && s.uses.startsWith("changesets/action"),
    );
    expect(changesets, "changesets/action step must exist").toBeDefined();
    const env = (changesets as Record<string, Record<string, string>>).env ?? {};
    // The official setup-node contract reads NODE_AUTH_TOKEN, not NPM_TOKEN directly.
    expect(Object.keys(env)).toContain("NODE_AUTH_TOKEN");
    expect(Object.keys(env)).not.toContain("NPM_TOKEN");
  });

  it("retains the publish and version scripts unchanged", () => {
    const changesets = steps.find(
      (s) => typeof s.uses === "string" && s.uses.startsWith("changesets/action"),
    );
    const withConfig = (changesets as Record<string, Record<string, string>>).with ?? {};
    expect(withConfig["publish-script"]).toBe("pnpm release");
    expect(withConfig["version-script"]).toBe("pnpm version-packages");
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
