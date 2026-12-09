import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { PhaseContext, PhaseName } from "../src/phases.js";
import { readPlan } from "../src/plan/read.js";
import {
  clearCurrentRun,
  isDone,
  markDone,
  markStarted,
  missingToStart,
  nextPhase,
  phaseContext,
} from "../src/run-progress.js";
import { RUN_FORMAT, createRun, currentRunPath, runFolder, writeCurrentRun, type RunState } from "../src/run-state.js";
import { commitPlan, git, makeRepo } from "./helpers/plan-repo.js";

const fixture = (name: string) => readFileSync(join(import.meta.dirname, "fixtures/plans", name), "utf8");
const T = (n: number) => `2026-11-19T0${n}:00:00.000Z`;

function state(done: Partial<Record<PhaseName, string>>): RunState {
  const phases: RunState["phases"] = {};
  for (const [name, doneAt] of Object.entries(done)) phases[name as PhaseName] = { doneAt };
  return { format: RUN_FORMAT, writtenBy: "0.0.0", plan: "docs/plans/full.md", phases };
}

const PLANNING = { ticket: T(1), dependencies: T(1), "code-map": T(1), questions: T(1), plan: T(1) };
const UP_TO_READY = {
  ...PLANNING,
  build: T(2),
  review: T(2),
  "independent-review": T(2),
  "update-branch": T(2),
  document: T(2),
  briefing: T(2),
  "after-build-questions": T(2),
};

describe("the retro rule", () => {
  it("does not count a retro done before ready", () => {
    const s = state({ ...UP_TO_READY, retro: T(3), ready: T(4) });
    expect(isDone(s, "retro")).toBe(false);
    expect(nextPhase(s)).toBe("retro");
  });
  it("counts a retro done after ready, and publish comes next", () => {
    const s = state({ ...UP_TO_READY, ready: T(4), retro: T(5) });
    expect(isDone(s, "retro")).toBe(true);
    expect(nextPhase(s)).toBe("publish");
  });
  it("counts a retro done while ready is not done", () => {
    expect(isDone(state({ retro: T(3) }), "retro")).toBe(true);
  });
  it("compares times as dates, not as strings", () => {
    const s = state({ ready: "2026-11-19T10:00:00+01:00", retro: "2026-11-19T09:30:00.000Z" });
    expect(isDone(s, "retro")).toBe(true);
  });
});

describe("nextPhase", () => {
  it("starts with ticket on an empty state", () => {
    expect(nextPhase(state({}))).toBe("ticket");
  });
  it("gives undefined when every phase is done", () => {
    const s = state({ ...UP_TO_READY, ready: T(4), retro: T(5), publish: T(6) });
    expect(nextPhase(s)).toBeUndefined();
  });
});

describe("missingToStart", () => {
  const plan = readPlan(fixture("approved.md"));
  const context: PhaseContext = {
    plan,
    commits: { units: {}, invalid: [] },
    doneAt: {},
    fileOnTarget: () => ({ ref: "main", state: "exists" }),
    commitOnBranch: () => ({ ref: "main", state: "kept" }),
    reviewerReport: () => undefined,
  };

  it("names a dependency that is not done", () => {
    expect(missingToStart("briefing", state({}), context)).toEqual(["The phase document is not done."]);
  });
  it("names a stale retro for publish", () => {
    const s = state({ ...UP_TO_READY, retro: T(3), ready: T(4) });
    expect(missingToStart("publish", s, context)).toContain(
      "The phase retro was done before ready. Run cstack next --phase retro to do it again.",
    );
  });
  it("has no start check for plan, even with an open blocking question", () => {
    const open = plan;
    expect(missingToStart("plan", state({}), { ...context, plan: open })).toEqual(["The phase questions is not done."]);
    expect(missingToStart("plan", state({ questions: T(1) }), { ...context, plan: open })).toEqual([]);
  });
});

