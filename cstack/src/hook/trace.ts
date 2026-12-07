import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { localTime } from "../local-time.js";
import { cstackVersion } from "../run-state.js";

export const TRACE_FILE = "hook-trace.json";

/** Writes the trace of the hook at the first call of a run, and keeps the file at a later call. It never creates the folder. */
export function writeHookTrace(folder: string, now: Date): void {
  try {
    writeFileSync(join(folder, TRACE_FILE), `${JSON.stringify({ time: localTime(now), version: cstackVersion() })}\n`, { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
}

/** Says whether the hook has written its trace in the run folder. */
export function traceExists(folder: string): boolean {
  return existsSync(join(folder, TRACE_FILE));
}
