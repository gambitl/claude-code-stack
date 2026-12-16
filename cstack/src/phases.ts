import { defaultBranch } from "./branches.js";
import { pageFactProblems } from "./page/check.js";
import { readPage } from "./page/read.js";
import { readStoredPage } from "./page/store.js";
import type { ReviewerReport } from "./report/reports.js";
import type { RunState, StopRecord, VerdictRecord } from "./run-state.js";
import { waitingStop } from "./run-state.js";

export type PhaseName = "understand" | "check" | "build" | "deliver";

/** What a start condition or a done check can see. Git, the run folder and the page are read only when a check asks for them. */
export interface PhaseContext {
  /** The repository root. */
  root: string;
  /** The run name. A context without it names `<run name>` in messages. */
  run?: string;
  state: RunState;
  /** The stored page of the run, or nothing when none is stored. */
  page: () => string | undefined;
  /** The newest saved report of the independent reviewer. */
  reviewerReport: () => ReviewerReport | undefined;
  /** Says whether the hook wrote its trace in the run folder. A context without it counts as a missing trace. */
  hookTraced?: boolean;
  /** The checked-out branch, or nothing when `HEAD` is detached. */
  branch: () => string | undefined;
  /** The target branch of the run: the one named with `--target`, or else the default branch of the repository. */
  targetBranch: () => string | undefined;
}

/** A check returns the missing parts. An empty list means it passes. */
export type PhaseCheck = (context: PhaseContext) => string[];

export interface Phase {
  name: PhaseName;
  runsIn: "lead session" | "builder and lead session";
  dependsOn: PhaseName[];
  start?: PhaseCheck;
  done?: PhaseCheck;
}

// WHY: in the runs of #104 and #134 the independent reviewer ended its turn while its tests still ran, and its report reached the main conversation instead of the executor. The close now needs a report that cstack saved and a run of the whole suite that passed on the final code (ticket #166, ADR-RLC-B).
export const reviewerRunPassed = ({ reviewerReport, run }: Pick<PhaseContext, "reviewerReport" | "run">): string[] => {
  const submit = `cstack report submit independent-review --run ${run ?? "<run name>"}`;
  const record = reviewerReport();
  if (!record) {
    return [`No report of the independent reviewer is saved. Pipe the text of its report into \`${submit}\`, which saves it and runs the whole test suite.`];
  }
  const { tests, commit } = record.report;
  if (tests === undefined) {
    return [`The tests of the newest report of the independent reviewer never finished. Submit the report again with \`${submit}\`.`];
  }
  if (tests !== "no test commands" && !(tests.exitCode === 0 && !tests.timedOut && tests.changed.length === 0)) {
    return [`The test run of the newest report of the independent reviewer failed. Fix the cause, commit the fix, and submit the report again with \`${submit}\`.`];
  }
  if (record.changedSince === undefined) {
    return [`cstack cannot read the commit \`${commit}\` of the newest report of the independent reviewer. Submit the report again with \`${submit}\`, so that the tests run on the current commit.`];
  }
  if (record.changedSince.length > 0) {
    const shown = record.changedSince.slice(0, 10).join(", ");
    const more = record.changedSince.length > 10 ? `, and ${record.changedSince.length - 10} more` : "";
    return [`Files changed after the test run of the newest report of the independent reviewer: ${shown}${more}. Submit the report again with \`${submit}\`, so that the tests run on the current commit.`];
  }
  return [];
};

const waitingLine = (stop: StopRecord, run: string | undefined): string =>
  `Stop ${stop.number} (topic ${stop.topic}) waits for an answer. Record the answer of the user with \`cstack report submit answer --run ${run ?? "<run name>"}\`.`;

const noStoredPage = (run: string | undefined): string =>
  `The run has no stored page. Write the page in a folder of its own outside the worktree, then run \`cstack page save <file> --run ${run ?? "<run name>"}\`.`;

const pageProblems: PhaseCheck = ({ root, run, page }) => {
  const text = page();
  return text === undefined ? [noStoredPage(run)] : pageFactProblems(root, readPage(text));
};

const time = (value: string): number => Date.parse(value);

