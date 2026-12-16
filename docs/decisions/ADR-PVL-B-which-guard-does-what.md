# ADR-PVL-B: Which guard does what

Status: accepted, 2026-12-07. [ADR-PTP-A](ADR-PTP-A-what-proves-a-ticket-at-the-push.md) changed it in part on 2026-12-14. The hook no longer refuses `git add` and `git commit` for an implementer, and the commands `cstack unit red`, `cstack unit green` and `cstack unit break` no longer exist. Ticket #263 removed the roles of the executor and the implementers on 2026-12-16. The hook now refuses `git push` for every caller, and it asks the user nothing.
Ticket: https://github.com/gambitl/claude-code-stack/issues/146
Epic: https://github.com/gambitl/claude-code-stack/issues/137

## Context

A run of `resolve-issue` has two kinds of rules. Some rules say that the tests must be real. Others say that an agent must not run certain git commands, and must not touch the records of the run.

Until now, both kinds lived as sentences in agent prompts. Early runs broke the git rules. Some runs used `git commit --amend`, and others used `git stash`. The stash is shared by every worktree of a repository, so another run could take the changes. An amend rewrites a commit that `cstack` already recorded.

Ticket #145 added the hook, which is the command that Claude Code runs before each tool call. So we now have two places that can enforce a rule: `cstack` itself, and the hook. We need to say which one does which job.

## Options

1. The hook guards everything. It would also need to know whether a test went red before green, which means reading test reports. That makes the hook slow, and it duplicates what `cstack unit red` and `cstack unit green` already know.
2. `cstack` guards everything. A command of `cstack` only runs when an agent calls it. It cannot stop an agent that runs `git stash` directly.
3. Each guard keeps the jobs that it can see. `cstack` guards the tests and the publish step. The hook guards the git commands of the Bash tool and the records of a run.

## Decision

We use option 3.

- `cstack` guards the tests. `cstack unit red`, `cstack unit green`, `cstack unit break` and `cstack publish` check them. They run inside `cstack`, so the hook never sees their git calls.
- The hook guards git and the records of a run. This ticket builds the git rules. Ticket #147 builds the rules for the run records.
- During a run, the hook refuses `git stash`, `git commit --amend`, `git clean`, `git restore .`, `git checkout .` and `git reset --hard` for every agent and for the main session. It refuses `git push` for every agent except the executor, and it asks the user when the executor pushes. It refuses `git add` and `git commit` for the two implementer agents.
- A refusal is a plain "deny" that the agent reads. Its reason says why the command is unsafe, what to do instead, and to stop and report rather than try another form.
- The prompts no longer state these rules. A test checks that no agent prompt names `git stash`, `--amend` or `git push`, so the rules do not come back into the prompts.
- A sub-agent may not be able to show the user a prompt in bypass mode. So for a call of a sub-agent, the hook turns an "ask" into a "deny" unless the permission mode is `default`, `acceptEdits` or `auto`. The main session keeps its "ask".
- A rule may quote the part of the command that it matched, so the user sees what was refused. The hook log writes `[masked]` in its place, so `cstack audit` never shows the text of a command. ADR-PVL-D records the field that carries it.

## The limit of the hook

The hook stops mistakes. It does not stop an agent that hides a command on purpose. This is decision 1 of the epic. The checks of `cstack` at the commit and at the publish step stay the real safety net.

The hook finds a git command in the text of a Bash call. It handles chains joined with `&&`, `;` or `|`, and it handles `cd <folder> &&`, `env`, `NAME=value` words and the options `-C` and `-c` of git. It does not parse other shell tricks. These forms get through:

- a command inside `sh -c`, `bash -c`, `eval` or `xargs`, a script, a heredoc fed to a shell, an alias or a shell function;
- a git word in quotes, such as `"git" stash`;
- `env -i git stash`, `sudo git` and `nice git`;
- a shortened long option, such as `git commit --amen`;
- an implementer that commits with `git merge`, `git cherry-pick`, `git revert`, `git am` or `git commit-tree`.

The hook also has limits that come from how Claude Code runs it:

- A call made from inside a nested repository is outside the guard, because the hook finds the run from the folder of the session.
- When the hook log cannot be written, a "deny" becomes an "ask" for the main session, because the hook cannot record the refusal.
- An allow rule of the user does not silence an "ask" of the hook. But the setting `disableAllHooks: true` switches off every hook of the plugin.
- A session without the hook, because it is switched off or not installed, has neither the hook nor the sentence of the prompt. An independent review by an agent other than Claude Code runs without the hook, and `pr-reviewer.md` no longer says "Do not push".

The parser can also refuse by mistake. A commit message in a heredoc with an odd number of double quotes can make a body line that starts with `git stash` look like a command. A refusal of an innocent call stops an agent, but a missed command only lets a mistake through, so we accept this error.

## Consequences

The prompts get shorter, and the rules apply every time, not only when an agent remembers them.

A new rule of the hook that depends on the agent returns a table, as ADR-PVL-D says. A new check of the tests belongs in `cstack`.

When someone wants to close one of the limits above, they add a rule or improve the parser. They do not add a sentence to a prompt.

## Amendment of 2026-12-07, ticket #147

Ticket #147 builds the rules for the run records. The hook now refuses an `Edit` or a `Write` whose real path is inside `<git dir>/cstack` or `<common git dir>/cstack`. It resolves the path with `realpathSync.native`, so `..`, symbolic links and the letter case of macOS do not get through. It also refuses a Bash command whose text names one of these folders, unless the whole command is one `cstack` command and every mention sits in its arguments. The rule answers the same way for every role, the main session included. Its reason tells the agent to read a record with the Read tool, which the hook does not watch.

The hook also refuses `git checkout .` and `git checkout -- .`, because they throw away the same changes as `git restore .`. It now allows `git restore --staged .`, because that command only removes files from the index. A `git restore` that also names `--worktree` or `-W` stays refused.

The build waits for the trace. The hook writes `hook-trace.json` in the run folder at its first call of a run. `cstack next` refuses to start the build until that file exists, and its message names four things to check. At the end of a run, `cstack next` removes the run file of the worktree, so the hook stops working there.

New limits of the hook:

- A second command whose program word is quoted, such as `"rm"`, is not seen by the check of the one `cstack` command.
- A Bash call that mentions the folder anywhere is refused, a commit message or a heredoc included. A refusal of an innocent call is accepted, as above.
- The trace proves that the hook ran once during the run. It does not prove that the hook runs in the current session, and a plain call of `cstack hook pre-tool-use` writes it too.
- The hook matches only `Bash`, `Edit` and `Write`, so a `NotebookEdit` into the run folder is not seen.
- The advice of `cstack` for a leftover marker used to name commands on the run folder that the hook refuses. Since ticket #176, the advice names `cstack marker fix`, which the hook lets through as one `cstack` command. The agent that codes a unit still stops and reports, because its prompt forbids it to put files back.

## Amendment of 2026-12-08, ticket #176

Ticket #176 makes a leftover marker safe to remove, and it gives `cstack` a command that removes it.

`cstack unit red`, `cstack unit green` and `cstack publish` used to delete a marker whose files were back without any lock. A new `cstack unit break` could write its marker between the check and the deletion, and the deletion then removed the new marker. Now these commands review the markers without the lock. Only when a marker looks back do they take the commit lock, review it again, and delete it under the lock. Every writer of a marker holds that same lock, so no new marker can appear in between. The lock covers one worktree. Two worktrees that share a plan file name share one run folder, and that limit stays.

The new command is `cstack marker fix [--plan <file>]`. It takes the commit lock, then fixes each leftover marker of the run. It first runs `git apply -R --check --recount` on the patch of the marker. When that passes, it applies the reverse patch, which keeps every other change, and removes the marker. When the reverse patch does not apply, it puts a file back from its copy, or deletes a file that the patch created, only when the file is exactly as cstack left it. A marker therefore records the fingerprints of the files as cstack leaves them, and it copies every watched file. In any other case the command changes no file, names the files and exits with 1. It also removes the marker of a worktree that no longer exists, when the process of that marker is not running.

The options that we rejected are a plain copy of every file from the marker, which can erase work done after the break, and a rename of the marker folder aside, which hides the patch from the break that is still running.
