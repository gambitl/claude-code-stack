# Plan: #284 — A2-9: Warn when cstack measure falls back to the folder of the call

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-16
Ticket: https://github.com/gambitl/claude-code-stack/issues/284
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/measure-fallback-warning
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-16T16:52:52+01:00
Ready for review at: 2026-12-16T17:07:34+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** When `cstack measure` cannot find the folder where a run worked, it should say so in one fixed sentence instead of measuring another folder in silence.

- **What the title means**: `cstack measure` counts the time and the tokens of one run. To find the sessions of the run, it looks for the worktree that holds the branch of the run. A worktree is a second working folder of the same git repository. When no worktree holds that branch any more, or when the folder of that worktree is gone, the command counts the sessions of the folder where you called it. Today it does this without telling you.
- **Why we are doing it**: The numbers of `cstack measure` feed the comparison of the epic. A silent switch to another folder can count the wrong sessions, and nobody would notice.
- **For the user**: You see at once that the numbers come from the folder of the call, so you can run the command from the right place or keep the numbers with that in mind.

**Goal.** `cstack measure` prints one fixed warning on standard error when it falls back to the folder of the call, and it changes neither its output nor its exit code.

### Where things are today (read first)

* **The choice of the folder**: #260 (pull request #283) moved `cstack measure` to the run state. In `cstack/src/commands/measure.ts`, the command reads `located.state.branch` and looks for the worktree entry whose branch matches. When it finds one, it uses `realpathSync(worked.path)` as the root of the sessions. When no entry matches, or when `realpathSync` throws because the folder is gone, the root stays `located.root`, the folder of the call. Neither case prints anything.
* **No branch recorded**: When the run state records no branch, the command also uses the folder of the call. That case is expected for an older run state, so it is not part of this ticket.
* **The existing warning**: The command already prints one fixed sentence on standard error about a leftover temporary patch, as ADR-ART-B says. `cstack/test/marker-warning.test.ts` checks that this sentence is printed once and changes neither the output nor the exit code. Follow the same pattern.
* **The tests**: `cstack/test/measure-worktrees.test.ts` has the case "keeps the folder of the call when no worktree is on the branch of the run state". It checks the counts and nothing on standard error.
* **The origin**: The maintainer asked for this warning during the run of #260, after the reviews of that run were done. They chose a follow-up ticket instead of a commit that nobody would review.

### Scope

1. When the run state records a branch, and no listed worktree holds that branch, print one fixed warning on standard error.
2. Print the same warning when a worktree holds the branch but its folder cannot be resolved because it is gone.
3. The warning is one fixed sentence. It names neither the branch, nor a path, nor the run. It says that the command counts the sessions of the folder of the call.
4. The output on standard output and the exit code do not change.
5. Update the README sentence about how `cstack measure` chooses its sessions, if it describes the fallback.

### Acceptance (TDD)

* `cstack/test/measure-worktrees.test.ts`: write first a case that fails today. A run state records a branch that no worktree holds. The command prints the fixed warning once on standard error, and its standard output and exit code match the case without the warning.
* The same file: a worktree holds the branch, but its folder was deleted. The command prints the same warning once.
* The same file: a run state with no branch prints no warning.
* Negative: the warning contains no path, no branch name and no run name. A test checks the exact sentence.
* `npm run typecheck` and `npm test` pass in `cstack/`.

**Size: S** · Blocked by: #260 · Feeds: none

### Decisions already taken upstream

The decisions block of epic #245, "Agents run the ticket" (https://github.com/gambitl/claude-code-stack/issues/245), copied word for word:

**Decisions taken on 2026-12-15.**

1. The page becomes the plan. A run no longer writes a file in `docs/plans/`, and the plans already there stay.
2. The run stops for the maintainer only for an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. It also stops for a blocked ticket. Section 11 of the specification defines each topic.
3. A shared structure is something that other tickets build on, such as a shared component, a boundary between modules, a public interface or a data schema. The run stops when a choice creates or changes one.
4. A strong security decision is about who may do what, secrets, one client's data seen by another, outside input that is run or stored, or a new outside dependency.
5. The CTO advisor decides the stops before the code. When it fails, the run stops and asks the maintainer.
6. `cstack` imposes five protections and nothing else. They are the CTO advisor before the code, the proof of the tests at the push, a review by an agent that did not write the code, the public text rules, and the check of the sourced facts.
7. A run goes through four phases guided by `cstack`. One builder organises the build, and one independent review is required.
8. Each ticket removes the plan code that it replaces. The way back is to install 0.7.0 again.
9. `main` may be half moved to the page between two merges of A2. No version is released before A3.
10. Before runs 9 and 10, the coordinator writes the list of the decisions of the comparison ticket that touch the four topics. The missed stops are counted against that list.
11. Benchmarks move to step 9 of the roadmap.
12. The maintainer decides after reading the results, with no rule written before. The agent recommended writing one rule before the runs.

