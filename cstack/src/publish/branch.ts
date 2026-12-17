import { runProgram, type ProgramOptions as Options } from "./program.js";
import { publishCommand } from "./next-step.js";
import { redact } from "./remote.js";

export class PublishFailure extends Error {
  /**
   * `ownAction` is true when the message already says what to do. Then `publish()` does not add the action of exit code 5,
   * which tells the agent to run the command once more.
   */
  constructor(
    message: string,
    readonly exitCode: number,
    readonly ownAction = false,
  ) {
    super(message);
  }
}

/** Reads HEAD. It gives the commit, or the error output of git when git fails. */
export function readHead(options: Options): { commit: string } | { error: string } {
  const r = runProgram("git", ["rev-parse", "--verify", "HEAD"], options);
  return r.ok ? { commit: r.stdout.trim() } : { error: redact(r.stderr).trim() };
}

/** Asks whether `commit` is an ancestor of HEAD. Only exit code 0 is yes and only 1 is no. Any other result is the error output of git. */
function isAncestor(commit: string, options: Options): boolean | { error: string } {
  const r = runProgram("git", ["merge-base", "--is-ancestor", "--end-of-options", commit, "HEAD"], options);
  if (r.code === 0) return true;
  if (r.code === 1) return false;
  return { error: redact(r.stderr).trim() };
}

/** The commit of the branch on `origin`, or undefined when the branch is not there yet. */
export function remoteBranchHead(branch: string, options: Options): string | undefined {
  const r = runProgram("git", ["ls-remote", "--heads", "origin", `refs/heads/${branch}`], options);
  if (!r.ok) throw new PublishFailure(`Reading the branch on origin failed: ${redact(r.stderr.trim())}`, 5);
  return r.stdout.trim().split(/\s+/)[0] || undefined;
}

/**
 * Pushes `HEAD` as the branch, only when the remote branch is missing or is an ancestor of `HEAD`.
 * Gives the pushed commit, or undefined when the remote already has `HEAD`.
 */
export function pushBranch(branch: string, options: Options, next: { run: string; integration: "merge" | "rebase" }): string | undefined {
  const git = (args: string[]) => runProgram("git", args, options);
  const read = readHead(options);
  if ("error" in read) {
    throw new PublishFailure(
      `git could not read HEAD before the push, so nothing was pushed.\n${read.error}`,
      5,
    );
  }
  const head = read.commit;
  const remote = remoteBranchHead(branch, options);
  if (remote === head) return undefined;
  if (remote !== undefined) {
    const fetched = git(["fetch", "origin", `+refs/heads/${branch}:refs/remotes/origin/${branch}`]);
    if (!fetched.ok) throw new PublishFailure(`Fetching the branch from origin failed: ${redact(fetched.stderr.trim())}`, 5);
    const ancestor = isAncestor(remote, options);
    if (typeof ancestor === "object") {
      throw new PublishFailure(
        `git could not check whether the branch ${branch} on origin is part of your local branch, so nothing was pushed.\n${ancestor.error}`,
        5,
      );
    }
    if (!ancestor) {
      throw new PublishFailure(
        `The branch ${branch} on origin has a commit that your local branch does not have. cstack never forces a push, so nothing was pushed. Run \`git ${next.integration} origin/${branch}\` to bring the remote commits into your branch, then run ${publishCommand(next.run)} again.`,
        1,
      );
    }
  }
  const ref = `refs/heads/${branch}:refs/heads/${branch}`;
  const pushed = git(["push", ...(remote === undefined ? ["--set-upstream"] : []), "--no-follow-tags", "origin", ref]);
  if (!pushed.ok) throw new PublishFailure(`The push failed: ${redact(pushed.stderr.trim())}`, 5);
  return head;
}

