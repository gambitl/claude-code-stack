import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PlanFormatError } from "../../src/plan/read.js";
import { commitPlan, makeRepo } from "../helpers/plan-repo.js";

const base = readFileSync(new URL("../fixtures/plans/version-2.md", import.meta.url), "utf8");
const APPROVED = "Approved at: 2026-11-18T14:32:05+01:00";
const draft = base.replace(APPROVED, "Approved at: not yet").replace("Status: approved", "Status: draft");
const MARK = "- Minimum code: Write a1.";

// Adds Changes test lines to unit 1, right before its Minimum code line.
const withDeclarations = (text: string, cases: string[]) =>
  text.replace(MARK, `${cases.map((c) => `- Changes test: \`test/a1.test.ts\`: ${c} — a reason`).join("\n")}\n${MARK}`);

describe("approvedDeclarations", () => {
  it("returns the declarations of the first commit in which Approved at holds a time", async () => {
    const { approvedDeclarations } = await import("../../src/plan/approved.js");
    const repo = makeRepo();
    const file = commitPlan(repo, withDeclarations(draft, ["draft case"]));
    const hash = (await import("../helpers/plan-repo.js")).git(repo, "rev-parse", "HEAD");
    expect(approvedDeclarations(repo, file)).toEqual({ approved: false });
    commitPlan(repo, withDeclarations(base, ["case one", "case two"]));
    const approvedHash = (await import("../helpers/plan-repo.js")).git(repo, "rev-parse", "HEAD");
    expect(approvedHash).not.toBe(hash);
    expect(approvedDeclarations(repo, file)).toEqual({
      approved: true,
      commit: approvedHash,
      declarations: [
        { unit: 1, file: "test/a1.test.ts", case: "case one", reason: "a reason" },
        { unit: 1, file: "test/a1.test.ts", case: "case two", reason: "a reason" },
      ],
    });
  });

  it("ignores a declaration that a later commit adds", async () => {
    const { approvedDeclarations } = await import("../../src/plan/approved.js");
    const repo = makeRepo();
    const file = commitPlan(repo, withDeclarations(base, ["case one"]));
    commitPlan(repo, withDeclarations(base, ["case one", "late case"]));
    const result = approvedDeclarations(repo, file);
    expect(result.approved).toBe(true);
    if (result.approved) expect(result.declarations.map((d) => d.case)).toEqual(["case one"]);
  });

  it("says that no approved commit exists yet", async () => {
    const { approvedDeclarations } = await import("../../src/plan/approved.js");
    const repo = makeRepo();
    const file = commitPlan(repo, withDeclarations(draft, ["case one"]));
    expect(approvedDeclarations(repo, file)).toEqual({ approved: false });
    expect(approvedDeclarations(repo, "docs/plans/never.md")).toEqual({ approved: false });
  });

  it("throws a PlanFormatError when the approved version cannot be read", async () => {
    const { approvedDeclarations } = await import("../../src/plan/approved.js");
    const repo = makeRepo();
    const file = commitPlan(repo, base.replace("Format: cstack-plan/3", "Format: cstack-plan/9"));
    expect(() => approvedDeclarations(repo, file)).toThrow(PlanFormatError);
  });

  it("throws a PlanFormatError when git cannot list the commits of the plan file", async () => {
    const { approvedDeclarations } = await import("../../src/plan/approved.js");
    const dir = mkdtempSync(join(tmpdir(), "cstack-notrepo-"));
    expect(() => approvedDeclarations(dir, "docs/plans/full.md")).toThrow(/^git log failed: /);
    expect(() => approvedDeclarations(dir, "docs/plans/full.md")).toThrow(PlanFormatError);
  });
});
