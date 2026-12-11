import { readFileSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import type { TargetFile } from "./commits.js";
import { realDate, type PlanFact, type PlanRead } from "./read.js";

/** One message for each change to what the ticket fixes whose blocking question is missing or unanswered. */
export function changeProblems(plan: PlanRead): string[] {
  const problems: string[] = [];
  for (const change of plan.ticketChanges) {
    const question = plan.blockingQuestions.find((q) => q.number === change.question);
    const where = `The change at line ${change.line} of the plan: blocking question ${change.question}`;
    if (!question) problems.push(`${where} does not exist.`);
    else if (question.open || question.answer.trim() === "") problems.push(`${where} has no answer yet.`);
  }
  return problems;
}

/** One message for each declared test file that the target branch lacks or that cstack cannot check. It asks once for each `- Changes test:` line. */
export function declarationProblems(plan: PlanRead, fileOnTarget: (path: string) => TargetFile): string[] {
  const problems: string[] = [];
  for (const unit of plan.units) {
    for (const declaration of unit.changesTests ?? []) {
      const target = fileOnTarget(declaration.file);
      const where = `The declared test file \`${declaration.file}\` at line ${declaration.line} of the plan`;
      if (target.state === "missing") {
        problems.push(
          `${where} does not exist on \`${target.ref}\`. A \`- Changes test:\` line names a test that exists before the change. If the file is new on the target branch, fetch it and run \`cstack next --done plan\` again.`,
        );
      } else if (target.state === "unreadable") {
        problems.push(
          `${where} cannot be checked, because cstack cannot read the target branch \`${target.ref}\`. Check the \`Target branch\` line, fetch the branch and run \`cstack next --done plan\` again.`,
        );
      }
    }
  }
  return problems;
}

/** One message for each negative criterion that no unit names on a `- Negative criterion <k>:` line. */
export function uncoveredCriteria(plan: PlanRead): string[] {
  const covered = new Set(plan.units.flatMap((unit) => unit.negativeCriteria.map((c) => c.criterion)));
  return plan.negativeCriteria
    .map((_, index) => index + 1)
    .filter((k) => !covered.has(k))
    .map((k) => `Negative criterion ${k} is covered by no unit. Add a \`- Negative criterion ${k}:\` line to the unit whose test proves it.`);
}

// WHY: in the runs of #86, #89, #100, #112 and #118 a behaviour rule of `## Decisions` had no test case. In the runs of #66 and #108 a unit built the rule of a later unit.
// Ticket #169 and ADR-RLC-A (docs/decisions/ADR-RLC-A-plan-format-version-3.md) make each line of `## Decisions` name its unit and its case, or say that it is not a behaviour rule.
/** One message for each line of `## Decisions` that has no valid ending. */
export function behaviourRuleProblems(plan: PlanRead): string[] {
  const problems: string[] = [];
  for (const decision of plan.decisions) {
    if (decision.kind === "unmarked") {
      problems.push(
        `The decision at line ${decision.line} of the plan says neither which unit builds it nor that it is not a behaviour rule. End the line with \`Built by Unit <n>: <the case>\` when it says how the code behaves, or with \`Not a behaviour rule.\` otherwise.`,
      );
    } else if (decision.kind === "rule") {
      const unit = plan.units.find((u) => u.number === decision.unit);
      if (!unit) {
        problems.push(
          `The decision at line ${decision.line} of the plan names Unit ${decision.unit}, which the plan does not have. After \`Built by Unit\`, name a unit of \`## Implementation units\`.`,
        );
      } else if (!(unit.test?.cases ?? []).some((c) => c === decision.case || c === `${decision.case}.` || `${c}.` === decision.case)) {
        problems.push(
          `The decision at line ${decision.line} of the plan names the case "${decision.case}", which no \`- Test:\` line of Unit ${decision.unit} names. Write the case exactly as a \`- Test:\` line of that unit names it, or add a \`- Test:\` line with that case to Unit ${decision.unit}.`,
        );
      }
    }
  }
  return problems;
}

/** One message for each fact whose source is not a real date, or not a real line of a real file inside the repository. */
export function factProblems(root: string, facts: PlanFact[]): string[] {
  const problems: string[] = [];
  for (const fact of facts) {
    const where = `The fact at line ${fact.line} of the plan:`;
    const source = fact.source;
    if (source.kind === "user") {
      if (!realDate(source.date)) problems.push(`${where} its user source has no real date in the form YYYY-MM-DD.`);
      continue;
    }
    const unreadable = `${where} the file \`${source.path}\` cannot be read.`;
    let message: string | undefined;
    try {
      message = fileProblem(root, where, source);
    } catch {
      message = unreadable;
    }
    if (message) problems.push(message);
  }
  return problems;
}

function fileProblem(root: string, where: string, source: { path: string; line: number; quote: string }): string | undefined {
  if (source.quote.trim() === "") return `${where} its quoted text holds only spaces.`;
  const unreadable = `${where} the file \`${source.path}\` cannot be read.`;
  const realRoot = realpathSync(root);
  const outside = `${where} its file is outside the repository.`;
  if (leaves(realRoot, resolve(realRoot, source.path))) return outside;
  let real: string;
  try {
    real = realpathSync(resolve(realRoot, source.path));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === "ENOENT" || code === "ENOTDIR" ? `${where} the file \`${source.path}\` does not exist.` : unreadable;
  }
  if (leaves(realRoot, real)) return outside;
  if (relative(realRoot, real).split(sep).some((part) => part.toLowerCase() === ".git")) {
    return `${where} its file is inside the git folder.`;
  }
  if (!statSync(real).isFile()) return `${where} \`${source.path}\` is not a regular file.`;
  const lines = readFileSync(real, "utf8").split(/\r?\n/);
  if (lines[lines.length - 1] === "") lines.pop();
  if (lines.length < source.line) return `${where} the file \`${source.path}\` ends before line ${source.line}.`;
  if (!lines[source.line - 1]!.trim().includes(source.quote.trim())) {
    return `${where} line ${source.line} of \`${source.path}\` does not hold the quoted text.`;
  }
  return undefined;
}

/** True when the path is the root itself or is not inside it. */
function leaves(root: string, path: string): boolean {
  const rel = relative(root, path);
  return rel === "" || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel);
}
