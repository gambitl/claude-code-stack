# Plan: #139 — V1-1: Test what Claude Code does with the hooks of a plugin

Format: cstack-plan/1
Written by: cstack 0.3.2
Date: 2026-12-03
Ticket: https://github.com/gambitl/claude-code-stack/issues/139
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/protect-the-verification-loop.md`), ADRs in `docs/decisions/`
Branch: gambitl/plugin-hooks-spike
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-03T17:39:27+01:00
Ready for review at: 2026-12-04T08:05:31+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Find out, with small experiments, how Claude Code treats a hook that ships inside the `resolve-issue` plugin, before anyone builds that hook.

- **What the title means**: A hook is a command that Claude Code runs before a tool call, such as a shell command or a file edit. The hook can let the call through, refuse it, or ask the user. The plugin is the package that holds the helpers of `resolve-issue`, such as the executor and the implementers. A spike is a short investigation that answers questions with experiments and writes no product code.
- **Why we are doing it**: Milestone V3 relies on several behaviours of Claude Code that nobody in this repository has tested. If one of them is false, the hook of V3 could fail in silence, or block every run.
- **For the user**: The hook of V3 rests on facts that someone checked, not on a reading of the documentation.

**Goal.** This ticket answers seven questions about plugin hooks, with the command and the output of each experiment. It writes the answers into the specification and the epic, and it writes no product code.

### Where things are today (read first)

* **How the plugin is installed**: `cstack/src/commands/skills.ts` → `skills()` (line 116) copies each folder under `cstack/skills/` whole into `~/.claude/skills/`. The copy is at line 199, and the destination is set at line 191. So a folder `cstack/skills/resolve-issue/hooks/` would land in `~/.claude/skills/resolve-issue/hooks/` as it is. Nothing registers it with Claude Code. There is no `claude plugin install` call, and ADR-SIC-C (line 15) rejected a plugin marketplace.
* **The plugin manifest**: `cstack/skills/resolve-issue/.claude-plugin/plugin.json` holds only a `name`, `resolve-issue`, and a `description`. The repository assumes that Claude Code reads it from the skill folder. That is how the helpers become named sub-agents.
* **The agent names**: each file in `cstack/skills/resolve-issue/agents/` sets `name:` on its line 2. ADR-SIC-C (line 31) says that the agents are named `resolve-issue:<name>`. `cstack/src/audit/evaluate.ts` (lines 91 and 92) already uses `resolve-issue:implementer` and `resolve-issue:implementer-escalation`.
* **No hook exists yet**: the repository has no `hooks.json` and no `PreToolUse` hook. The only hooks are in `config/settings.json` (line 33), which is a copy of the maintainer's own settings.
* **What the documentation of Claude Code says**, to check and not to trust: a plugin can ship `hooks/hooks.json`. A hook that exits with code 2 blocks the call. Any other failure lets the call through, unless the hook sets `onFailure: "block"`, which needs Claude Code v2.1.295 or later. A hook can answer `permissionDecision: "ask"`, which shows a permission prompt to the user. The input of a hook carries `agent_id` and `agent_type`. The managed setting `allowManagedHooksOnly` blocks the hooks of plugins.
* **Orca and bypass mode**: Orca starts its Claude sessions with `--dangerously-skip-permissions`, which is bypass mode. Run the experiments in a session that you start with `claude` in a terminal, so that it runs in auto mode.
* **Where the results go**: earlier investigations, such as #87, wrote their result as an outcome comment on the ticket and a summary in the specification. The specification of this epic is `docs/projects/protect-the-verification-loop.md`. Its section 9 lists the open questions that this spike answers.

### Scope

1. Build a throwaway hook that logs its input to a file and answers with a decision that you choose. Put it in a scratch copy of the plugin, or install it by hand into `~/.claude/skills/resolve-issue/hooks/`, and restore the folder afterwards.
2. Answer each question with the command that you ran and the output that you saw.
   1. Does a hook that asks the user still show its prompt in auto mode?
   2. Does a hook that asks the user reach the user when a sub-agent of the plugin makes the call?
   3. What does a hook that asks the user do in bypass mode?
   4. Does Claude Code load `hooks/hooks.json` from the folder that `cstack skills install` writes, `~/.claude/skills/resolve-issue/`? If it does not, what is the smallest change to the install that makes it load?
   5. What value does `agent_type` hold for the executor, for the implementer and for the main session?
   6. Does the managed setting `allowManagedHooksOnly` turn off the hooks of this plugin?
   7. Which version of Claude Code supports `onFailure: "block"`? What does Claude Code do with it when the hook times out, and when the hook program is missing?
3. Measure how long the hook takes in two forms. In the first form, a shell command only checks that `.git/cstack/current-run` exists. In the second form, the hook starts `cstack`.
4. Write the answers as an outcome comment on this ticket. Copy a short version into section 9 of the specification and into the "Open questions and decisions" block of #137. Update the body of each V3 ticket that an answer changes, and say in the comment which ones you changed.

### Acceptance (TDD)

* The outcome comment answers each of the seven questions with a command and its output.
* The two timings of scope step 3 are in the outcome comment.
* Open questions 1, 2 and 3 of section 9 of the specification are answered, or marked as still open with the reason.
* Each answer that changes a V3 ticket shows in that ticket's body.
* No file under `cstack/src/` or `cstack/skills/` changes.

**Size: S** · Blocked by: none · Feeds: #145, #146, #147

### Decisions already taken upstream

From the block "Open questions and decisions" of epic #137 (https://github.com/gambitl/claude-code-stack/issues/137), copied word for word.

**Decisions taken on 2026-12-03.**

1. The hook stops mistakes, not an agent that hides a command on purpose. The checks of `cstack` at the commit and at the publish step stay the real safety net.
2. The publish step runs only the test files concerned, with the per-file test command.
3. Both checks reuse the marker of #101. Every `cstack` command refuses to run while a marker exists.
4. When `agent_type` is missing or unknown, the hook asks the user instead of guessing.
5. The publish step runs a failing case once more. A case that fails and then passes does not block, and the pull request body lists it as unstable.

**Open questions.** Each question has a default that applies if nobody decides.

1. Does a hook that asks the user reach the user from a sub-agent, and what does it do in bypass mode? By default, the spike finds out. If the prompt does not reach the user, the hook refuses the call and stops the session.
2. What value does `agent_type` hold for the agents of the plugin? By default, the spike finds out, and decision 4 applies until then.
3. Does `cstack skills install` make Claude Code load the hooks of the plugin? By default, the spike finds out. If it does not, the hook ticket makes the install command register the hook.
4. How does the eval case compare a session with the plugin and one without it? By default, the eval ticket decides.
5. What happens when a changed test renames a case that the unit names? By default, green refuses, and the implementer reports the unit as stuck.
6. How much do the extra runs cost? By default, the runs after V2 and V3 measure it.

**ADR candidates.** The ticket that implements each one creates it.

- ADR-PVL-A explains how `cstack` checks a test that changed after its red step. Its status is "to create", and #143 creates it.
- ADR-PVL-B explains which guard does what, and the limit of the hook. Its status is "to create", and #146 creates it.
- ADR-PVL-C explains which versions of the tests the publish step runs, and when a declaration counts. Its status is "to create", and #144 creates it.

None of these three ADRs exists yet, so there is no link. The ticket also names ADR-SIC-C, which rejected a plugin marketplace: `docs/decisions/ADR-SIC-C-how-cstack-ships-its-skills.md`.

## Dependencies

clear

## Code mapping

**What this branch changes.** This ticket changes no product code. The branch changes section 9 of `docs/projects/protect-the-verification-loop.md` (lines 182 to 213 today), this plan file and the retrospective. The specification has one commit so far (af2fa32), so no other branch is editing it.

**How Claude Code loads the plugin today.** `claude plugin list` shows `resolve-issue@skills-dir`, with scope "user", path `~/.claude/skills/resolve-issue` and status "loaded". `claude plugin init --help` says that a plugin scaffolded in `~/.claude/skills/<name>/` "auto-loads next session as <name>@skills-dir". So Claude Code loads every folder of `~/.claude/skills/` that holds `.claude-plugin/plugin.json` as a plugin, without any marketplace and without `claude plugin install`. `claude plugin details resolve-issue` lists 10 agents, 0 skills and 0 hooks for it today. That command needs no API call, so it is a cheap first check of whether a `hooks/hooks.json` is loaded.

**The install.** `cstack/src/commands/skills.ts` → `skills()` (line 116) copies each folder under `cstack/skills/` whole (line 199) into `~/.claude/skills/<name>` (line 191). It adds the marker file `.cstack-managed`. A `hooks/` folder in `cstack/skills/resolve-issue/` would land there unchanged. ADR-SIC-C (`docs/decisions/ADR-SIC-C-how-cstack-ships-its-skills.md`) chose this copy over a plugin marketplace, so a fix for question 4 must keep the copy.

**The plugin layout.** `cstack/skills/resolve-issue/.claude-plugin/plugin.json` holds only `name` ("resolve-issue") and `description`. Each file of `cstack/skills/resolve-issue/agents/` sets `name:` on its line 2 and `model:` on its line 4. The executor uses `sonnet`. `cstack/src/audit/evaluate.ts` (lines 91 and 92) already names `resolve-issue:implementer` and `resolve-issue:implementer-escalation`.

**The run records, for the timing of scope step 3.** `currentRunPath()` in `cstack/src/run-state.ts` (lines 97 to 100) gives `<git dir>/cstack/current-run`, from `git rev-parse --git-dir` (line 81). In a worktree, `.git` is a file and the git folder is `.git/worktrees/<name>` of the main repository. So a shell check of the literal path `.git/cstack/current-run` never finds the file in a worktree. The fast form of the hook must ask git for the folder, or read the `.git` file. #145 already writes `<git dir>/cstack/current-run` in its scope step 3.

**The installed `cstack`.** The global `cstack` is a link to `dist/bin.js` of the global package, version 0.3.2, on Node. #145 measured `cstack version` at about 0.15 seconds warm and 0.44 seconds cold. Scope step 3 measures the hook in two forms with the same method, so the numbers compare.

**The tickets that the answers feed.** #145 adds `cstack hook pre-tool-use` and `hooks.json`, with `onFailure: "block"`, a shell pre-check and the mapping of `agent_type` to a role. #146 adds the git rules and relies on `resolve-issue:implementer`, `resolve-issue:implementer-escalation` and `resolve-issue:executor` as values of `agent_type`, and on "ask" for the executor's push. #147 adds the protection of the run records and the start check of the build, whose message names `allowManagedHooksOnly`, the version of Claude Code and hooks turned off in the settings. Each body says that it assumes what the documentation says until #139 answers.

**Where the test sessions run.** The test sessions are new `claude` processes. This session runs inside Orca, and its environment carries variables that a child would inherit and that change what it does: `CLAUDE_CODE_PLUGIN_DIRS` loads an Orca plugin, the `ORCA_AGENT_HOOK_*` variables make the user's hooks report to Orca, and `CLAUDECODE`, `CLAUDE_CODE_CHILD_SESSION` and `CLAUDE_CODE_SESSION_ATTENDED` mark a child session. A test session starts with a clean environment, for example `env -i HOME="$HOME" PATH="$PATH" TERM=xterm-256color claude ...`. To see a permission prompt, the session must be interactive. `tmux` is installed , so a unit can start `claude` in a detached tmux session, send the prompt with `tmux send-keys` and read the screen with `tmux capture-pane`. `claude --help` lists `--permission-mode` with the choices `acceptEdits`, `auto`, `bypassPermissions`, `manual`, `dontAsk` and `plan`, and also `--plugin-dir`, `--settings`, `--setting-sources`, `--debug-file` and `--agent`.

**The user's own settings.** `~/.claude/settings.json` sets `defaultMode: "auto"`, an `autoMode` block, and hooks on many events. Its `PreToolUse` and `PermissionRequest` hooks report to Orca, and a `SubagentStart` hook adds the documentation rules. These hooks also run in a test session that loads the user settings. They print `{}` or nothing, but they share the events that the spike watches. A test session can leave them out with `--setting-sources project,local`, or keep them to match the user's real setup.

**What the documentation of Claude Code says, read on 2026-12-03.** These are claims to test, not answers. A plugin keeps its hooks in `hooks/hooks.json`, under a top-level `"hooks"` key, and the hook process gets `CLAUDE_PLUGIN_ROOT` in its environment (https://code.claude.com/docs/en/plugins/components.md). The pages say nothing about plugins loaded from `~/.claude/skills/`. A PreToolUse hook answers with `hookSpecificOutput.permissionDecision`, one of "allow", "deny", "ask" or "defer". When several hooks answer, "deny" wins over "defer", "defer" over "ask", and "ask" over "allow". Exit code 2 works like "deny" (https://code.claude.com/docs/en/hooks.md). The same page says: "In auto mode, a PreToolUse hook's "ask" normally sends the tool call to the permission prompt, and the classifier doesn't decide it." It says nothing about "ask" in bypass mode or from a sub-agent. `agent_type` is "present when the session uses `--agent` or the hook fires inside a subagent", so it is probably absent in the main session. `onFailure: "block"` "requires Claude Code v2.1.295 or later" on a command hook. The page does not say what happens on a timeout or a missing program with it. The default timeout of a command hook is 600 seconds. `allowManagedHooksOnly` blocks "user, project, local, and plugin hooks", except the hooks of plugins that managed settings force-enable in `enabledPlugins`. `disableAllHooks: true` turns off the hooks of the user, project and local settings. The page does not say whether it turns off the hooks of plugins. The changelog of 2.1.335 adds the loading of plugins from the `.claude/skills` folder of a repository in cloud sessions. Claude Code on this machine is 2.1.335.

**Risks.**

1. The installed plugin `resolve-issue@skills-dir` loads in every test session. A scratch copy with the same name, loaded with `--plugin-dir`, may clash with it or be hidden by it. A scratch `CLAUDE_CONFIG_DIR` avoids the clash, but Claude Code may not find the login there, because macOS keeps it in the Keychain under a name that may depend on that folder. `claude plugin details` with a scratch `CLAUDE_CONFIG_DIR` needs no login, so it can still show whether hooks load from a skills folder.
2. An agent of the plugin carries its whole prompt. A test session that starts the executor or an implementer must keep its task to one command, or the agent will try to run a ticket.
3. Each test session costs tokens. The spike keeps each session to one prompt and one tool call, as the brief says.
4. A test in bypass mode must never run a command that changes anything outside the scratch folder, because bypass mode runs every command without a prompt.

**Governing decisions.** ADR-SIC-C keeps the copy of the skill folder as the only install path. Decision 4 of section 9 of the specification makes an unknown `agent_type` ask the user. Point 2 of the CTO review of #145 says that a broken guard calls the user and never lets the action through. No `WHY:` or `DECISION:` comment applies, because no code changes.

## Decisions

- This ticket is a spike. Its answers feed the hook tickets #145, #146 and #147 of epic #137. (2026-12-03, from the brief of the run)
- No file under `cstack/src/` or `cstack/skills/` changes on this branch. The branch changes only section 9 of `docs/projects/protect-the-verification-loop.md`, this plan file and the retrospective of the run. (2026-12-03, from the brief of the run)
- Outside the branch, the run writes an outcome comment on #139, updates the block "Open questions and decisions" of the body of epic #137, and updates the body of each V3 ticket that an answer changes. (2026-12-03, from the brief of the run)
- This ticket is the only one of its wave. #101 of epic #84 publishes its pull request in its own worktree at the same time, and its branch does not touch the specification of epic #137. The other tickets of epic #137 wait for #101, #134 or #104. (2026-12-03, from the brief of the run)
- Build every throwaway hook in a scratch copy of the plugin, inside a throwaway git repository that you create under the scratchpad folder of the session. Never build one inside this worktree or inside another worktree. (2026-12-03, from the brief of the run)
- Never change anything under `~/.claude/skills/`. The worker of #101 and the user run the installed skill from there right now. (2026-12-03, from the brief of the run)
- For the question about loading `hooks/hooks.json` from `~/.claude/skills/resolve-issue/`, first try to answer it from a scratch folder with the same layout, for example with the `--plugin-dir` option or a scratch `CLAUDE_CONFIG_DIR`. If only the real folder can answer it, stop and ask the user in the chat of the main conversation before you touch it. (2026-12-03, from the brief of the run)
- Never write a managed settings file on this machine. A managed setting applies to every Claude Code session of the machine, and writing one needs administrator rights. (2026-12-03, from the brief of the run)
- Answer the question about `allowManagedHooksOnly` from the documentation of Claude Code, and mark the answer as "not tested on this machine", with the reason. (2026-12-03, from the brief of the run)
- Orca starts the run's own session in bypass permissions mode, so that session does not show the behaviour of auto mode. Start each test session yourself, with an explicit `--permission-mode`. Test auto mode first, then bypass mode. (2026-12-03, from the brief of the run)
- Keep each test session short, with a one-line prompt that makes one tool call. The goal is to watch the hook, not to make the session work. (2026-12-03, from the brief of the run)
- Never change `~/.claude/settings.json`, which holds the user's own settings. Use a scratch `--settings` file when a test needs another setting. (2026-12-03, from the brief of the run)
- Start every helper with `CSTACK_ORCA_WORKERS=off` in front of the command, for example `CSTACK_ORCA_WORKERS=off cstack helper start executor --plan <plan file>`. With it, `cstack helper start` never asks Orca. It exits with 6 and names the sub-agent to start, with its inputs, as step 3 of the build guide says. (2026-12-03, from the brief of the run)
- Never add `--child-worktree`. Run the units one at a time, in the order that `cstack unit order` prints: start one implementer, wait for it with `cstack helper wait`, then start the next one. (2026-12-03, from the brief of the run)
- Never pipe `cstack helper start` or `cstack helper wait` into another command, such as `grep`. Read their whole output instead. (2026-12-03, from the brief of the run)
- The executor starts the implementers, so it follows the same three rules above about `CSTACK_ORCA_WORKERS=off`, `--child-worktree` and pipes. The main conversation puts those three rules, word for word, in the prompt of the executor. (2026-12-03, from the brief of the run)
- Nobody runs `orca orchestration`, `orca worktree create` or `orca worktree rm` during this run, except the main conversation, which uses `orca orchestration` only to ask the coordinator about coordination and to send the final `worker_done`. (2026-12-03, from the brief of the run)
- This plan file stays in format `cstack-plan/1`, because the installed `cstack` 0.3.2 writes and reads it. (2026-12-03, from the brief of the run)
- A unit of this plan that runs an experiment or writes a document has a `No test` line that says why. (2026-12-03, from the brief of the run)
- Wait for the notification that a sub-agent finished. Only then run `cstack helper wait` for it. (2026-12-03, from the brief of the run)
- A question for the user reaches a ticket only after the user saw it, word for word, in the chat of the main conversation. (2026-12-03, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-03, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-03, from the brief of the run)
- Before `cstack publish`, run `cstack plan status`, and check that every unit is done or has a `- Blocked:` line. (2026-12-03, from the brief of the run)
- Every stop of the skill goes to the user in the chat of the main conversation: the blocked-ticket stop, the question round, the approval gate of the plan and the questions after the build. Nobody else answers them. A French "oui", "ok" or "go" counts as approval at the gate. (2026-12-03, from the brief of the run)
- The conversation with the user is in French. Everything written in the repository and on GitHub is in English. (2026-12-03, from the brief of the run)
- Nobody merges the pull request except the user. (2026-12-03, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`, because they hold private work data. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-03, from the brief of the run)
- A helper that may read session files, such as the CTO advisor or a reviewer, may read only the session files of this run and of the test sessions of this run. Its prompt says so. (2026-12-03, from the brief of the run)
- Never call a Jira or Linear connection, and never run `glab`, because they reach work trackers. (2026-12-03, from the brief of the run)
- This repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, this plan file and the retrospective. (2026-12-03, from the brief of the run)
- In the outcome comment, write each command and its output with the home folder replaced by `~`. (2026-12-03, from the brief of the run)
- Before `cstack publish`, check that `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. (2026-12-03, from the brief of the run)
- Before `cstack publish`, write `git log -p origin/main..HEAD`, the drafted pull request title and body, and the text of every ticket comment of the run into a temporary file outside the repository. Then run `python3 -B scripts/private_names.py check <that file>`. It must exit with 0. Never print the private list. (2026-12-03, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-03, from the brief of the run)
- Each test session loads the user's own settings, because the spike must show what happens in the user's real setup. It starts with a clean environment, such as `env -i HOME="$HOME" PATH="$PATH" TERM=xterm-256color claude ...`, so that it does not load the Orca plugin named by `CLAUDE_CODE_PLUGIN_DIRS` and its hooks do not report to Orca. (2026-12-03, an assumption not asked)
- To watch a permission prompt, start `claude` in a detached `tmux` session, send the one-line prompt with `tmux send-keys`, and save the screen with `tmux capture-pane`. The saved screen is the evidence of the answer. (2026-12-03, an assumption not asked)
- The tests of sub-agents start the installed `resolve-issue:executor` and `resolve-issue:implementer`, without changing them, with a task of one shell command. The test hook comes from a scratch plugin with another name than `resolve-issue`, loaded with `--plugin-dir`, so that it does not clash with the installed plugin. (2026-12-03, an assumption not asked)
- Measure three commands for scope step 3, 20 times each, and report the median and the slowest run. The first checks the literal path `.git/cstack/current-run`. The second asks git for the folder with `git rev-parse --git-dir`, because in a worktree the literal path does not exist. The third starts `cstack version` with a hook input on stdin, because `cstack hook pre-tool-use` does not exist in 0.3.2. (2026-12-03, an assumption not asked)
- When an answer changes a V3 ticket, change in place the lines of its body that the answer makes wrong, and add one dated line under "Where things are today" that points to the outcome comment of #139. (2026-12-03, an assumption not asked)
- In every text that leaves the scratch folder, write the scratch folder as `<scratch>` and the home folder as `~`. This covers the hook inputs, which hold `cwd` and `transcript_path`. (2026-12-03, an assumption not asked)
- Answer the question about loading `hooks/hooks.json` from `~/.claude/skills/resolve-issue/` from two checks in a scratch config folder and from one check in the real config. In the scratch config folder, `claude plugin details resolve-issue` lists the hooks, and the `SessionStart` hook of the copy runs and logs `CLAUDE_PLUGIN_ROOT` and its working folder. In the real config, the same `hooks.json`, loaded with `--plugin-dir` from a plugin with another name, shows the `PreToolUse` hook firing on a tool call. Never log in a second time, and never change anything under `~/.claude/skills/`. (2026-12-03, the user's answer)
- Test the agents of the plugin the way the skill starts them. Start `resolve-issue:executor` in the background from the main session of the test, and let it start `resolve-issue:implementer`. Also start one sub-agent in the foreground to compare. For each case, record `agent_type` and `agent_id` character for character, and what the screen shows. If a sub-agent cannot start another sub-agent, say so in the outcome. (2026-12-03, accepted by default by the user)
- For `onFailure: "block"`, record what Claude Code does when the hook crashes, when it times out (use a `timeout` of 1 second and a `sleep 5`) and when its program is missing: whether it refuses the call or asks the user, and what message the model sees. If it only refuses, test one shell wrapper that turns a crash into an "ask" answer, and say whether a timeout reaches the wrapper. (2026-12-03, accepted by default by the user)
- Test whether two settings silence a plugin hook: `disableAllHooks: true` in a scratch `--settings` file, and an allow rule that covers the command, such as `Bash(cstack *)`, with a hook that answers "ask". (2026-12-03, accepted by default by the user)
- Run the test of bypass mode with `--dangerously-skip-permissions`, the flag that Orca uses, and with a harmless command only. (2026-12-03, accepted by default by the user)
- Before any text leaves the scratch folder, replace the dashed form of the project path inside `transcript_path` (the folder name under `~/.claude/projects/` that starts with `-Users-` or `-private-`) with `<project>`. Then search the text for the user name of this machine, and post it only when the search finds nothing. Do this before the first post, because GitHub keeps the edit history of a comment. (2026-12-03, accepted by default by the user)
- Claude Code reads hooks when a session starts. Each variant of `hooks.json` or of a `--settings` file needs a new test session. (2026-12-03, accepted by default by the user)
- `<scratch>` is the scratchpad folder of the session. The executor's prompt gives its absolute path, and the executor gives that path to each implementer in its prompt. Never write the absolute path into the repository or into GitHub. (2026-12-03, an assumption not asked)
- The lab is `<scratch>/spike/`, a throwaway git repository. The question round already created it, with a scratch config folder `cfg/` that holds a copy of the plugin in `cfg/skills/resolve-issue/`, a logging hook `hooks-log.sh` and a `logs/` folder. Reuse it or rebuild it, but keep every hook, every scratch plugin and every scratch settings file inside it. (2026-12-03, an assumption not asked)
- The scratch plugin of the lab is named `hookspike`, never `resolve-issue`, and it is loaded with `--plugin-dir`. Its hook script lives inside the plugin folder, and `hooks.json` calls it through `${CLAUDE_PLUGIN_ROOT}`, never through a path that leaves the plugin folder. (2026-12-03, an assumption not asked)
- The hook script of the lab logs its whole input, the value of `CLAUDE_PLUGIN_ROOT` and its working folder, one JSON line per call. It answers by a marker word in the Bash command: `spike-ask` gives `permissionDecision: "ask"`, `spike-deny` gives `permissionDecision: "deny"`, and any other call gets no answer and exit code 0. (2026-12-03, an assumption not asked)
- A test session runs in `<scratch>/spike/` as its working folder, so it never touches this worktree. When Claude Code asks whether to trust that folder, accept it for that folder only. (2026-12-03, an assumption not asked)
- A test session uses `--model sonnet` for its main session, to keep the cost low. The agents of the plugin keep the model of their own file. (2026-12-03, an assumption not asked)
- A test prompt asks for one exact shell command that only prints a marker, such as `echo spike-ask-main`. When a permission prompt shows, save the screen, then answer "No", so that the command never runs because of the test. (2026-12-03, an assumption not asked)
- Each experiment unit writes its evidence into `<scratch>/spike/evidence/`, one file per question of the ticket, such as `question-4.md`. Each file holds every command that the unit ran and the output that it saw, already redacted. The document phase builds the outcome comment of #139 from these files. (2026-12-03, an assumption not asked)
- Change only section 9 of `docs/projects/protect-the-verification-loop.md`. Rewrite open questions 1, 2 and 3 in place with their answers, and end each one with "Answered by #139 on 2026-12-03." Add a paragraph that starts with "**What the spike of US-6 found (#139).**" right after the open questions. It gives, in short sentences, the answer to each question of US-6 in order, the settings that silence a hook, and the two timings. When an answer contradicts a fact of section 7, say so in that paragraph and leave section 7 as it is. (2026-12-03, an assumption not asked)
- Answer the question about the version that supports `onFailure: "block"` from the documentation and the changelog of Claude Code, and test the behaviour on the installed 2.1.335 only. Never install another version of Claude Code. (2026-12-03, an assumption not asked)
- Before any text goes to GitHub, write it into a temporary file outside the repository and run `python3 -B scripts/private_names.py check <that file>`. Post it only when the check exits with 0. This covers the outcome comment, the new body of epic #137 and the new body of each V3 ticket. (2026-12-03, an assumption not asked)
- Edit an issue body with `gh issue edit <number> --body-file <file>`, after you read the current body again just before the edit. Change only the lines that an answer makes wrong, and keep every other word. (2026-12-03, an assumption not asked)

## Architecture

The approach is locked. The spike runs its experiments in a scratch lab outside the repository, one unit per group of questions. Each unit saves its evidence outside the repository and writes its short answer into section 9 of the specification. The outcome comment, the epic and the V3 tickets are written in the document phase. No new decision since the question round.

## Implementation units

<!-- Phase plan writes the units here. Until then this section holds no unit. Every unit has the heading "### Unit <n>: <name>", numbered 1, 2, 3 with no gap. The heading carries no status, because the status comes from git. The lines of a unit come in this order:
- Files: one or more paths in backticks, separated by ", ". A path is relative to the repository root.
- Test: `<test file>`: <the failing case it checks>   or   - No test: <reason>
  The test file of a Test line also appears in Files.
- Minimum code:
- Refactor:
- Commit message: on one line only
- Depends on: unit numbers separated by ", ", or the word none
- Design specification: optional, for user-interface units only
- Blocked: <reason>, optional, written by the executor
- Worktree: <path, with ~/ in place of the home folder>, optional, written by cstack when a unit runs in a child worktree, never by a person
Free notes come after these lines.
Each unit commit carries the trailer "Cstack-Unit: <n>" in the final paragraph of its message, together with any other trailer such as Co-Authored-By. git does not read a trailer outside the final paragraph. A commit with two Cstack-Unit lines counts for both units. -->

All units change the same file, so they run one after the other, in number order. Units 2 to 7 use the lab that unit 1 builds.

### Unit 1: Check whether Claude Code loads the hooks of the plugin from the skills folder
- Files: `docs/projects/protect-the-verification-loop.md`
- No test: a spike that writes no code. The unit runs experiments in the lab and writes their answer into section 9 of the specification. Its evidence is the commands and outputs that it saves in `<scratch>/spike/evidence/`.
- Minimum code: Build the lab as the Decisions say: the hook script, the scratch plugin `hookspike`, a script that starts one test session in a detached `tmux` session with a clean environment and saves its screen, and a script that redacts a text. Then answer whether Claude Code loads `hooks/hooks.json` from `~/.claude/skills/resolve-issue/` with three checks. First, `CLAUDE_CONFIG_DIR=<scratch>/spike/cfg claude plugin details resolve-issue` lists the hooks of the copy, while `claude plugin details resolve-issue` in the real config lists none today. Second, a session started with that config folder runs the `SessionStart` hook of the copy, which logs its input, `CLAUDE_PLUGIN_ROOT` and its working folder. Third, a session in auto mode in the real config, with `--plugin-dir <scratch>/spike/hookspike`, runs `echo spike-allow-load`, and the `PreToolUse` hook logs that call. Say whether `cstack skills install` needs any change for the hook to load, and what the smallest change would be if it does. Rewrite open question 3 of section 9 with the answer.
- Refactor: none.
- Commit message: docs: answer whether Claude Code loads the hooks of the plugin from the skills folder
- Depends on: none

### Unit 2: Check what an "ask" answer does in auto mode in the main session
- Files: `docs/projects/protect-the-verification-loop.md`
- No test: a spike that writes no code. The unit runs experiments in the lab and writes their answer into section 9 of the specification. Its evidence is the commands and outputs that it saves in `<scratch>/spike/evidence/`.
- Minimum code: Start one test session in the real config with `--permission-mode auto` and `--plugin-dir <scratch>/spike/hookspike`, and ask it to run `echo spike-ask-main`. Save the screen when the hook has answered "ask", and say whether the permission prompt shows, with its text. Record from the hook log the fields `permission_mode`, `agent_id` and `agent_type` of the main session, or their absence. Write the answer to the question about auto mode into the new paragraph of section 9, with the value of `agent_type` in the main session.
- Refactor: none.
- Commit message: docs: answer what an ask answer of a plugin hook does in auto mode
- Depends on: 1

### Unit 3: Check what an "ask" answer does from the sub-agents of the plugin, and what agent_type holds
- Files: `docs/projects/protect-the-verification-loop.md`
- No test: a spike that writes no code. The unit runs experiments in the lab and writes their answer into section 9 of the specification. Its evidence is the commands and outputs that it saves in `<scratch>/spike/evidence/`.
- Minimum code: Run two test sessions in auto mode with the scratch plugin. In the first, the main session starts `resolve-issue:executor` in the background with the task of running `echo spike-ask-executor`, then starting `resolve-issue:implementer` with the task of running `echo spike-ask-implementer`. In the second, the main session starts `resolve-issue:implementer` in the foreground with the task of running `echo spike-ask-foreground`. For each call, record `agent_type` and `agent_id` character for character from the hook log, and what the screen shows: a prompt, a refusal, or nothing. If the executor cannot start the implementer, say so. Rewrite open question 2 of section 9 with the values, and write the part of open question 1 about sub-agents.
- Refactor: none.
- Commit message: docs: answer what agent_type holds and what an ask answer does from a sub-agent
- Depends on: 2

### Unit 4: Check what "ask" and "deny" answers do in bypass mode
- Files: `docs/projects/protect-the-verification-loop.md`
- No test: a spike that writes no code. The unit runs experiments in the lab and writes their answer into section 9 of the specification. Its evidence is the commands and outputs that it saves in `<scratch>/spike/evidence/`.
- Minimum code: Run two test sessions with `--dangerously-skip-permissions` and the scratch plugin. The first asks to run `echo spike-ask-bypass`, and the second asks to run `echo spike-deny-bypass`. Say for each one whether the hook still prompts, refuses, or lets the command run, with the screen and the hook log. Write the part of open question 1 of section 9 about bypass mode, then end that question with its answer line.
- Refactor: none.
- Commit message: docs: answer what ask and deny answers of a plugin hook do in bypass mode
- Depends on: 3

### Unit 5: Check what onFailure block does when the hook crashes, times out or is missing
- Files: `docs/projects/protect-the-verification-loop.md`
- No test: a spike that writes no code. The unit runs experiments in the lab and writes their answer into section 9 of the specification. Its evidence is the commands and outputs that it saves in `<scratch>/spike/evidence/`.
- Minimum code: Give the version that the documentation and the changelog name for `onFailure: "block"`. Then run one test session in auto mode for each variant of the `PreToolUse` hook of a copy of the scratch plugin, each with `onFailure: "block"`: a hook that exits with code 1, a hook with `"timeout": 1` that sleeps 5 seconds, and a hook whose program does not exist. Run one more session with the crashing hook without `onFailure`, to compare. For each one, record whether the call is refused, shown as a prompt or let through, and the message that the screen shows. If a failure only refuses, test one shell wrapper that turns a crash of the command into an "ask" answer, and say whether a timeout of the wrapped command reaches the wrapper. Write the answer into the new paragraph of section 9.
- Refactor: none.
- Commit message: docs: answer what onFailure block does when a plugin hook fails
- Depends on: 4

### Unit 6: Check which settings silence a plugin hook
- Files: `docs/projects/protect-the-verification-loop.md`
- No test: a spike that writes no code. The unit runs experiments in the lab and writes their answer into section 9 of the specification. Its evidence is the commands and outputs that it saves in `<scratch>/spike/evidence/`.
- Minimum code: Run two test sessions in auto mode with the scratch plugin and a scratch `--settings` file. In the first, the file sets `disableAllHooks: true`, and the session asks to run `echo spike-ask-disabled`. In the second, the file allows `Bash(echo spike-ask-allowed*)`, and the session asks to run `echo spike-ask-allowed`. Say for each one whether the hook ran and whether the prompt showed. Answer the question about `allowManagedHooksOnly` from the documentation of Claude Code, and mark it "not tested on this machine", because writing a managed settings file applies to every session of the machine and needs administrator rights. Write both answers into the new paragraph of section 9.
- Refactor: none.
- Commit message: docs: answer which settings turn off a plugin hook
- Depends on: 5

### Unit 7: Measure how long the hook takes
- Files: `docs/projects/protect-the-verification-loop.md`
- No test: a measurement that writes no code. The unit times three commands in the lab and writes the result into section 9 of the specification. Its evidence is the script and the raw timings that it saves in `<scratch>/spike/evidence/`.
- Minimum code: In the lab, time three commands 20 times each, with a hook input on stdin, as Claude Code would start them through a shell. The first checks the literal path `.git/cstack/current-run`. The second checks `"$(git rev-parse --git-dir)/cstack/current-run"`. The third starts `cstack version`. Run them in the lab repository and in a throwaway git worktree of the lab, and report the median and the slowest run of each. Write the two timings that scope step 3 of the ticket asks for into the new paragraph of section 9, and say that the literal path never finds the file in a worktree.
- Refactor: none.
- Commit message: docs: record how long the two forms of the hook take
- Depends on: 6

**Security.** No security surface, skip. The change is prose. The only risk is a private path or name in a public text, and the Decisions cover it with the redaction and the check of `scripts/private_names.py`.

## Documentation duties

- The outcome comment: applies, written to #139. It answers the seven questions of the ticket, each with the command that the spike ran and the output that it saw, gives the two timings, and lists the V3 tickets whose body changed.
- The specification: applies, written to section 9 of `docs/projects/protect-the-verification-loop.md` by the units.
- The epic: applies, written to the block "Open questions and decisions" of the body of #137. Open questions 1, 2 and 3 get their answers there, as in section 9.
- The V3 tickets: applies, written to the body of each of #145, #146, #147 and #148 that an answer changes.
- A decision record: does not apply. #146 writes ADR-PVL-B, and the spike changes no decision of an existing record.
- The README: does not apply, because no command changes.
- The retrospective: applies, written to `docs/retros/`.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: answering the question about loading from the skills folder without the real folder

May the spike answer whether Claude Code loads `hooks/hooks.json` from `~/.claude/skills/resolve-issue/` with a scratch config folder only? I checked it on 2026-12-03. A copy of the plugin with a `hooks/hooks.json` sits in `<scratch>/cfg/skills/resolve-issue/`. `CLAUDE_CONFIG_DIR=<scratch>/cfg claude plugin details resolve-issue` lists "Source: resolve-issue@skills-dir" and "Hooks (2) SessionStart, PreToolUse". A session started with that config folder ran the `SessionStart` hook of the copy, which logged `"hook_event_name":"SessionStart","source":"startup"`. The same session then stopped with "Not logged in · Please run /login", because a scratch config folder has no login (`claude auth status` says `"loggedIn": false`). So no tool call can run there, and the `PreToolUse` hook cannot be seen firing from the skills folder itself. The recommendation is to answer the question from these two checks, plus a `PreToolUse` test of the same `hooks.json` loaded with `--plugin-dir` in the real, logged-in config. Nothing under `~/.claude/skills/` changes. The other choice is that the user logs in once inside the scratch config folder, so that a full tool call runs there, and logs out at the end.
- For: the user
- Answer: yes. The spike answers the loading question from the scratch config folder and from a `--plugin-dir` test of the same `hooks.json` in the real config, with no second login and no change under `~/.claude/skills/`. The `SessionStart` hook of the scratch copy also logs `CLAUDE_PLUGIN_ROOT` and its working folder. (the user's answer, 2026-12-03)

## Review log

**Impact notes.** No code symbol changed. The branch changes only section 9 of the specification and this plan file. The specification changed only with its own units in the last 30 commits, so there is no usual companion. The dependents are epic #137 and tickets #145 to #148, which the document phase updates.

**Findings and fixes (four reviewers).**
- Correctness: open question 2 named two `agent_type` strings, but #146 also needs `resolve-issue:implementer-escalation` (fixed). The paragraph said the missing `agent_type` does not contradict section 7, which was wrong (fixed: it refines it, and #145 must decide what an absent value means). The queue counter came from one sub-agent with two calls, not from two sub-agents (fixed). US-3 AC2 uses the literal run-record path, which fails in a worktree (fixed: the paragraph names AC2).
- Security: no private data (the private-names check exits with 0). The wrapper must pass exit code 2 through and drop the stdout of the real hook (fixed). "cstack cannot know it" was too strong, because the trace check of US-4 can notice a silenced hook (fixed).
- Conventions: the long paragraph was split into one paragraph per question, and the version change from 2.1.335 to 2.1.336 is stated (fixed). Machine paths in this plan file were replaced.
- Simplicity: the repeats between open questions and the paragraph were cut by pointing to the open questions, and the example `agent_id`, the queue header text and the extra version numbers were removed. The History section of the plan stays, because the plan format requires it.

**Follow-ups, not done.** Three managed settings can skip the whole plugin without an error (`strictPluginOnlyCustomization`, a `strictKnownMarketplaces` list without the `skills-dir` source, and `blockedMarketplaces` with it). The start check of #147 may want to name them. An "ask" answer on a `SubagentHandback` call shows no prompt, according to the documentation. Neither was tested.

**Independent review (opus).** It made one commit (4807725): the timing sentence now says plainly that `cstack version` does not exist in cstack 0.3.2 either. The full suite passed (107 files, 1869 tests). Judgment calls for the pull request body: (1) the claims that a force-enabled plugin must be named `resolve-issue@skills-dir` and that Claude Code then shows no error are inferred from the documentation, not tested; (2) the rule that a wrapper passes exit code 2 through came from review and was not tested, only the wrapper that turns other failures into "ask" was; (3) the evidence files number the questions differently from the ticket, so the outcome comment must follow the ticket's numbering.

## Briefing

### What you should know about what was built

The spike answered the seven questions of the ticket, each with its command and its output, and it gave the two timings. Only section 9 of the specification and this plan file change, and nothing under `cstack/src/` or `cstack/skills/`. So the ticket does what it asked. Two sentences on GitHub claimed more than the spike tested, and they are now corrected.

**What you need to do**

- **Nothing is left to correct on GitHub.** The advisor found two sentences that claimed more than the spike tested: the bypass mode of a sub-agent in #146, and the name `resolve-issue@skills-dir` in #147. I corrected both in the bodies and in the comments of #146 and #147 before the pull request.

**What to watch**

- Nobody tested a sub-agent in bypass mode. That is the real setup of a session that Orca starts, where the executor pushes from a background sub-agent. #146 should test it before it relies on the prompt for the push.
- Every test session ran in one folder, so the hook always found the right git folder. With `--child-worktree`, the hook may start in another worktree, miss `current-run` and let everything through. #145 should check which folder the hook starts in.
- No hook ran from the real `~/.claude/skills/resolve-issue/`, only from a copy. The first real proof is the first run after #145, and the trace of #147 is what would catch a failure.

**What changed since the plan**

- The main session has no `agent_type`, so decision 4 would ask at every call of the main session, and #145 must decide what an absent value means.
- `onFailure: "block"` refuses and never asks. To ask, a wrapper must stop the inner command itself before the timeout of the hook.
- Claude Code started the "foreground" sub-agent in the background, so that comparison did not happen.
- `cstack version` does not exist in 0.3.2, so the timing measures the start of `cstack`. That start takes about 295 ms, and the file check takes about 31 ms.
- Claude Code updated itself from 2.1.335 to 2.1.336 during the work, so the tests of `onFailure` and of the settings ran on 2.1.336.

### Details

The ticket is met. I compared the outcome comment (https://github.com/gambitl/claude-code-stack/issues/139#issuecomment-7404143437) with the evidence files in `<scratch>/spike/evidence/` and the hook logs in `<scratch>/spike/logs/`. Each of the seven questions has a command and a screen or log excerpt, numbered as in the ticket. The timing table gives the median and the slowest run for the literal path check, the `git rev-parse` check and the start of `cstack`. Open questions 1, 2 and 3 of section 9 are rewritten with their answers, and the new paragraph covers the rest. `git diff --stat origin/main..HEAD` shows only the specification and this plan file. `git log --format='%ae %ce' origin/main..HEAD` shows only the no-reply address. I searched the outcome comment, the bodies of #137, #145, #146, #147 and #148, and the last comments of #145, #146 and #147 for the user name of this machine, `/Users/`, `-Users-`, `private/tmp` and `scratchpad`, and found nothing.

The first correction is in #146. Line 19 of its body ends with "An "ask" from the background executor does reach the user in auto mode, and in bypass mode." The last comment on #146 says "It also shows in bypass mode, where a "deny" still refuses the call", right after the sentence about the background executor. Both read as a test of a sub-agent in bypass mode, and the spike never ran one: the outcome comment, section 9 and the epic all say "A sub-agent in bypass mode was not tested." This matters because #146 asks the user before the executor's push, and Orca starts its sessions with `--dangerously-skip-permissions`. The suggested replacement for line 19 is: "An "ask" from the background executor does reach the user in auto mode. In bypass mode, an "ask" from the main session still shows the prompt, but the spike did not test a sub-agent in bypass mode." The comment can get a short follow-up comment with the same correction, because GitHub keeps the edit history anyway. If nobody fixes it, the implementer of #146 may skip that test and trust a result that does not exist.

The second correction is in #147. Line 28 of its body says "For `allowManagedHooksOnly`, the plugin must be force-enabled as `resolve-issue@skills-dir`." The review log of this plan lists that name, and the claim that Claude Code shows no error, as inferred from the documentation and not tested. The suggested replacement is: "For `allowManagedHooksOnly`, the documentation suggests that the plugin must be force-enabled as `resolve-issue@skills-dir`. The spike inferred this name and did not test it." If nobody fixes it, the start message of #147 may name a setting value that does not work.

The bypass case of sub-agents is the first thing to watch. The spike showed that an "ask" from a background sub-agent reaches the user in auto mode, and that an "ask" from the main session still prompts in bypass mode. It did not test the two together. A new question follows, labelled non-blocking, because #139 is complete and correct whatever the answer. For the maintainer, word for word: "Should #146 test an "ask" from the background `resolve-issue:executor` in a session started with `--dangerously-skip-permissions`, the way Orca starts sessions, before it relies on that prompt for the push?"

The folder where the hook starts is the second thing to watch. In every logged call, both the `cwd` of the hook input and the working folder of the hook process were `<scratch>/spike` (23 log lines). `currentRunPath()` in `cstack/src/run-state.ts` gives `<git dir>/cstack/current-run`, so the answer depends on the worktree. The build guide (`cstack/guides/resolve-issue/build.md`, step 2) adds `--child-worktree` when a batch holds more than one unit. If the hook process then starts in a folder whose git folder holds no `current-run`, the shell pre-check of #145 exits 0 and the hook lets every call through without a sign. A new question follows, labelled non-blocking for #139, and it belongs to the implementer of #145, word for word: "When an implementer runs in a child worktree, which folder does the PreToolUse hook start in, and does `git rev-parse --git-dir` from there find the `current-run` file of the run? Should the hook read `cwd` from its input instead of using its own working folder?"

The loading from the real skills folder is the third thing to watch. Question 4 was answered from a copy in a scratch config folder, where `claude plugin details` listed the hooks and the `SessionStart` hook ran, and from a `PreToolUse` call of the same `hooks.json` loaded with `--plugin-dir`. The user accepted that method (blocking question 1). Nothing proves yet that a `PreToolUse` hook fires from `~/.claude/skills/resolve-issue/` itself. The trace check of #147 is the guard for that, so #147 should not slip behind #145 by much.

The main session has no `agent_type` and no `agent_id`. This changes an earlier assumption: section 7 says that the input carries both fields, and decision 4 of the epic asks when the field is missing. I do not reopen decision 4. The body of #145 (item 6) already says "Decide here whether an absent value means the main session", so the question has an owner and no new question is needed.

`onFailure: "block"` refuses on a crash, a timeout and a missing program, and never asks. This matches AC8 of US-3, which already says that `onFailure: "block"` blocks what the command cannot catch. It does not match the standing rule that a broken hook asks the user. The wrapper test showed the way: a crash becomes "ask", and a timeout becomes "ask" only when the wrapper stops the inner command before the hook timeout (1 second inside 4 seconds). The rule that the wrapper passes exit code 2 through came from review and was not tested. These details are in the comment for #145, but item 2 of the body of #145 says only "Set `onFailure: "block"` and a timeout". The implementer of #145 must read the comment.

The other changes since the plan are recorded in "Executor notes". The foreground sub-agent was started in the background by Claude Code, so there is no foreground comparison. `cstack version` exits with 2 in 0.3.2, so the third timing is the start of `cstack`, which is what a `cstack hook pre-tool-use` call would also pay. Claude Code updated itself to 2.1.336 during the build, so a later version may change any of these behaviours without notice. The hand-off log and the review log cite commits bb8f008 and 4807725, which are not on the branch any more, because the branch was rebased onto `main` after #101 merged. The same changes are now 749f780 to 9d18d48 and 666b673.

The earlier questions were resolved as follows. Blocking question 1 was answered by the user and applied as written. The background executor and the implementer that it started were tested, and the foreground case could not be. `onFailure: "block"` was recorded for a crash, a timeout and a missing program, and the wrapper was tested. `disableAllHooks: true` silences a plugin hook and an allow rule does not, which #147 now names. The dashed project folder inside `transcript_path` was redacted, and my search found no private path. The bypass test used `--dangerously-skip-permissions`. The question about `-p` mode stays open and non-blocking, as listed under "Non-blocking questions".

I checked data model lock-in, scale beyond the timings, user-interface edge cases, recurring cost and reversibility, and found nothing that this ticket touches.

## Non-blocking questions

- The documentation says that an "ask" answer in a session started with `-p` is denied unless a tool approves it. Should a later ticket test `-p` too? The skill always runs in an interactive session, so this spike does not. For: the maintainer.
- Should #146 test an "ask" from the background `resolve-issue:executor` in a session started with `--dangerously-skip-permissions`, the way Orca starts sessions, before it relies on that prompt for the push? For: the maintainer.
- When an implementer runs in a child worktree, which folder does the PreToolUse hook start in, and does `git rev-parse --git-dir` from there find the `current-run` file of the run? Should the hook read `cwd` from its input instead of using its own working folder? For: the implementer of #145.

## Pull request

Title: docs: answer what Claude Code does with the hooks of a plugin

````markdown
## What this does

This pull request answers the questions of the spike #139 about hooks that ship inside the `resolve-issue` plugin. It changes only section 9 of `docs/projects/protect-the-verification-loop.md`, and it adds the plan file and the retrospective of the run. No file under `cstack/src/` or `cstack/skills/` changes.

Open questions 1, 2 and 3 of section 9 now have their answers. A new paragraph, "What the spike of US-6 found (#139)", gives the other answers, the settings that silence a hook, and the timings. The outcome comment on #139 holds the commands and outputs. I also updated the block "Open questions and decisions" of #137 and the bodies of #145, #146 and #147.

## What the spike found

- A hook that answers "ask" still shows its prompt in auto mode, from the main session and from a background sub-agent. In bypass mode, "ask" still prompts and "deny" still refuses, in the main session.
- `agent_type` is `resolve-issue:executor` or `resolve-issue:implementer`. It is absent in the main session.
- Claude Code loads `hooks/hooks.json` from the plugin folder, so `cstack skills install` needs no change.
- `onFailure: "block"` (Claude Code 2.1.295 or later) refuses the call on a crash, a timeout and a missing program. It never asks the user.
- `disableAllHooks: true` silences a plugin hook. An allow rule does not.
- A file check in the hook costs about 15 to 35 ms, and starting `cstack` costs about 295 ms.

## Judgment calls

- The claim that `allowManagedHooksOnly` needs the plugin force-enabled as `resolve-issue@skills-dir` comes from the documentation. It was not tested on this machine, because it is a managed setting.
- The rule that a shell wrapper must pass exit code 2 through came from review and was not tested.
- Claude Code updated from 2.1.335 to 2.1.336 during the run, so the tests of `onFailure` and of the settings ran on 2.1.336.
- The spike could not compare a foreground sub-agent, because Claude Code started it in the background anyway.
- The installed cstack has no `version` command, so the third timing is the start of `cstack`.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- The documentation says that an "ask" answer in a session started with `-p` is denied unless a tool approves it. Should a later ticket test `-p` too? The skill always runs in an interactive session, so this spike does not. For: the maintainer.
- Should #146 test an "ask" from the background `resolve-issue:executor` in a session started with `--dangerously-skip-permissions`, the way Orca starts sessions, before it relies on that prompt for the push? For: the maintainer.
- When an implementer runs in a child worktree, which folder does the PreToolUse hook start in, and does `git rev-parse --git-dir` from there find the `current-run` file of the run? Should the hook read `cwd` from its input instead of using its own working folder? For: the implementer of #145.

Plan file: `docs/plans/2026-12-03-139-test-what-claude-code-does-with-the-hooks-of-a-plugin.md`

Fixes #139
````

## Documentation

- Outcome comment on #139, with the seven answers, the commands, the outputs and the timings: https://github.com/gambitl/claude-code-stack/issues/139#issuecomment-7404143437
- Specification: section 9 of `docs/projects/protect-the-verification-loop.md` (open questions 1, 2 and 3, and the paragraph "What the spike of US-6 found (#139)"), written by the units on this branch.
- Epic #137: the block "Open questions and decisions" now holds the answers to open questions 1, 2 and 3. https://github.com/gambitl/claude-code-stack/issues/137
- Ticket bodies changed: #145 (spike line, `hooks.json` and `onFailure`, run-file check, role values, install step, cost), #146 (values of `agent_type`, dated line), #147 (settings that silence a hook, dated line). #148 did not change.
- Comments for the dependent tickets: #145 (https://github.com/gambitl/claude-code-stack/issues/145), #146 (https://github.com/gambitl/claude-code-stack/issues/146), #147 (https://github.com/gambitl/claude-code-stack/issues/147).
- No decision record: #146 writes ADR-PVL-B. No `WHY:` comment, because no code changed. The retrospective is written in the `retro` phase.

## Executor notes

- The implementer of unit 4 stopped on a network error (ENOTFOUND) after its first bypass test. The coordinator asked me to resume. I closed its open bypass tmux session (`spike-q4a`) and started a new implementer for unit 4, which reused the finished evidence.
- Claude Code changed from 2.1.335 to 2.1.336 during the run, so units 5 and 6 tested on 2.1.336.
- Unit 3 could not run a real foreground sub-agent, because 2.1.335 started it in the background anyway.
- The plan assumed `cstack version` exists. In 0.3.2 it only prints usage and exits with 2, so unit 7 timed cstack start-up instead.

## Hand-off log

- 2026-12-03, executor run 1: moved #139 to "in progress" with `cstack tracker move`. Branch `gambitl/plugin-hooks-spike` was already checked out. Units 1 to 7 were built one at a time by implementers (commits bb8f008, 9e6e860, fbdfd7d, adff798, a9a9568, e0f7561, 60870e9). Unit 4 was restarted after a network error. Build phase finished. The same run then did the review, the independent review, the update of the branch (rebased onto main), the documentation, the briefing and the draft of the pull request, and returned a done report.

<one entry per executor run, dated: what the run did and which report it returned. The user's answers go in "Decisions", not here.>

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan**

**Can the spike answer the loading question without touching `~/.claude/skills/`?** I already checked, in a throwaway config folder, that Claude Code loads `hooks/hooks.json` from a plugin placed in `skills/`. It lists both hooks, and the session start hook runs. I cannot see a tool call there, because that folder has no login. I recommend adding a test of the same `hooks.json` loaded with `--plugin-dir` in your real config, without asking you to log in a second time. I will also make the session start hook record `CLAUDE_PLUGIN_ROOT`, because the ticket that adds the hook (#145) needs that value.

**I will do this unless you say no**

- I test the plugin's agents the way the skill really starts them: the executor in the background, and an implementer started by the executor. A background sub-agent may not be able to show a permission prompt at all, and the executor's push is exactly that case. I also run one test in the foreground to compare.
- For `onFailure: "block"`, I record whether Claude Code refuses the call or asks you. The rule for #145 is that a broken hook asks you. If it only refuses, I test a shell wrapper that turns a crash into "ask".
- I test two settings that could silence the hook: `disableAllHooks: true` in a throwaway `--settings` file, and an allow rule such as your `Bash(cstack *)`. The start check of #147 depends on the first one.
- Before I post anything, I also replace the dashed form of the path inside `transcript_path` (`-Users-…`), which the `~` replacement misses. GitHub keeps the edit history of a comment, so the check must pass before the first post.
- The bypass test uses `--dangerously-skip-permissions`, the flag that Orca really uses.

**I checked it myself**

In a clean environment, your own `PreToolUse` and `PermissionRequest` hooks print `{}` or nothing, so they can neither answer the permission prompt nor hide it.

**Good to know**

- Claude Code reads hooks when a session starts, so each variant of `hooks.json` needs a new test session.
- I record `agent_type` character for character. If the value is `executor` without the `resolve-issue:` prefix, decision 4 would make every call of the executor ask you.

#### Details

The first point is blocking question 1 of the plan, about loading from the skills folder. It is blocking, and only the user can answer it. The draft evidence is that `CLAUDE_CONFIG_DIR=<scratch>/cfg claude plugin details resolve-issue` lists "Source: resolve-issue@skills-dir" and "Hooks (2) SessionStart, PreToolUse", and that a session in that config folder logged a `SessionStart` input before it stopped on "Not logged in". I did not re-run these checks, and I could not find the scratch logs from my side, so the executor should keep the raw outputs as evidence in the outcome comment. A `SessionStart` hook that runs proves that Claude Code reads and executes the plugin's `hooks.json` from a skills folder. The hook registry is the same for every event, so a `PreToolUse` test of the same file through `--plugin-dir` in the logged-in config closes the gap well enough. I rejected the second login in the scratch folder: it adds a second credential to the Keychain, and it adds little over the `SessionStart` proof. I also rejected an `ANTHROPIC_API_KEY` in the scratch folder, because it bills API usage and adds a credential. One addition is cheap and matters for #145: the scratch `SessionStart` hook should log `CLAUDE_PLUGIN_ROOT` and its own working folder, because `hooks.json` in #145 will point at its command through that variable, and nobody has checked that a skills-folder plugin gets it. This needs no login. If nobody answers, the plan's recommendation applies and nothing under `~/.claude/skills/` changes.

The second point is about agents that run in the background or inside another agent. It is blocking, and a test can answer it. In a real run, the main session starts the executor as a sub-agent, and the executor starts each implementer (`cstack/guides/resolve-issue/build.md`, line 33). The Agent tool of this harness starts sub-agents in the background by default. As far as I remember, the Claude Code documentation says that a background sub-agent cannot show a permission prompt and denies what was not approved before it started. I have not checked that on 2.1.335, so the spike must. The scope tests "a sub-agent of the plugin" without saying how it starts, so a foreground test from the main session could answer "yes, the prompt shows" while the real executor push in the background is denied in silence. That would make the "ask" for the executor's push in #146 wrong. The test set for questions 2 and 5 should therefore hold three cases: the executor started in the background from the main session, an implementer started by that executor, and one foreground sub-agent for comparison. Each case records `agent_type`, `agent_id`, and what the screen shows. If a sub-agent cannot start another sub-agent on this version, the spike says so, because then the implementers do not run where the skill believes they run. The task of each agent stays one shell command, as risk 2 of the plan says.

The third point is about what `onFailure: "block"` really does. It is blocking, and a test can answer it. Question 7 asks for the version and for the behaviour on a timeout and on a missing program. Point 2 of the CTO review of #145 says that a broken guard calls the user and never lets the action through, and the user's standing rule says the same: a crashing hook asks, it does not refuse. "block" may mean a refusal, which is safe but not what #145 promised. The spike should record, for a crash, a timeout (with a short `timeout` value in the hook entry, such as 1 second, and a `sleep 5`) and a missing program, whether the call is refused or shown as a prompt, and what message the model sees. If it only refuses, the spike tests one wrapper form, such as `<command> || printf '<ask JSON>'`, and reports whether a timeout of the wrapped command still reaches the wrapper. A wrapper cannot catch the timeout of the whole hook, so the answer for timeouts may stay "refuse". If nobody decides, #145 keeps `onFailure: "block"` and its body says that a failure refuses instead of asking.

The fourth point is about settings that could silence the hook. It is blocking, because the answer changes the bodies of the hook tickets, and a test can answer it. The documentation says `disableAllHooks: true` turns off the hooks of the user, project and local settings, and says nothing about plugin hooks. #147 makes the start check name "hooks turned off in the settings", so it needs to know whether this setting turns off a plugin hook. A throwaway `--settings` file answers it with one session, and no managed settings file is involved. The second case is an allow rule. The user's settings allow `Bash(cstack *)`. A test that runs a command covered by an allow rule, with a hook that answers "ask", shows whether the hook still prompts. If the allow rule wins, a rule in someone's settings could silence the executor's push guard of #146. This is cheap because the test sessions already load the user's settings.

The fifth point is about hiding the session path. It is non-blocking, because it changes how the run posts, not what it finds. The hook input carries `transcript_path`, which sits under `~/.claude/projects/` in a folder whose name is the project path with slashes turned into dashes. Replacing the home folder with `~` does not touch that folder name, which still holds the user name and the folder layout of this machine. The redaction step must replace that dashed prefix too, for example with `<project>`, and a search for the user name must find nothing before the private-names check runs. This matters more than usual because a GitHub issue comment is public at once, and its edit history keeps the first version even after a fix.

The sixth point is about the bypass flag. It is non-blocking, and a test answers it. Orca starts sessions with `--dangerously-skip-permissions`. `--permission-mode bypassPermissions` is probably the same mode, but the spike should run question 3 with the flag that Orca uses, so the answer matches the real setup. Risk 4 of the plan still applies: the command must be harmless.

I checked the user's own hooks myself. I read the `PreToolUse` and `PermissionRequest` entries of `~/.claude/settings.json` without changing it. The Orca entries print `{}` and exit when `ORCA_PANE_KEY` and `ORCA_AGENT_PANE` are empty, which a clean `env -i` environment guarantees. The second `PermissionRequest` entry runs only when another tool's variable is set, and prints nothing otherwise. So none of them answers a permission decision, and they cannot hide or answer the prompt that the spike watches. The `SubagentStart` entry adds the documentation rules to each sub-agent, which costs a few tokens and changes nothing for the hook.

Claude Code reads hooks when a session starts. Each variant of `hooks.json` or of a `--settings` file needs a new test session. Editing a file during a session and seeing nothing change proves nothing.

The exact value of `agent_type` matters. #146 assumes `resolve-issue:executor`, `resolve-issue:implementer` and `resolve-issue:implementer-escalation`. Decision 4 makes an unknown value ask. If the real value is the bare `name:` of the agent file, every executor call would ask, so the outcome comment must quote the raw value and the ticket bodies must follow it.

I keep the recommendations of draft questions 2 to 7 as written: the user's settings in a clean environment, the `tmux` screen capture as evidence, the installed agents read only with a scratch hook plugin under another name, three timed commands run 20 times each, in-place edits of the ticket bodies with one dated line, and no test of `-p` mode. The labels stay as drafted. The locked decisions of epic #137 and ADR-SIC-C (the copy of the skill folder is the only install path) are not reopened.

I checked data model lock-in, scale and performance beyond the timing that the scope already measures, user-interface edge cases, and recurring operational cost, and found nothing that this ticket touches.

### Open questions and answers

1. Blocking question 1. Recommended answer: answer the loading question from the scratch config folder and from a `--plugin-dir` test in the real config, and leave `~/.claude/skills/` alone. The user accepted it on 2026-12-03, with no second login.
8. Non-blocking, from the advisor: test the agents as the skill starts them, with the executor in the background and an implementer started by the executor, plus one foreground sub-agent to compare. Accepted by default on 2026-12-03.
9. Non-blocking, from the advisor: for `onFailure: "block"`, record whether a crash, a timeout and a missing program refuse the call or ask, and test a shell wrapper that turns a crash into "ask" if it only refuses. Accepted by default on 2026-12-03.
10. Non-blocking, from the advisor: test whether `disableAllHooks: true` in a scratch `--settings` file and an allow rule such as `Bash(cstack *)` silence a plugin hook. Accepted by default on 2026-12-03.
11. Non-blocking, from the advisor: hide the dashed project folder inside `transcript_path` as well as the home folder, before the first post. Accepted by default on 2026-12-03.
12. Non-blocking, from the advisor: run the bypass test with `--dangerously-skip-permissions`, the flag that Orca uses. Accepted by default on 2026-12-03.
2. Non-blocking: do the test sessions load the user's own settings? Recommended answer, written under "Decisions" as an assumption not asked: yes, because the spike must show what happens in the user's real setup, which sets auto mode in `~/.claude/settings.json`. Each test session starts with a clean environment, so that it does not load the Orca plugin of `CLAUDE_CODE_PLUGIN_DIRS` and its own hooks do not report to Orca.
3. Non-blocking: how does the spike watch a permission prompt? Recommended answer, written under "Decisions" as an assumption not asked: start `claude` in a detached `tmux` session, send the one-line prompt with `tmux send-keys`, and save the screen with `tmux capture-pane`. The saved screen is the evidence. The spike answers no prompt with "yes", except where a question needs it.
4. Non-blocking: which sub-agents does the spike start for the questions about sub-agents and `agent_type`? Recommended answer, written under "Decisions" as an assumption not asked: the installed `resolve-issue:executor` and `resolve-issue:implementer`, read only, with a task of one shell command. The test hook comes from a scratch plugin with another name, so that it does not clash with the installed plugin.
5. Non-blocking: how does the spike measure the two forms of the hook? Recommended answer, written under "Decisions" as an assumption not asked: measure three commands, 20 times each, and report the median and the slowest run. The first checks the literal path `.git/cstack/current-run`. The second asks git for the folder, because in a worktree the literal path does not exist. The third starts `cstack version` with the hook input on stdin, because `cstack hook pre-tool-use` does not exist in 0.3.2.
6. Non-blocking: how does the spike change the bodies of the V3 tickets? Recommended answer, written under "Decisions" as an assumption not asked: change in place the lines that an answer makes wrong, and add one dated line under "Where things are today" that points to the outcome comment of #139.
7. Non-blocking: the documentation says that "ask" in a session started with `-p` is denied unless a tool approves it. Should the spike test `-p` too? Recommended answer: no, open, not needed for this ticket. The skill always runs in an interactive session, and its helpers are sub-agents of that session.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
