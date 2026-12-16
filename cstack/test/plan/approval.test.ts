import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { changeProblems } from "../../src/plan/approval.js";
import { readPlan } from "../../src/plan/read.js";

describe("the close of the plan and the lines of Decisions", () => {
  const approved = readFileSync(new URL("../fixtures/plans/approved.md", import.meta.url), "utf8");

  /** The messages of the check of the changes to the ticket, on the fixture with its Decisions replaced. */
  function closeMessages(): string[] {
    const text = approved
      .replace("## Decisions\n\nText of decisions. Not a behaviour rule.\n", "## Decisions\n\nThe first line has no ending.\nThe second line has none either.\n")
      .replace("- Answer: open", "- Answer: Yes. The maintainer, 2026-11-18.");
    expect(text).not.toBe(approved);
    return changeProblems(readPlan(text));
  }

  it("accepts a plan whose lines of Decisions have no ending", () => {
    expect(closeMessages()).toEqual([]);
  });
});
