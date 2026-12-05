import { appendFileSync } from "node:fs";
import { join } from "node:path";

export interface HookLogEntry {
  time: string;
  agent: string;
  tool: string;
  rule: string;
  decision: "deny" | "ask";
  reason: string;
}

/** Adds one line to the hook log of the run. One write call keeps the lines of two agents apart. It never creates the folder. */
export function appendHookLog(folder: string, entry: HookLogEntry): void {
  appendFileSync(join(folder, "hook-log.jsonl"), `${JSON.stringify(entry)}\n`, { flag: "a" });
}
