import { spawnSync } from "node:child_process";
import { PlanFormatError, isBranchName } from "./read.js";

function git(cwd: string, args: string[]) {
  return spawnSync("git", args, { cwd, encoding: "utf8" });
}

/**
 * The ref to compare with: the upstream of the target branch when it has one,
 * and the local branch otherwise. Throws when the name or the branch is wrong.
 */
export function targetRef(repoDir: string, targetBranch: string): string {
  if (!isBranchName(targetBranch)) {
    throw new PlanFormatError(`"${targetBranch}" is not a valid branch name.`);
  }
  const exists = git(repoDir, ["rev-parse", "--verify", "--quiet", `refs/heads/${targetBranch}`]);
  if (exists.status !== 0) {
    throw new PlanFormatError(`The target branch "${targetBranch}" does not exist.`);
  }
  const upstream = git(repoDir, [
    "rev-parse",
    "--abbrev-ref",
    "--symbolic-full-name",
    `${targetBranch}@{upstream}`,
  ]);
  return upstream.status === 0 && upstream.stdout.trim() ? upstream.stdout.trim() : targetBranch;
}
