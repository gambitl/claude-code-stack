import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PlanFormatError } from "../../src/plan/read.js";
import { commitPlan, makeRepo } from "../helpers/plan-repo.js";

const base = readFileSync(new URL("../fixtures/plans/version-2.md", import.meta.url), "utf8");
const APPROVED = "Approved at: 2026-11-18T14:32:05+01:00";
const draft = base.replace(APPROVED, "Approved at: not yet").replace("Status: approved", "Status: draft");
// Puts the line No new behaviour in the section Implementation units, above the first unit.
const withLine = (text: string) => text.replace(/^(## Implementation units\n)/m, "$1\nNo new behaviour: the change only moves code\n");

describe("lineInApprovedPlan", () => {
  it("says yes when the first commit whose Approved at holds a time has the line No new behaviour", async () => {
    const { lineInApprovedPlan } = await import("../../src/plan/approved.js");
    const repo = makeRepo();
    const file = commitPlan(repo, draft);
    expect(lineInApprovedPlan(repo, file)).toBe(false);
    expect(withLine(base)).not.toBe(base);
    commitPlan(repo, withLine(base));
    expect(lineInApprovedPlan(repo, file)).toBe(true);
  });

  it("says no when only a commit after the approved one adds the line, while HEAD holds it", async () => {
    const { lineInApprovedPlan } = await import("../../src/plan/approved.js");
    const repo = makeRepo();
    const file = commitPlan(repo, base);
    commitPlan(repo, withLine(base));
    expect(readFileSync(join(repo, file), "utf8")).toContain("No new behaviour:");
    expect(lineInApprovedPlan(repo, file)).toBe(false);
    const early = commitPlan(repo, withLine(base), "docs/plans/early.md");
    expect(lineInApprovedPlan(repo, early)).toBe(true);
  });

  it("says no when no commit of the plan holds a time in Approved at, even when HEAD holds the line", async () => {
    const { lineInApprovedPlan } = await import("../../src/plan/approved.js");
    const repo = makeRepo();
    const file = commitPlan(repo, withLine(draft));
    expect(withLine(draft)).toContain("No new behaviour:");
    expect(lineInApprovedPlan(repo, file)).toBe(false);
    expect(lineInApprovedPlan(repo, "docs/plans/never.md")).toBe(false);
  });

  it("throws a PlanFormatError when the approved version cannot be read", async () => {
    const { lineInApprovedPlan } = await import("../../src/plan/approved.js");
    const repo = makeRepo();
    const file = commitPlan(repo, base.replace("Format: cstack-plan/3", "Format: cstack-plan/9"));
    expect(() => lineInApprovedPlan(repo, file)).toThrow(PlanFormatError);
  });

  it("throws a PlanFormatError when git cannot list the commits of the plan file", async () => {
    const { lineInApprovedPlan } = await import("../../src/plan/approved.js");
    const dir = mkdtempSync(join(tmpdir(), "cstack-notrepo-"));
    expect(() => lineInApprovedPlan(dir, "docs/plans/full.md")).toThrow(/^git log failed: /);
    expect(() => lineInApprovedPlan(dir, "docs/plans/full.md")).toThrow(PlanFormatError);
  });
});
