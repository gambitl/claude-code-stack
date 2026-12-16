import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// WHY: the reviewers of correctness and of security get the negative criteria of the ticket, so a
// criterion without code or without a test is reported.

const guide = readFileSync(join(import.meta.dirname, "..", "..", "guides", "resolve-issue", "review.md"), "utf8");
const part = guide.slice(guide.indexOf("## Four reviewers"), guide.indexOf("## Fix"));

describe("the review guide and the negative criteria", () => {
  it("pastes the negative criteria into the briefs of the reviewers of correctness and of security", () => {
    expect(part).toContain("resolve-issue:code-reviewer-deep");
    expect(part).toContain("with the focus security");
    expect(part).toContain(
      "Give the reviewer of correctness and the reviewer of security the negative criteria of the ticket too.",
    );
    expect(part).toContain("Find the line of the heading `## Negative criteria` with `grep -n '^##' <plan file>`.");
    expect(part).toContain(
      "Read the section with the Read tool, with an offset and a limit, and paste the lines of the section, word for word, into the brief of each of them.",
    );
    expect(part).toContain("When the section holds the word `none`, tell them that the ticket has no negative criterion.");
  });

  it("asks for the code and the test of each criterion, and makes a missing one a finding whatever its confidence score", () => {
    expect(part).toContain(
      "Ask each of them to find, for each criterion, the code that enforces it and a test that fails without that code.",
    );
    expect(part).toContain("A criterion that lacks one of them is a finding, whatever its confidence score.");
  });
});
