// WHY: the hook input is external text. It is never passed to a shell or a command line.
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { readHookInput } from "../hook/input.js";
import { judge, type Rule } from "../hook/rule.js";
import { gitFolders, readCurrentRun, runFolder } from "../run-state.js";

const USAGE = "Usage: cstack hook pre-tool-use";

export interface HookDeps {
  cwd: string;
  readInput: () => Promise<Buffer | undefined> | Buffer | undefined;
  rules: readonly Rule[];
}

/** Answers Claude Code before a tool call during a run. Outside a run it prints nothing. */
export async function hookPreToolUse(args: string[], io: Io, deps: HookDeps): Promise<number> {
  try {
    parseArgs({ args, options: {}, strict: true, allowPositionals: false });
  } catch (error) {
    io.stderr(`${(error as Error).message}. ${USAGE}\n`);
    return 2;
  }
  const folders = gitFolders(deps.cwd);
  const planFile = readCurrentRun(deps.cwd, folders);
  if (planFile === undefined) return 0;
  const raw = await deps.readInput();
  const run = { cwd: deps.cwd, ...folders, planFile, folder: runFolder(deps.cwd, planFile, folders) };
  // The role comes in a later unit. Plain answers do not depend on it.
  const verdict = judge(readHookInput(raw as Buffer), "unknown", run, deps.rules);
  if (verdict.decision === "allow") return 0;
  const output = { hookEventName: "PreToolUse", permissionDecision: verdict.decision, permissionDecisionReason: verdict.reason };
  io.stdout(`${JSON.stringify({ hookSpecificOutput: output })}\n`);
  return 0;
}