// WHY: ADR-CCR-A (docs/decisions/ADR-CCR-A-where-the-action-after-a-refusal-lives.md). The message of exit code 8 says what to do next, so no guide describes it.
function conflictAction(target: string, integration: "merge" | "rebase", runName: string): string {
  const ends = integration === "rebase" ? "`git rebase --continue`" : "`git merge --continue`";
  return (
    `Start the update again with \`git ${integration} origin/${target}\`. ` +
    `Resolve each conflicting file by keeping the intent of the branch on top of the target. ` +
    `Apply any rule that the conventions file gives for files that conflict often. ` +
    `Mark each file as resolved with \`git add <file>\`, then continue with ${ends}.` +
    (integration === "rebase" ? " A rebase can stop on a conflict again at a later commit, so repeat these steps until the rebase ends." : "") +
    ` Run the commands of the \`testCommands\` setting again, except \`testCommands.endToEnd\`, because \`cstack publish\` runs that one before the push. ` +
    `Then run \`cstack publish --run ${runName}\` again. ` +
    `When both sides changed the same logic in ways that cannot both hold, do not guess. ` +
    `Open a stop with \`cstack report submit question --topic blocked --run ${runName}\`, describe the conflicting parts of each file, and ask the user as \`cstack guide check\` says at the verdict \`stop\`.`
  );
}

/**
 * Brings `HEAD` up to date with `origin/<target>`. Gives true when the update changed the branch.
 * On a conflict it aborts, checks that `HEAD` is where it was, and fails with exit code 8.
 */
export function updateBranch(target: string, integration: "merge" | "rebase", runName: string, options: Options): boolean {
  const git = (args: string[]) => runProgram("git", args, options);
  const ref = `refs/remotes/origin/${target}`;
  const fetched = git(["fetch", "origin", `+refs/heads/${target}:${ref}`]);
  if (!fetched.ok) throw new PublishFailure(`Fetching ${target} from origin failed: ${redact(fetched.stderr.trim())}`, 5);
  const ancestor = isAncestor(ref, options);
  if (typeof ancestor === "object") {
    throw new PublishFailure(
      `git could not check whether ${target} is part of your branch before the update, so nothing was pushed and the branch did not change.\n${ancestor.error}`,
      5,
    );
  }
  if (ancestor) return false;

  const start = readHead(options);
  if ("error" in start) {
    throw new PublishFailure(
      `git could not read HEAD before the update onto ${target}, so nothing was pushed and the branch did not change.\n${start.error}`,
      5,
    );
  }
  const before = start.commit;
  const done =
    integration === "rebase"
      ? git(["rebase", "--end-of-options", ref])
      : git(["merge", "--no-edit", "--end-of-options", ref]);
  if (done.ok) return true;

  const files = git(["diff", "--name-only", "--diff-filter=U"]).stdout.split("\n").filter(Boolean);
  git([integration === "rebase" ? "rebase" : "merge", "--abort"]);
  const after = readHead(options);
  const restored = !("error" in after) && after.commit === before;
  const state =
    "error" in after
      ? `Then git could not read HEAD after the abort, so cstack cannot say whether the branch is as it was. Check it with git status.\n${after.error}`
      : restored
        ? "The branch is as it was."
        : `The branch could not be put back on ${before}.${files.length > 0 ? " Do not resolve the conflicting files." : ""} Run \`git status\`, and tell the user that the branch is no longer on that commit.`;
  const code = "error" in after ? 5 : 8;
  if (files.length > 0) {
    throw new PublishFailure(
      `Updating the branch onto ${target} with ${integration} has a conflict in: ${files.join(", ")}. Nothing was pushed. ${state}` +
        (restored ? `\n${conflictAction(target, integration, runName)}` : ""),
      code,
    );
  }
  // A branch that is no longer on its commit must not be published again, so the message keeps its own action.
  throw new PublishFailure(`Updating the branch onto ${target} with ${integration} failed: ${redact(done.stderr.trim())} ${state}`, 5, !("error" in after) && !restored);
}
