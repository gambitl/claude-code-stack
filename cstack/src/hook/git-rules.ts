import { commandsOf } from "../audit/shell.js";
import type { Answer, Rule, RuleResult, ToolCall } from "./rule.js";

const OPTIONS_WITH_VALUE = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--config-env"]);

export interface GitCommand {
  subcommand: string;
  rest: string[];
  args: string[];
  text: string;
}

/** The git commands of a Bash call. Any other tool, or a command that is not a string, has none. */
export function gitCommands(call: ToolCall): GitCommand[] {
  const command = call.input.command;
  if (call.tool !== "Bash" || typeof command !== "string") return [];
  const found: GitCommand[] = [];
  for (const args of commandsOf(command, (word) => word === "git" || word.endsWith("/git"))) {
    let i = 0;
    while (i < args.length && args[i].startsWith("-")) i += OPTIONS_WITH_VALUE.has(args[i]) ? 2 : 1;
    if (i < args.length) found.push({ subcommand: args[i], rest: args.slice(i + 1), args, text: ["git", ...args].join(" ") });
  }
  return found;
}

const WHY = (what: string, because: string, instead: string): string =>
  `This cstack run refuses \`${what}\`, because ${because} ${instead} If you cannot go on without it, stop and report the refusal, and do not try another form of the command.`;

const STASH = WHY("git stash", "every worktree of the repository shares the stash, so another run could take the changes.", "Keep your changes in the worktree.");
const AMEND = WHY("git commit --amend", "it rewrites a commit that cstack may already have recorded.", "Make a new commit instead.");
const CLEAN = WHY("git clean", "it deletes untracked files, such as `node_modules` or the new files of the work.", "Delete each stray file with `rm -- <file>` instead.");
const RESTORE = WHY("git restore .", "it throws away every change of the worktree, the work of the run included.", "Restore each file with `git restore -- <file>` instead.");
const CHECKOUT = WHY("git checkout .", "it throws away every change of the worktree, the work of the run included.", "Restore each file with `git restore -- <file>` instead.");
const RESET = WHY("git reset --hard", "it throws away the uncommitted work and can move the branch away from the commits that cstack recorded.", "Restore each file with `git restore -- <file>` instead.");

const WHOLE_TREE = (word: string): boolean => word === "." || word === "./" || word === ":/";

/** True when the options of `git restore` before `--` touch the index only: `--staged` or `-S`, and no `--worktree` or `-W`. */
function indexOnly(rest: string[]): boolean {
  const end = rest.indexOf("--");
  const options = end < 0 ? rest : rest.slice(0, end);
  // WHY: in a group of short options, `s` takes the rest of the word as its tree, so `-sSTABLE` holds no `-S`.
  const short = (letter: string): boolean => options.some((w) => /^-[^-]/.test(w) && w.slice(1).split("s")[0]!.includes(letter));
  return (options.includes("--staged") || short("S")) && !options.some((w) => w.length > 2 && "--worktree".startsWith(w)) && !short("W");
}

function reasonOf({ subcommand, rest }: GitCommand): string | undefined {
  if (subcommand === "stash") return STASH;
  if (subcommand === "commit" && rest.includes("--amend")) return AMEND;
  if (subcommand === "clean") return CLEAN;
  if (subcommand === "restore" && rest.some(WHOLE_TREE) && !indexOnly(rest)) return RESTORE;
  if (subcommand === "checkout" && rest.some(WHOLE_TREE)) return CHECKOUT;
  if (subcommand === "reset" && rest.includes("--hard")) return RESET;
  return undefined;
}

/** Refuses, for every agent, the git commands that can lose work or touch what another run holds. */
export const gitUnsafe: Rule = {
  name: "git-unsafe",
  check(call): Answer {
    for (const git of gitCommands(call)) {
      const reason = reasonOf(git);
      if (reason !== undefined) {
        return { decision: "deny", reason, quote: git.text };
      }
    }
    return { decision: "allow" };
  },
};

const PUSH_DENY =
  "Only `cstack publish` pushes during a cstack run, so this run refuses `git push`. The branch is pushed once, when the run reaches its publish phase. If you cannot go on without a push, stop and report the refusal, and do not try another form of the command.";
const PUSH_ASK =
  "The executor of this cstack run wants to run `git push`, but only `cstack publish` pushes during a run. Answer yes only if you asked for this push, for example for a pipeline run, and it goes to the branch of the ticket without force.";

/** Refuses `git push` for every agent but the executor, which the user is asked about. */
export const gitPush: Rule = {
  name: "git-push",
  check(call): RuleResult {
    const git = gitCommands(call).find((g) => g.subcommand === "push");
    if (git === undefined) return { decision: "allow" };
    const quote = git.text;
    const deny: Answer = { decision: "deny", reason: PUSH_DENY, quote };
    return {
      byRole: {
        "main session": deny,
        implementer: deny,
        "plugin helper": deny,
        executor: { decision: "ask", reason: PUSH_ASK, quote },
      },
    };
  },
};

const COMMIT_DENY =
  "An implementer of a cstack run never runs `git add` or `git commit` itself, because `cstack unit commit` stages and commits the files of the unit after it checked them. Run `cstack unit commit <n> --plan <plan file>` instead. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.";

/** Refuses `git add` and `git commit` for an implementer, whose commits `cstack unit commit` makes. */
export const implementerCommit: Rule = {
  name: "implementer-commit",
  check(call): RuleResult {
    const git = gitCommands(call).find((g) => g.subcommand === "add" || g.subcommand === "commit");
    if (git === undefined) return { decision: "allow" };
    const allow: Answer = { decision: "allow" };
    return {
      byRole: {
        "main session": allow,
        executor: allow,
        "plugin helper": allow,
        implementer: { decision: "deny", reason: COMMIT_DENY, quote: git.text },
      },
    };
  },
};