**Decisions taken while cutting the tickets on 2026-12-15.**

1. A0 removes `cstack audit`, the end-to-end test of a whole run, and `cstack plan status` and `cstack plan section`, before anything is built.
2. No command reads both the plan and the page. Each ticket of A2 removes at once the plan code that it replaces.
3. Each visual of the page is a separate file. A chart or a diagram is an SVG file, and a sketch of a front-end page is a small HTML file. `cstack` builds the HTML file with its own small converter and no new runtime dependency. The browser blocks every script through images, sandboxed frames and a Content Security Policy.
4. A run takes the name of its ticket key, and the option `--plan` becomes `--run`.
5. The builder records a "no new behaviour" line in the run state, and the independent reviewer checks its reason.
6. ADR-ART-C and ADR-ART-D are written in A1 instead of A2.

The ADRs that the epic names:

- ADR-ART-A, "The page replaces the plan file": [`docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md`](../decisions/ADR-ART-A-the-page-replaces-the-plan-file.md), written by #253.
- ADR-ART-B, "What the run state holds": [`docs/decisions/ADR-ART-B-what-the-run-state-holds.md`](../decisions/ADR-ART-B-what-the-run-state-holds.md), written by #252 and extended by #254. #260 brought back the warning of `cstack measure` about a leftover temporary patch.
- ADR-ART-C, "When a run stops for the maintainer": [`docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`](../decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md), written by #251.
- ADR-ART-D, "The shape of a run": [`docs/decisions/ADR-ART-D-the-shape-of-a-run.md`](../decisions/ADR-ART-D-the-shape-of-a-run.md), written by #251.
- ADR-ART-E, "Results of step 3", which #266 writes in A3.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. The same file: a run state with no branch prints no warning.
2. Negative: the warning contains no path, no branch name and no run name. A test checks the exact sentence.

## Dependencies

clear

## Code mapping

**Entry point.** All the change sits in `measure()` in `cstack/src/commands/measure.ts`. After it lists the worktrees with `worktreeFolders()`, the command sets `root` to `located.root`, which is the folder of the call. It reads `located.state.branch`. When the branch is set, it looks for the entry of `entries` whose `branch` matches. When it finds one, it sets `root` to `realpathSync(worked.path)`, inside a `try` whose `catch` keeps the folder of the call. So the command falls back in two places today. The first is when no entry matches the branch. The second is when `realpathSync` throws. Neither place prints anything. A run state with no branch, or with an empty branch, never looks for an entry.

**How git lists a gone worktree.** A probe in a temporary repository showed that `git worktree list --porcelain` still lists a worktree whose folder was deleted. Its block keeps the `branch refs/heads/<name>` line and adds a `prunable gitdir file points to non-existent location` line. `parseWorktreeList()` in `cstack/src/measure/moments.ts` reads the path and the branch and ignores the `prunable` line. So the entry still matches the branch, and `realpathSync` throws on its path. That is the second fallback.

**The pattern to follow.** The command already prints one fixed warning on standard error, about a leftover temporary patch. It writes the sentence inline with `io.stderr(...)`, with the prefix `cstack measure: Warning: `, and goes on. The warning comes before the counts, and it changes neither the output nor the exit code. `cstack/test/marker-warning.test.ts` checks it by running the command twice, once without and once with the marker. It then checks that the standard error of the second run is the sentence followed by the standard error of the first run. It also checks that standard output and the exit code are the same.

**The tests to extend.** `cstack/test/measure-worktrees.test.ts` has a `setup(branch?)` helper. It builds a repository on `main` with three other worktrees, on the branches `child`, `other` and `sibling`, in a second temporary folder. It writes a run state named `12` whose `branch` is the argument, and it copies fixture sessions into a fake home folder. Its local `measure(repo, home)` returns the output and the exit code. The case "keeps the folder of the call when no worktree is on the branch of the run state" calls `setup("no-such-branch")` and checks only `main sessions: 2`. The first case calls `setup()` with no branch and expects an empty standard error. The case "prints no path, and counts the executor session once" checks that no path of the test leaves through either output. No other test file gives a branch to `cstack measure`, so the warning cannot change another test. `cstack/test/measure.test.ts` writes no `branch` in its run states.

**The README.** The section "Measure a run" of `README.md` describes the fallback in the paragraph that starts with "Only the sessions of one worktree count." Its second and third sentences say that the command counts the sessions of the worktree on the branch, and otherwise those of the folder of the call. A later paragraph describes the marker warning. Scope item 5 asks to update the sentence about the fallback. The README is a shared file with #259, which changes only the sentence about `cstack publish`.

