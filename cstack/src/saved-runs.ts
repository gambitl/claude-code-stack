import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RunStateError, type SavedTestRun } from "./run-state.js";
import type { SavedBreak } from "./unit-break.js";

/**
 * Reads `units/<n>/red.json` or `units/<n>/green.json` of a run folder.
 * It returns undefined when the file does not exist. A file that cannot be read,
 * is not valid JSON or has no valid `time` raises a RunStateError (exit code 3).
 */
export function readSavedRun(runDir: string, unit: number, kind: "red" | "green"): SavedTestRun | undefined {
  const path = join(runDir, "units", String(unit), `${kind}.json`);
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new RunStateError(`The saved test run ${path} cannot be read.`);
  }
  let data: Partial<SavedTestRun> | null;
  try {
    data = JSON.parse(text) as Partial<SavedTestRun> | null;
  } catch {
    throw new RunStateError(`The saved test run ${path} is not valid JSON.`);
  }
  if (!data || typeof data.time !== "string" || Number.isNaN(Date.parse(data.time))) {
    throw new RunStateError(`The saved test run ${path} has no valid time.`);
  }
  return data as SavedTestRun;
}

/**
 * Reads `units/<n>/break-<k>.json` of a run folder, the same way as readSavedRun().
 * It returns undefined when the file does not exist.
 */
export function readSavedBreak(runDir: string, unit: number, criterion: number): SavedBreak | undefined {
  const path = join(runDir, "units", String(unit), `break-${criterion}.json`);
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new RunStateError(`The saved break ${path} cannot be read.`);
  }
  let data: Partial<SavedBreak> | null;
  try {
    data = JSON.parse(text) as Partial<SavedBreak> | null;
  } catch {
    throw new RunStateError(`The saved break ${path} is not valid JSON.`);
  }
  if (!data || typeof data.time !== "string" || Number.isNaN(Date.parse(data.time))) {
    throw new RunStateError(`The saved break ${path} has no valid time.`);
  }
  return data as SavedBreak;
}
