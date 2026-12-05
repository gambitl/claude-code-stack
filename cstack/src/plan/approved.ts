import { spawnSync } from "node:child_process";
import { GIT_OPTIONS, headerValue } from "../measure/moments.js";
import { PlanFormatError, readPlan } from "./read.js";

export interface ApprovedDeclaration {
  /** The number of the unit that holds the declaration. */
  unit: number;
  file: string;
  /** Absent when the declaration names a whole test file. */
  case?: string;
  reason: string;
}

export type ApprovedDeclarations =
  | { approved: false }
  | { approved: true; commit: string; declarations: ApprovedDeclaration[] };

const git = (cwd: string, args: string[]) => spawnSync("git", [...GIT_OPTIONS, ...args], { cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });

/**
 * Reads the `- Changes test:` declarations of the plan as they were in the first
 * commit on HEAD whose `Approved at` line holds a time. Later commits are ignored.
 */
export function approvedDeclarations(root: string, planFile: string): ApprovedDeclarations {
  const log = git(root, ["log", "--reverse", "--format=%H", "--end-of-options", "--", planFile]);
  if (log.status !== 0) throw new PlanFormatError(`git log failed: ${(log.stderr ?? "").trim()}`);
  for (const commit of log.stdout.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const shown = git(root, ["show", `${commit}:${planFile}`]);
    if (shown.status !== 0) continue;
    const value = headerValue(shown.stdout, "Approved at");
    if (value === undefined || value === "not yet") continue;
    const plan = readPlan(shown.stdout);
    const declarations: ApprovedDeclaration[] = plan.units.flatMap((unit) =>
      (unit.changesTests ?? []).map((d) => ({ unit: unit.number, file: d.file, ...(d.case === undefined ? {} : { case: d.case }), reason: d.reason })),
    );
    return { approved: true, commit, declarations };
  }
  return { approved: false };
}
