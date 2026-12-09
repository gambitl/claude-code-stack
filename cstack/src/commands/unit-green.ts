import { statSync } from "node:fs";
import { join } from "node:path";
import type { Io } from "../io.js";
import { changedTestRefusal, runRedTestWithCode, runWithoutCode } from "../changed-test.js";
import { readSavedRun } from "../saved-runs.js";
import { runTests, testScript, usesReport } from "../test-run.js";
import { caseName, checkNamedCases, fileSha256, headCommit, prepareUnitTest, printTestOutput } from "../unit-test-command.js";
import { isTestFile, readUnitStatus, restartText } from "../unit-files.js";
import { deletePassingRun, unitFileHashes, buildNote, caseProblemText, describeReport, noteFailed, printFallback, writeUnitNote, savePassingRun, type FailingUnitRun, type TestChange } from "../unit-test-runs.js";
import { failWith } from "./errors.js";
import { DEFAULT_LOCK_WAIT_MS } from "./unit-commit.js";

export async function unitGreen(args: string[], io: Io, cwd: string = process.cwd(), lockWaitMs: number = DEFAULT_LOCK_WAIT_MS): Promise<number> {
  const prefix = "cstack unit green: ";
  const startedMs = Date.now();
  const context = await prepareUnitTest("green", args, io, cwd, ({ runDir, unit }) => {
    if (readSavedRun(runDir, unit.number, "red")) return undefined;
    io.stderr(
      `${prefix}Unit ${unit.number} has no saved failing run. Write the test, run \`cstack unit red ${unit.number}\`, and only then write the code.\n`,
    );
    return 1;
  }, lockWaitMs);
  if (typeof context === "number") return context;
  const { root, runDir, unit, testFile, commands, timeoutMs, planPath } = context;

  // WHY: red.json is written by saveFailingRun, so it has the fields of a SavedUnitRun. An older file may lack the hash.
  let saved: (Partial<FailingUnitRun>) | undefined;
  try {
    saved = readSavedRun(runDir, unit.number, "red");
  } catch (error) {
    return failWith(error, io, prefix);
  }
  const script = testScript(commands, testFile);
  if (!saved || saved.command !== script || saved.testFile !== testFile) {
    io.stderr(
      `${prefix}The test command changed since the failing run of unit ${unit.number}. ${restartText(unit.number)}\n`,
    );
    return 1;
  }

  // WHY: this check is a safety net, not a proof. A file written back with a new modification time, for example by
  // `git stash pop`, `git checkout` or a plain `cp`, still passes it. Only `mv` and copies that keep the time are caught.
  const status = readUnitStatus(root, unit.files);
  if ("error" in status) {
    io.stderr(`${prefix}git could not give the status of the files of unit ${unit.number}: ${status.error}\n`);
    return 5;
  }
  const reference = Date.parse(saved.startedAt ?? saved.time ?? "");
  const stale = Number.isNaN(reference)
    ? []
    : status.entries.filter((e) => {
        if (e.state === "deleted" || isTestFile(e.path, testFile)) return false;
        try {
          return statSync(join(root, e.path)).mtimeMs < reference - 2_000;
        } catch {
          return false;
        }
      });
  if (stale.length > 0) {
    try {
      deletePassingRun(runDir, unit.number);
    } catch (error) {
      return failWith(error, io, prefix);
    }
    io.stderr(
      `${prefix}These files of unit ${unit.number} are not test files, and they are older than the latest failing run:\n` +
        stale.map((e) => `  ${e.path}\n`).join("") +
        `The code was written before the test failed. No test ran, nothing is saved, and any earlier passing run is deleted.\n${restartText(unit.number)}\n`,
    );
    return 1;
  }

  // WHY: when the failing run saved its cases, each named case must have been seen failing there.
  const named = unit.test!.cases;
  if (saved.cases !== undefined && saved.cases.length > 0) {
    const unseen = checkNamedCases(named, saved.cases, "fail");
    if (unseen.length > 0) {
      try {
        deletePassingRun(runDir, unit.number);
      } catch (error) {
        return failWith(error, io, prefix);
      }
      io.stderr(
        `${prefix}These cases that unit ${unit.number} names are not among the failing cases of its saved failing run: ${unseen.map((p) => caseName(p.name)).join(", ")}. Each named case must be seen failing before the code exists. No test ran, nothing is saved, and any earlier passing run is deleted.\n${restartText(unit.number)}\n`,
      );
      return 1;
    }
  }

  // WHY: a test that changed after the red run can be checked only when the failing run kept what it needs.
  const refusal = changedTestRefusal({
    root,
    runDir,
    unit: unit.number,
    testFile,
    savedSha256: saved.testFileSha256,
    currentSha256: fileSha256(root, testFile),
    savedCommit: saved.commit,
  });
  if (refusal !== undefined) {
    try {
      deletePassingRun(runDir, unit.number);
    } catch (error) {
      return failWith(error, io, prefix);
    }
    io.stderr(`${prefix}${refusal}\n${restartText(unit.number)}\n`);
    return 1;
  }

  // WHY: the --timeout covers the whole command, so each run gets only the time that is left.
  const timeLeftMs = () => timeoutMs - (Date.now() - startedMs);
  let testChange: TestChange | undefined;
  if (saved.testFileSha256 !== fileSha256(root, testFile)) {
    const redTestFileSha256 = saved.testFileSha256!;
    const greenTestFileSha256 = fileSha256(root, testFile);
    const input = { root, runDir, unit, testFile, commands, commit: saved.commit!, timeLeftMs, timeoutMs, io, prefix };
    const first = await runWithoutCode(input);
    const second = "record" in first ? await runRedTestWithCode(input) : first;
    if ("record" in first && "record" in second) {
      testChange = { redTestFileSha256, greenTestFileSha256, withoutCode: first.record, redTestWithCode: second.record };
    } else {
      const refused = "code" in second ? second : (first as { code: number; deletePassingRun: boolean });
      if (refused.deletePassingRun) {
        try {
          deletePassingRun(runDir, unit.number);
        } catch (error) {
          return failWith(error, io, prefix);
        }
      }
      return refused.code;
    }
  }

  // WHY: the commit and the fingerprint are read just before the test runs, so they describe what ran.
  const commit = headCommit(root);
  if (commit === undefined) {
    io.stderr(`${prefix}git could not give the commit of HEAD.\n`);
    return 5;
  }
  const testFileSha256 = fileSha256(root, testFile);
  const unitFiles = unitFileHashes(root, unit.files);
  const run = await runTests(root, script, testFile, Math.max(timeLeftMs(), 1), { report: usesReport(commands, testFile) });
  printTestOutput(io, run.output);

  if (run.exitCode !== 0) {
    // WHY: a passing run saved before this run would let `cstack unit commit` accept code whose test does not pass now.
    // A timeout and a command that cannot start do not pass either.
    try {
      deletePassingRun(runDir, unit.number);
    } catch (error) {
      return failWith(error, io, prefix);
    }
  }
  if (run.timedOut) {
    io.stderr(
      `${prefix}The test did not end within ${timeoutMs / 60_000} minutes, so cstack stopped it. Nothing is saved, and any earlier passing run is deleted.\n`,
    );
    return 5;
  }
  if (run.exitCode === 126 || run.exitCode === 127) {
    io.stderr(
      `${prefix}The test command could not start (exit code ${run.exitCode}). Nothing is saved, and any earlier passing run is deleted.\n`,
    );
    return 5;
  }
  const report = run.report;
  const { caseRun, problem: reportProblem } = describeReport(report);
  if (report !== undefined && "cases" in report) {
    const problems = checkNamedCases(named, report.cases, "pass");
    if (problems.length > 0) {
      try {
        deletePassingRun(runDir, unit.number);
      } catch (error) {
        return failWith(error, io, prefix);
      }
      const text = caseProblemText("green");
      io.stderr(
        `${prefix}These cases that unit ${unit.number} names do not pass:\n` +
          problems.map((p) => `  ${caseName(p.name)} ${text[p.kind]}\n`).join("") +
          "Nothing is saved, and any earlier passing run is deleted.\n",
      );
      return 1;
    }
  }
  if (run.exitCode !== 0) {
    io.stderr(
      `${prefix}The test of unit ${unit.number} still fails (exit code ${run.exitCode}). Nothing is saved, and any earlier passing run is deleted.\n`,
    );
    return 1;
  }
  try {
    savePassingRun(
      runDir,
      unit.number,
      { time: new Date().toISOString(), command: run.script, exitCode: 0, commit, testFile, testFileSha256, unitFiles, ...caseRun, ...(testChange !== undefined ? { testChange } : {}) },
      run.output,
    );
  } catch (error) {
    return failWith(error, io, prefix);
  }
  io.stdout(`${prefix}Unit ${unit.number} passes. The passing run is saved in ${runDir}/units/${unit.number}/green.json.\n`);
  if (caseRun.caseCheck === "file") printFallback(io, "green", unit.number, caseRun.fallback!, reportProblem);
  const problem = await writeUnitNote(root, planPath, unit.number, "green", buildNote("green", caseRun.fallback));
  if (problem !== undefined) return noteFailed(io, "green", unit.number, problem);
  return 0;
}
