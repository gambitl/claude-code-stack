import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PHASES, PLANNING_PHASES, checkPhaseList, type Phase, type PhaseContext, type PhaseName } from "../src/phases.js";
import type { ReviewerReport } from "../src/report/reports.js";
import { RUN_FORMAT, type RunState } from "../src/run-state.js";

const PASSING_REVIEWER_REPORT: ReviewerReport = {
  path: "/run/reports/passing.json",
  report: { kind: "independent-review", text: "Nothing to change.", time: "2026-11-19T08:00:00.000Z", commit: "a".repeat(40), tests: "no test commands" },
  changedSince: [],
};

const PAGE = ["# Page: a page", "", "## Sourced facts", "", "none", "", "## Decisions taken alone", "", "none", "", "## Pull request", "", "not yet", ""].join("\n");

function root(): string {
  const dir = mkdtempSync(join(tmpdir(), "cstack-phases-"));
  writeFileSync(join(dir, "notes.txt"), "the first line\n");
  return dir;
}

const state = (extra: Partial<RunState> = {}): RunState => ({ format: RUN_FORMAT, writtenBy: "0.0.0", run: "7", ticket: "#7", phases: {}, ...extra });

function context(overrides: Partial<PhaseContext> = {}): PhaseContext {
  return { root: root(), run: "7", state: state(), page: () => PAGE, reviewerReport: () => PASSING_REVIEWER_REPORT, hookTraced: true, branch: () => "run-branch", targetBranch: () => "main", ...overrides };
}
const phase = (name: PhaseName) => PHASES.find((p) => p.name === name)!;

describe("the phase list", () => {
  it("has the four phases in order, with their places and dependencies", () => {
    expect(PHASES.map((p) => [p.name, p.runsIn, p.dependsOn])).toEqual([
      ["understand", "lead session", []],
      ["check", "lead session", ["understand"]],
      ["build", "builder and lead session", ["check"]],
      ["deliver", "lead session", ["build"]],
    ]);
  });

  it("names the two planning phases", () => {
    expect(PLANNING_PHASES).toEqual(["understand", "check"]);
  });

  it("gives the phases no field that the old list had", () => {
    expect(PHASES.some((p) => "writes" in p || "today" in p)).toBe(false);
  });

  it("passes its own checks", () => {
    expect(checkPhaseList(PHASES)).toEqual([]);
  });

  it("fails on an unknown dependency, a wrong order, a cycle and a bad name", () => {
    const base = (name: string, dependsOn: string[]) => ({ name, runsIn: "lead session", dependsOn }) as unknown as Phase;
    expect(checkPhaseList([base("a", ["zzz"])]).join()).toContain("zzz");
    expect(checkPhaseList([base("a", ["b"]), base("b", [])]).join()).toContain("before");
    expect(checkPhaseList([base("a", ["b"]), base("b", ["a"])]).join()).toContain("cycle");
    expect(checkPhaseList([base("Bad Name", [])]).join()).toContain("Bad Name");
  });
});

describe("the understand phase", () => {
  it("has no start check and no end check", () => {
    expect(phase("understand").start).toBeUndefined();
    expect(phase("understand").done).toBeUndefined();
  });
});

