import type { CommitOnBranch, TargetFile, UnitCommits } from "./plan/commits.js";
import { behaviourRuleProblems, changeProblems, declarationProblems, uncoveredCriteria } from "./plan/approval.js";
import type { PlanRead, SectionName } from "./plan/read.js";
import type { ReviewerReport } from "./report/reports.js";

export type PhaseName =
  | "ticket"
  | "dependencies"
  | "code-map"
  | "questions"
  | "plan"
  | "build"
  | "review"
  | "independent-review"
  | "update-branch"
  | "document"
  | "briefing"
  | "after-build-questions"
  | "ready"
  | "retro"
  | "publish";

/** What a start condition or a done check can see. */
export interface PhaseContext {
  plan: PlanRead;
  commits: UnitCommits;
  /** ISO time at which each phase was last marked done. */
  doneAt: Partial<Record<PhaseName, string>>;
  /** ISO time of the last accepted done report of the executor. */
  lastAcceptedDoneReportAt?: string;
  /** Says whether a path exists on the target branch. Git runs only when it is called. */
  fileOnTarget: (path: string) => TargetFile;
  /** Says whether a word of the plan names a commit that HEAD or the target branch holds. Git runs only when it is called. */
  commitOnBranch: (word: string) => CommitOnBranch;
  /** The path of the plan file from the repository root. A context without it names `<plan file>` in messages. */
  planFile?: string;
  /** The newest saved report of the independent reviewer. The run folder and git are read only when it is called. */
  reviewerReport: () => ReviewerReport | undefined;
  /** Says whether the hook wrote its trace in the run folder. A context without it counts as a missing trace. */
  hookTraced?: boolean;
}

/** A check returns the missing parts. An empty list means it passes. */
export type PhaseCheck = (context: PhaseContext) => string[];

export interface Phase {
  name: PhaseName;
  /** The phase of today's skill that this phase replaces. */
  today: string;
  runsIn: "main conversation" | "executor";
  dependsOn: PhaseName[];
  start?: PhaseCheck;
  done?: PhaseCheck;
  /** What cstack writes in the plan file when the phase is done. #15 performs the writes. */
  writes?: string[];
}

const filled =
  (...names: SectionName[]): PhaseCheck =>
  ({ plan }) =>
    names
      .filter((name) => !plan.sections.find((section) => section.name === name)?.filled)
      .map((name) => `${name} is not filled.`);

// The Ticket section always holds the heading "Decisions already taken upstream",
// so a heading alone must not count as a copied ticket.
export const ticketCopied: PhaseCheck = ({ plan }) =>
  (plan.sections.find((section) => section.name === "Ticket")?.bodyLines ?? 0) > 0
    ? []
    : ["Ticket is not filled."];

// WHY: since #107 the executor may close a phase in the same answer as its last edit, so a failed edit of the Review log must not let the close pass (ticket #132).
export const independentReviewLogged: PhaseCheck = ({ plan }) =>
  (plan.sections.find((section) => section.name === "Review log")?.contentLines ?? []).some((line) =>
    line.startsWith("Independent review:"),
  )
    ? []
    : [
        'Review log has no line that starts with "Independent review:". Add that line to the Review log, followed by the findings of the independent review or by the word none.',
      ];

// WHY: the runs of #163, #186 and #190 closed the ready phase with an empty "Hand-off log" or with the placeholder of the template left in it (ticket #164).
export const handOffLogged: PhaseCheck = ({ plan }) => {
  const section = plan.sections.find((s) => s.name === "Hand-off log");
  const empty = section?.filled
    ? []
    : [
        "Hand-off log is not filled. Under `## Hand-off log`, write a dated entry that says what this executor run did and which report it returns. The section ends at `## History`, so an entry at the end of the file does not count.",
      ];
  return [
    ...empty,
    ...(section?.placeholderLines ?? []).map(
      (line) => `Hand-off log still holds a placeholder at line ${line}. Delete that line, which starts with \`<\`.`,
    ),
  ];
};

// WHY: in the runs of #104 and #134 the independent reviewer ended its turn while its tests still ran, and its report reached the main conversation instead of the executor. The close now needs a report that cstack saved and a run of the whole suite that passed on the final code (ticket #166, ADR-RLC-B).
export const reviewerRunPassed = ({ reviewerReport, planFile }: Pick<PhaseContext, "reviewerReport" | "planFile">): string[] => {
  const submit = `cstack report submit independent-review --plan ${planFile ?? "<plan file>"}`;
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
    return [`Files other than the plan file changed after the test run of the newest report of the independent reviewer: ${shown}${more}. Submit the report again with \`${submit}\`, so that the tests run on the current commit.`];
  }
  return [];
};

