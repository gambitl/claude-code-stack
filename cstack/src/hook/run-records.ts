import { realpathSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { commandsOf } from "./shell.js";
import type { Answer, Rule, ToolCall } from "./rule.js";

// WHY: the hook stops mistakes, not an agent that hides a path on purpose. A path built at run time, or a program that
// writes the record from a script, gets through. docs/decisions/ADR-PVL-B-which-guard-does-what.md explains this limit.
const WRITE_REASON =
  "This cstack run refuses an Edit or a Write in the folder of its run records. Only cstack writes those records, when it checks the tests, the phases and the hook. Read a record with the Read tool, and let the cstack commands change it. Only the lead session and the builder store the page of the run. They write a draft in a folder of its own outside the worktree, then run `cstack page save <file>`. If you cannot go on without it, stop and report the refusal, and do not try another way.";
const BASH_REASON =
  "This cstack run refuses a shell command that names the folder of its run records, unless the whole call is one cstack command. Only cstack writes those records, when it checks the tests, the phases and the hook. Read a record with the Read tool instead. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.";

export const isCstack = (word: string): boolean => word === "cstack" || word.endsWith("/cstack");
const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The real path of a path that may not exist: the part that exists is resolved, the rest is added as written. */
function realPath(path: string): string {
  const rest: string[] = [];
  let current = resolve(path);
  for (;;) {
    try {
      return join(realpathSync.native(current), ...rest.reverse());
    } catch {
      const parent = dirname(current);
      if (parent === current) return resolve(path);
      rest.push(basename(current));
      current = parent;
    }
  }
}

function protectedFolders(gitDir: string, commonDir: string): string[] {
  const own = [join(gitDir, "cstack"), join(commonDir, "cstack")];
  return [...new Set([...own, ...own.map(realPath)])];
}

function mentions(text: string, folders: string[]): RegExpMatchArray[] {
  const named = [...folders.map(escape), "\\.git/cstack", "\\.git/worktrees/[^/\\s]+/cstack"];
  return [...text.matchAll(new RegExp(`(?:${named.join("|")})(?=/|[^A-Za-z0-9_]|$)`, "gi"))];
}

function wordAround(text: string, index: number): string {
  let start = index;
  let end = index;
  while (start > 0 && !/\s/.test(text[start - 1])) start--;
  while (end < text.length && !/\s/.test(text[end])) end++;
  return text.slice(start, end);
}

function checkFile(path: string, run: { cwd: string; gitDir: string; commonDir: string }): Answer {
  const target = realPath(resolve(run.cwd, path));
  const hit = protectedFolders(run.gitDir, run.commonDir).some((f) => target === f || target.startsWith(f + sep));
  return hit ? { decision: "deny", reason: WRITE_REASON, quote: path } : { decision: "allow" };
}

function checkBash(command: string, run: { gitDir: string; commonDir: string }): Answer {
  const folders = protectedFolders(run.gitDir, run.commonDir);
  const all = mentions(command, folders);
  if (all.length === 0) return { decision: "allow" };
  const commands = commandsOf(command, () => true);
  const cstack = commandsOf(command, isCstack);
  if (commands.length === 1 && cstack.length === 1 && mentions(cstack[0].join(" "), folders).length === all.length) {
    return { decision: "allow" };
  }
  return { decision: "deny", reason: BASH_REASON, quote: wordAround(command, all[0].index ?? 0) };
}

/** Refuses, for every agent and for the main session, a change of the run records by hand. Only cstack writes them. */
export const runRecords: Rule = {
  name: "run-records",
  check(call: ToolCall, run): Answer {
    if (call.tool === "Edit" || call.tool === "Write") {
      const path = call.input.file_path;
      return typeof path === "string" ? checkFile(path, run) : { decision: "allow" };
    }
    const command = call.input.command;
    if (call.tool === "Bash" && typeof command === "string") return checkBash(command, run);
    return { decision: "allow" };
  },
};
