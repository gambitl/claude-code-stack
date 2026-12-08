import type { TestCase } from "../junit-report.js";
import type { ApprovedDeclarations } from "../plan/approved.js";
import type { PlanRead } from "../plan/read.js";
import { caseName } from "../unit-test-command.js";

/** The cases of one old test file that ran twice, with the version that ran. */
export interface FileRun {
  file: string;
  /** The words that name the version, as `listOldTests()` gives them. */
  version: string;
  /** The snapshot whose change made this test file run. */
  snapshot?: string;
  failedTwice: string[];
  unstable: string[];
}

export type BlockKind = "undeclared" | "late" | "unapproved";

export interface BlockingCase {
  file: string;
  case: string;
  version: string;
  snapshot?: string;
  kind: BlockKind;
}

export interface DeclaredCase {
  file: string;
  /** Absent when an approved declaration covers the whole file. */
  case?: string;
  version: string;
  snapshot?: string;
  reason: string;
  /** The number of the blocking question that accepted a late declaration. */
  question?: number;
}

export interface UnstableCase {
  file: string;
  case: string;
  version: string;
  snapshot?: string;
}

export interface Verdict {
  blocking: BlockingCase[];
  declared: DeclaredCase[];
  unstable: UnstableCase[];
}

const fails = (c: TestCase | undefined) => c !== undefined && (c.outcome === "failed" || c.outcome === "error");

/** Compares the first run of a file with its second run, case by case, in the order of the first run. */
export function compareRuns(first: TestCase[], second: TestCase[]): { failedTwice: string[]; unstable: string[] } {
  const failedTwice: string[] = [];
  const unstable: string[] = [];
  for (const c of first) {
    if (!fails(c)) continue;
    const again = second.find((s) => s.name === c.name);
    if (again?.outcome === "passed") unstable.push(c.name);
    else failedTwice.push(c.name);
  }
  return { failedTwice, unstable };
}

/** The words of a case in a message. */
export function caseWords(file: string, name: string): string {
  return `\`${file}\`: ${caseName(name)}`;
}

const YES = /^Yes(?![A-Za-z])/;
const TARGET_WORDS = "the version on the target branch";

/** Decides, for each case that failed twice, whether a declaration covers it. */
export function judgeFailures(
  runs: FileRun[],
  plan: Pick<PlanRead, "units" | "blockingQuestions">,
  approval: ApprovedDeclarations,
): Verdict {
  const verdict: Verdict = { blocking: [], declared: [], unstable: [] };
  const current = plan.units.flatMap((u) => u.changesTests ?? []);
  for (const run of runs) {
    const snap = run.snapshot === undefined ? {} : { snapshot: run.snapshot };
    for (const name of run.unstable) verdict.unstable.push({ file: run.file, case: name, version: run.version, ...snap });
    for (const name of run.failedTwice) {
      const block = (kind: BlockKind) => verdict.blocking.push({ file: run.file, case: name, version: run.version, ...snap, kind });
      if (!approval.approved) {
        block("unapproved");
        continue;
      }
      const covers = (d: { file: string; case?: string }) => d.file === run.file && (d.case === undefined || d.case === name);
      const onTarget = run.version === TARGET_WORDS ? approval.declarations.find(covers) : undefined;
      if (onTarget) {
        const seen = verdict.declared.some((d) => d.case === undefined && d.file === run.file && d.version === run.version && d.reason === onTarget.reason);
        if (onTarget.case === undefined) {
          if (!seen) verdict.declared.push({ file: run.file, version: run.version, ...snap, reason: onTarget.reason });
        } else verdict.declared.push({ file: run.file, case: name, version: run.version, ...snap, reason: onTarget.reason });
        continue;
      }
      const late = current.find(covers);
      if (!late) {
        block("undeclared");
        continue;
      }
      const words = caseWords(run.file, name);
      const question = plan.blockingQuestions.find((q) => q.text.includes(words) && YES.test(q.answer));
      if (question) verdict.declared.push({ file: run.file, case: name, version: run.version, ...snap, reason: late.reason, question: question.number });
      else block("late");
    }
  }
  return verdict;
}

const ENDINGS: Record<BlockKind, string> = {
  undeclared: "The approved plan does not declare it.",
  late: "The plan declares it only after its approval, so this is a blocking question for the user.",
  unapproved: "No commit of the plan file holds a time in `Approved at`, so no declaration counts.",
};

/** `in <version>`, or the same with the snapshot that made the test file run. */
const inVersion = (c: { version: string; snapshot?: string }) => (c.snapshot === undefined ? `in ${c.version}` : `with its snapshot \`${c.snapshot}\` in ${c.version}`);

/** The refusal of `cstack publish` for the blocking cases, one line each, or "" when none blocks. */
export function refusalText(verdict: Verdict): string {
  if (verdict.blocking.length === 0) return "";
  const lines = verdict.blocking.map((b) => `- ${caseWords(b.file, b.case)}, ${inVersion(b)}. ${ENDINGS[b.kind]}`);
  return [
    `cstack publish: nothing was pushed, because ${verdict.blocking.length} old test case(s) fail on the new code:`,
    ...lines,
    'If the change of behaviour is on purpose, add a `- Changes test:` line to its unit and a blocking question for the user that holds the words of the case, as the publish guide says. The case counts only when the answer starts with "Yes". Otherwise change the code or the test until the old test passes.',
    "",
  ].join("\n");
}

/** The section that ends the pull request body, without a leading blank line, or "" when there is nothing to say. */
export function pullRequestSection(verdict: Verdict): string {
  if (verdict.declared.length === 0 && verdict.unstable.length === 0) return "";
  const parts = [
    "## Old tests run before the push",
    "Before the push, `cstack publish` ran the old version of each test that this branch changed or deleted, on the final code.",
  ];
  if (verdict.declared.length > 0) {
    const lines = verdict.declared.map((d) => {
      const words = d.case === undefined ? `\`${d.file}\`` : caseWords(d.file, d.case);
      const accepted = d.question === undefined ? "" : ` The user accepted it in blocking question ${d.question}.`;
      return `- ${words}, ${inVersion(d)}: ${d.reason}${accepted}`;
    });
    parts.push(`These cases change on purpose, as the plan declares:\n${lines.join("\n")}`);
  }
  if (verdict.unstable.length > 0) {
    const lines = verdict.unstable.map((u) => `- ${caseWords(u.file, u.case)}, ${inVersion(u)}.`);
    parts.push(`These cases failed once and then passed, so they look unstable:\n${lines.join("\n")}`);
  }
  return parts.join("\n\n");
}