**History and risks.** `cstack/src/commands/measure.ts` changed in ten recent commits, the last two from #260. It usually changes with `cstack/test/measure.test.ts`, `cstack/src/measure/moments.ts` and `cstack/test/measure-worktrees.test.ts`. The fallback code is a few lines and has a single caller, so the risk is low. One edge needs care. The worktree on the branch can be the worktree of the call itself, for example when the run state records `main` and the call comes from the main folder. That is not a fallback, and it must print no warning.

**Governing decisions.** The `WHY:` comment at the top of `cstack/src/commands/measure.ts` names ADR-ART-B. ADR-ART-B and the pull request #283 say that the command prints no run name, no path and no text of a stop. The judgment call of #283 records that the fallback gave no warning, and the maintainer then chose this ticket. The decisions of this ticket are in the brief of the run, under `## Decisions`.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The command keeps the folder of the call as the root of the sessions, unless it finds the worktree on the branch of the run. Source: `cstack/src/commands/measure.ts`, line 101: "  let root = located.root;"
- A run state with no branch, or with an empty branch, never looks for a worktree, so it never falls back in the sense of this ticket. Source: `cstack/src/commands/measure.ts`, line 103: "  const worked = branch === undefined || branch === "" ? undefined : entries.find((entry) => entry.branch === branch);"
- When the folder of the worktree on the branch cannot be resolved, the command keeps the folder of the call and prints nothing. Source: `cstack/src/commands/measure.ts`, line 108: "      // The worktree is gone, so the folder of the call stays."
- The existing warning of the command is one fixed sentence on standard error, with the prefix `cstack measure: Warning: `. Source: `cstack/src/commands/measure.ts`, line 89: "      "cstack measure: Warning: a temporary patch of this run did not finish, and its files may not be back. Run cstack marker fix with the same --run to put them back.\n","
- The command prints all its counts on standard output in one call, after it has chosen the root of the sessions. Source: `cstack/src/commands/measure.ts`, line 125: "  io.stdout(`${lines.join("\n")}\n`);"
- `parseWorktreeList()` keeps the branch of a worktree whose folder is gone, because it reads the `branch` line of each block and ignores the `prunable` line. Source: `cstack/src/measure/moments.ts`, line 19: "      else if (line.startsWith("branch ")) entry.branch = line.slice("branch ".length).replace(/^refs\/heads\//, "");"
- The existing test of the fallback checks the counts and nothing on standard error. Source: `cstack/test/measure-worktrees.test.ts`, line 116: "  it("keeps the folder of the call when no worktree is on the branch of the run state", async () => {"

## Decisions

