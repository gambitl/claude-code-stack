import { spawnSync } from "node:child_process";

/** The error of a target branch that cannot be used. Its exit code is 3, like the errors of the plan and the settings. */
export class TargetBranchError extends Error {
  readonly exitCode = 3;
  constructor(message: string) {
    super(message);
    this.name = "TargetBranchError";
  }
}

export function isBranchName(name: string): boolean {
  return (
    /^[A-Za-z0-9._+/-]+$/.test(name) &&
    !/^[-/.]/.test(name) &&
    !/(\/|\.|\.lock)$/.test(name) &&
    !name.includes("..") &&
    !name.includes("//")
  );
}

function git(cwd: string, args: string[]): string | undefined {
  const result = spawnSync("git", args, { cwd, encoding: "utf8" });
  const text = result.stdout?.trim();
  return result.status === 0 && text ? text : undefined;
}

/** The checked-out branch, or nothing when `HEAD` is detached. */
export const checkedOutBranch = (cwd: string): string | undefined => git(cwd, ["symbolic-ref", "--short", "-q", "HEAD"]);

/** The default branch that `refs/remotes/origin/HEAD` names, without its leading `origin/`, or nothing when the ref is missing. */
export function defaultBranch(cwd: string): string | undefined {
  return git(cwd, ["symbolic-ref", "--short", "-q", "refs/remotes/origin/HEAD"])?.replace(/^origin\//, "");
}

/** Says whether git accepts the name as a branch name. A name that starts with `-` is refused too. */
export function isValidBranchName(cwd: string, name: string): boolean {
  return isBranchName(name) && !name.startsWith("-") && spawnSync("git", ["check-ref-format", "--branch", name], { cwd }).status === 0;
}

/**
 * The ref to compare with: the upstream of the target branch when it has one,
 * and the local branch otherwise. Throws when the name or the branch is wrong.
 */
export function targetRef(repoDir: string, targetBranch: string): string {
  if (!isBranchName(targetBranch)) {
    throw new TargetBranchError(`"${targetBranch}" is not a valid branch name.`);
  }
  if (git(repoDir, ["rev-parse", "--verify", "--quiet", `refs/heads/${targetBranch}`]) === undefined) {
    throw new TargetBranchError(`The target branch "${targetBranch}" does not exist.`);
  }
  return git(repoDir, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", `${targetBranch}@{upstream}`]) ?? targetBranch;
}