describe("the close of the check phase", () => {
  const done = (overrides: Partial<PhaseContext> = {}) => phase("check").done!(context(overrides));
  const verdict = (value: "go" | "stop" | "send-back", time: string, extra: { stop?: number; moment?: "before-code" | "after-build" } = {}) => ({
    moment: extra.moment ?? ("before-code" as const),
    value,
    time,
    text: "t",
    ...(extra.stop === undefined ? {} : { stop: extra.stop }),
  });
  const stop = (number: number, time: string, topic: "architecture" | "advisor-failed", answerAt?: string) => ({
    number,
    time,
    topic,
    question: "q",
    ...(answerAt === undefined ? {} : { answer: { time: answerAt, text: "yes" } }),
  });
  const withRecords = (records: Pick<RunState, "verdicts" | "stops">) => ({ state: state(records) });
  const WAITS = (n: number, topic: string) => `Stop ${n} (topic ${topic}) waits for an answer. Record the answer of the user with \`cstack report submit answer --run 7\`.`;

  it("refuses a run with no stored page, and names the command that stores it", () => {
    expect(done({ page: () => undefined, ...withRecords({ verdicts: [verdict("go", "2026-12-16T10:00:00Z")] }) })).toEqual([
      "The run has no stored page. Write the page in a folder of its own outside the worktree, then run `cstack page save <file> --run 7`.",
    ]);
  });

  it("prints a page fact whose quoted text differs from its line, with the line of the fact", () => {
    const page = PAGE.replace("none", '- A fact. Source: `notes.txt`, line 1: "another line"');
    const dir = root();
    expect(done({ root: dir, page: () => page, ...withRecords({ verdicts: [verdict("go", "2026-12-16T10:00:00Z")] }) })).toEqual([
      "The fact at line 5 of the page: line 1 of `notes.txt` does not hold the quoted text.",
    ]);
    expect(done({ root: dir, page: () => PAGE.replace("none", '- A fact. Source: `notes.txt`, line 1: "first line"'), ...withRecords({ verdicts: [verdict("go", "2026-12-16T10:00:00Z")] }) })).toEqual([]);
  });

  it("refuses with neither a verdict before the code nor a stop advisor-failed, and ignores a verdict of the other moment", () => {
    const message = "The CTO advisor has recorded no verdict of the moment `before-code`. Launch it as the guide of the check phase says.";
    expect(done()).toEqual([message]);
    expect(done(withRecords({ verdicts: [verdict("go", "2026-12-16T10:00:00Z", { moment: "after-build" })] }))).toEqual([message]);
  });

  it("refuses a detached HEAD, a missing target branch and a checked-out target branch, each with its own line", () => {
    const go = withRecords({ verdicts: [verdict("go", "2026-12-16T10:00:00Z")] });
    expect(done({ ...go, branch: () => undefined })).toEqual([
      "No branch is checked out. Check out the branch of the run, then close the check phase again.",
    ]);
    expect(done({ ...go, targetBranch: () => undefined })).toEqual([
      "cstack cannot find the default branch, because `refs/remotes/origin/HEAD` is missing. Name the target branch with `--target <branch>`.",
    ]);
    expect(done({ ...go, branch: () => "main" })).toEqual([
      "The checked-out branch `main` is the target branch. Create the branch of the run, then close the check phase again.",
    ]);
  });

  it("passes with a verdict go", () => {
    expect(done(withRecords({ verdicts: [verdict("go", "2026-12-16T10:00:00Z")] }))).toEqual([]);
  });

  it("refuses a newest verdict send-back, and passes when a later verdict go follows it", () => {
    const sendBack = "The newest verdict of the moment `before-code` is `send-back`. Fix the approach on the page, store it again, then launch the CTO advisor again.";
    const first = verdict("send-back", "2026-12-16T10:00:00Z");
    expect(done(withRecords({ verdicts: [first] }))).toEqual([sendBack]);
    expect(done(withRecords({ verdicts: [first, verdict("go", "2026-12-16T11:00:00Z")] }))).toEqual([]);
    expect(done(withRecords({ verdicts: [verdict("go", "2026-12-16T10:00:00Z"), verdict("send-back", "2026-12-16T11:00:00Z")] }))).toEqual([sendBack]);
  });

  it("compares the times of the verdicts as dates, not as strings", () => {
    const earlier = verdict("go", "2026-12-16T10:30:00+02:00");
    const later = verdict("send-back", "2026-12-16T09:00:00Z");
    expect(done(withRecords({ verdicts: [later, earlier] })).join()).toContain("`send-back`");
  });

  it("refuses a verdict stop whose stop waits, and passes once the stop has an answer", () => {
    const v = verdict("stop", "2026-12-16T10:00:00Z", { stop: 1 });
    expect(done(withRecords({ verdicts: [v], stops: [stop(1, "2026-12-16T10:00:00Z", "architecture")] }))).toEqual([WAITS(1, "architecture")]);
    expect(done(withRecords({ verdicts: [v], stops: [stop(1, "2026-12-16T10:00:00Z", "architecture", "2026-12-16T12:00:00Z")] }))).toEqual([]);
  });

  it("counts a verdict stop that names no stop of the run as a stop without an answer", () => {
    const message = "The newest verdict of the moment `before-code` is `stop`, and it names no stop of the run, so it counts as a stop without an answer.";
    expect(done(withRecords({ verdicts: [verdict("stop", "2026-12-16T10:00:00Z")] }))).toEqual([message]);
    expect(done(withRecords({ verdicts: [verdict("stop", "2026-12-16T10:00:00Z", { stop: 4 })], stops: [stop(1, "2026-12-16T10:00:00Z", "architecture", "2026-12-16T12:00:00Z")] }))).toEqual([message]);
  });

  it("lets an answered stop advisor-failed pass, with no verdict at all", () => {
    expect(done(withRecords({ stops: [stop(1, "2026-12-16T10:00:00Z", "advisor-failed", "2026-12-16T11:00:00Z")] }))).toEqual([]);
  });

  it("refuses a stop advisor-failed that waits, even after a verdict go", () => {
    expect(
      done(withRecords({ verdicts: [verdict("go", "2026-12-16T10:00:00Z")], stops: [stop(1, "2026-12-16T11:00:00Z", "advisor-failed")] })),
    ).toEqual([WAITS(1, "advisor-failed")]);
  });

  it("lets an answered stop advisor-failed that is newer than a send-back pass", () => {
    expect(
      done(withRecords({ verdicts: [verdict("send-back", "2026-12-16T10:00:00Z")], stops: [stop(1, "2026-12-16T11:00:00Z", "advisor-failed", "2026-12-16T12:00:00Z")] })),
    ).toEqual([]);
  });

  it("refuses a verdict send-back that comes after an answered stop advisor-failed", () => {
    expect(
      done(withRecords({ verdicts: [verdict("send-back", "2026-12-16T13:00:00Z")], stops: [stop(1, "2026-12-16T11:00:00Z", "advisor-failed", "2026-12-16T12:00:00Z")] })).join(),
    ).toContain("`send-back`");
  });
});

