import { PlanFormatError } from "../plan/read.js";
import { targetRef } from "../plan/commits.js";
import { plain } from "./home-folder.js";
import type { ProgramResult } from "./program.js";

type Git = (args: string[], maxBuffer?: number) => ProgramResult;

const MAX_BUFFER = 256 * 1024 * 1024;

/** Gives one reason when some commit of the branch has a subject that does not match the pattern, and no reason otherwise. */
export function commitSubjectProblems(git: Git, root: string, target: string, pattern: string | undefined): string[] {
  if (pattern === undefined) return [];
  let base: string;
  try {
    base = targetRef(root, target);
  } catch (error) {
    // The rule about the units reports this problem.
    if (error instanceof PlanFormatError) return [];
    throw error;
  }
  const log = git(["log", "--no-merges", "--reverse", "--format=%h%x1f%B%x1e", "--end-of-options", `${base}..HEAD`], MAX_BUFFER);
  // The rule about the units runs the same range and reports a failure.
  if (!log.ok) return [];
  const regex = new RegExp(pattern);
  const refused: string[] = [];
  for (const record of log.stdout.split("\x1e")) {
    const text = record.replace(/^\n/, "");
    if (text === "") continue;
    const split = text.indexOf("\x1f");
    const short = text.slice(0, split);
    const subject = text.slice(split + 1).split("\n")[0];
    if (!regex.test(subject)) refused.push(`${short} "${plain(subject)}"`);
  }
  if (refused.length === 0) return [];
  return [
    `These commits have a subject that does not match the pattern \`${plain(pattern)}\` of \`commitSubjectPattern\` in \`.cstack/settings.json\`: ${refused.join(", ")}. Only the user may rewrite them, because a run cannot use \`git commit --amend\`. In their own terminal, the user runs \`git rebase -i ${base}\`, marks each of these commits \`reword\`, and changes only the first line of its message. The \`Cstack-Unit\` line must stay, because \`cstack publish\` finds the commit of a unit by that line.`,
  ];
}
