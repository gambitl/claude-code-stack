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

/** The name of the agent for the log. The input was already checked, so a value that is not usable gives "unknown agent". */
export function agentName(raw: Buffer): string {
  const v = JSON.parse(raw.toString("utf8")) as { agent_type?: unknown; agent_id?: unknown };
  if (typeof v.agent_type === "string") return v.agent_type;
  return v.agent_type === undefined && v.agent_id === undefined ? "main session" : "unknown agent";
}
