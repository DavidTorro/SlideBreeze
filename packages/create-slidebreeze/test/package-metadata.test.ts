import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const repository = "https://github.com/DavidTorro/SlideBreeze";

for (const name of ["slidebreeze", "create-slidebreeze"]) {
  const root = new URL(`../../${name}/`, import.meta.url);
  describe(`${name} public metadata (spec §21)`, () => {
    it("declares the supported Node version and package repository directory", () => {
      const pkg = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
      expect(pkg.engines).toEqual({ node: ">=22.18" });
      expect(pkg.repository).toEqual({
        type: "git",
        url: `${repository}.git`,
        directory: `packages/${name}`,
      });
      expect(pkg.homepage).toBe(`${repository}#readme`);
      expect(pkg.license).toBe("MIT");
    });

    it("provides a README whose documentation links work outside the repository", () => {
      const readme = readFileSync(new URL("README.md", root), "utf8");
      expect(readme).toContain("pnpm create slidebreeze");
      expect(readme).toContain("Node.js 22.18");
      const links = [...readme.matchAll(/\]\(([^)]+)\)/g)].map((match) => match[1]);
      expect(links.length).toBeGreaterThan(0);
      for (const link of links)
        expect(link).toMatch(/^https:\/\/github\.com\/DavidTorro\/SlideBreeze/);
    });
  });
}
