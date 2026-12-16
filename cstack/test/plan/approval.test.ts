import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PHASES } from "../../src/phases.js";
import { readPlan } from "../../src/plan/read.js";

describe("the close of the plan and the lines of Decisions", () => {
  const approved = readFileSync(new URL("../fixtures/plans/approved.md", import.meta.url), "utf8");

  /** Runs the done check of the plan phase on the fixture with its Decisions replaced and its Status set. Gives every message. */
  function closeMessages(status: string): string[] {
    const text = approved
      .replace("## Decisions\n\nText of decisions. Not a behaviour rule.\n", "## Decisions\n\nThe first line has no ending.\nThe second line has none either.\n")
      .replace("- Answer: open", "- Answer: Yes. The maintainer, 2026-11-18.")
      .replace(/^Status: .*$/m, `Status: ${status}`);
    expect(text).not.toBe(approved);
    const plan = readPlan(text);
    expect(plan.header.Status).toBe(status);
    const context = {
      plan,
      commits: { units: {}, invalid: [] },
      doneAt: {},
      commitOnBranch: () => ({ ref: "main", state: "kept" as const }),
      reviewerReport: () => undefined,
    };
    return PHASES.find((p) => p.name === "plan")!.done!(context as never);
  }

  it("closes a plan whose lines of Decisions have no ending, and still refuses a draft", () => {
    expect(closeMessages("approved")).toEqual([]);
    expect(closeMessages("draft")).toEqual(["Status is not `approved`."]);
  });
});
