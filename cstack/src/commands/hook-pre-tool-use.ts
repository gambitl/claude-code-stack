// WHY: the hook input is external text. It is never passed to a shell or a command line.
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { HookInputError, readHookInput } from "../hook/input.js";
import { agentName, appendHookLog } from "../hook/log.js";
import { localTime } from "../local-time.js";
import { guardFailed, judge, type Rule } from "../hook/rule.js";
import { gitFolders, readCurrentRun, RunStateError, runFolder } from "../run-state.js";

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
  let folder: string | undefined;
  let who = { agent: "unknown agent", tool: "unknown tool" };
  try {
    let folders;
    try {
      folders = gitFolders(deps.cwd);
    } catch {
      return ask(io, "git cannot find the folders of this repository.");
    }
    let planFile;
    try {
      planFile = readCurrentRun(deps.cwd, folders);
      if (planFile === undefined) return 0;
      folder = runFolder(deps.cwd, planFile, folders);
    } catch (error) {
      if (!(error instanceof RunStateError)) throw error;
      return ask(io, "The run file of this worktree does not name a usable plan file.");
    }
    const raw = await deps.readInput();
    const run = { cwd: deps.cwd, ...folders, planFile, folder };
    const { call, role } = readHookInput(raw);
    who = { agent: agentName(raw!), tool: call.tool };
    const verdict = judge(call, role, run, deps.rules);
    if (verdict.decision === "allow") return 0;
    try {
      appendHookLog(folder, { time: localTime(new Date()), ...who, rule: verdict.rule, decision: verdict.decision, reason: verdict.reason });
    } catch {
      const reason = `The guard of this cstack run cannot write its log, so it asks you instead. Its rule ${verdict.rule} answered "${verdict.decision}": ${verdict.reason}`;
      return print(io, "ask", reason);
    }
    return print(io, verdict.decision, verdict.reason);
  } catch (error) {
    const reason = guardFailed(error instanceof HookInputError ? error.message : "It met an unexpected error.");
    if (folder !== undefined) {
      try {
        appendHookLog(folder, { time: localTime(new Date()), ...who, rule: "guard", decision: "ask", reason });
      } catch {
        // The answer is already an "ask", so a log that cannot be written changes nothing.
      }
    }
    return print(io, "ask", reason);
  }
}

function ask(io: Io, sentence: string): number {
  return print(io, "ask", guardFailed(sentence));
}

function print(io: Io, decision: string, reason: string): number {
  const output = { hookEventName: "PreToolUse", permissionDecision: decision, permissionDecisionReason: reason };
  io.stdout(`${JSON.stringify({ hookSpecificOutput: output })}\n`);
  return 0;
}