- The decisions of this ticket are already made, in its body. The maintainer chose this warning on 2026-12-16, during the run of #260. When the run state records a branch and `cstack measure` falls back to the folder of the call, the command prints one fixed sentence on standard error. This happens when no worktree holds the branch, and when the folder of that worktree is gone. The sentence names no path, no branch and no run. The output on standard output and the exit code do not change. A run state with no branch prints no warning. Do not ask about these points again. (2026-12-16, from the brief of the run)
- The user leads like a CTO, without micromanagement. A ticket that reaches its pull request with no question is the normal case. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. Nothing in this ticket touches these four topics, so a question round with no question is expected. (2026-12-16, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-16, from the brief of the run)
- This ticket adds cases that fail on the old code, so `## Implementation units` has no `No new behaviour:` line. The first is a case in `cstack/test/measure-worktrees.test.ts`. Its run state records a branch that no worktree holds, and the command must print the fixed warning once. `cstack publish` 0.7.0 proves the ticket with it at the push. (2026-12-16, from the brief of the run)
- `cstack publish` runs the old version of each changed or deleted test file on the new code. A failure there is information for the pull request, and it never blocks the push. The pull request says what `cstack publish` really printed, never a forecast, and explains each kind of failure in one sentence. (2026-12-16, from the brief of the run)
- When `cstack publish` exits with an error, follow the publish guide, and send the problem to the coordinator before you do anything else. Never fix `cstack` in this branch to get past it, and never publish with the build of this branch. (2026-12-16, from the brief of the run)
- Ticket #284 belongs to epic #245, "Agents run the ticket", in milestone A2, "The new resolve-issue". The specification is `docs/projects/agents-run-the-ticket.md`. Read the epic, user stories US-11 and US-12, and every comment on #284 before you plan. The ticket has no comment yet. Read pull request #283 of #260 too, because it built the code that this ticket changes. (2026-12-16, from the brief of the run)
- #252, #275, #253, #254, #255, #256, #257 and #260 have merged. #252 added `locateRun()` in `cstack/src/run-locate.ts`, `runName()` in `cstack/src/run-state.ts`, and the option `--run <name>` on every command. #275 split the tests of `cstack publish` into six files. #253 added `cstack page save` and `readPage()`. #254 added the stops, the verdicts, the answers, the branches and the record `noNewBehaviour` to the run state. #255 added `cstack page html`. #256 gave the CTO advisor its two moments. #257 added the builder prompt. #260 moved `cstack measure` to the run state. (2026-12-16, from the brief of the run)
- The line numbers of the ticket have moved since it was written, because these merges changed many of the files that it names. Find each place by its content, never by its line number. (2026-12-16, from the brief of the run)
- Four tickets run at the same time, each in its own worktree: #258, #259, #261 and #284. #258 rewrites a prompt, #261 rewrites the settled decisions, and #259 changes `cstack publish` and the sentence about it in `README.md`. In `README.md`, change only the section "Measure a run". In a shared file, change only what this ticket needs, and never reorder or reformat what is already there. (2026-12-16, from the brief of the run)
- When another of these tickets merges first, `cstack publish` brings this branch up to date with `main`. When the update meets a conflict in a shared file, keep both sides, because each side is the work of one ticket. Then run `npm run typecheck` in `cstack/` before the tests. If a conflict touches more than such additions, stop and tell the coordinator. (2026-12-16, from the brief of the run)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. Never change `.cstack/settings.json` in this branch. (2026-12-16, from the brief of the run)
- A commit that changes code, prompts or tests uses its layer label as scope, such as `feat(cli): ...`, and a fix after a review keeps that scope. Commit the README apart from the code. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-16, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give to talk to the coordinator. (2026-12-16, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer writes its code and tests in the order it likes, runs the tests of its unit, and commits with plain git, with the trailer `Cstack-Unit: <n>`. (2026-12-16, from the brief of the run)
- Since #252 merged, `main` uses `--run <name>` in place of `--plan <file>`, and its run state is `cstack-run/2`. The installed `cstack` 0.7.0 still takes `--plan`, still writes `cstack-run/1`, and still has `cstack audit`, `cstack plan status` and `cstack plan section`. Follow the installed guides as they are, with `--plan`, including the steps that run these commands. This branch does not change the tool that runs it. Never install a build of `main` while this run is open. (2026-12-16, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-16, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-16, from the brief of the run)
- The retrospective lists each refusal or question of the hook, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` 0.7.0 did. The retrospective is written before the push, so each refusal of `cstack publish` goes in the `worker_done` message instead. (2026-12-16, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-16, from the brief of the run)
- Never use `git commit -a` for a fix. Run one action per shell call when an action changes files or commits. (2026-12-16, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-16, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-16, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable. (2026-12-16, from the brief of the run)
- Never delete a folder with a path that a command substitution builds. Write the literal path instead. (2026-12-16, from the brief of the run)
- Never name the folder of the run records, `<git dir>/cstack`, in a shell command, not even to read it or to wait on it. Use the `cstack` commands that the guides give. (2026-12-16, from the brief of the run)
- Write test code that quotes a path inside the `.git` folder of a temporary test repository with the Edit or Write tool, never with a shell heredoc, because the hook takes such a path for the run records. (2026-12-16, from the brief of the run)
- Never use `git stash` to see a test fail on the old code. Run the new test before you change the code instead. (2026-12-16, from the brief of the run)
- Before a helper reports, it waits until each background task that it started has finished, such as a test run. The same holds for the executor before its report. (2026-12-16, from the brief of the run)
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts`. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-16, from the brief of the run)
- If the run stops on a usage limit, resume the same executor with its context when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-16, from the brief of the run)
- A unit that changes an option also changes every mention of it in the guides, the prompts and the README, in the same commit. `cstack/test/manifest.test.ts` refuses a mention whose option the command does not have. (2026-12-16, from the brief of the run)
- The machine is busy with four runs. If a case passes its five-second timeout of vitest during a full run, run its file alone before you look for a bug. Never count such a timeout as a failure of the code before that. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- `cstack tracker move` once exited with 1 although it printed "Moved" and the label was set. If it happens again, check the label on GitHub and go on. Keep its full standard error output for the retrospective, with the tag `[cli]`. (2026-12-16, from the brief of the run)
- If GitHub refuses the pull request because its body is over 65,536 characters, stop and tell the coordinator. Never shorten the section of the checks by hand. (2026-12-16, from the brief of the run)
- `cstack publish` may list test cases whose titles a loop builds as new cases that prove nothing. This is a known bug of `cstack`. Mention it in the pull request if it happens, and go on. (2026-12-16, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says, and never answer a question yourself. Questions after the build that can wait are not a stop. Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-16, from the brief of the run)
- When the run needs to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of the preamble of Orca. (2026-12-16, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-16, from the brief of the run)
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-16, from the brief of the run)
- Never merge the pull request, because the user merges it. Never push a tag that starts with `v`. Never edit anything under the top-level `skills/` folder, which is frozen. (2026-12-16, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-16, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-16, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-16, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-16, from the brief of the run)
- This branch changes the source of the `cstack` that the user and the other runs use. Never run `npm install -g`, `npm link` or `cstack skills install`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-16, from the brief of the run)
- The repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, the plan file and the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-16, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, and `python3 -B scripts/private_names.py check <that file>` exits with 0. Never print the private list. (2026-12-16, from the brief of the run)
- If the `cstack` check on GitHub is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. After two reruns that get no machine, stop waiting and tell the coordinator with `orca orchestration ask`. (2026-12-16, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-16, from the brief of the run)
- Report with `worker_done` once the run ends, whatever the ending. Say the outcome in one sentence, give the path of the retrospective file, and say what the user still has to do. Stay available after `worker_done`, because the coordinator may ask to update the branch after another pull request merges. (2026-12-16, from the brief of the run)

