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

  it("keeps the two hard rules of the pull request that nothing enforces", () => {
    const text = section("## Complete the page");
    expect(text).toContain(
      "End it with the closing reference that the tracker understands: `Fixes ENG-123` for Linear, `Fixes #123` for GitHub and `Closes #123` for GitLab.",
    );
    expect(text).toContain("The title follows the commit format of the conventions file.");
  });

  it("keeps the hard rules of the comments, the retrospective and the digest that nothing enforces", () => {
    expect(section("## Write the documentation")).toContain("Never quote in a comment a question that the build or the reviews raised.");
    expect(section("## The retrospective")).toContain("You never edit a skill, an agent prompt or the conventions file here");
    expect(section("## Publish")).toContain("Do not run the digest in this session.");
  });

  it("never holds the word audit", () => {
    expect(raw.toLowerCase()).not.toContain("audit");
  });
});
