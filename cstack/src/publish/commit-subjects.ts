import { randomBytes } from "node:crypto";
import { PlanFormatError } from "../plan/read.js";
import { targetRef } from "../plan/commits.js";
import { MAX_BUFFER, plain } from "./home-folder.js";
import type { ProgramResult } from "./program.js";

type Git = (args: string[], maxBuffer?: number) => ProgramResult;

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
  // A random separator cannot occur in a commit message, so a message cannot fake a record.
  const separator = `cstack-${randomBytes(16).toString("hex")}`;
  const log = git(["log", "--no-merges", "--reverse", "--no-show-signature", `--format=${separator}%h${separator}%B`, "--end-of-options", `${base}..HEAD`], MAX_BUFFER);
  // The rule about the units runs the same range and reports a failure.
  if (!log.ok) return [];
  const regex = new RegExp(pattern);
  const refused: string[] = [];
  const hashes: string[] = [];
  const parts = log.stdout.split(separator);
  for (let i = 1; i + 1 < parts.length; i += 2) {
    const subject = parts[i + 1].split("\n")[0];
    if (regex.test(subject)) continue;
    hashes.push(plain(parts[i]));
    refused.push(`${plain(parts[i])} "${plain(subject)}"`);
  }
  if (refused.length === 0) return [];
  return [
    `These commits have a subject that does not match the pattern \`${plain(pattern)}\` of \`commitSubjectPattern\` in \`.cstack/settings.json\`: ${refused.join(", ")}. Only the user may rewrite them, because a run cannot use \`git commit --amend\`. In their own terminal, the user runs \`git rebase -i --rebase-merges ${hashes[0]}^\`, marks each of these commits \`reword\`, and changes only the first line of its message. The \`Cstack-Unit\` line must stay, because \`cstack publish\` finds the commit of a unit by that line.`,
  ];
}
