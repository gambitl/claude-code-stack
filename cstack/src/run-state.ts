// WHY: ADR-SIC-B (docs/decisions/ADR-SIC-B-run-state.md). The run state lives under the common git folder, not in the plan file, and carries its own format version.
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { PLANNING_PHASES, type PhaseName } from "./phases.js";
import type { PlanRead } from "./plan/read.js";

export const RUN_FORMAT = "cstack-run/1";

/** An error about the run state. Its exit code is 3, and its message holds no stack trace. */
export class RunStateError extends Error {
  readonly exitCode = 3;
  constructor(message: string) {
    super(message);
    this.name = "RunStateError";
  }
}

export interface PhaseTimes {
  startedAt?: string;
  doneAt?: string;
}

export interface RunState {
  format: typeof RUN_FORMAT;
  /** The cstack version that wrote the file. */
  writtenBy: string;
  /** The plan file path from the repository root. */
  plan: string;
  phases: Partial<Record<PhaseName, PhaseTimes>>;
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
  /** True when that line was added after the approval of the plan. */
  late?: boolean;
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

/** The plan file name, checked: it ends with `.md` and the rest is a safe file name. */
export function planFileName(planFile: string): string {
  const name = basename(planFile);
  if (!name.endsWith(".md") || !PLAN_NAME.test(name.slice(0, -3))) {
    throw new RunStateError(
      `"${name}" is not a usable plan file name. It must end with .md and use only letters, digits, dots, dashes and underscores.`,
    );
  }
  return name;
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

/** `<common git folder>/cstack/runs/<plan file name without .md>`, the same for every worktree. */
export function runFolder(cwd: string, planFile: string, folders: GitFolders = gitFolders(cwd)): string {
  return join(folders.commonDir, "cstack", "runs", planFileName(planFile).slice(0, -3));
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

export function writeCurrentRun(cwd: string, planFile: string): void {
  writeFileAtomic(currentRunPath(cwd), `${planFileName(planFile)}\n`);
}

/** The plan file name this worktree works on, or undefined when it has none. */
export function readCurrentRun(cwd: string, folders?: GitFolders): string | undefined {
  try {
    return planFileName(readFileSync(currentRunPath(cwd, folders), "utf8").trim());
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

/** Reads `state.json`. It returns undefined when the run does not exist. */
export function readState(cwd: string, planFile: string): RunState | undefined {
  const path = join(runFolder(cwd, planFile), "state.json");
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
  if (data === null || typeof data !== "object" || data.format !== RUN_FORMAT) {
    const writer = typeof data?.writtenBy === "string" ? `cstack ${data.writtenBy} wrote it and can read it.` : "The file does not name the cstack version that wrote it.";
    throw new RunStateError(
      `The run state file ${path} has the format ${String(data?.format)}. This cstack reads ${RUN_FORMAT}. ${writer}`,
    );
  }
  return data as RunState;
}

export function writeState(cwd: string, planFile: string, state: RunState): void {
  writeFileAtomic(join(runFolder(cwd, planFile), "state.json"), `${JSON.stringify(state, null, 2)}\n`);
}

/**
 * Creates the run of a plan file. A run that already exists is read and kept.
 * When the plan has an `Approved at` time, the planning phases are done at that time.
 */
export function createRun(cwd: string, planFile: string, plan: PlanRead): RunState {
  const existing = readState(cwd, planFile);
  if (existing) return existing;
  const approvedAt = plan.header["Approved at"];
  const phases: RunState["phases"] = {};
  if (approvedAt && approvedAt !== "not yet") {
    for (const name of PLANNING_PHASES) phases[name] = { startedAt: approvedAt, doneAt: approvedAt };
  }
  const state: RunState = { format: RUN_FORMAT, writtenBy: cstackVersion(), plan: planFile, phases };
  writeState(cwd, planFile, state);
  return state;
}
