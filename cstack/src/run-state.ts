// WHY: ADR-SIC-B (docs/decisions/ADR-SIC-B-run-state.md) and ADR-ART-B (docs/decisions/ADR-ART-B-what-the-run-state-holds.md). The run state lives under the common git folder, not in the plan file, carries its own format version, and takes the name of its ticket.
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { PLANNING_PHASES, type PhaseName } from "./phases.js";
import type { PlanRead } from "./plan/read.js";

export const RUN_FORMAT = "cstack-run/2";

/** An error about the run state. Its exit code is 3, and its message holds no stack trace. */
export class RunStateError extends Error {
  readonly exitCode = 3;
  constructor(message: string) {
    super(message);
    this.name = "RunStateError";
  }
}

/** The two moments at which the CTO advisor gives a verdict. */
export const MOMENTS = ["before-code", "after-build"] as const;
export type Moment = (typeof MOMENTS)[number];

/** The three verdicts of the CTO advisor. */
export const VERDICTS = ["go", "stop", "send-back"] as const;
export type Verdict = (typeof VERDICTS)[number];

/** The topics of a stop. `advisor-failed` serves only the stop after a failed CTO advisor. */
export const TOPICS = ["architecture", "shared-structure", "complexity", "security", "blocked", "advisor-failed"] as const;
export type Topic = (typeof TOPICS)[number];

/** A stop of the run, where the maintainer must answer. */
export interface StopRecord {
  /** 1, 2, 3 in the order the stops open, with no gap. */
  number: number;
  time: string;
  topic: Topic;
  question: string;
  /** The moment of the verdict that opened the stop. Missing for a stop that a question opened. */
  moment?: Moment;
  /** The answer of the maintainer. A stop with no answer is waiting. */
  answer?: { time: string; text: string };
}

/** One verdict of the CTO advisor. */
export interface VerdictRecord {
  moment: Moment;
  value: Verdict;
  time: string;
  text: string;
  /** The number of the stop that a verdict "stop" opens. The verdicts "go" and "send-back" have none. */
  stop?: number;
}

/** The line "no new behaviour": the ticket adds no behaviour, and why. */
export interface NoNewBehaviourRecord {
  reason: string;
  time: string;
}

export interface PhaseTimes {
  startedAt?: string;
  doneAt?: string;
}

export interface RunState {
  format: typeof RUN_FORMAT;
  /** The cstack version that wrote the file. */
  writtenBy: string;
  /** The run name, which names the run folder. */
  run: string;
  /** The ticket key as the user gave it, such as `#252`. */
  ticket: string;
  /** The plan file path from the repository root. */
  plan?: string;
  phases: Partial<Record<PhaseName, PhaseTimes>>;
  /** The stops of the run, in the order they opened. */
  stops?: StopRecord[];
  /** The verdicts of the CTO advisor, in the order they were given. */
  verdicts?: VerdictRecord[];
  /** The line "no new behaviour", when the run recorded it. */
  noNewBehaviour?: NoNewBehaviourRecord;
  /** The branch of the run. */
  branch?: string;
  /** The branch that the pull request of the run goes into. */
  targetBranch?: string;
}

/** One accepted report, in `reports/<time>-<kind>.json`. */
export interface SavedReport {
  kind: "done" | "needs-decision" | "failed" | "published" | "independent-review";
  text: string;
  time: string;
  /** The full hash of `HEAD` before the tests started. Only for the kind `independent-review`. */
  commit?: string;
  /** The test run of the kind `independent-review`. It is missing from the first record of a submit. */
  tests?: SavedReviewerRun | "no test commands";
}

/** The whole test suite, run for the independent reviewer. */
export interface SavedReviewerRun {
  /** The script that ran. */
  command: string;
  /** The exit code of the shell, or `null` when the run reached the time limit. */
  exitCode: number | null;
  /** Whether the run reached the time limit. */
  timedOut: boolean;
  /** The files, other than the plan file, that the tests changed or added. */
  changed: string[];
  /** The last 40 lines of the output, after `redact()`. */
  output: string;
}

/** The result of the run of the old tests before a push. */
export interface OldTestsRecord {
  time: string;
  /** `HEAD` when the check ran. */
  commit: string;
  result: "nothing to check" | "passed" | "failed" | "stopped";
  /** Why the check stopped. Only for the result `stopped`. */
  reason?: string;
  /** One entry per old test file that ran. */
  runs: { file: string; version: string; snapshot?: string; cases: number; rerun: boolean; failedTwice: string[]; unstable: string[] }[];
}

/** The result of the run of the new and changed tests on the old code before a push. */
export interface NewTestsRecord {
  time: string;
  /** `HEAD` when the check ran. */
  commit: string;
  result: "proved" | "nothing fails" | "no test file" | "no new behaviour" | "not run" | "stopped";
  /** Why the check stopped, or the reason of the line for a ticket with no new behaviour. */
  reason?: string;
  /** One entry per test file that ran. */
  runs: { file: string; changed: boolean; assertion: string[]; error: string[]; passing: string[]; otherPassing: number }[];
}

/** `publish.json`. */
export interface PublishRecord {
  pullRequest: string;
  pushes: { commit: string; time: string }[];
  /** The result of the checks on the last push. */
  checks?: string;
  /** The result of the run of the old tests before the last push. */
  oldTests?: OldTestsRecord;
  /** The full hash of the commit on which testCommands.endToEnd last passed. */
  endToEndPassed?: string;
  /** The result of the run of the new tests on the old code before the last push. */
  newTests?: NewTestsRecord;
  /** The waiting comments that `cstack publish` posted. */
  comments?: { key: string; time: string }[];
}