// WHY: after the rebase of the update-branch phase, the logs of the runs of #65, #66, #141, #163 and #173 named commits that were no longer on the branch (ticket #165).
export const noGoneCommit = ({ plan, commitOnBranch }: Pick<PhaseContext, "plan" | "commitOnBranch">): string[] =>
  (["Review log", "Hand-off log"] as const).flatMap((name) => {
    const lines = plan.sections.find((s) => s.name === name)?.contentLines ?? [];
    const words = [...new Set(lines.join("\n").match(/(?<![0-9A-Za-z_])[0-9A-Fa-f]{7,40}(?![0-9A-Za-z_])/g) ?? [])];
    return words.flatMap((word) => {
      const { ref, state } = commitOnBranch(word);
      if (state === "gone") {
        return [
          `${name} names the commit \`${word}\`, which is on neither the branch nor \`${ref}\`. Under \`## ${name}\`, replace \`${word}\` with the hash that the same commit has after the rebase, or delete it when the rebase dropped that commit. \`git log --oneline ${ref}..HEAD\` lists the commits of the branch.`,
        ];
      }
      if (state === "unreadable") {
        return [
          `${name} names the commit \`${word}\`, which is not on the branch, and cstack cannot read the target branch \`${ref}\` to check it. Check the \`Target branch\` line of the plan, fetch the branch, and run the same command again.`,
        ];
      }
      return [];
    });
  });

export const allOf =
  (...checks: PhaseCheck[]): PhaseCheck =>
  (context) =>
    checks.flatMap((check) => check(context));

export const noOpenQuestion: PhaseCheck = ({ plan }) => {
  const lines = plan.blockingQuestions.filter((q) => q.open).map((q) => `Blocking question ${q.number} (${q.title}) is still open.`);
  if (lines.length > 0) {
    lines.push(
      "Only the person on the `- For:` line of a question can answer it. Write that answer after `- Answer:`, with its source and its date in the form YYYY-MM-DD.",
    );
  }
  return lines;
};

const planDone: PhaseCheck = (context) => {
  const { plan } = context;
  const missing = noOpenQuestion(context);
  if (plan.header.Status !== "approved") missing.push("Status is not `approved`.");
  if (plan.units.length === 0) missing.push("The plan has no unit.");
  missing.push(...changeProblems(plan));
  missing.push(...uncoveredCriteria(plan));
  missing.push(...behaviourRuleProblems(plan));
  missing.push(...declarationProblems(plan, context.fileOnTarget));
  return missing;
};

export const buildDone = ({ plan, commits }: Pick<PhaseContext, "plan" | "commits">): string[] =>
  plan.units
    .filter((unit) => unit.blocked === undefined && !commits.units[unit.number]?.length)
    .map((unit) => `Unit ${unit.number} has no commit with its trailer and no Blocked line.`);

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

const publishStart: PhaseCheck = ({ doneAt, lastAcceptedDoneReportAt }) => {
  if (!doneAt.retro) return ["The retro phase is not done."];
  if (lastAcceptedDoneReportAt && Date.parse(doneAt.retro) <= Date.parse(lastAcceptedDoneReportAt)) {
    return ["The retro phase was done before the last accepted done report. Do it again."];
  }
  return [];
};

const phase = (
  name: PhaseName,
  today: string,
  runsIn: Phase["runsIn"],
  dependsOn: PhaseName[],
  extra: Partial<Pick<Phase, "start" | "done" | "writes">> = {},
): Phase => ({ name, today, runsIn, dependsOn, ...extra });

const MAIN = "main conversation";
const EXEC = "executor";

export const PHASES: readonly Phase[] = [
  phase("ticket", "0 and 1", MAIN, [], { done: ticketCopied, writes: ["Written by"] }),
  phase("dependencies", "2", MAIN, ["ticket"], { done: filled("Dependencies") }),
  phase("code-map", "3", MAIN, ["dependencies"], { done: filled("Code mapping") }),
  phase("questions", "4", MAIN, ["code-map"], { done: allOf(filled("Blocking questions"), noOpenQuestion) }),
  phase("plan", "5", MAIN, ["questions"], { done: planDone, writes: ["Approved at"] }),
  phase("build", "6", EXEC, ["plan"], { start: buildStart, done: buildDone }),
  phase("review", "7", EXEC, ["build"], { done: filled("Review log") }),
  phase("independent-review", "8", EXEC, ["review"], {
    done: (context) => {
      const lines = allOf(independentReviewLogged, reviewerRunPassed)(context);
      const record = lines.length > 0 ? context.reviewerReport() : undefined;
      return record ? [...lines, `The newest report of the independent reviewer is saved in ${record.path}. Read it with the Read tool.`] : lines;
    },
  }),
  phase("update-branch", "9", EXEC, ["independent-review"], { done: allOf(noGoneCommit) }),
  phase("document", "10.3", EXEC, ["update-branch"], { done: filled("Documentation") }),
  phase("briefing", "10.1", EXEC, ["document"], { done: filled("Briefing") }),
  phase("after-build-questions", "10.2", EXEC, ["briefing"], { done: filled("Non-blocking questions") }),
  phase("ready", "10.4", EXEC, ["after-build-questions"], {
    start: noOpenQuestion,
    done: allOf(filled("Pull request", "Executor notes"), handOffLogged),
    writes: ["Status: ready for review", "Ready for review at"],
  }),
  phase("retro", "11", MAIN, []),
  phase("publish", "12", EXEC, ["ready", "retro"], { start: publishStart }),
];

export const PLANNING_PHASES: readonly PhaseName[] = ["ticket", "dependencies", "code-map", "questions", "plan"];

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
  const briefing = phases.find((p) => p.name === "briefing");
  if (briefing && !briefing.dependsOn.includes("document")) {
    problems.push('"briefing" must depend on "document", so that the briefing can say where the work was documented.');
  }
  return problems;
}
