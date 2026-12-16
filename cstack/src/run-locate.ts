import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { readCurrentRun, readState, runFolder, runName, type RunState } from "./run-state.js";

export interface LocatedRun {
  /** The real path of the repository root. */
  root: string;
  /** The run name. */
  run: string;
  /** The run folder under the common git folder. */
  folder: string;
  state: RunState;
}

export interface LocatedPlan {
  /** The absolute real path of the plan file. */
  path: string;
  /** The path from the root, with forward slashes. */
  relative: string;
}

/** An error about finding the run. Exit code 2 is a usage problem, and 3 is an input problem. */
export class RunLocationError extends Error {
  readonly exitCode: 2 | 3;
  constructor(message: string, exitCode: 2 | 3) {
    super(message);
    this.name = "RunLocationError";
    this.exitCode = exitCode;
  }
}

/** The real path of the repository root of a folder. */
export function repositoryRoot(cwd: string): string {
  const top = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd, encoding: "utf8" });
  if (top.status !== 0 || !top.stdout.trim()) {
    throw new RunLocationError(`"${cwd}" is not inside a git repository.`, 2);
  }
  return realpathSync(top.stdout.trim());
}

/**
 * Finds the run: `--run <name>` wins, then the current run of this worktree.
 * It only reads. Pointing the current run at a run is the job of `cstack next`.
 */
export function locateRun(cwd: string, runFlag: string | undefined): LocatedRun {
  const root = repositoryRoot(cwd);
  let run: string;
  if (runFlag !== undefined) {
    run = runName(runFlag);
  } else {
    const current = readCurrentRun(cwd);
    if (current === undefined) throw new RunLocationError("There is no current run in this worktree. Give the run with --run <name>.", 2);
    run = current;
  }
  const state = readState(root, run);
  if (state === undefined) {
    throw new RunLocationError(
      runFlag !== undefined
        ? `The run "${run}" does not exist. Start it with cstack next --done ticket --run '<key>' --plan <plan file>.`
        : `The current run "${run}" has no state file. Give the run with --run <name>.`,
      3,
    );
  }
  return { root, run, folder: runFolder(root, run), state };
}

function insideRoot(root: string, path: string): string | undefined {
  const rel = relative(root, path);
  if (rel === "" || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return undefined;
  return rel.split(sep).join("/");
}

function checkedPlan(root: string, candidate: string, outsideExit: 2 | 3): LocatedPlan {
  let real: string | undefined;
  try {
    real = realpathSync(candidate);
  } catch {
    real = undefined;
  }
  const rel = insideRoot(root, real ?? candidate);
  if (rel === undefined) {
    throw new RunLocationError(`The plan file "${candidate}" is outside the repository "${root}".`, outsideExit);
  }
  try {
    if (real === undefined) throw new Error("missing");
    readFileSync(real);
  } catch {
    throw new RunLocationError(`The plan file "${rel}" does not exist or cannot be read.`, 3);
  }
  return { path: real, relative: rel };
}

/** The plan file of a located run. The file must be inside the repository and readable, or the exit code is 3. */
export function planOfRun(located: LocatedRun): LocatedPlan {
  if (located.state.plan === undefined) {
    throw new RunLocationError(`The run "${located.run}" has no plan file in its state.`, 3);
  }
  return checkedPlan(located.root, join(located.root, located.state.plan), 3);
}

/** The plan file that `cstack next --plan <file>` names, from the folder of the call. A file outside the repository is a usage error. */
export function planOfFlag(cwd: string, root: string, planFlag: string): LocatedPlan {
  return checkedPlan(root, resolve(realpathSync(cwd), planFlag), 2);
}
