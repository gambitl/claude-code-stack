// WHY: the report text is external input. It is read from standard input, checked, saved as JSON and never passed to a shell or a command line.
import type { Io } from "../io.js";
import { parseArgs } from "node:util";
import { locateRun, planOfRun } from "../run-locate.js";
import { applyRecord, checkWords, isRecordKind } from "../report/records.js";
import { changedWithoutPlan, checkReport, saveReport } from "../report/reports.js";
import { redact } from "../publish/remote.js";
import { RunStateError, type SavedReport } from "../run-state.js";
import { readSettings } from "../settings.js";
import { lastLines, runTests, testScript } from "../test-run.js";
import { spawnSync } from "node:child_process";
import { failWith } from "./errors.js";
import { warnForRun } from "../temporary-patch.js";

export const MAX_BYTES = 65_536;
// WHY: the Bash tool of Claude Code stops a shell call after ten minutes. cstack stops the tests first, so that it saves the failing run before the tool ends the call (ticket #166, ADR-RLC-B).
export const REVIEW_TEST_TIMEOUT_MS = 540_000;
const USAGE = "Usage: cstack report submit <kind> [--moment <moment>] [--topic <topic>] [--run <name>]";

/** Reads standard input, and stops as soon as more than the limit has arrived. Returns nothing when standard input is a terminal. */
export async function readStdin(
  stream: NodeJS.ReadableStream & { isTTY?: boolean } = process.stdin,
  limit: number = MAX_BYTES,
): Promise<Buffer | undefined> {
  if (stream.isTTY) return undefined;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream) {
    chunks.push(Buffer.from(chunk));
    size += chunks.at(-1)!.length;
    if (size > limit) break;
  }
  return Buffer.concat(chunks);
}

export async function reportSubmit(
  args: string[],
  io: Io,
  options: { cwd: string; readInput: () => Promise<Buffer | undefined> | Buffer | undefined; testTimeoutMs?: number },
): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({ args, options: { run: { type: "string" }, moment: { type: "string" }, topic: { type: "string" } }, strict: true, allowPositionals: true });
  } catch (error) {
    io.stderr(`${(error as Error).message}. ${USAGE}\n`);
    return 2;
  }
  const runFlag = parsed.values.run;
  if (parsed.positionals.length !== 1) {
    io.stderr(`${USAGE}\n`);
    return 2;
  }
  const kind = parsed.positionals[0]!;
  const wrongWord = checkWords(kind, parsed.values.moment, parsed.values.topic);
  if (wrongWord !== undefined) {
    io.stderr(`${wrongWord} ${USAGE}\n`);
    return 2;
  }

  const input = await options.readInput();
  if (input === undefined) {
    io.stderr("There is no report text. Pipe the text of the report into this command.\n");
    return 2;
  }
  if (input.length > MAX_BYTES) {
    // readStdin stops reading past the limit, so input.length is not the real size of the text.
    io.stderr(`The report text is more than ${MAX_BYTES} bytes, which is the limit.\n`);
    return 1;
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(input);
  } catch {
    io.stderr("The report text is not valid UTF-8.\n");
    return 1;
  }

  if (isRecordKind(kind) && text.trim() === "") {
    io.stderr(`A ${kind} report needs a text that is not empty.\n`);
    return 1;
  }

  try {
    const located = locateRun(options.cwd, runFlag);
    warnForRun(io, "cstack report submit: ", located.root, located.run);
    if (isRecordKind(kind)) {
      const result = applyRecord(located.root, located.run, { kind, moment: parsed.values.moment, topic: parsed.values.topic, text });
      if (!result.ok) {
        io.stderr(`${result.reason}\n`);
        return 1;
      }
      io.stdout(`${result.line}\n`);
      return 0;
    }
    const where = { root: located.root, run: located.run, planFile: planOfRun(located).relative };
    const reasons = checkReport({ kind, text }, where);
    if (reasons.length > 0) {
      io.stderr(`${reasons.join("\n")}\n`);
      return 1;
    }
    if (kind === "independent-review") return await submitReview(where, text, io, options.testTimeoutMs ?? REVIEW_TEST_TIMEOUT_MS);
    saveReport(where, { kind: kind as SavedReport["kind"], text });
    io.stdout(`The ${kind} report was accepted and saved.\n`);
    return 0;
  } catch (error) {
    return failWith(error, io);
  }
}

async function submitReview(where: { root: string; run: string; planFile: string }, text: string, io: Io, timeoutMs: number): Promise<number> {
  const settings = readSettings(where.root).values;
  const head = spawnSync("git", ["rev-parse", "--verify", "HEAD"], { cwd: where.root, encoding: "utf8" });
  if (head.status !== 0) throw new RunStateError(`git rev-parse HEAD failed: ${head.stderr.trim()}`);
  const commit = head.stdout.trim();
  if (settings.testCommands === undefined) {
    const path = saveReport(where, { kind: "independent-review", text, commit, tests: "no test commands" });
    io.stdout(`The tests did not run because .cstack/settings.json has no testCommands. The independent-review report is saved in ${path}.\n`);
    return 0;
  }
  const first = saveReport(where, { kind: "independent-review", text, commit });
  io.stdout(`The independent-review report is saved in ${first}. The tests run now.\n`);
  const script = testScript(settings.testCommands);
  const run = await runTests(where.root, script, undefined, timeoutMs);
  const output = redact(lastLines(run.output));
  const exitCode = run.timedOut ? null : (run.exitCode ?? null);
  const changed = changedWithoutPlan(where);
  const path = saveReport(where, {
    kind: "independent-review",
    text,
    commit,
    tests: { command: script, exitCode, timedOut: run.timedOut, changed, output },
  });
  if (!run.timedOut && exitCode === 0 && changed.length === 0) {
    io.stdout(`The tests passed. The report and the test run are saved in ${path}.\n`);
    return 0;
  }
  const causes = run.timedOut
    ? "The tests did not end within the time limit, so cstack stopped them."
    : exitCode === 0
      ? "The tests passed, but they changed the worktree."
      : `The tests failed with exit code ${exitCode}.`;
  const files = changed.length > 0 ? `The tests changed files that the commit does not hold: ${changed.join(", ")}.\n` : "";
  io.stderr(`${causes}\n${output}\n${files}The report and the failing run are saved in ${path}. Fix the cause, commit the fix, and submit the report again.\n`);
  return 1;
}
