import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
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
        ? `The run "${run}" does not exist. Start it with cstack next --run '<key>'.`
        : `The current run "${run}" has no state file. Give the run with --run <name>.`,
      3,
    );
  }
  return { root, run, folder: runFolder(root, run), state };
}
