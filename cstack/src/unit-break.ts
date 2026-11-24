import { createHash } from "node:crypto";
import { join } from "node:path";
import type { CaseOutcome } from "./junit-report.js";
import { writeFileAtomic } from "./run-state.js";

/** An accepted break, as `units/<n>/break-<k>.json` keeps it. It never holds a failure message. */
export interface SavedBreak {
  time: string;
  criterion: number;
  /** The case of the criterion, written by `caseName()`. */
  case: string;
  command: string;
  exitCode: number | undefined;
  /** HEAD before the run. */
  commit: string;
  testFile: string;
  patchSha256: string;
  patchFiles: string[];
  /** Every case of the report under the patch, in report order. */
  cases: Array<{ name: string; outcome: CaseOutcome }>;
}

/** Saves an accepted break: the log, a copy of the patch, and last the result. */
export function saveBreak(runDir: string, unit: number, saved: SavedBreak, log: string, patch: Buffer): void {
  const base = join(runDir, "units", String(unit), `break-${saved.criterion}`);
  writeFileAtomic(`${base}.log`, log);
  writeFileAtomic(`${base}.patch`, patch.toString("utf8"));
  writeFileAtomic(`${base}.json`, `${JSON.stringify(saved, null, 2)}\n`);
}

export const sha256 = (data: Buffer): string => createHash("sha256").update(data).digest("hex");

/** Returns the paths of a patch from the output of `git apply --numstat -z`. A rename lists only its new path there. */
export function numstatPaths(output: string): string[] {
  return output.split("\0").filter((entry) => entry !== "").map((entry) => entry.split("\t")[2]).filter((p) => p !== undefined);
}