describe("state.json writes", () => {
  it("marks started and done, keeping the other phases", () => {
    const repo = makeRepo();
    const planFile = commitPlan(repo, fixture("approved.md"));
    createRun(repo, planFile, readPlan(fixture("approved.md")));
    markStarted(repo, planFile, "build", new Date(T(2)));
    markDone(repo, planFile, "build", new Date(T(3)));
    const saved = JSON.parse(readFileSync(join(runFolder(repo, planFile), "state.json"), "utf8")) as RunState;
    expect(saved.phases.build).toEqual({ startedAt: T(2), doneAt: T(3) });
    expect(saved.phases.ticket?.doneAt).toBeDefined();
  });
  it("clearCurrentRun removes current-run and keeps the run folder", () => {
    const repo = makeRepo();
    const planFile = commitPlan(repo, fixture("approved.md"));
    createRun(repo, planFile, readPlan(fixture("approved.md")));
    writeCurrentRun(repo, planFile);
    clearCurrentRun(repo);
    expect(existsSync(currentRunPath(repo))).toBe(false);
    expect(existsSync(runFolder(repo, planFile))).toBe(true);
  });
});

describe("phaseContext", () => {
  it("reads the unit commits only when a check asks for them", () => {
    const repo = makeRepo();
    const plan = readPlan(fixture("approved.md"));
    const planFile = commitPlan(repo, fixture("approved.md"));
    const s = createRun(repo, planFile, { ...plan, header: { ...plan.header, "Target branch": "no-such-branch" } });
    const context = phaseContext(repo, planFile, { ...plan, header: { ...plan.header, "Target branch": "no-such-branch" } }, s);
    expect(context.doneAt.ticket).toBeDefined();
    expect(() => context.commits).toThrow(/does not exist/);
    expect(context.lastAcceptedDoneReportAt).toBeUndefined();
  });
});

describe("the target branch check of the phase context", () => {
  const setup = () => {
    const repo = makeRepo();
    const plan = readPlan(fixture("approved.md"));
    git(repo, "switch", "-c", "work");
    const planFile = commitPlan(repo, fixture("approved.md"));
    return { repo, plan, planFile, s: createRun(repo, planFile, plan) };
  };

  it("says that a file of the target branch exists and that a file only on HEAD is missing", () => {
    const { repo, plan, planFile, s } = setup();
    const context = phaseContext(repo, planFile, plan, s);
    expect(context.fileOnTarget("README.md")).toEqual({ ref: "main", state: "exists" });
    expect(context.fileOnTarget(planFile)).toEqual({ ref: "main", state: "missing" });
  });

  it("reads the upstream of the target branch when it has one", () => {
    const { repo, plan, planFile, s } = setup();
    const remote = mkdtempSync(join(tmpdir(), "cstack-remote-"));
    git(remote, "init", "--bare", "-b", "main");
    git(repo, "remote", "add", "origin", remote);
    git(repo, "push", "-u", "origin", "main");
    git(repo, "push", "origin", "work:main");
    git(repo, "fetch", "origin");
    const context = phaseContext(repo, planFile, plan, s);
    expect(context.fileOnTarget(planFile)).toEqual({ ref: "origin/main", state: "exists" });
  });

  it("says through the phase context whether a word names a commit that the branch or its target holds", () => {
    const { repo, plan, planFile, s } = setup();
    writeFileSync(join(repo, "extra.txt"), "x\n");
    git(repo, "add", "extra.txt");
    git(repo, "commit", "-m", "extra");
    const hash = git(repo, "rev-parse", "HEAD").trim();
    const context = phaseContext(repo, planFile, plan, s);
    expect(context.commitOnBranch(hash)).toEqual({ ref: "main", state: "kept" });
    expect(context.commitOnBranch("ffaa0099")).toEqual({ ref: "main", state: "not-a-commit" });
  });

  it("says that it cannot read a target branch that does not exist", () => {
    const { repo, plan, planFile, s } = setup();
    const lost = { ...plan, header: { ...plan.header, "Target branch": "no-such-branch" } };
    const context = phaseContext(repo, planFile, lost, s);
    expect(context.fileOnTarget("README.md")).toEqual({ ref: "no-such-branch", state: "unreadable" });
  });
});
