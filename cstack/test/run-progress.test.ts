import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TRACE_FILE } from "../src/hook/trace.js";
import type { PhaseContext, PhaseName } from "../src/phases.js";
import { PAGE_FILE, PAGE_FOLDER } from "../src/page/store.js";
import {
  clearCurrentRun,
  isDone,
  markDone,
  markStarted,
  missingToStart,
  nextPhase,
  phaseContext,
} from "../src/run-progress.js";
import { RUN_FORMAT, createRun, currentRunPath, readState, runFolder, writeCurrentRun, type RunState } from "../src/run-state.js";
import { makeRepo } from "./helpers/plan-repo.js";

const T = (n: number) => `2026-11-19T0${n}:00:00.000Z`;

function state(done: Partial<Record<PhaseName, string>>): RunState {
  const phases: RunState["phases"] = {};
  for (const [name, doneAt] of Object.entries(done)) phases[name as PhaseName] = { doneAt };
  return { format: RUN_FORMAT, writtenBy: "0.0.0", run: "x", ticket: "#1", phases };
}

describe("isDone and nextPhase", () => {
  it("counts a phase with a done time as done, whatever the other phases hold", () => {
    expect(isDone(state({ deliver: T(3) }), "deliver")).toBe(true);
    expect(isDone(state({ understand: T(1) }), "check")).toBe(false);
  });
  it("starts with understand on an empty state", () => {
    expect(nextPhase(state({}))).toBe("understand");
  });
  it("goes through the four phases in order", () => {
    expect(nextPhase(state({ understand: T(1) }))).toBe("check");
    expect(nextPhase(state({ understand: T(1), check: T(2) }))).toBe("build");
    expect(nextPhase(state({ understand: T(1), check: T(2), build: T(3) }))).toBe("deliver");
  });
  it("gives undefined when every phase is done", () => {
    expect(nextPhase(state({ understand: T(1), check: T(2), build: T(3), deliver: T(4) }))).toBeUndefined();
  });
});

describe("missingToStart", () => {
  const context = { root: "/none", run: "x", state: state({}), page: () => undefined, reviewerReport: () => undefined, hookTraced: true, branch: () => undefined, targetBranch: () => undefined } as PhaseContext;

  it("names a dependency that is not done", () => {
    expect(missingToStart("build", state({ understand: T(1) }), context)).toEqual(["The phase check is not done."]);
    expect(missingToStart("deliver", state({}), context)).toEqual(["The phase build is not done."]);
  });
  it("has no condition for the understand phase, and none for the check phase once understand is done", () => {
    expect(missingToStart("understand", state({}), context)).toEqual([]);
    expect(missingToStart("check", state({ understand: T(1) }), context)).toEqual([]);
  });
  it("refuses the build without the trace of the hook, and lets it start with the trace", () => {
    const done = state({ understand: T(1), check: T(2) });
    expect(missingToStart("build", done, { ...context, hookTraced: false })[0]).toContain("The hook of the resolve-issue plugin has not run");
    expect(missingToStart("build", done, context)).toEqual([]);
  });
});

describe("state.json writes", () => {
  it("marks started and done, keeping the other phases", () => {
    const repo = makeRepo();
    createRun(repo, "x", "#1");
    markStarted(repo, "x", "understand", new Date(T(1)));
    markDone(repo, "x", "understand", new Date(T(2)));
    markStarted(repo, "x", "check", new Date(T(3)));
    const saved = JSON.parse(readFileSync(join(runFolder(repo, "x"), "state.json"), "utf8")) as RunState;
    expect(saved.phases.understand).toEqual({ startedAt: T(1), doneAt: T(2) });
    expect(saved.phases.check).toEqual({ startedAt: T(3) });
  });
  it("writes the start of a phase only once", () => {
    const repo = makeRepo();
    createRun(repo, "x", "#1");
    markStarted(repo, "x", "build", new Date(T(2)));
    markStarted(repo, "x", "build", new Date(T(5)));
    expect(readState(repo, "x")?.phases.build?.startedAt).toBe(T(2));
  });
  it("keeps its behaviour for the end of a phase, which a later call moves", () => {
    const repo = makeRepo();
    createRun(repo, "x", "#1");
    markDone(repo, "x", "build", new Date(T(2)));
    markDone(repo, "x", "build", new Date(T(5)));
    expect(readState(repo, "x")?.phases.build?.doneAt).toBe(T(5));
  });
  it("clearCurrentRun removes current-run and keeps the run folder", () => {
    const repo = makeRepo();
    createRun(repo, "x", "#1");
    writeCurrentRun(repo, "x");
    clearCurrentRun(repo);
    expect(existsSync(currentRunPath(repo))).toBe(false);
    expect(existsSync(runFolder(repo, "x"))).toBe(true);
  });
});

describe("phaseContext", () => {
  it("carries the root, the run name and the state, and reads nothing else until a check asks", () => {
    const repo = makeRepo();
    const s = createRun(repo, "x", "#1");
    const context = phaseContext(repo, "x", s);
    expect(context.root).toBe(repo);
    expect(context.run).toBe("x");
    expect(context.state).toBe(s);
    expect(Object.keys(context).sort()).toEqual(["branch", "hookTraced", "page", "reviewerReport", "root", "run", "state", "targetBranch"]);
  });
  it("reads the stored page, the reviewer report and the trace of the hook when asked", () => {
    const repo = makeRepo();
    const s = createRun(repo, "x", "#1");
    const context = phaseContext(repo, "x", s);
    expect(context.page()).toBeUndefined();
    expect(context.reviewerReport()).toBeUndefined();
    expect(context.hookTraced).toBe(false);
    mkdirSync(join(runFolder(repo, "x"), PAGE_FOLDER), { recursive: true });
    writeFileSync(join(runFolder(repo, "x"), PAGE_FOLDER, PAGE_FILE), "# Page\n");
    writeFileSync(join(runFolder(repo, "x"), TRACE_FILE), "{}\n");
    expect(context.page()).toBe("# Page\n");
    expect(context.hookTraced).toBe(true);
  });
});