const PLAN_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function cstackVersion(): string {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
  return pkg.version;
}

/** The run name for a ticket key: one leading `#` is removed, and the rest must be a safe, short name. */
export function runName(value: string): string {
  const name = value.startsWith("#") ? value.slice(1) : value;
  if (!PLAN_NAME.test(name) || name.includes("..") || name.endsWith(".md") || name.length > 32) {
    throw new RunStateError(
      `"${value}" is not a usable run name. Give the ticket key, such as '#12', 12 or ABC-12. A run name has at most 32 characters and uses only letters, digits, dots, dashes and underscores, without "..".`,
    );
  }
  return name;
}

export interface GitFolders {
  gitDir: string;
  commonDir: string;
}

export function gitFolders(cwd: string): GitFolders {
  const result = spawnSync("git", ["rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"], {
    cwd,
    encoding: "utf8",
  });
  const [gitDir, commonDir] = result.stdout?.split("\n") ?? [];
  if (result.status !== 0 || !gitDir || !commonDir) {
    throw new RunStateError(`"${cwd}" is not inside a git repository.`);
  }
  return { gitDir, commonDir };
}

/** `<common git folder>/cstack/runs/<run name>`, the same for every worktree. */
export function runFolder(cwd: string, run: string, folders: GitFolders = gitFolders(cwd)): string {
  return join(folders.commonDir, "cstack", "runs", runName(run));
}

/** `<worktree git folder>/cstack/current-run`, one per worktree. */
export function currentRunPath(cwd: string, folders: GitFolders = gitFolders(cwd)): string {
  return join(folders.gitDir, "cstack", "current-run");
}

/** Writes the file whole, through a temporary file in the same folder and a rename. */
export function writeFileAtomic(path: string, content: string | Buffer): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, content);
  renameSync(temporary, path);
}

export function writeCurrentRun(cwd: string, run: string): void {
  writeFileAtomic(currentRunPath(cwd), `${runName(run)}\n`);
}

/** The run name this worktree works on, or undefined when it has none. */
export function readCurrentRun(cwd: string, folders?: GitFolders): string | undefined {
  const path = currentRunPath(cwd, folders);
  let text: string;
  try {
    text = readFileSync(path, "utf8").trim();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
  if (text.endsWith(".md")) {
    throw new RunStateError(
      `The run file ${path} names the plan file "${text}", so its run comes from cstack 0.7.0 or earlier. This cstack cannot read that run. Finish it with cstack 0.7.0, or run cstack next --new to leave it.`,
    );
  }
  return runName(text);
}

/** Reads `state.json`. It returns undefined when the run does not exist. */
export function readState(cwd: string, run: string): RunState | undefined {
  const path = join(runFolder(cwd, run), "state.json");
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new RunStateError(`The run state file ${path} cannot be read.`);
  }
  let data: Partial<RunState>;
  try {
    data = JSON.parse(text) as Partial<RunState>;
  } catch {
    throw new RunStateError(`The run state file ${path} is not valid JSON.`);
  }
  if (data !== null && typeof data === "object" && (data.format as string) === "cstack-run/1") {
    const version = typeof data.writtenBy === "string" ? data.writtenBy : "0.7.0";
    throw new RunStateError(
      `The run state file ${path} has the format cstack-run/1, which cstack ${version} wrote. This cstack reads only ${RUN_FORMAT}, and it never changes a run of the format cstack-run/1. Finish that run with cstack ${version}.`,
    );
  }
  if (data === null || typeof data !== "object" || data.format !== RUN_FORMAT) {
    const writer = typeof data?.writtenBy === "string" ? `cstack ${data.writtenBy} wrote it and can read it.` : "The file does not name the cstack version that wrote it.";
    throw new RunStateError(
      `The run state file ${path} has the format ${String(data?.format)}. This cstack reads ${RUN_FORMAT}. ${writer}`,
    );
  }
  return data as RunState;
}

export function writeState(cwd: string, run: string, state: RunState): void {
  writeFileAtomic(join(runFolder(cwd, run), "state.json"), `${JSON.stringify(state, null, 2)}\n`);
}

/** The waiting stop with the lowest number, or undefined when no stop waits. */
export function waitingStop(state: RunState): StopRecord | undefined {
  return (state.stops ?? []).filter((stop) => !stop.answer).sort((a, b) => a.number - b.number)[0];
}

/** Records the branch of the run and the branch of its pull request. The state is read fresh. */
export function recordBranches(cwd: string, run: string, branch: string, targetBranch: string): void {
  const state = readState(cwd, run);
  if (!state) throw new RunStateError(`The run ${run} does not exist.`);
  writeState(cwd, run, { ...state, branch, targetBranch });
}

/**
 * Creates the run of a ticket. A run that already exists is read and kept.
 * When the plan has an `Approved at` time, the planning phases are done at that time.
 */
export function createRun(cwd: string, run: string, ticket: string, planFile: string, plan: PlanRead): RunState {
  const existing = readState(cwd, run);
  if (existing) return existing;
  const approvedAt = plan.header["Approved at"];
  const phases: RunState["phases"] = {};
  if (approvedAt && approvedAt !== "not yet") {
    for (const name of PLANNING_PHASES) phases[name] = { startedAt: approvedAt, doneAt: approvedAt };
  }
  const state: RunState = { format: RUN_FORMAT, writtenBy: cstackVersion(), run, ticket, plan: planFile, phases };
  writeState(cwd, run, state);
  return state;
}
