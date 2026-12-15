import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PHASES } from "../../src/phases.js";

// These guides belong to no phase. Another guide names them with `cstack guide <name>`.
const OTHER_GUIDES = ["coordinator-questions"];

const realGuides = fileURLToPath(new URL("../../guides/resolve-issue/", import.meta.url));
const fixtureGuides = fileURLToPath(new URL("../fixtures/guides/extra-guide/", import.meta.url));

/** Returns one sentence for each phase without a guide and each guide without a phase. */
function guideProblems(phaseNames: string[], folder: string): string[] {
  const files = readdirSync(folder).filter((file) => file.endsWith(".md"));
  const wanted = new Set(phaseNames.map((phase) => `${phase}.md`));
  return [
    ...phaseNames.filter((phase) => !files.includes(`${phase}.md`)).map((phase) => `phase ${phase} has no guide`),
    ...files.filter((file) => !wanted.has(file)).map((file) => `guide ${file} belongs to no phase`),
  ];
}

describe("guides and phases", () => {
  it("names a guide that belongs to no phase", () => {
    expect(guideProblems(["ticket"], fixtureGuides)).toEqual(["guide deploy.md belongs to no phase"]);
  });

  it("names a phase that has no guide", () => {
    expect(guideProblems(["ticket", "build"], fixtureGuides)).toContain("phase build has no guide");
  });

  it("finds no problem in the real phases and guides", () => {
    expect(guideProblems([...PHASES.map((phase) => phase.name), ...OTHER_GUIDES], realGuides)).toEqual([]);
  });

  it("finds no guide that starts with a block of mandatory steps", () => {
    const guides = fileURLToPath(new URL("../../guides/", import.meta.url));
    const found = readdirSync(guides, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
      .map((entry) => join(entry.parentPath, entry.name))
      .filter((file) => readFileSync(file, "utf8").split("\n")[0]?.startsWith("<!-- mandatory steps"));
    expect(found).toEqual([]);
  });
});