// WHY: ADR-ART-C. The CTO advisor must have spoken before the code. A newer stop "advisor-failed" replaces its verdict, and cstack never counts the verdicts "send-back".
const advisorBeforeCode: PhaseCheck = ({ state, run }) => {
  const verdict = (state.verdicts ?? [])
    .filter((v) => v.moment === "before-code")
    .reduce<VerdictRecord | undefined>((newest, v) => (newest === undefined || time(v.time) >= time(newest.time) ? v : newest), undefined);
  const failed = (state.stops ?? [])
    .filter((stop) => stop.topic === "advisor-failed")
    .reduce<StopRecord | undefined>((newest, stop) => (newest === undefined || time(stop.time) >= time(newest.time) ? stop : newest), undefined);
  if (failed !== undefined && (verdict === undefined || time(failed.time) > time(verdict.time))) {
    return failed.answer ? [] : [waitingLine(failed, run)];
  }
  if (verdict === undefined) {
    return ["The CTO advisor has recorded no verdict of the moment `before-code`. Launch it as the guide of the check phase says."];
  }
  if (verdict.value === "go") return [];
  if (verdict.value === "send-back") {
    return ["The newest verdict of the moment `before-code` is `send-back`. Fix the approach on the page, store it again, then launch the CTO advisor again."];
  }
  const stop = (state.stops ?? []).find((s) => s.number === verdict.stop);
  if (stop === undefined) {
    return ["The newest verdict of the moment `before-code` is `stop`, and it names no stop of the run, so it counts as a stop without an answer."];
  }
  return stop.answer ? [] : [waitingLine(stop, run)];
};

const branchProblems: PhaseCheck = ({ root, branch, targetBranch }) => {
  const current = branch();
  if (current === undefined) return ["No branch is checked out. Check out the branch of the run, then close the check phase again."];
  const target = targetBranch();
  if (target === undefined) {
    return ["cstack cannot find the default branch, because `refs/remotes/origin/HEAD` is missing. Name the target branch with `--target <branch>`."];
  }
  if (current === target) {
    return [`The checked-out branch \`${current}\` is the target branch. Create the branch of the run, then close the check phase again.`];
  }
  // WHY: a target other than the default branch must not let the run push the default branch itself.
  return current === defaultBranch(root)
    ? [`The checked-out branch \`${current}\` is the default branch of the repository. Create the branch of the run, then close the check phase again.`]
    : [];
};

const checkDone: PhaseCheck = (context) => [...pageProblems(context), ...advisorBeforeCode(context), ...branchProblems(context)];

const buildDone: PhaseCheck = (context) => {
  const lines = reviewerRunPassed(context);
  const record = lines.length > 0 ? context.reviewerReport() : undefined;
  const stop = waitingStop(context.state);
  return [
    ...lines,
    ...(record ? [`The newest report of the independent reviewer is saved in ${record.path}. Read it with the Read tool.`] : []),
    ...(stop ? [waitingLine(stop, context.run)] : []),
  ];
};

const buildStart: PhaseCheck = ({ hookTraced }) =>
  hookTraced === true
    ? []
    : [
        "The hook of the resolve-issue plugin has not run in this run, so nothing guards the build.",
        "Stop and tell the user. Only the user can turn the hook on, so never write its trace or start it yourself.",
        "Check four things. First, run cstack skills install, then start a new Claude Code session, because Claude Code reads its hooks when a session starts.",
        "Second, the managed setting allowManagedHooksOnly blocks the hooks of plugins, unless the managed settings force-enable this plugin, probably under the name resolve-issue@skills-dir.",
        "Third, the hook needs Claude Code 2.1.295 or later.",
        "Fourth, disableAllHooks: true in any settings file of Claude Code turns off every hook.",
        "Then run the same cstack next command again.",
      ];

export const PHASES: readonly Phase[] = [
  { name: "understand", runsIn: "lead session", dependsOn: [] },
  { name: "check", runsIn: "lead session", dependsOn: ["understand"], done: checkDone },
  { name: "build", runsIn: "builder and lead session", dependsOn: ["check"], start: buildStart, done: buildDone },
  { name: "deliver", runsIn: "lead session", dependsOn: ["build"] },
];

export const PLANNING_PHASES: readonly PhaseName[] = ["understand", "check"];

const NAME = /^[a-z0-9][a-z0-9-]*$/;

/** Checks a phase list and returns its problems. An empty list means it is sound. */
export function checkPhaseList(phases: readonly Phase[]): string[] {
  const problems: string[] = [];
  const index = new Map(phases.map((p, i) => [p.name as string, i]));
  for (const [i, p] of phases.entries()) {
    if (!NAME.test(p.name)) problems.push(`"${p.name}" is not a valid file name for a phase.`);
    if (index.get(p.name) !== i) problems.push(`The phase "${p.name}" appears twice.`);
    for (const dep of p.dependsOn) {
      const at = index.get(dep);
      if (at === undefined) problems.push(`"${p.name}" depends on the unknown phase "${dep}".`);
      else if (at >= i) problems.push(`"${p.name}" depends on "${dep}", which does not come before it.`);
    }
  }
  const state = new Map<string, "open" | "done">();
  const visit = (name: string): boolean => {
    if (state.get(name) === "open") return true;
    if (state.get(name) === "done") return false;
    state.set(name, "open");
    const cyclic = (phases[index.get(name) ?? -1]?.dependsOn ?? []).some(visit);
    state.set(name, "done");
    return cyclic;
  };
  if (phases.some((p) => visit(p.name))) problems.push("The dependencies of the phases make a cycle.");
  return problems;
}
