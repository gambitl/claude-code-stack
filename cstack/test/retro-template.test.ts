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

  it("has the header lines Date, Run and Outcome, in this order, and never mentions a plan file", () => {
    const header = lines.filter((l) => /^(Date|Run|Outcome):/.test(l)).map((l) => l.split(":")[0]);
    expect(header).toEqual(["Date", "Run", "Outcome"]);
    expect(text.toLowerCase()).not.toContain("plan file");
  });
});
