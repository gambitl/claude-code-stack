import { spawnSync } from "node:child_process";
import { isBranchName } from "./plan/read.js";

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
