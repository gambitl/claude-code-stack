import { createHash } from "node:crypto";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { Io } from "./io.js";
import type { PlanUnit } from "./plan/read.js";
import { DEFAULT_LOCK_WAIT_MS, commitLockPath } from "./commands/unit-commit.js";
import { gitText, fileList, runTemporaryPatch } from "./temporary-patch.js";
import { runTests, testScript, usesReport } from "./test-run.js";
import type { TestRun } from "./test-run.js";
import type { TestCommands } from "./settings.js";
import { caseName, checkNamedCases, printTestOutput, setupErrorCases } from "./unit-test-command.js";
import { isTestFile } from "./unit-files.js";
import { numstatPaths } from "./unit-break.js";
import { caseProblemText, describeReport } from "./unit-test-runs.js";
import type { ExtraRunRecord } from "./unit-test-runs.js";

export interface ChangedTestInput {
  root: string;
  runDir: string;
  unit: number;
  testFile: string;
  /** The fingerprint of the test file that red.json saved, when it saved one. */
  savedSha256: string | undefined;
  /** The fingerprint of the test file now. */
  currentSha256: string;
  /** The commit that red.json saved. */
  savedCommit: string | undefined;
}

/**
 * Returns the reason why cstack cannot check a test that changed after the red run, or undefined when the test did not
 * change or when every check passes. The reason is the sentence that goes before the restart text.
 */
export function changedTestRefusal(input: ChangedTestInput): string | undefined {
  const { root, runDir, unit, testFile, savedSha256, currentSha256, savedCommit } = input;
  if (savedSha256 !== undefined && savedSha256 === currentSha256) return undefined;
  const tail = "Nothing is saved, and any earlier passing run is deleted.";
  let copy: Buffer | undefined;
  try {
    copy = readFileSync(join(runDir, "units", String(unit), "red-test"));
  } catch {
    copy = undefined;
  }
  if (copy === undefined || savedSha256 === undefined) {
    return `The failing run of unit ${unit} holds no copy of the test file ${testFile}, because an older cstack saved it. So cstack cannot check the change of the test. ${tail}`;
  }
  if (createHash("sha256").update(copy).digest("hex") !== savedSha256) {
    return `The copy of the test file in the failing run of unit ${unit} does not match the fingerprint that the failing run saved. So cstack cannot check the change of the test. ${tail}`;
  }
  const commit = savedCommit ?? "";
  const found = spawnSync("git", ["cat-file", "-e", `${commit}^{commit}`], { cwd: root });
  if (commit === "" || found.status !== 0) {
    return `git cannot read the commit ${commit} that the failing run of unit ${unit} saved. So cstack cannot put the code of the unit back as it was at the red step. ${tail}`;
  }
  return undefined;
}

const CLOSING = "Each case that the unit names must fail without the code, as it did in the failing run. Nothing is saved, and any earlier passing run is deleted.\n";