- The warning is this exact line on standard error, with its final newline: `cstack measure: Warning: the worktree on the branch of this run cannot be found, so the command counts the sessions of the folder where you called it.` It covers both fallbacks with the same words. It holds no path, no branch name and no run name. (2026-12-16, an assumption not asked)
- The command prints the warning at most once per call, right after it has chosen the root of the sessions. So it comes after the marker warning, when there is one, and before the sentences that end the command, such as the one for missing minutes. (2026-12-16, an assumption not asked)
- The command prints the warning only when the run state records a non-empty branch and the root stays the folder of the call. That happens when no listed worktree is on the branch, and when resolving the folder of that worktree throws, whatever the error. An empty branch counts as no branch and prints no warning, as the code treats it today. (2026-12-16, an assumption not asked)
- When the worktree on the branch is the worktree of the call itself, the command does not fall back, so it prints no warning. A test covers this case, with a run state that records `main` and a call from the main folder of the test repository. (2026-12-16, an assumption not asked)
- The tests go in `cstack/test/measure-worktrees.test.ts`. Each case that expects the warning compares its run with the run of the same repository with no branch in the run state. Its standard error is the exact sentence followed by the standard error of that run, and its standard output and exit code are the same. The case with a deleted worktree deletes the folder of the worktree on the branch `child` with plain `rmSync`, and leaves git's record of it in place. (2026-12-16, an assumption not asked)
- The README change stays inside the section "Measure a run". It adds two sentences after the sentence "Otherwise it counts the sessions of the folder where you call it." in the paragraph that starts with "Only the sessions of one worktree count.". The first says that the command warns on standard error when the run state holds a branch but no worktree is on it, or the folder of that worktree is gone. The second says that the warning is one fixed sentence that holds no path, and that the command goes on. (2026-12-16, an assumption not asked)
- The command decides to warn from the two places where it falls back. It sets a flag when a non-empty branch finds no listed worktree, and in the `catch` around `realpathSync`. It never compares the chosen folder with the folder of the call. (2026-12-16, the user, through the coordinator)
- The two negative criteria stay as the ticket writes them, and the tests check them as they are. (2026-12-16, the user, through the coordinator)
- The change adds no new export, no new option and no new exit code, and it leaves `cstack/src/manifest.ts` as it is. The cost stays one pass over the listed worktrees, as today. (2026-12-16, an assumption not asked)

## Architecture

The change is small and the approach is locked: `measure()` sets a flag in the two places where it falls back to the folder of the call, and prints the fixed warning once when the flag is set. No new decision since the question round.

## Implementation units

<!-- Phase plan writes the units here. Until then this section holds no unit. Every unit has the heading "### Unit <n>: <name>", numbered 1, 2, 3 with no gap. The heading carries no status, because the status comes from git. The lines of a unit come in this order:
- Minimum code: what the unit builds, and what its tests check
- Refactor:
- Commit message: on one line only
- Depends on: unit numbers separated by ", ", or the word none
- Design specification: optional, for user-interface units only
- Blocked: <reason>, optional, written by the executor
- Worktree: <path, with ~/ in place of the home folder>, optional, written by older versions of cstack when a unit ran in a child worktree, never by a person
Free notes come after these lines.
A unit declares no files and no tests. Its implementer writes the code and the tests in the order it wants, and it may change files that the unit does not name.
Each unit commit carries the trailer "Cstack-Unit: <n>" in the final paragraph of its message, together with any other trailer such as Co-Authored-By. git does not read a trailer outside the final paragraph. A commit with two Cstack-Unit lines counts for both units. -->

### Unit 1: Warn once when cstack measure falls back to the folder of the call

