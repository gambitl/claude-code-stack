import { spawnSync } from "node:child_process";
import { targetRef } from "../plan/commits.js";
import { failsWithError, type TestCase } from "../junit-report.js";
import type { NewTestsRecord } from "../run-state.js";
import { caseName, caseTitle, isTestFile } from "../test-files.js";
import { PublishFailure } from "./branch.js";
import { redact } from "./remote.js";

/** One test file that the check runs on the old code. */
export interface NewTestFile {
  file: string;
  /** True when the merge base holds the file too. */
  changed: boolean;
  /** The text of the merge-base version. Only for a changed file. */
  oldText?: string;
}

export interface NewTests {
  /** The merge base of HEAD and the target branch. */
  base: string;
  files: NewTestFile[];
  /** Turns HEAD into the old code: the merge-base version of every file that is not a test file. */
  patch: Buffer;
  /** The code files that HEAD holds. */
  patchFiles: string[];
  /** All the code files that the branch added, changed or deleted. */
  watched: string[];
}

function git(root: string, args: string[]): Buffer {
  const r = spawnSync("git", ["--literal-pathspecs", "-c", "color.ui=never", ...args], { cwd: root, maxBuffer: 1 << 30 });
  if (r.status !== 0) {
    throw new PublishFailure(`git ${args[0]} failed: ${redact((r.stderr ?? Buffer.alloc(0)).toString().trim())}`, 5);
  }
  return r.stdout;
}

const has = (root: string, spec: string) => spawnSync("git", ["cat-file", "-e", spec], { cwd: root }).status === 0;

// WHY: ADR-PTP-A. A new or changed test proves the ticket only when one of its cases fails on the old code, so the check puts back the merge-base version of every file that is not a test file.
export function listNewTests(root: string, targetBranch: string): NewTests {
  const ref = targetRef(root, targetBranch);
  const base = git(root, ["merge-base", "HEAD", ref]).toString().trim();
  const listed = git(root, ["diff-tree", "-r", "-z", "--name-only", "--no-renames", base, "HEAD"]).toString().split("\0").filter(Boolean);
  const files: NewTestFile[] = [];
  const code: string[] = [];
  for (const file of listed) {
    if (!isTestFile(file, "")) code.push(file);
    else if (has(root, `HEAD:${file}`)) {
      const changed = has(root, `${base}:${file}`);
      files.push(changed ? { file, changed, oldText: git(root, ["show", `${base}:${file}`]).toString() } : { file, changed });
    }
  }
  const patch = code.length === 0 ? Buffer.alloc(0) : git(root, ["diff-tree", "-r", "-p", "--binary", "--no-renames", "HEAD", base, "--", ...code]);
  return { base, files, patch, patchFiles: code.filter((f) => has(root, `HEAD:${f}`)), watched: code };
}

export interface NewTestReport {
  file: string;
  changed: boolean;
  oldText?: string;
  cases: TestCase[];
}

/** Sorts the cases of each file. A skipped case is left out. */
export function judgeNewTests(reports: NewTestReport[]): NewTestsRecord["runs"] {
  return reports.map((r) => {
    const failing = r.cases.filter((c) => c.outcome === "failed" || c.outcome === "error");
    const passed = r.cases.filter((c) => c.outcome === "passed").map((c) => c.name);
    const listed = r.changed ? passed.filter((n) => r.oldText === undefined || !r.oldText.includes(caseTitle(n))) : passed;
    return {
      file: r.file,
      changed: r.changed,
      assertion: failing.filter((c) => !failsWithError(c)).map((c) => c.name),
      error: failing.filter(failsWithError).map((c) => c.name),
      passing: listed,
      otherPassing: passed.length - listed.length,
    };
  });
}

/** The lines of the summary of `cstack publish` for this check. */
export function newTestLines(record: NewTestsRecord): string[] {
  const head = `publish: new tests: ${record.result} on commit ${record.commit.slice(0, 7)}`;
  const sum = (pick: (r: NewTestsRecord["runs"][number]) => number) => record.runs.reduce((n, r) => n + pick(r), 0);
  const lines: string[] = [];
  switch (record.result) {
    case "proved":
    case "nothing fails":
      lines.push(
        `${head}, ${record.runs.length} file run(s), ${sum((r) => r.assertion.length)} case(s) fail on an assertion, ${sum((r) => r.error.length)} case(s) fail with an error, ${sum((r) => r.passing.length + r.otherPassing)} case(s) pass on the old code`,
      );
      break;
    case "no test file":
      lines.push(head);
      break;
    case "no new behaviour":
      lines.push(`${head}: ${record.reason}`);
      if (record.late === true) lines.push("publish: new tests: the line No new behaviour was added after the approval of the plan");
      break;
    case "not run":
      lines.push(`${head}, because .cstack/settings.json has no testCommands`);
      break;
    case "stopped":
      lines.push(`${head}, because ${record.reason}`);
      break;
  }
  for (const r of record.runs) {
    const prefix = `publish: new test ${caseName(r.file)}: `;
    for (const n of r.assertion) lines.push(`${prefix}${caseName(n)} fails on an assertion`);
    for (const n of r.error) lines.push(`${prefix}${caseName(n)} fails with an error`);
    for (const n of r.passing) lines.push(`${prefix}${caseName(n)} passes on the old code`);
    if (r.otherPassing > 0) lines.push(`${prefix}${r.otherPassing} other case(s) pass on the old code`);
  }
  return lines;
}