/** Builds the patch that puts the code files back as the commit has them, or says what git said. */
function buildPatch(root: string, commit: string, codeFiles: string[]): { patch: Buffer } | { says: string } {
  const folder = mkdtempSync(join(tmpdir(), "cstack-changed-test-"));
  try {
    const env = { ...process.env, GIT_INDEX_FILE: join(folder, "index") };
    const git = (args: string[]) => spawnSync("git", args, { cwd: root, env });
    const text = (r: ReturnType<typeof git>) => gitText({ stdout: String(r.stdout ?? ""), stderr: String(r.stderr ?? "") });
    const steps = [
      ["read-tree", commit],
      ["update-index", "--add", "--remove", "--", ...codeFiles],
    ];
    for (const step of steps) {
      const r = git(step);
      if (r.status !== 0) return { says: text(r) };
    }
    const diff = git(["diff", "--cached", "-R", "--binary", "--no-renames", "--no-ext-diff", "--no-textconv", "--no-color", "--src-prefix=a/", "--dst-prefix=b/", commit, "--"]);
    return diff.status === 0 ? { patch: diff.stdout } : { says: text(diff) };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

export interface WithoutCodeInput {
  root: string;
  runDir: string;
  unit: PlanUnit;
  testFile: string;
  commands: TestCommands;
  /** The commit that red.json saved. */
  commit: string;
  /** The milliseconds that are left of --timeout. It is read again for each run. */
  timeLeftMs: () => number;
  timeoutMs: number;
  io: Io;
  prefix: string;
}

type Refusal = { code: number; deletePassingRun: boolean };

/** What a run saves in the record testChange: its exit code, its way of checking, and its cases when the report holds them. */
function recordOf(run: TestRun): ExtraRunRecord {
  const { caseRun } = describeReport(run.report);
  const record: ExtraRunRecord = { exitCode: run.exitCode ?? null, caseCheck: caseRun.caseCheck! };
  if (caseRun.caseCheck === "cases") record.cases = caseRun.cases;
  return record;
}

/**
 * Applies a patch to the files of the unit under the unit-commit lock, runs the test, and takes the patch off again.
 * It returns the run, or the refusal after it printed it. The marker is the folder units/<n>/green-pending.
 */
async function extraRun(i: WithoutCodeInput, built: { patch: Buffer } | { says: string }): Promise<{ run: TestRun } | Refusal> {
  const { root, runDir, unit, testFile, commands, io, prefix } = i;
  const n = unit.number;
  const refuse = (message: string, code: number, deletePassingRun = true) => {
    io.stderr(`${prefix}${message}`);
    return { code, deletePassingRun };
  };
  const cannot = (says: string) =>
    refuse(`cstack cannot build or apply the patch of the extra run: ${says}\nNothing was applied. Nothing is saved, and any earlier passing run is deleted.\n`, 5);
  if ("says" in built) return cannot(built.says);
  const script = testScript(commands, testFile);
  const report = usesReport(commands, testFile);
  const left = i.timeLeftMs();
  let run: TestRun;
  if (built.patch.length === 0) {
    // WHY: git apply refuses an empty patch, and no code file differs, so the changed test runs as it is.
    run = left > 0 ? await runTests(root, script, testFile, left, { report }) : { script, exitCode: undefined, timedOut: true, output: "" };
    printTestOutput(io, run.output);
  } else {
    const numstat = spawnSync("git", ["apply", "--numstat", "-z", "--recount", "-"], { cwd: root, encoding: "utf8", input: built.patch });
    if (numstat.status !== 0) return cannot(gitText(numstat));
    if (left <= 0) return refuse(timedOutText(i.timeoutMs), 5);
    const marker = join(runDir, "units", String(n), "green-pending");
    const result = await runTemporaryPatch({
      root,
      runDir,
      marker,
      patch: built.patch,
      patchFiles: numstatPaths(numstat.stdout).filter((f) => existsSync(join(root, f))),
      watched: unit.files,
      test: { script, testFile, timeoutMs: left, report },
      lock: { path: commitLockPath(root), number: n, waitMs: DEFAULT_LOCK_WAIT_MS },
      info: { unit: n },
      io,
      prefix,
      words: {
        stoppedBack: `cstack was stopped, and the files of unit ${n} are back as they were before the extra run. Nothing is saved.`,
        notBack: (folder, files) =>
          `These files of unit ${n} do not match their state before the extra run, after cstack removed its patch:\n${fileList(files)}Put them back before anything else. Copy them from ${folder}/files, or remove the patch with \`git apply -R --recount ${folder}/break.patch\` from the root of the repository. A listed file that is not in ${folder}/files did not exist before the patch, so delete it. Until then, \`cstack unit red ${n}\`, \`cstack unit green ${n}\`, \`cstack unit break ${n}\` and \`cstack unit commit ${n}\` refuse. Nothing is saved, and any earlier passing run is deleted.\n`,
      },
    });
    // The round trip already printed the text of "not back" and of "stopped".
    if (result.kind === "stopped") return { code: result.code, deletePassingRun: false };
    if (result.kind === "locked") return refuse(`${result.message}\n`, 1);
    if (result.kind === "does not apply") return cannot(result.says);
    if (result.kind === "not back") return { code: 6, deletePassingRun: true };
    run = result.run;
  }
  if (run.timedOut) return refuse(timedOutText(i.timeoutMs), 5);
  if (run.exitCode === 126 || run.exitCode === 127) {
    return refuse(`The test command could not start (exit code ${run.exitCode}). Nothing is saved, and any earlier passing run is deleted.\n`, 5);
  }
  return { run };
}

/**
 * Runs the changed test without the code of the unit and judges the named cases as `cstack unit red` does.
 * It returns the record of the run when each named case fails, or the exit code after it printed the refusal.
 * WHY: a test that changed after the red step is only proven when it still fails without the code. ADR-PVL-A explains
 * the check. The code goes back through a temporary patch under the unit-commit lock, so a stopped cstack leaves a marker.
 */
export async function runWithoutCode(i: WithoutCodeInput): Promise<Refusal | { record: ExtraRunRecord }> {
  const { root, unit, testFile, io, prefix } = i;
  const n = unit.number;
  const refuse = (message: string, code: number): Refusal => {
    io.stderr(`${prefix}${message}`);
    return { code, deletePassingRun: true };
  };
  io.stdout(
    `${prefix}The test file ${testFile} changed since the failing run of unit ${n}. cstack now runs the changed test without the code of the unit, and each case that the unit names must fail.\n`,
  );
  const codeFiles = unit.files.filter((f) => !isTestFile(f, testFile));
  const result = await extraRun(i, buildPatch(root, i.commit, codeFiles));
  if ("code" in result) return result;
  const run = result.run;
  const named = unit.test!.cases;
  const cases = run.report !== undefined && "cases" in run.report ? run.report.cases : undefined;
  if (cases !== undefined) {
    const problems = checkNamedCases(named, cases, "fail");
    const setupErrors = setupErrorCases(named, cases);
    const wrong = problems.filter((p) => p.kind === "wrong");
    const unseen = problems.filter((p) => p.kind !== "wrong");
    if (wrong.length > 0 || setupErrors.length > 0) {
      const lines =
        wrong.map((p) => `  ${caseName(p.name)} passed.\n`).join("") +
        setupErrors.map((c) => `  ${caseName(c)} ended with an error, so its setup broke before its own check ran.\n`).join("");
      refuse(`The changed test no longer checks the code. Without the code of unit ${n}, these cases that unit ${n} names do not fail:\n${lines}`, 1);
    }
    if (unseen.length > 0) {
      const lines = unseen.map((p) => `  ${caseName(p.name)}\n`).join("");
      refuse(
        `These cases that unit ${n} names did not run without the code:\n${lines}Either the changed test renamed them, or the test file cannot load without the code. In the second case, import the code inside each case, as before the failing run.\n`,
        1,
      );
    }
    if (wrong.length > 0 || setupErrors.length > 0 || unseen.length > 0) return refuse(CLOSING, 1);
  }
  if (run.exitCode === 0) {
    refuse(`The changed test no longer checks the code. Without the code of unit ${n}, the changed test passes.\n`, 1);
    return refuse(CLOSING, 1);
  }
  return { record: recordOf(run) };
}

/** Builds the patch that turns the test file now into the copy of the failing run, with the paths that `git apply` reads. */
function buildTestPatch(root: string, testFile: string, copy: string): { patch: Buffer } | { says: string } {
  const folder = mkdtempSync(join(tmpdir(), "cstack-changed-test-"));
  try {
    mkdirSync(dirname(join(folder, "a", testFile)), { recursive: true });
    mkdirSync(dirname(join(folder, "b", testFile)), { recursive: true });
    copyFileSync(join(root, testFile), join(folder, "a", testFile));
    copyFileSync(copy, join(folder, "b", testFile));
    // WHY: the copy of the failing run has no mode of its own, so the patch must change the content only.
    // Otherwise it removes the executable bit of a test file that the test command runs directly.
    chmodSync(join(folder, "b", testFile), statSync(join(root, testFile)).mode);
    const diff = spawnSync("git", ["diff", "--no-index", "--no-prefix", "--binary", "--no-ext-diff", "--no-textconv", "--no-color", "--", join("a", testFile), join("b", testFile)], {
      cwd: folder,
    });
    // git diff --no-index exits with 1 when the files differ.
    if (diff.status !== 1) return { says: gitText({ stdout: String(diff.stdout ?? ""), stderr: String(diff.stderr ?? "") }) };
    return { patch: diff.stdout };
  } catch (error) {
    return { says: error instanceof Error ? error.message : String(error) };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/**
 * Runs the test of the failing run with the code, and it must pass as `cstack unit green` judges a run.
 * It prints the two lines that tell the runs apart, and returns the record of the run or the refusal.
 * WHY: a changed test that fails without the code is not enough. When the test of the failing run fails with the code,
 * the test was probably changed to fit the code.
 */
export async function runRedTestWithCode(i: WithoutCodeInput): Promise<Refusal | { record: ExtraRunRecord }> {
  const { root, runDir, unit, testFile, io, prefix } = i;
  const n = unit.number;
  io.stdout(
    `${prefix}The changed test fails without the code, as it should. cstack now runs the test of the failing run with the code, and it must pass.\n`,
  );
  const built = buildTestPatch(root, testFile, join(runDir, "units", String(n), "red-test"));
  const result = await extraRun(i, built);
  if ("code" in result) return result;
  const run = result.run;
  const cases = run.report !== undefined && "cases" in run.report ? run.report.cases : undefined;
  const problems = cases === undefined ? [] : checkNamedCases(unit.test!.cases, cases, "pass");
  if (run.exitCode !== 0 || problems.length > 0) {
    const text = caseProblemText("green");
    const middle = problems.length > 0 ? problems.map((p) => `  ${caseName(p.name)} ${text[p.kind]}\n`).join("") : `  The test command exits with ${run.exitCode}.\n`;
    io.stderr(
      `${prefix}The test seems to have been changed to fit the code. The test of the failing run of unit ${n} fails with the code:\n${middle}Put back the checks that the changed test lost, and change the code so that it passes them. When the test of the failing run was wrong, report the unit as stuck, and give the reason. Nothing is saved, and any earlier passing run is deleted.\n`,
    );
    return { code: 1, deletePassingRun: true };
  }
  io.stdout(`${prefix}The test of the failing run passes with the code, as it should. cstack now runs the changed test with the code.\n`);
  return { record: recordOf(run) };
}

const timedOutText = (timeoutMs: number): string =>
  `The extra run did not end within the time that is left of the ${timeoutMs / 60_000} minutes of --timeout, so cstack stopped it. Nothing is saved, and any earlier passing run is deleted.\n`;
