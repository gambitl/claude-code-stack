import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");

describe("README.md", () => {
  it("names neither cstack plan status nor cstack plan section", () => {
    expect(readme).not.toContain("cstack plan status");
    expect(readme).not.toContain("cstack plan section");
    expect(readme).not.toMatch(/`plan (status|section)/);
  });

  it("counts thirteen commands", () => {
    expect(readme).toContain("`cstack` has thirteen commands.");
  });
});
