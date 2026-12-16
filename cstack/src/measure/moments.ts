import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { RunState } from "../run-state.js";

export interface WorktreeEntry {
  path: string;
  /** The branch without refs/heads/. Empty when the worktree has none. */
  branch: string;
  bare: boolean;
}

/** One entry per block of `git worktree list --porcelain`. */
export function parseWorktreeList(text: string): WorktreeEntry[] {
  const entries: WorktreeEntry[] = [];
  for (const block of text.split(/\r?\n\r?\n/)) {
    const entry: WorktreeEntry = { path: "", branch: "", bare: false };
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("worktree ")) entry.path = line.slice("worktree ".length);
      else if (line.startsWith("branch ")) entry.branch = line.slice("branch ".length).replace(/^refs\/heads\//, "");
      else if (line === "bare") entry.bare = true;
    }
    if (entry.path !== "") entries.push(entry);
  }
  return entries;
}

const execFileAsync = promisify(execFile);
export const GIT_OPTIONS = ["--literal-pathspecs", "-c", "color.ui=never", "-c", "log.showSignature=false", "-c", "log.follow=false"];

export async function git(cwd: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync("git", [...GIT_OPTIONS, ...args], {
    cwd,
    maxBuffer: 256 * 1024 * 1024,
  });
  return stdout;
}

// The header is every line before the first line that starts with "## ".
// Returns the text after the first "<key>:" line of the header, or undefined when there is none.
export function headerValue(text: string, key: string): string | undefined {
  for (const line of text.split("\n")) {
    if (line.startsWith("## ")) return undefined;
    if (line.startsWith(`${key}:`)) return line.slice(key.length + 1).trim();
  }
  return undefined;
}

/** Why the minutes of a run are missing. Each reason has one fixed sentence in the command. */
export type MissingMinutes = "check never ended" | "deliver never ended" | "deliver before check";

export type RunMoments = {
  /** The start of the window of the sessions: the earliest phase time. Missing when the run state holds none. */
  start: Date | undefined;
  /** The end of the window of the sessions: the end of the deliver phase, or now. */
  end: Date;
  /** The minutes from the end of the check to the end of the deliver phase, without the waits. Or the reason they are missing. */
  minutes: number | MissingMinutes;
  /** Every stop of the run, answered or not. */
  stops: number;
};

// A time that does not parse is a missing time.
const parsed = (value: unknown): number | undefined => {
  const time = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isNaN(time) ? undefined : time;
};

/**
 * The moments of a run, from its run state only.
 * The phase names are plain keys, because `PhaseName` does not list understand, check and deliver yet.
 */
export function runMoments(state: RunState, now: Date): RunMoments {
  const phases = (state.phases ?? {}) as Record<string, { startedAt?: unknown; doneAt?: unknown } | undefined>;
  const times = Object.values(phases).flatMap((phase) => [parsed(phase?.startedAt), parsed(phase?.doneAt)]);
  const known = times.filter((time): time is number => time !== undefined);
  const start = known.length === 0 ? undefined : new Date(Math.min(...known));
  const checkEnd = parsed(phases.check?.doneAt);
  const deliverEnd = parsed(phases.deliver?.doneAt);
  const stops = Array.isArray(state.stops) ? state.stops : [];
  const end = new Date(deliverEnd ?? now.getTime());
  let minutes: RunMoments["minutes"];
  if (checkEnd === undefined) minutes = "check never ended";
  else if (deliverEnd === undefined) minutes = "deliver never ended";
  else if (deliverEnd < checkEnd) minutes = "deliver before check";
  else {
    // Each wait runs from the stop to its answer, or to the end of the window. It is clipped to the window.
    // The waits are sorted by start and merged, so a time that two waits share counts once.
    const waits: [number, number][] = [];
    for (const stop of stops) {
      const opened = parsed(stop?.time);
      if (opened === undefined) continue;
      const from = Math.max(opened, checkEnd);
      const to = Math.min(parsed(stop.answer?.time) ?? deliverEnd, deliverEnd);
      if (to > from) waits.push([from, to]);
    }
    waits.sort((a, b) => a[0] - b[0]);
    let waited = 0;
    let reached = -Infinity;
    for (const [from, to] of waits) {
      const begin = Math.max(from, reached);
      if (to > begin) waited += to - begin;
      reached = Math.max(reached, to);
    }
    minutes = Math.round((deliverEnd - checkEnd - waited) / 60000);
  }
  return { start, end, minutes, stops: stops.length };
}

// The worktrees that git lists for the repository. Throws when git cannot list them.
export async function worktreeFolders(root: string): Promise<WorktreeEntry[]> {
  return parseWorktreeList(await git(root, ["worktree", "list", "--porcelain"]));
}
