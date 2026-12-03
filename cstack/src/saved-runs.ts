import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RunStateError, type SavedTestRun } from "./run-state.js";
import type { SavedBreak } from "./unit-break.js";

/**
 * Reads one saved JSON file. It returns undefined when the file does not exist. A file that cannot be read,
 * is not valid JSON or has no valid `time` raises a RunStateError (exit code 3). `label` names the file in the message.
 */
function readSavedJson<T extends { time?: string }>(path: string, label: string): T | undefined {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new RunStateError(`The ${label} ${path} cannot be read.`);
  }
  let data: Partial<T> | null;
  try {
    data = JSON.parse(text) as Partial<T> | null;
  } catch {
    throw new RunStateError(`The ${label} ${path} is not valid JSON.`);
  }
  if (!data || typeof data.time !== "string" || Number.isNaN(Date.parse(data.time))) {
    throw new RunStateError(`The ${label} ${path} has no valid time.`);
  }
  return data as T;
}

/** Reads `units/<n>/red.json` or `units/<n>/green.json` of a run folder. */
export function readSavedRun(runDir: string, unit: number, kind: "red" | "green"): SavedTestRun | undefined {
  return readSavedJson<SavedTestRun>(join(runDir, "units", String(unit), `${kind}.json`), "saved test run");
}

/** Reads `units/<n>/break-<k>.json` of a run folder, the same way as readSavedRun(). */
export function readSavedBreak(runDir: string, unit: number, criterion: number): SavedBreak | undefined {
  return readSavedJson<SavedBreak>(join(runDir, "units", String(unit), `break-${criterion}.json`), "saved break");
}