- Minimum code: in `measure()` in `cstack/src/commands/measure.ts`, set a flag in the two places where the command keeps the folder of the call although the run state records a non-empty branch. The first place is when no listed worktree is on that branch. The second place is the `catch` around `realpathSync(worked.path)`. When the flag is set, print this exact line once on standard error, right after the choice of the root and before the counts: `cstack measure: Warning: the worktree on the branch of this run cannot be found, so the command counts the sessions of the folder where you called it.` followed by a newline. Never compare the chosen folder with the folder of the call. The output on standard output and the exit code do not change. The tests go in `cstack/test/measure-worktrees.test.ts`. Write first the case that fails on the old code: `setup("no-such-branch")` prints the exact warning once, and its standard error is that line followed by the standard error of the same call on `setup()`, while its standard output and exit code equal those of `setup()`. A second case deletes the folder of the worktree on the branch `child` with plain `rmSync`, after `setup("child")`, and checks the same three things. A third case checks that a run state with no branch prints no warning, and that a run state with an empty branch prints none either. A fourth case checks that `setup("main")`, whose branch is held by the worktree of the call, prints no warning and counts the same sessions. A negative case checks that the warning holds no path of the test (the repository, the home folder, the worktree on `child`, the system temporary folder), no branch name (`no-such-branch`, `child`) and not the run name `12`.
- Refactor: none
- Commit message: feat(cli): warn once when cstack measure falls back to the folder of the call
- Depends on: none

Run `cstack/test/measure-worktrees.test.ts`, `cstack/test/measure.test.ts` and `cstack/test/marker-warning.test.ts` before the commit, and `npm run typecheck` in `cstack/`. Write the test code with the Edit or Write tool, never with a shell heredoc.

### Unit 2: Describe the fallback warning in the README

- Minimum code: in `README.md`, inside the section "Measure a run" only, add two sentences right after the sentence "Otherwise it counts the sessions of the folder where you call it." of the paragraph that starts with "Only the sessions of one worktree count.". The two sentences are: "When the run state holds a branch but no worktree is on it, or the folder of that worktree is gone, the command warns on standard error. The warning is one fixed sentence that holds no path, and the command goes on." Change nothing else in the README, and never reorder or reformat it.
- Refactor: none
- Commit message: docs: describe the fallback warning of cstack measure in the README
- Depends on: 1

Run `npm test` in `cstack/` before the commit, because some tests read the README.

## Documentation duties

- The README section "Measure a run": applies, written to `README.md` by unit 2.
- The closing comment on this ticket: applies, written to issue #284 in the document phase.
- A new decision record: does not apply, because the ticket and the brief of the run already hold the decisions, and ADR-ART-B does not describe the fallback.
- The specification page `docs/projects/agents-run-the-ticket.md`: does not apply, because its user stories do not describe the fallback.
- Comments on dependent tickets: does not apply, because the ticket feeds no other ticket.
- Release notes: does not apply, because no version is released before A3.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

none

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes. The only changed symbol is the body of `measure()` in `cstack/src/commands/measure.ts`. It has one caller, the command table, and no export changed. Its tests are `measure-worktrees.test.ts`, `measure.test.ts` and `marker-warning.test.ts`, and all pass. The README section "Measure a run" is the only prose that describes the fallback. ADR-ART-B is not in conflict, because the warning names no path, branch or run.

Review. Four reviewers found nothing at confidence 80 or above. Correctness and security each tied both negative criteria to code and to a test that fails without it. The correctness reviewer proved it by mutating a scratch copy. Conventions only noted that the new `io.stderr` line is long, and no rule forbids that. Simplicity found nothing to cut. No fix commit was needed.

Independent review: none. The reviewer changed nothing and raised no judgment call that needs the pull request. It noted two harmless points: the first new test checks "printed once" twice, and the new `io.stderr` line is long.

## Briefing

### What you should know about what was built

`cstack measure` now prints one fixed sentence on standard error when it counts the sessions of the folder of the call instead of the worktree on the branch of the run. It covers both cases: no worktree holds the branch, or the folder of that worktree is gone. Standard output and the exit code do not change, so the build does what the ticket asked. Five new tests cover each criterion, and four reviewers plus the independent review found nothing to fix.

**What you need to do.** Before you merge, check in the pull request that the push proof shows the new test failing on the old code. Nobody saw it fail during the build, because the first implementer wrote the code before running the test. The proof at the push is the only place where it is shown.

**What to watch.**

- If you measure a run after its worktree was removed, for example after the merge, the command will warn every time. Its numbers then come from the folder of the call, often the main folder, so they are wrong for the comparison of the epic. Measure each run while its worktree still exists.
- A worktree in the middle of a rebase that stopped on a conflict has no branch in the list of git. I checked it: `git worktree list` shows it as "detached". So a measure taken at that moment warns too. The warning is right, because the command really counts the wrong folder, and before this ticket it did so in silence.

#### Details

The build matches the plan. In `cstack/src/commands/measure.ts`, line 103 defines `hasBranch`, line 105 sets `fellBack` when a non-empty branch finds no listed worktree, and line 111 sets it in the `catch` around `realpathSync(worked.path)`. Lines 114 to 116 print the fixed sentence once, before the counts and after the marker warning. The command never compares the chosen folder with the folder of the call, as the user decided through the coordinator on 2026-12-16. So a call from the worktree of the run itself stays silent by construction, and the test "prints no warning when the worktree on the branch is the worktree of the call" covers it with a run state that records `main`. The README gains the two planned sentences in the paragraph "Only the sessions of one worktree count." and nothing else changes there.

