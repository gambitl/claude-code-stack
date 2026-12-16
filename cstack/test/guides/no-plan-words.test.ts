import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const guidesFolder = join(__dirname, "..", "..", "guides", "resolve-issue");
const skill = join(__dirname, "..", "..", "skills", "resolve-issue", "SKILL.md");
const files = [
  ...readdirSync(guidesFolder)
    .filter((name) => name.endsWith(".md"))
    .map((name) => join(guidesFolder, name)),
  skill,
];

describe("the guides and SKILL.md of the four phases", () => {
  it("name no plan file, no docs/plans folder, no executor and no implementer", () => {
    for (const file of files) {
      const text = readFileSync(file, "utf8").toLowerCase();
      expect(text, file).not.toContain("plan file");
      expect(text, file).not.toContain("docs/plans");
      expect(text, file).not.toContain("executor");
      expect(text, file).not.toContain("implementer");
    }
  });
});
