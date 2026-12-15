import { spawnSync } from "node:child_process";
import { join } from "node:path";
import type { Io } from "../io.js";
import { targetRef } from "../plan/commits.js";
import type { TestCommands } from "../settings.js";
import { fileList, runTemporaryPatch, type TemporaryPatchResult } from "../temporary-patch.js";
import { DEFAULT_TEST_TIMEOUT_MS, runTests, testScript, usesReport } from "../test-run.js";
import { failsWithError, type TestCase } from "../junit-report.js";
import type { NewTestsRecord } from "../run-state.js";
import { caseName, caseTitle, isTestFile } from "../test-files.js";
import { PublishFailure, readHead } from "./branch.js";
import { homeForms, hideHome } from "./home-folder.js";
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
export function listNewTests(root: string, targetBranch: string, planFile?: string): NewTests {
  const ref = targetRef(root, targetBranch);
  const base = git(root, ["merge-base", "HEAD", ref]).toString().trim();
  const listed = git(root, ["diff-tree", "-r", "-z", "--name-only", "--no-renames", base, "HEAD"]).toString().split("\0").filter(Boolean);
  const files: NewTestFile[] = [];
  const code: string[] = [];
  for (const file of listed) {
    // The plan file is not code under test. The run needs it on the disk, and `cstack marker fix` reads it.
    if (file === planFile) continue;
    if (!isTestFile(file)) code.push(file);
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

export interface CheckNewTestsOptions {
  root: string;
  /** The run folder, which `runFolder()` gives. */
  runDir: string;
  targetBranch: string;
  /** The path of the plan file from the repository root. The check leaves it on the disk. */
  planFile?: string;
  commands: TestCommands | undefined;
  /** Every printed text passes through the redaction of the caller. */
  io: Io;
  home: string | undefined;
  lock: { path: string; waitMs: number };
  /** How long each `git apply` may run. Tests make it short. */
  gitTimeoutMs?: number;
  now: () => number;
  /** The line No new behaviour of the plan. With it, the check does not run. */
  noNewBehaviour?: { reason: string };
  /** Says whether the approved plan held that line. */
  lineInApproved?: () => boolean;
}

const PREFIX = "cstack publish: ";
const stoppedBack = "cstack was stopped, and the files of the branch are back. Nothing was pushed.";
const notBack = (marker: string, files: string[]) =>
  `These files do not match the branch after cstack put back the old code:\n${fileList(files)}Put them back before anything else. Run \`cstack marker fix\`, which puts the files back and removes the marker ${marker}. Until then, \`cstack publish\` refuses to run. Nothing was pushed.\n`;
const WAYS_OUT =
  "Write or fix a test that fails without the code of this branch. When the ticket adds no new behaviour, such as a refactoring or a change of documentation, add the line `No new behaviour: <the reason>` to `## Implementation units` in the plan, above the first unit.\n";

/**
 * Runs each new or changed test file on the old code. The push may go on only when one case fails there.
 * `refusal` holds the text of a refusal. It stays empty for a stop, which has printed its own words.
 */
export async function checkNewTests(o: CheckNewTestsOptions): Promise<{ exitCode: number; record: NewTestsRecord; refusal: string }> {
  const { root, io } = o;
  const first = readHead({ cwd: root });
  if ("error" in first) {
    throw new PublishFailure(
      `git could not read HEAD at the start of the check of the new tests, so nothing was pushed. Check the repository, then run cstack publish again.\n${first.error}`,
      5,
    );
  }
  const start = first.commit;
  const record: NewTestsRecord = { time: new Date(o.now()).toISOString(), commit: start, result: "proved", runs: [] };
  const stopHere = (reason: string, exitCode: number, text: string) => {
    io.stderr(text);
    record.result = "stopped";
    record.reason = reason;
    return { exitCode, record, refusal: "" };
  };
  const refuse = (result: "nothing fails" | "no test file", text: string) => {
    record.result = result;
    return { exitCode: 1, record, refusal: `${PREFIX}nothing was pushed, because ${text}\n${WAYS_OUT}` };
  };
  if (o.noNewBehaviour !== undefined) {
    record.result = "no new behaviour";
    record.reason = o.noNewBehaviour.reason;
    record.late = o.lineInApproved ? !o.lineInApproved() : false;
    return { exitCode: 0, record, refusal: "" };
  }
  const commands = o.commands;
  if (commands === undefined) {
    record.result = "not run";
    return { exitCode: 0, record, refusal: "" };
  }
  const listed = listNewTests(root, o.targetBranch, o.planFile);
  if (listed.files.length === 0) return refuse("no test file", "this branch adds or changes no test file, so no test proves its change.");
  if (!usesReport(commands, listed.files[0].file)) {
    return stopHere(
      "the settings declare no per-case report",
      3,
      `${PREFIX}a new or changed test needs checking on the old code, but the settings declare no per-case report, so cstack cannot see which case fails. Add {report} to testCommands.file and "report": "junit" to testCommands in .cstack/settings.json. Nothing was pushed.\n`,
    );
  }
  const marker = join(o.runDir, "publish-pending");
  const reports: NewTestReport[] = [];
  for (const f of listed.files) {
    const test = { script: testScript(commands, f.file), testFile: f.file, timeoutMs: DEFAULT_TEST_TIMEOUT_MS, report: true, env: { CI: "true" } };
    // With no code file to put back, the test file runs on the code as it is. `git apply` refuses an empty patch.
    const result: TemporaryPatchResult<undefined> =
      listed.patch.length === 0
        ? { kind: "back", run: await runTests(root, test.script, test.testFile, test.timeoutMs, { report: true, env: test.env }), value: undefined }
        : await runTemporaryPatch({
          root,
          runDir: o.runDir,
          marker,
          patch: listed.patch,
          patchFiles: listed.patchFiles,
          watched: listed.watched,
          test,
          lock: { path: o.lock.path, number: 0, waitMs: o.lock.waitMs },
          info: { files: listed.patchFiles },
          ...(o.gitTimeoutMs === undefined ? {} : { gitTimeoutMs: o.gitTimeoutMs }),
          io,
          prefix: PREFIX,
          words: { stoppedBack, notBack },
        });
    if (result.kind === "stopped") return stopHere("another marker stopped the check", result.code, "");
    if (result.kind === "locked") return stopHere("the commit lock is held", 1, `${PREFIX}${result.message}\n`);
    if (result.kind === "timed out") return stopHere("a git command did not end within its time limit", 5, `${PREFIX}${result.says} Every file is back. Nothing was pushed.\n`);
    if (result.kind === "does not apply") {
      return stopHere("git cannot put back the old code", 1, `${PREFIX}git cannot put back the old code: ${result.says}\nNothing was applied, and nothing was pushed.\n`);
    }
    if (result.kind === "not back") return stopHere("the files are not back", 5, "");
    const run = result.run;
    const problem = run.timedOut
      ? `it did not end within ${DEFAULT_TEST_TIMEOUT_MS / 60_000} minutes`
      : run.exitCode === 126 || run.exitCode === 127
        ? `the test command could not start (exit code ${run.exitCode})`
        : run.report !== undefined && "cases" in run.report
          ? undefined
          : `it wrote no report that cstack can read: ${run.report === undefined ? "the run gave no report." : run.report.message}`;
    if (problem !== undefined || run.report === undefined || !("cases" in run.report)) {
      return stopHere(problem ?? "no report", 5, `${PREFIX}the test file ${f.file} could not run on the old code, because ${problem}. Every file is back. Nothing was pushed.\n`);
    }
    reports.push({ ...f, cases: run.report.cases });
  }
  const last = readHead({ cwd: root });
  if ("error" in last) {
    throw new PublishFailure(
      `git could not read HEAD at the end of the check of the new tests, so cstack cannot say whether HEAD moved. Every file is back. Nothing was pushed. Check the repository, then run cstack publish again.\n${last.error}`,
      5,
    );
  }
  const after = last.commit;
  if (after !== start) {
    return stopHere(
      "HEAD moved",
      1,
      `${PREFIX}HEAD moved from ${start.slice(0, 7)} to ${after.slice(0, 7)} while the new tests ran on the old code, so the check does not cover the commit to push. Run cstack publish again. Nothing was pushed.\n`,
    );
  }
  const forms = homeForms(o.home);
  const hidden = (names: string[]) => names.map((n) => (forms.length === 0 ? n : hideHome(forms, n)));
  record.runs = judgeNewTests(reports).map((r) => ({ ...r, assertion: hidden(r.assertion), error: hidden(r.error), passing: hidden(r.passing) }));
  if (record.runs.some((r) => r.assertion.length + r.error.length > 0)) return { exitCode: 0, record, refusal: "" };
  return refuse("nothing fails", "no case of the new and changed tests fails on the old code, so they prove no change.");
}
