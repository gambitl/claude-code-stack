import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { locatePlan } from "../plan/locate.js";
import { readPlan } from "../plan/read.js";
import { readSavedRun } from "../saved-runs.js";
import { runFolder } from "../run-state.js";
import { readSettings } from "../settings.js";
import { DEFAULT_TEST_TIMEOUT_MS, runTests, testScript } from "../test-run.js";
import { numstatPaths, saveBreak, sha256 } from "../unit-break.js";
import { caseName, headCommit, printTestOutput } from "../unit-test-command.js";
import { unitFileHashes, type SavedUnitRun } from "../unit-test-runs.js";
import { failWith } from "./errors.js";

export const UNIT_BREAK_USAGE = "Usage: cstack unit break <n> --criterion <k> --patch <file> [--timeout <minutes>] [--plan <file>]";

export async function unitBreak(args: string[], io: Io, cwd: string = process.cwd()): Promise<number> {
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
  const n = Number(parsed.positionals[0]);
  const k = Number(parsed.values.criterion);
  const timeoutMs = parsed.values.timeout === undefined ? DEFAULT_TEST_TIMEOUT_MS : Number(parsed.values.timeout) * 60_000;

  let context;
  try {
    const located = locatePlan(cwd, parsed.values.plan);
    const unit = readPlan(readFileSync(located.path, "utf8")).units.find((u) => u.number === n)!;
    const runDir = runFolder(located.root, located.relative);
    context = {
      root: located.root,
      runDir,
      unit,
      testFile: unit.test!.file,
      criterion: unit.negativeCriteria.find((c) => c.criterion === k)!,
      commands: readSettings(located.root).values.testCommands!,
      green: readSavedRun(runDir, n, "green") as SavedUnitRun,
    };
  } catch (error) {
    return failWith(error, io, prefix);
  }
  const { root, runDir, unit, testFile, criterion, commands, green } = context;
  const label = caseName(criterion.case);
  const patchPath = resolve(cwd, parsed.values.patch!);
  const patch = readFileSync(patchPath);
  const git = (...gitArgs: string[]) => spawnSync("git", [...gitArgs, "--recount", patchPath], { cwd: root, encoding: "utf8" });
  const gitText = (result: ReturnType<typeof git>) => `${result.stdout}${result.stderr}`.trim();
  const backLine = (saved: boolean) =>
    `The files of unit ${n} are back as its saved passing run had them.${saved ? "" : " Nothing is saved."}\n`;

  const patchFiles = numstatPaths(git("apply", "--numstat", "-z").stdout);
  const commit = headCommit(root) ?? "";
  const applied = git("apply");
  if (applied.status !== 0) {
    io.stderr(`${prefix}git apply says: ${gitText(applied)}\n`);
    return 1;
  }
  let removed;
  let run;
  try {
    run = await runTests(root, testScript(commands, testFile), testFile, timeoutMs, { report: true });
  } finally {
    removed = git("apply", "-R");
  }
  printTestOutput(io, run.output);

  const now = unitFileHashes(root, unit.files);
  const differ = unit.files.filter((file) => now[file] !== green.unitFiles?.[file]);
  if (removed.status !== 0 || differ.length > 0) {
    const marker = join(runDir, "units", String(n), "break-pending");
    io.stderr(
      (removed.status !== 0 ? `${prefix}git apply -R says: ${gitText(removed)}\n` : "") +
        `${prefix}These files of unit ${n} do not match its saved passing run after cstack removed the patch:\n` +
        differ.map((file) => `  ${file}\n`).join("") +
        `Put them back before anything else. Copy them from ${marker}/files, or remove the patch with \`git apply -R --recount ${marker}/break.patch\` from the root of the repository. Until then, \`cstack unit commit ${n}\` and \`cstack unit break ${n}\` refuse the unit. Nothing is saved.\n`,
    );
    return 6;
  }

  const refuse = (message: string, code = 1): number => {
    io.stderr(`${prefix}${message}\n${backLine(false)}`);
    return code;
  };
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
          : `The patch makes these cases fail, but not ${label}:\n${others.map((c) => `  ${c.name}\n`).join("")}So ${label} does not prove negative criterion ${k}. It may test another rule.`,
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
        patchSha256: sha256(patch),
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
  if (others.length > 0) io.stdout(`These other cases failed under the patch too:\n${others.map((c) => `  ${c.name}\n`).join("")}`);
  return 0;
}
