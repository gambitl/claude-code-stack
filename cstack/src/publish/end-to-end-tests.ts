import type { TestCommands } from "../settings.js";
import { lastLines, runTests } from "../test-run.js";
import { publishCommand, settingsFileAction } from "./next-step.js";
import { runProgram } from "./program.js";
import { redact } from "./remote.js";

export type EndToEndResult =
  | { kind: "none"; line: string; pullRequestLine: string }
  | { kind: "passed"; line: string; pullRequestLine: string; commit: string }
  | { kind: "passed before"; line: string; pullRequestLine: string; commit: string }
  | { kind: "refused"; message: string }
  | { kind: "tool failed"; message: string };

/**
 * Runs `testCommands.endToEnd` once for the commit that is about to be pushed.
 * It refuses when the command fails, times out, or leaves a tracked file changed.
 */
export async function checkEndToEnd(o: {
  root: string;
  run: string;
  commands: TestCommands | undefined;
  head: string;
  passedOn: string | undefined;
  minuteMs?: number;
}): Promise<EndToEndResult> {
  const command = o.commands?.endToEnd;
  if (command === undefined) {
    return {
      kind: "none",
      line: "publish: integration and end-to-end tests: none, because .cstack/settings.json has no testCommands.endToEnd",
      pullRequestLine: "This repository has no integration or end-to-end test, because `.cstack/settings.json` has no `testCommands.endToEnd`.",
    };
  }
  const short = o.head.slice(0, 7);
  const pullRequestLine = `The integration and end-to-end tests of \`testCommands.endToEnd\` passed on commit \`${short}\` before the push.`;
  if (o.passedOn === o.head) {
    return {
      kind: "passed before",
      line: `publish: integration and end-to-end tests: passed on commit ${short} in an earlier run, so they did not run again`,
      pullRequestLine,
      commit: o.head,
    };
  }
  const minutes = o.commands?.endToEndTimeoutMinutes ?? 10;
  const run = await runTests(o.root, command, undefined, minutes * (o.minuteMs ?? 60_000), { stopLeftovers: true });
  const tail = redact(lastLines(run.output));
  if (run.timedOut) {
    return {
      kind: "refused",
      message: `The integration and end-to-end tests reached their time limit of ${minutes} minute(s), so nothing was pushed. ${settingsFileAction(o.run, "if the tests need more time, raise testCommands.endToEndTimeoutMinutes")}\n${tail}`,
    };
  }
  if (run.exitCode !== 0) {
    return { kind: "refused", message: `The integration and end-to-end tests failed, so nothing was pushed. Fix them, commit, and run ${publishCommand(o.run)} again.\n${tail}` };
  }
  const headNow = runProgram("git", ["rev-parse", "--verify", "HEAD"], { cwd: o.root });
  if (!headNow.ok) {
    return {
      kind: "tool failed",
      message: `git could not read HEAD after the integration and end-to-end tests, so nothing was pushed.\n${redact(headNow.stderr.trim())}`,
    };
  }
  const after = headNow.stdout.trim();
  if (after !== o.head) {
    return {
      kind: "refused",
      message: `HEAD moved from ${short} to ${after.slice(0, 7)} while the integration and end-to-end tests ran, so the check does not cover the commit to push. Run ${publishCommand(o.run)} again. Nothing was pushed.`,
    };
  }
  const diff = runProgram("git", ["diff", "--name-only", "-z", "HEAD", "--"], { cwd: o.root });
  // WHY: a git that fails prints no file, so without this stop a broken check would let the push through.
  if (!diff.ok) {
    return {
      kind: "tool failed",
      message: `git could not list the tracked files that the integration and end-to-end tests changed, so nothing was pushed.\n${redact(diff.stderr.trim())}`,
    };
  }
  const files = diff.stdout.split("\0").filter((f) => f !== "");
  if (files.length > 0) {
    return {
      kind: "refused",
      message: `The integration and end-to-end tests changed these tracked files, so nothing was pushed: ${files.join(", ")}. Commit them or put them back, then run ${publishCommand(o.run)} again.`,
    };
  }
  return { kind: "passed", line: `publish: integration and end-to-end tests: passed on commit ${short}`, pullRequestLine, commit: o.head };
}
