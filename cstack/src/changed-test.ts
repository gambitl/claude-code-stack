import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
    const diff = git(["diff", "--cached", "-R", "--binary", "--no-renames", "--no-ext-diff", "--no-textconv", commit, "--"]);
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

/**
 * Runs the changed test without the code of the unit and judges the named cases as `cstack unit red` does.
 * It returns undefined when each named case fails, or the exit code after it printed the refusal.
 * WHY: a test that changed after the red step is only proven when it still fails without the code. ADR-PVL-A explains
 * the check. The code goes back through a temporary patch under the unit-commit lock, so a stopped cstack leaves a marker.
 */
export async function runWithoutCode(i: WithoutCodeInput): Promise<{ code: number; deletePassingRun: boolean } | undefined> {
  const { root, runDir, unit, testFile, commands, io, prefix } = i;
  const n = unit.number;
  const refuse = (message: string, code: number, deletePassingRun = true) => {
    io.stderr(`${prefix}${message}`);
    return { code, deletePassingRun };
  };
  io.stdout(
    `${prefix}The test file ${testFile} changed since the failing run of unit ${n}. cstack now runs the changed test without the code of the unit, and each case that the unit names must fail.\n`,
  );
  const codeFiles = unit.files.filter((f) => !isTestFile(f, testFile));
  const built = buildPatch(root, i.commit, codeFiles);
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
  return undefined;
}

const timedOutText = (timeoutMs: number): string =>
  `The extra run did not end within the time that is left of the ${timeoutMs / 60_000} minutes of --timeout, so cstack stopped it. Nothing is saved, and any earlier passing run is deleted.\n`;