describe("the start and the close of the build phase", () => {
  it("refuses the start without the trace of the hook, and passes with it", () => {
    expect(phase("build").start!(context({ hookTraced: false }))[0]).toBe("The hook of the resolve-issue plugin has not run in this run, so nothing guards the build.");
    expect(phase("build").start!(context({ hookTraced: undefined }))).not.toEqual([]);
    expect(phase("build").start!(context({ hookTraced: true }))).toEqual([]);
  });

  const done = (overrides: Partial<PhaseContext> = {}) => phase("build").done!(context(overrides));

  it("passes with a passing review and no waiting stop", () => {
    expect(done()).toEqual([]);
  });

  it("refuses without a saved report of the reviewer and names the run", () => {
    expect(done({ reviewerReport: () => undefined })).toEqual([
      "No report of the independent reviewer is saved. Pipe the text of its report into `cstack report submit independent-review --run 7`, which saves it and runs the whole test suite.",
    ]);
  });

  it("says Files changed, names the run and never the plan file when code changed after the review", () => {
    const lines = done({ reviewerReport: () => ({ ...PASSING_REVIEWER_REPORT, changedSince: ["src/a.ts"] }) });
    expect(lines[0]).toContain("Files changed after the test run of the newest report of the independent reviewer: src/a.ts.");
    expect(lines.join("\n")).not.toContain("plan file");
    expect(lines.join("\n")).toContain("--run 7");
  });

  it("names the path of the newest report when the review check fails", () => {
    const failing: ReviewerReport = { ...PASSING_REVIEWER_REPORT, report: { ...PASSING_REVIEWER_REPORT.report, tests: { command: "x", exitCode: 1, timedOut: false, changed: [], output: "" } } };
    expect(done({ reviewerReport: () => failing }).at(-1)).toBe("The newest report of the independent reviewer is saved in /run/reports/passing.json. Read it with the Read tool.");
  });

  it("refuses while a stop waits and names its number and topic", () => {
    const waiting = state({ stops: [{ number: 2, time: "2026-12-16T10:00:00Z", topic: "blocked", question: "q" }] });
    expect(done({ state: waiting })).toEqual([
      "Stop 2 (topic blocked) waits for an answer. Record the answer of the user with `cstack report submit answer --run 7`.",
    ]);
  });
});

describe("the deliver phase", () => {
  it("has no start check", () => {
    expect(phase("deliver").start).toBeUndefined();
  });
});
