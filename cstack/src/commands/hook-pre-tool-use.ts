// WHY: the hook input is external text. It is never passed to a shell or a command line.
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { HookInputError, readHookInput } from "../hook/input.js";
import { appendHookLog } from "../hook/log.js";
import { localTime } from "../local-time.js";
import { guardFailed, judge, type Rule } from "../hook/rule.js";
import { writeHookTrace } from "../hook/trace.js";
import { quote } from "../settings.js";
import { gitFolders, readCurrentRun, RunStateError, runFolder } from "../run-state.js";

const USAGE = "Usage: cstack hook pre-tool-use";

// WHY: ADR-PVL-B, docs/decisions/ADR-PVL-B-which-guard-does-what.md. A sub-agent in bypass mode, or in a mode that the
// input does not name, may never show the prompt of an "ask", so the guard refuses the call instead of asking.
const PROMPT_MODES = ["default", "acceptEdits", "auto"];
const NO_PROMPT =
  "cstack cannot be sure that the user would see a prompt from this agent in its permission mode, so the guard refuses the call instead of asking. Stop and report this refusal. The guard would have asked: ";

const TRACE_FAILED = "The guard of this cstack run cannot write its trace in the run folder, so it asks you instead.";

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
    let name;
    try {
      name = readCurrentRun(deps.cwd, folders);
      if (name === undefined) return 0;
      folder = runFolder(deps.cwd, name, folders);
    } catch (error) {
      if (!(error instanceof RunStateError)) throw error;
      return ask(
        io,
        "The run file of this worktree does not name a usable run. A run file that names a plan file comes from cstack 0.7.0 or earlier. Finish that run with cstack 0.7.0, or delete the file cstack/current-run in the git folder of this worktree.",
      );
    }
    const raw = await deps.readInput();
    const run = { cwd: deps.cwd, ...folders, run: name, folder };
    const { call, role, agent, mode } = readHookInput(raw);
    const noPrompt = role !== "main session" && (mode === undefined || !PROMPT_MODES.includes(mode));
    who = { agent, tool: call.tool };
    let traceFailed = false;
    try {
      writeHookTrace(folder, new Date());
    } catch {
      traceFailed = true;
    }
    const verdict = judge(call, role, run, deps.rules);
    if (verdict.decision === "allow" && !traceFailed) return 0;
    const refuse = verdict.decision === "ask" && noPrompt;
    const decision = verdict.decision === "allow" ? "ask" : refuse ? "deny" : verdict.decision;
    const head = refuse ? NO_PROMPT : "";
    const quoted = verdict.decision !== "allow" && verdict.quote !== undefined;
    const reasonOf = verdict.decision === "allow" ? "" : verdict.reason;
    const plain = quoted ? `${reasonOf} It matched this part of the command: ${quote(verdict.quote!)}.` : reasonOf;
    const logPlain = quoted ? `${reasonOf} It matched this part of the command: [masked].` : reasonOf;
    const shown = `${head}${plain}`;
    const logged = `${head}${logPlain}`;
    if (traceFailed) {
      const printed = noPrompt ? "deny" : "ask";
      const prefix = noPrompt ? NO_PROMPT : "";
      const named = verdict.decision === "allow" ? undefined : verdict;
      const withRule = (text: string) => `${prefix}${TRACE_FAILED}${named === undefined ? "" : ` Its rule ${named.rule} answered "${named.decision}": ${text}`}`;
      try {
        appendHookLog(folder, { time: localTime(new Date()), ...who, rule: "guard", decision: printed, reason: withRule(logPlain) });
      } catch {
        // The answer is already an "ask" or a "deny", so a log that cannot be written changes nothing.
      }
      return print(io, printed, withRule(plain));
    }
    if (verdict.decision === "allow") return 0;
    try {
      appendHookLog(folder, { time: localTime(new Date()), ...who, rule: verdict.rule, decision, reason: logged });
    } catch {
      const reason = `The guard of this cstack run cannot write its log, so it asks you instead. Its rule ${verdict.rule} answered "${verdict.decision}": ${plain}`;
      return noPrompt ? print(io, "deny", `${NO_PROMPT}${reason}`) : print(io, "ask", reason);
    }
    return print(io, decision, shown);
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
