import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ownedValueProblems } from "./helpers/owned-values.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

/**
 * Writes the draft in a temporary folder, runs the script on it and returns what it printed.
 * The script runs from the repository root, unless `fromCstack` runs it from `cstack/`.
 */
function check(draft: string, place?: string, fromCstack = false) {
  const folder = mkdtempSync(join(tmpdir(), "check-wording-"));
  try {
    const file = join(folder, "draft.md");
    writeFileSync(file, draft);
    const args = place === undefined ? [file] : [file, place];
    const script = fromCstack ? "scripts/check-wording.ts" : "cstack/scripts/check-wording.ts";
    const run = spawnSync(process.execPath, [script, ...args], {
      cwd: fromCstack ? join(repoRoot, "cstack") : repoRoot,
      encoding: "utf8",
    });
    return { code: run.status, stdout: run.stdout, stderr: run.stderr };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

describe("the wording check script", () => {
  it("refuses a draft that names an owned value for a place under cstack/guides/resolve-issue/, and names its line", () => {
    const run = check("A first line.\nWrite the plan in English.\n", "cstack/guides/resolve-issue/check.md");
    expect(run.code).toBe(1);
    expect(run.stdout).toContain(':2: "in English" belongs to the settings file');
  });

  it("accepts a clean draft with exit code 0 and names the checks that ran", () => {
    const run = check("Read the ticket and write the plan.\n", "cstack/guides/resolve-issue/check.md");
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("No problem found by: ");
    expect(run.stdout).toContain("the values that the settings own");
  });

  it("says that no check applies to a place outside the checked folders", () => {
    const run = check("Read the ticket and write the plan.\n", "README.md");
    expect(run.code).toBe(0);
    expect(run.stdout.trim()).toBe("No wording check applies to README.md.");
  });

  it("prints the usage line and exits with 2 when the place is missing", () => {
    const run = check("Read the ticket.\n");
    expect(run.code).toBe(2);
    expect(run.stderr).toContain("Usage: node cstack/scripts/check-wording.ts <draft> <place>");
  });

  it("exits with 2 and names the place when the folder of the place does not exist, as when it runs from cstack/", () => {
    const draft = "Write the plan in English.\n";
    const wrong = check(draft, "cstack/guides/resolve-issue/check.md", true);
    expect(wrong.code).toBe(2);
    expect(wrong.stderr).toContain("The folder of the place cstack/guides/resolve-issue/check.md does not exist.");
    expect(wrong.stderr).toContain("The place is a path from the repository root");
    const right = check(draft, "guides/resolve-issue/check.md", true);
    expect(right.code).toBe(1);
    expect(right.stdout).toContain(':1: "in English" belongs to the settings file');
  });

  it("lets a draft that says rebase pass when the existing text at the place names the integration setting", () => {
    const draft = "Then rebase the branch onto the target.\n";
    expect(ownedValueProblems(draft)).toHaveLength(1);
    expect(ownedValueProblems(draft, "Resolve each file as the `integration` setting says.")).toEqual([]);
    const unknown = check(draft, "cstack/guides/resolve-issue/no-such-phase.md");
    expect(unknown.code).toBe(1);
    expect(unknown.stdout).toContain(':1: "rebase" without the integration setting');
  });

  it("refuses a home folder under another name for a place under docs/plans/, and accepts it for a place under cstack/guides/", () => {
    const path = "/Users/fictional-tester/work";
    const draft = `Some text.\nThe run wrote to ${path} on that day.\n`;
    const plan = check(draft, "docs/plans/2026-01-01-1-example.md");
    expect(plan.code).toBe(1);
    expect(plan.stdout).toContain(":2:");
    expect(plan.stdout).toContain(path);
    const guide = check(draft, "cstack/guides/resolve-issue/check.md");
    expect(guide.code).toBe(0);
  });

  it("refuses a draft that starts an Orca worker for a guide or a skill, and accepts it for the independent review guide", () => {
    const draft = "Read the plan.\nThen start an Orca worker for the review.\n";
    for (const place of ["cstack/guides/resolve-issue/check.md", "cstack/skills/resolve-issue/agents/builder.md"]) {
      const run = check(draft, place);
      expect(run.code).toBe(1);
      expect(run.stdout).toContain(":2: this sentence tells Claude to start an Orca worker");
    }
    expect(check(draft, "cstack/guides/resolve-issue/build.md").code).toBe(0);
    expect(check(draft, "docs/plans/2026-01-01-1-example.md").code).toBe(0);
  });

  it("refuses a draft that names an unknown cstack command for a place under cstack/skills/, and names its line", () => {
    const draft = "Read the plan.\nThen run `cstack frobnicate`.\n";
    const skill = check(draft, "cstack/skills/resolve-issue/SKILL.md");
    expect(skill.code).toBe(1);
    expect(skill.stdout).toContain(":2: cstack frobnicate");
    expect(check(draft, "docs/plans/2026-01-01-1-example.md").code).toBe(0);
  });
});
