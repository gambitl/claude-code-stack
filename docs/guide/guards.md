# The guards of a run

The `resolve-issue` skill comes with a hook. A hook is a command that Claude Code runs at a fixed moment. This one runs before each Bash, Edit and Write call. During a run, it refuses the calls that a run must never make. This page lists its rules, what they do not cover, and what to do when the hook itself fails.

Some rules arrive with version 0.9.0, which is not released yet. Each of them says so. Version 0.8.0 and older versions do not apply them.

## When the hook works

Outside a run of `resolve-issue`, the hook does nothing. A run starts in a worktree when Claude runs `cstack next --run '<key>'` there. A worktree is one working folder of a git repository, and a repository can have several. From that moment, the hook asks `cstack hook pre-tool-use` about each call in that worktree. A rule that refuses a call gives a plain "deny", which the agent reads. When the run ends, `cstack next` removes the file `<git dir>/cstack/current-run`, and the hook stops working in that worktree.

From 0.9.0, the hook also runs before each launch of a sub-agent. A sub-agent is an agent that a Claude session starts for one job, such as the builder.

The hook writes the file `hook-trace.json` in the run folder at its first call of a run. `cstack next` refuses to start the build until that file exists. Its message names four things to check.

1. Run `cstack skills install`, then start a new Claude Code session.
2. Look for the managed setting `allowManagedHooksOnly`. It blocks the hooks of plugins, unless the managed settings force-enable this plugin.
3. Check that Claude Code is version 2.1.295 or later. The hook needs it.
4. Look for `disableAllHooks: true` in any settings file. It turns off every hook.

## Git commands

The hook refuses the git commands that a run must never use. It refuses them for every agent and for the main session, with no question to you. These commands are `git stash`, `git commit --amend`, `git clean`, `git restore .`, `git checkout .` and `git reset --hard`.

Every worktree of a repository shares the stash, so another run could take the changes that one run puts there. The other commands rewrite a commit that `cstack` recorded, or they throw away the work of the run. The command `git restore --staged .` stays allowed. It only removes files from the index, which is the list of changes staged for the next commit.

The hook also refuses `git push`, because only `cstack publish` pushes during a run. `cstack publish` never forces a push. So after a rebase on a pull request that is already open, run the forced push yourself, from your own terminal.

## Install commands (from 0.9.0)

The hook refuses the install commands that can add, remove or update a dependency, or rewrite a lock file. A lock file pins the exact version of each dependency, such as `package-lock.json`. The hook refuses these commands for every agent and for the main session, with no question to you.

Examples are `npm install`, `yarn add`, `pip install <name>` and `cargo add`. The hook covers the commands of npm, yarn, pnpm, pip, uv, poetry, cargo and go. The exact list is in `cstack/src/hook/installs.ts`.

The commands that install only what the lock file lists stay allowed, such as `npm ci` and `yarn install --frozen-lockfile`. A new dependency is a decision for you. After you approve one, you run the install yourself. In Claude Code, you can type `! npm install <name>`, for example.

## Who records a verdict or an answer

The CTO advisor gives a verdict on the approach before the code, and again on the branch after the build. Only the CTO advisor records its own verdict. So the hook refuses `cstack report submit go`, `stop` and `send-back` from the main session.

Only the main session records your answer to a question. So the hook refuses `cstack report submit answer` from a sub-agent. Every other kind of report stays allowed.

This rule gives the same answer to the builder, the CTO advisor and the independent reviewer. So it does not stop one sub-agent from recording a verdict.

## Who launches the review and saves the page (from 0.9.0)

Only the main session may launch the independent reviewer, `resolve-issue:pr-reviewer`. So the builder never starts the review of its own work. The hook refuses this launch from every sub-agent, whether it uses the `Agent` tool or runs `claude --agent` in a shell.

Only the main session and the builder may run `cstack page save`. The builder may still launch any other agent, a review of its own included.

Both refusals are a "deny", with no question to you. A refusal of a shell command quotes the part that it matched. Its reason tells the agent what to do instead.

## The run records

The run records are the files that `cstack` writes in `<git dir>/cstack` and `<common git dir>/cstack`, such as `publish.json`. The hook refuses a change of these files by hand.

An `Edit` or a `Write` into these folders is refused. A Bash command that names one of them is refused too, unless the whole command is one `cstack` command. The reason tells the agent to read a record with the Read tool instead.

## Orca workers (from 0.9.0)

An Orca worker is an agent that Orca starts in its own workspace, for a session that coordinates it. The hook refuses the `orca` commands that start a worker or an agent terminal. It refuses them for every agent and for the main session. A helper of a run is always a sub-agent of Claude Code, so it never goes through Orca.

The main refused commands are `orca orchestration worker-start`, `orca orchestration dispatch`, `orca agent launch`, `orca terminal create`, `orca terminal split`, `orca claude-teams` and `orca automations create`. The command `orca worktree create` is refused only with `--agent` or `--prompt`.

There is one exception. The main session may still start the independent reviewer with `orca orchestration worker-start --agent <agent>`. This works only when the `review` setting names an agent other than `claude`, and `<agent>` is that agent.

If `cstack` cannot read `.cstack/settings.json`, the hook asks the main session about such a call. It still refuses the call of every sub-agent.

The commands that a worker uses to talk to its coordinator stay allowed, such as `orca orchestration ask`, `send`, `check` and `reply`. The tracker commands, such as `orca linear`, stay allowed too.

## Permission modes

In Claude Code, the permission mode decides when Claude asks you before a tool call. Claude Code may not show you a question that comes from a sub-agent in bypass mode. So the hook refuses a call instead of asking you when the sub-agent runs in a mode other than default, acceptEdits or auto. It does the same when Claude Code does not say which mode the sub-agent runs in.

## What the hook does not catch

The hook finds a refused command inside a chain joined with `&&`, `;` or `|`. It also finds it after `cd <folder> &&` or after `env`. It stops mistakes, but it does not stop an agent that hides a command on purpose, for example inside `sh -c`. The decision record [`ADR-PVL-B`](../decisions/ADR-PVL-B-which-guard-does-what.md) lists these limits.

A refusal may quote the part of the command that it matched. The log of the hook writes `[masked]` in its place, so the log never shows the text of a command.

## When the hook itself fails

When the hook itself fails, it asks you instead of letting the call through. This happens, for example, when the hook input is broken. It also happens when `cstack` is not on the PATH of Claude Code.

Some failures cannot be caught, such as a timeout or a crash of Node. For those, the setting `onFailure: "block"` of the hook refuses the call. That setting needs Claude Code 2.1.295 or later.

If the hook refuses every call, remove the file `<git dir>/cstack/current-run` from your own terminal. The git folder of a worktree is the folder that `git rev-parse --git-dir` prints. As a last resort, set `disableAllHooks: true` in a settings file of Claude Code. That turns off every hook, not only this one.
