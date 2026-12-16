import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const guide = readFileSync(new URL("../../guides/resolve-issue/understand.md", import.meta.url), "utf8");

describe("the understand guide and the brief of a run", () => {
  it("has one paragraph about the rules of the brief", () => {
    const paragraph = guide.split(/\n\s*\n/).find((text) => text.includes("brief"));
    expect(paragraph, "no paragraph of the understand guide mentions the brief").toBeDefined();
    for (const word of ["## Rules of the brief", "from the brief of the run", "secret", "ask the user", "stop", "settings file"]) {
      expect(paragraph).toContain(word);
    }
  });

  it("keeps the decisions of the parent project apart from the rules of the brief", () => {
    const sentences = guide.split(/(?<=[.!?])\s+/).filter((text) => text.includes("parent project"));
    expect(sentences.length).toBeGreaterThan(0);
    for (const sentence of sentences) expect(sentence).not.toContain("brief");
  });
});
