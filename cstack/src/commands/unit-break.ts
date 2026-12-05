import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { withCommitLock } from "../commit-lock.js";
import { locatePlan } from "../plan/locate.js";
import { readPlan } from "../plan/read.js";
import { readSavedRun } from "../saved-runs.js";
import { runFolder } from "../run-state.js";
import { readSettings } from "../settings.js";
import { runTests, testScript, usesReport } from "../test-run.js";
import { differingFiles, fileList } from "../temporary-patch.js";
import { forbiddenPatchPaths, hasMarker, markerFolder, markerPatch, notBackText, numstatPaths, removeMarker, saveBreak, writeMarker } from "../unit-break.js";
import { caseName, headCommit, printTestOutput, readTimeout } from "../unit-test-command.js";
import type { SavedUnitRun } from "../unit-test-runs.js";
import { failWith } from "./errors.js";
import { commitLockPath, DEFAULT_LOCK_WAIT_MS } from "./unit-commit.js";

export const UNIT_BREAK_USAGE = "Usage: cstack unit break <n> --criterion <k> --patch <file> [--timeout <minutes>] [--plan <file>]";

export async function unitBreak(args: string[], io: Io, cwd: string = process.cwd(), lockWaitMs: number = DEFAULT_LOCK_WAIT_MS): Promise<number> {
  const prefix = "cstack unit break: ";
  let parsed;
  try {
    parsed = parseArgs({
      args,
      options: { plan: { type: "string" }, criterion: { type: "string" }, patch: { type: "string" }, timeout: { type: "string" } },
      strict: true,
      allowPositionals: true,
    });
  } catch (error) {
    io.stderr(`${prefix}${error instanceof Error ? error.message : String(error)}\n${UNIT_BREAK_USAGE}\n`);
    return 2;
  }
  const usageError = (problem: string): number => {
    io.stderr(`${prefix}${problem}\n${UNIT_BREAK_USAGE}\n`);
    return 2;
  };
  const { criterion: rawCriterion, patch: rawPatch, timeout: rawTimeout } = parsed.values;
  if (parsed.positionals.length !== 1) return usageError("give exactly one unit number");
  if (rawCriterion === undefined) return usageError("give --criterion <k>, the number of a negative criterion of the plan");
  if (!/^[1-9][0-9]*$/.test(rawCriterion)) return usageError(`--criterion takes a whole number from 1, not "${rawCriterion}".`);
  if (rawPatch === undefined) return usageError("give --patch <file>, the patch that breaks the rule");
  const timeout = readTimeout(rawTimeout);
  if ("problem" in timeout) return usageError(timeout.problem);
  const timeoutMs = timeout.ms;
  const k = Number(rawCriterion);

  const refuseEarly = (message: string, code: number): number => {
    io.stderr(`${prefix}${message}\n`);
    return code;
  };
  let context;
  try {
    const located = locatePlan(cwd, parsed.values.plan);
    const plan = readPlan(readFileSync(located.path, "utf8"));
    const given = parsed.positionals[0];
    const unit = /^[1-9][0-9]*$/.test(given) ? plan.units.find((u) => u.number === Number(given)) : undefined;
    if (!unit) {
      return refuseEarly(`"${given}" is not a unit of the plan. The plan has units ${plan.units.map((u) => u.number).join(", ")}.`, 2);
    }
    const n = unit.number;
    const criterion = unit.negativeCriteria.find((c) => c.criterion === k);
    if (!criterion) {
      return refuseEarly(
        `Unit ${n} does not name the negative criterion ${k}. Name it on a \`- Negative criterion ${k}:\` line of the unit, with the case that proves it.`,
        1,
      );
    }
    const testFile = unit.test!.file;
    const commands = readSettings(located.root).values.testCommands;
    if (!commands) return refuseEarly("The settings have no `testCommands.all`. Add it to `.cstack/settings.json`.", 3);
    if (!usesReport(commands, testFile)) {
      return refuseEarly(
        'The settings declare no per-case report, so cstack cannot see which case fails under the patch. Add {report} to testCommands.file and "report": "junit" to testCommands in .cstack/settings.json.',
        3,
      );
    }
    const runDir = runFolder(located.root, located.relative);
    const green = readSavedRun(runDir, n, "green") as SavedUnitRun | undefined;
    if (!green) return refuseEarly(`Unit ${n} has no saved passing run. Run \`cstack unit green ${n}\` first.`, 1);
    const red = readSavedRun(runDir, n, "red");
    if (!red || Date.parse(green.time) <= Date.parse(red.time)) {
      return refuseEarly(
        `Unit ${n} has no saved passing run that is newer than its saved failing run. Run \`cstack unit green ${n}\` again.`,
        1,
      );
    }
    if (!green.unitFiles) {
      return refuseEarly(
        `The saved passing run of unit ${n} holds no hash of the files of the unit, because an older cstack saved it. Run \`cstack unit green ${n}\` again.`,
        1,
      );
    }
    context = { root: located.root, runDir, n, unit, testFile, criterion, commands, green };
  } catch (error) {
    return failWith(error, io, prefix);
  }
  const { root, runDir, n, unit, testFile, criterion, commands, green } = context;
  const label = caseName(criterion.case);
  let patch: Buffer;
  try {
    patch = readFileSync(resolve(cwd, rawPatch));
  } catch {
    return refuseEarly(`The patch file ${rawPatch} cannot be read.`, 1);
  }
  // WHY: the bytes are read once. The checks below get them on standard input, and every later git call
  // reads the private copy in the marker, so the file the user gave can change without changing what git applies.
  const gitText = (result: { stdout: string; stderr: string }) => `${result.stdout}${result.stderr}`.trim();
  const checkPatch = (...gitArgs: string[]) =>
    spawnSync("git", [...gitArgs, "--recount", "-"], { cwd: root, encoding: "utf8", input: patch });
  const copy = markerPatch(runDir, n);
  const applyCopy = (...gitArgs: string[]) => spawnSync("git", ["apply", ...gitArgs, "--recount", copy], { cwd: root, encoding: "utf8" });
  const backLine = (saved: boolean) =>
    `The files of unit ${n} are back as its saved passing run had them.${saved ? "" : " Nothing is saved."}\n`;

  const numstat = checkPatch("apply", "--numstat", "-z");
  if (numstat.status !== 0) return refuseEarly(`git cannot read the patch ${rawPatch}: ${gitText(numstat)}`, 1);
  const patchFiles = numstatPaths(numstat.stdout);
  if (patchFiles.length === 0) return refuseEarly(`The patch ${rawPatch} changes no file.`, 1);
  // WHY: only standard output describes the files. Standard error holds warnings, such as one about trailing spaces.
  const summary = checkPatch("apply", "--summary").stdout.trim();
  if (summary !== "") {
    const lines = summary.split("\n").map((line) => `  ${line.trim()}\n`).join("");
    return refuseEarly(
      `The patch ${rawPatch} creates, deletes, renames or copies a file, or changes a mode. A break may only change lines of existing files of unit ${n}. git describes it so:\n${lines}Nothing was applied.`,
      1,
    );
  }
  const forbidden = forbiddenPatchPaths(patchFiles, unit.files, testFile, n);
  if (forbidden.length > 0) {
    return refuseEarly(
      `The patch ${rawPatch} changes files that a break may not change:\n${forbidden.join("\n")}\nA break changes only the code of unit ${n}, never a test. Nothing was applied.`,
      1,
    );
  }

  const refuse = (message: string, code = 1): number => {
    io.stderr(`${prefix}${message}\n${backLine(false)}`);
    return code;
  };

  // Judges the report of the test run under the patch. It saves the break when the named case failed.
  const judge = (run: Awaited<ReturnType<typeof runTests>>, commit: string): number => {
    if (run.timedOut) return refuse(`The test did not end within ${timeoutMs / 60_000} minutes, so cstack stopped it.`, 5);
    if (run.exitCode === 126 || run.exitCode === 127) return refuse(`The test command could not start (exit code ${run.exitCode}).`, 5);
    if (run.report === undefined || !("cases" in run.report)) {
      return refuse(
        `The test command wrote no report that cstack can read under the patch, so cstack cannot see whether ${label} failed. The reader of the report says: ${run.report?.message ?? "The run gave no report."}`,
      );
    }
    const cases = run.report.cases;
    const named = cases.filter((c) => c.name === criterion.case);
    const others = cases.filter((c) => c.name !== criterion.case && (c.outcome === "failed" || c.outcome === "error"));
    if (named.length === 0) return refuse(`${label} is not in the test report under the patch. Write the case name exactly as the test report names it.`);
    if (!named.every((c) => c.outcome === "failed")) {
      if (named.some((c) => c.outcome === "passed")) {
        return refuse(
          others.length === 0
            ? `The patch breaks no test: no case of ${testFile} failed under it. So ${label} does not prove negative criterion ${k}.`
            : `The patch makes these cases fail, but not ${label}:\n${fileList(others.map((c) => c.name))}So ${label} does not prove negative criterion ${k}. It may test another rule.`,
        );
      }
      if (named.some((c) => c.outcome === "error")) {
        return refuse(`${label} ended with an error under the patch, so its setup broke before its own check ran. Only a failed check proves negative criterion ${k}.`);
      }
      return refuse(`${label} was skipped under the patch, so it never ran. A failing beforeAll hook is a common cause.`);
    }
    try {
      saveBreak(
        runDir,
        n,
        {
          time: new Date().toISOString(),
          criterion: k,
          case: label,
          command: run.script,
          exitCode: run.exitCode,
          commit,
          testFile,
          patchSha256: createHash("sha256").update(patch).digest("hex"),
          patchFiles,
          cases: cases.map((c) => ({ name: c.name, outcome: c.outcome })),
        },
        run.output,
        patch,
      );
    } catch (error) {
      return failWith(error, io, prefix);
    }
    io.stdout(
      `${prefix}Under the patch, ${label} fails, so it proves negative criterion ${k} of unit ${n}.\n${backLine(true).trimEnd()} The result is saved in ${runDir}/units/${n}/break-${k}.json.\n`,
    );
    if (others.length > 0) io.stdout(`These other cases failed under the patch too:\n${fileList(others.map((c) => c.name))}`);
    return 0;
  };

  // Puts the patch on the files, runs the test and takes the patch off again. It runs while this command holds the lock.
  const underLock = async (): Promise<number> => {
    const marker = markerFolder(runDir, n);
    const differ = differingFiles(root, unit.files, green.unitFiles);
    if (hasMarker(runDir, n)) {
      if (differ.length > 0) {
        io.stderr(
          `${prefix}An earlier break of unit ${n} did not finish, and these files of the unit differ from its saved passing run:\n${fileList(differ)}Its patch may still be on disk. Remove it with \`git apply -R --recount ${marker}/break.patch\` from the root of the repository, or copy the files back from ${marker}/files. Then run this command again. Nothing was applied.\n`,
        );
        return 1;
      }
      removeMarker(runDir, n);
      io.stdout(`${prefix}An earlier break of unit ${n} did not finish, but the files of the unit match its saved passing run, so cstack removed its marker.\n`);
    } else if (differ.length > 0) {
      io.stderr(
        `${prefix}These files of unit ${n} differ from its saved passing run:\n${fileList(differ)}The patch must start from the code that \`cstack unit green ${n}\` tested. Run \`cstack unit green ${n}\` again, or put the files back. Nothing was applied.\n`,
      );
      return 1;
    }
    const doesNotApply = (says: string) => refuseEarly(`The patch ${rawPatch} does not apply to the files of unit ${n}. git says: ${says}\nNothing was applied.`, 1);
    const checked = checkPatch("apply", "--check");
    if (checked.status !== 0) return doesNotApply(gitText(checked));
    const commit = headCommit(root) ?? "";
    try {
      writeMarker(runDir, n, root, { criterion: k, patch: rawPatch, files: patchFiles }, patch);
    } catch (error) {
      removeMarker(runDir, n);
      return failWith(error, io, prefix);
    }
    const applied = applyCopy();
    if (applied.status !== 0) {
      removeMarker(runDir, n);
      return doesNotApply(gitText(applied));
    }
    // The signal handler puts the files back before cstack ends itself, and it never throws.
    const onSignal = () => {
      try {
        applyCopy("-R");
        const left = differingFiles(root, unit.files, green.unitFiles);
        if (left.length === 0) {
          removeMarker(runDir, n);
          io.stderr(`${prefix}cstack was stopped, and the files of unit ${n} are back as its saved passing run had them.\n`);
        } else {
          io.stderr(`${prefix}${notBackText(n, marker, left)}`);
        }
      } catch {
        // Ignored on purpose: the marker stays, and cstack still ends with the signal.
      }
    };
    let removed;
    let run;
    try {
      run = await runTests(root, testScript(commands, testFile), testFile, timeoutMs, { report: true, onSignal });
    } finally {
      removed = applyCopy("-R");
    }
    printTestOutput(io, run.output);

    const left = differingFiles(root, unit.files, green.unitFiles);
    if (removed.status !== 0 || left.length > 0) {
      io.stderr((removed.status !== 0 ? `${prefix}git apply -R says: ${gitText(removed)}\n` : "") + `${prefix}${notBackText(n, marker, left)}`);
      return 6;
    }
    removeMarker(runDir, n);
    return judge(run, commit);
  };

  // WHY: a unit commit of the same worktree must never commit a file while the patch is on disk,
  // so this command holds the lock of `cstack unit commit` from the marker to the saved result.
  const locked = await withCommitLock(commitLockPath(root), n, lockWaitMs, underLock);
  return locked.ok ? locked.value : refuseEarly(locked.message, 1);
}