Both questions of the first round are resolved. The question about where the warning is raised was answered "at the two places of the fallback", and the code does exactly that. The question about the two negative criteria was answered "they are fine". The test "holds no path, branch name or run name in the warning" checks that the sentence contains none of the test paths, neither branch name and not the run name `12`. The test "prints no warning when the run state has no branch or an empty branch" checks the other negative criterion, for both a missing and an empty branch.

The proof that the new cases fail on the old code is still missing from the build. The executor notes say the first implementer did not run its new cases before it changed the code. The plan already relies on `cstack publish` 0.7.0 to show that proof at the push, by running the old code against the new test file. The first new case, "warns once when no worktree is on the branch of the run state", must fail there, because the old code prints nothing on standard error. If the pull request shows that case passing on the old code, the proof is broken and the merge should wait. This needs no question, only a look at the pull request.

A measure taken after a worktree was removed now warns. `parseWorktreeList()` in `cstack/src/measure/moments.ts`, line 19, keeps the branch of a worktree whose folder is gone, so that case reaches the `catch`. After `git worktree prune` or `git worktree remove`, the entry disappears and the case reaches the first fallback instead. Either way the command warns and counts the folder of the call. For the comparison of the epic, this means a run measured after its worktree was cleaned up gives numbers from the wrong folder. The warning makes that visible, which is the purpose of the ticket. The default if nobody acts is that someone sees the warning and has to measure again from a restored worktree, which may not be possible.

A worktree in a stopped rebase is listed as detached. I created a worktree on a branch in a temporary repository, made a rebase stop on a conflict, and ran `git worktree list --porcelain` with git 2.55.0. The block of that worktree held a `detached` line and no `branch` line. So `entries.find()` at line 104 finds no entry, and the command warns and counts the folder of the call. That behaviour predates this ticket, and the ticket only makes it visible. No change is needed.

The facts of the plan point to lines of `cstack/src/commands/measure.ts` as they were before the change. Lines 103, 108 and 125 now hold other text, because the change inserted lines above them. The installed `cstack` checks the facts only when the plan phase closes (`commands/next.js`, line 155, of the installed build), and no test reads the facts of a committed plan, so nothing breaks. A later reader of the plan should find those places by their quoted text.

No new question came up after the build. I checked security, data model lock-in, scale, failure modes and rollback, operations and cost, reversibility and hidden coupling, and found nothing to raise there. No code reads the standard error of `cstack measure`, and no skill or guide mentions the command.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): warn once when cstack measure falls back to the folder of the call

````markdown
## What this changes

`cstack measure` now prints one fixed warning on standard error when it counts the sessions of the folder where you called it, instead of the worktree of the run. Before this change, it did that in silence.

The command falls back in two cases. In the first, the run state records a branch, but no listed worktree is on that branch. In the second, a worktree is on the branch, but its folder was deleted. Git still lists such a worktree, so the command used to keep the folder of the call without saying so.

The warning is this sentence, printed once before the counts: "cstack measure: Warning: the worktree on the branch of this run cannot be found, so the command counts the sessions of the folder where you called it."

## Decisions

- The sentence is the same in both cases. It holds no path, no branch name and no run name, as ADR-ART-B asks.
- The command sets a flag in the two places where it falls back. It never compares the chosen folder with the folder of the call, so the worktree of the call itself, such as `main` called from the main folder, prints no warning.
- A run state with no branch, or with an empty branch, prints no warning. That case is expected for an older run state.
- Standard output and the exit code do not change. There is no new export, option or exit code.

## Files

- `cstack/src/commands/measure.ts` holds the change.
- `cstack/test/measure-worktrees.test.ts` has five new cases. They cover both fallbacks, the exact sentence, the cases with no warning, and the absence of paths and names.
- `README.md`, section "Measure a run", has two new sentences about the warning.

## Review

Four reviewers and the independent reviewer found nothing to fix, and no judgment call needs your attention. The plan file is `docs/plans/2026-12-16-284-warn-when-cstack-measure-falls-back-to-the-folder-of-the-call.md`.

One thing to know: once the worktree of a run is deleted, for example after its merge, measuring that run warns each time. The numbers then come from the folder of the call. Measure a run while its worktree still exists.

Fixes #284
````

## Documentation

- `README.md`, section "Measure a run": two sentences about the warning, written by unit 2.
- Issue #284 on GitHub: one closing comment, saved as a waiting comment that `cstack publish` posts once the checks are green. It carries the pull request link.
- No dependent ticket, no decision record and no change to the specification page, as "Documentation duties" says.

