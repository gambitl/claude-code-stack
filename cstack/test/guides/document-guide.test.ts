import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const packageRoot = fileURLToPath(new URL("../..", import.meta.url));
const raw = readFileSync(`${packageRoot}/guides/resolve-issue/deliver.md`, "utf8");

function section(heading: string): string {
  const start = raw.indexOf(heading);
  expect(start).toBeGreaterThan(-1);
  const next = raw.indexOf("\n## ", start + heading.length);
  return raw.slice(start, next === -1 ? undefined : next);
}

describe("the documentation part of the deliver guide", () => {
  it("says to write the short name of the record on the same line as WHY", () => {
    const text = section("## Write the documentation");
    expect(text).toContain("Write the short name of the record on the same line as `WHY:`.");
  });

  it("never holds the word audit", () => {
    expect(raw.toLowerCase()).not.toContain("audit");
  });
});
