import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const guide = readFileSync(
  new URL("../../guides/resolve-issue/retro.md", import.meta.url),
  "utf8",
);
const start = guide.indexOf("## Write the retrospective");
const end = guide.indexOf("\n## ", start + 1);
const part = guide.slice(start, end);

describe("retro guide, part Write the retrospective", () => {
  it("names the page and the run state", () => {
    expect(part).toContain("page of the run");
    expect(part).toContain("run state");
    expect(part).toContain("state.json");
  });

  it("never names the plan file", () => {
    expect(part.toLowerCase()).not.toContain("plan file");
  });
});
