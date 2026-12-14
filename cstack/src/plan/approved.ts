import { spawnSync } from "node:child_process";
import { GIT_OPTIONS, headerValue } from "../measure/moments.js";
import { PlanFormatError, readPlan } from "./read.js";

const git = (cwd: string, args: string[]) => spawnSync("git", [...GIT_OPTIONS, ...args], { cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });

/**
 * Says whether the plan, as it was in the first commit on HEAD whose `Approved at`
 * line holds a time, had the line `No new behaviour`. Later commits are ignored.
 */
export function lineInApprovedPlan(root: string, planFile: string): boolean {
  const log = git(root, ["log", "--reverse", "--format=%H", "--end-of-options", "--", planFile]);
  if (log.status !== 0) throw new PlanFormatError(`git log failed: ${(log.stderr ?? "").trim()}`);
  for (const commit of log.stdout.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const shown = git(root, ["show", `${commit}:${planFile}`]);
    if (shown.status !== 0) continue;
    const value = headerValue(shown.stdout, "Approved at");
    if (value === undefined || value === "not yet") continue;
    return readPlan(shown.stdout).noNewBehaviour !== undefined;
  }
  return false;
}