## Executor notes

- The first implementer did not run its new cases on the old code before it changed the code, so no one saw them fail first. The plan names that proof for `cstack publish`.
- The first implementer reported that `cstack plan status` printed nothing useful for it because `dist/cli.js` was missing. It worked from the plan file directly. The installed `cstack` printed the status correctly for me.

## Hand-off log

- 2026-12-16: The executor moved #284 to "in progress" with `cstack tracker move`. It built units 1 and 2 with two implementers, and four reviewers and the independent reviewer found nothing to fix. It rebased the branch onto `main`, where `npm run typecheck` and `npm test` passed. It saved the closing comment on the ticket as a waiting comment. The run goes on to the pull request and the publish phase.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

I have no question for you. The decisions of the ticket cover everything, and nothing here touches the architecture, a shared structure, the complexity or security.

**I will do this unless you say no.** The command will decide to warn from the two places where it falls back, and not by comparing the chosen folder with the folder of the call. So a call from the worktree of the run itself can never print the warning by mistake. Accepted: the user picked the recommended option, through the coordinator, on 2026-12-16.

**I checked it myself.** The wording check of the repository has no rule for the README or for the source of the command, so the drafted sentences pass it.

#### Details

No point needs the maintainer. The first line of `## Decisions` fixes when the warning prints, what it never names, and that standard output and the exit code stay the same. The assumptions that follow it fix the exact sentence, its place on standard error, the empty branch, the worktree of the call, and the README sentences. I do not reopen any of them. ADR-ART-B and pull request #283 also fix that the command prints no run name and no path, and the drafted sentence respects that.

The command should know from its own code that it fell back. The fallback happens in two places of `measure()` in `cstack/src/commands/measure.ts`. Line 101 sets `root` to `located.root`. Line 106 replaces it with `realpathSync(worked.path)` inside a `try`, and the `catch` keeps the folder of the call. The plan should raise the warning from these two places: when a non-empty branch finds no entry, and when the `catch` runs. Comparing `root` with `located.root` afterwards would also work today, because `repositoryRoot()` already returns a resolved path (`cstack/src/run-locate.ts`, line 39). It would still couple the warning to the way two different calls spell a path. A flag set in the two places follows the decision at line 190 of the plan word for word, and it keeps the case of the worktree of the call silent by construction. If nobody decides, an implementer may pick the comparison, which works but is more fragile. This point is non-blocking, and the work stays correct either way.

I ran the wording check of the repository on the drafted sentences. I wrote the drafted warning and the two drafted README sentences into files outside the worktree. I then ran `node cstack/scripts/check-wording.ts` from the repository root, with the places `cstack/src/commands/measure.ts` and `README.md`. Both runs printed "No wording check applies" and exited with 0. So the four wording checks of the test suite do not read these files, and the sentences cannot break them. `skill-size.test.ts` and `e2e/chain.ts` are not concerned, because the ticket changes no skill and no guide.

Nothing else depends on what the command prints on standard error. No other code reads the standard error of `cstack measure`. The only callers are `cstack/src/cli.ts`, line 59, and the tests. No skill, guide or agent prompt under `cstack/skills/` or `cstack/guides/` mentions the command. ADR-ART-B does not describe the fallback, so it needs no update. In a fallback, the warning will often come with the existing sentence about zero main sessions at the end of the command (`cstack/src/commands/measure.ts`, line 135). That is expected, and the two sentences say different things.

I found nothing to raise in security and authorization, data model lock-in, scale and performance, failure modes and rollback, user-facing edge cases beyond the decided ones, operations and cost, and reversibility.

### Open questions and answers

No question survived the filter. The ticket and the brief of the run fix the behaviour: when the warning prints, what it never names, and that the output and the exit code do not change. The points that were left had an obvious default, so they are under `## Decisions` as assumptions not asked. These points are the exact words of the sentence, its place among the other lines of standard error, the empty branch, the worktree of the call on the branch, and the place of the README sentence.

I checked one point before I wrote these defaults, because it decides what git gives to the command. A worktree whose folder was deleted is still listed by `git worktree list --porcelain`, with its branch and a `prunable` line. I created a worktree in a temporary repository, deleted its folder, and listed the worktrees. So the second fallback really happens through the `catch` around `realpathSync`, and a test can reach it by deleting the folder.

The round went to the user through the coordinator on 2026-12-16, with two questions. Both are non-blocking. The first asked whether the command raises the warning from the two places where it falls back, rather than by comparing folders. The recommended answer was yes, and the user picked "Oui, aux deux endroits du repli (recommandé)". The second asked whether the two negative criteria are fine. The recommended answer was yes, and the user picked "Ils me conviennent (recommandé)".

### Architecture options

No real choice remained, so no blueprint was drawn. No new decision since the question round.
