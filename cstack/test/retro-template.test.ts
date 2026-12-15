import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const text = readFileSync(
  new URL("../skills/resolve-issue/templates/retro.md", import.meta.url),
  "utf8",
);
const lines = text.split("\n");

function headings(): string[] {
  return lines.filter((l) => l.startsWith("## ")).map((l) => l.slice(3).trim());
}

describe("retrospective template", () => {
  it("has the level-2 headings Protect, Improve and Trap hit, in this order, and no Steps", () => {
    expect(headings()).toEqual(["Protect", "Improve", "Trap hit"]);
    expect(text).not.toContain("## Steps");
  });
});
