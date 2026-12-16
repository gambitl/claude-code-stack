import { rmSync } from "node:fs";
import { checkedOutBranch, defaultBranch } from "./branches.js";
import { traceExists } from "./hook/trace.js";
import { PHASES, type PhaseContext, type PhaseName } from "./phases.js";
import { readStoredPage } from "./page/store.js";
import { newestReviewerReport } from "./report/reports.js";
import { RunStateError, currentRunPath, readState, runFolder, writeState, type RunState } from "./run-state.js";

/** A phase is done when `state.json` holds a done time for it. */
export function isDone(state: RunState, name: PhaseName): boolean {
  return Boolean(state.phases[name]?.doneAt);
}

/** The first phase that is not done and whose dependencies are all done. */
export function nextPhase(state: RunState): PhaseName | undefined {
  return PHASES.find(
    (phase) => !isDone(state, phase.name) && phase.dependsOn.every((dependency) => isDone(state, dependency)),
  )?.name;
}

/** The check context of a run. The page, the reviewer report, the hook trace and the branches are read only when a check asks for them. */
export function phaseContext(cwd: string, run: string, state: RunState, target?: string): PhaseContext {
  const context = {
    root: cwd,
    run,
    state,
    page: () => readStoredPage(runFolder(cwd, run)),
    reviewerReport: () => newestReviewerReport({ root: cwd, run }),
    branch: () => checkedOutBranch(cwd),
    targetBranch: () => target ?? defaultBranch(cwd),
  } as PhaseContext;
  Object.defineProperty(context, "hookTraced", {
    enumerable: true,
    get: () => traceExists(runFolder(cwd, run)),
  });
  return context;
}

/** What stops a phase from starting: its dependencies that are not done, then its own start check. An empty list means it can start. */
export function missingToStart(name: PhaseName, state: RunState, context: PhaseContext): string[] {
  const phase = PHASES.find((p) => p.name === name);
  if (!phase) return [`The phase ${name} does not exist.`];
  const missing = phase.dependsOn.filter((dependency) => !isDone(state, dependency)).map((dependency) => `The phase ${dependency} is not done.`);
  return [...missing, ...(phase.start?.(context) ?? [])];
}

function update(cwd: string, run: string, name: PhaseName, key: "startedAt" | "doneAt", now: Date): void {
  const state = readState(cwd, run);
  if (!state) throw new RunStateError(`The run ${run} does not exist.`);
  state.phases[name] = { ...state.phases[name], [key]: now.toISOString() };
  writeState(cwd, run, state);
}

/** Writes the start of a phase only when the phase has none yet. */
export function markStarted(cwd: string, run: string, name: PhaseName, now: Date): void {
  if (readState(cwd, run)?.phases[name]?.startedAt) return;
  update(cwd, run, name, "startedAt", now);
}

export const markDone = (cwd: string, run: string, name: PhaseName, now: Date): void =>
  update(cwd, run, name, "doneAt", now);

/** Removes the `current-run` file of this worktree. Every run folder stays. */
export function clearCurrentRun(cwd: string): void {
  rmSync(currentRunPath(cwd), { force: true });
}
