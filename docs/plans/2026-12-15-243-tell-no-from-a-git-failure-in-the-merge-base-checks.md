# Plan: #243 — A0-5: Tell "no" from a git failure in the merge-base checks of cstack publish

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-15
Ticket: https://github.com/gambitl/claude-code-stack/issues/243
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/merge-base-git-failure
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-15T15:37:41+01:00
Ready for review at: 2026-12-15T16:05:47+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** when git fails while `cstack publish` asks it whether one commit contains another, cstack takes the failure for a "no". It then gives a wrong reason, or starts a merge for nothing. It should say that git failed.

- **What the title means**: `git merge-base --is-ancestor A B` asks git whether commit A is already in the history of commit B. Git answers with its exit code. Code 0 means yes, and code 1 means no. Any other code means that git could not answer, for example because a commit is missing or the repository is damaged.
- **Why we are doing it**: cstack only checks whether the command succeeded. So "git could not answer" looks exactly like "no". Before the push, the agent then reads that the remote branch has commits it lacks, and it looks for commits that do not exist. During the update of the branch, cstack starts a merge or a rebase that nobody needs.
- **For the user**: when git fails here, the run stops with exit code 5 and the real error of git. The agent then runs `cstack publish` once more instead of following a false lead.

**Goal.** In the two `git merge-base --is-ancestor` calls of `cstack publish`, tell "no" (exit code 1) from "git failed" (any other code). Exit with code 5 when git failed.

### Where things are today (read first)

* **Before the push**: `cstack/src/publish/branch.ts` → `pushBranch()` (~line 32 on `main` before #237) runs `git merge-base --is-ancestor --end-of-options <remote> HEAD`. When the command does not succeed, cstack throws `PublishFailure` with code 1. Its message says: "The branch … on origin has a commit that your local branch does not have."
* **During the update of the branch**: `cstack/src/publish/branch.ts` → `updateBranch()` (~line 54 on `main` before #237) runs `git merge-base --is-ancestor --end-of-options <target> HEAD`. When the command succeeds, there is nothing to do. In every other case, cstack runs a merge or a rebase.
* **The exit code is already there**: `cstack/src/publish/program.ts` → `runProgram()` returns `code`, the exit code of the program. It is `undefined` when a signal stopped the program.
* **What git promises**: the git documentation of `--is-ancestor` says that git exits "with status 0 if true, or with status 1 if not. Errors are signaled by a non-zero status that is not 1."
* **What #237 brings**: pull request #240 changes the same two functions. It adds `readHead()` to `branch.ts`. Its tests in `cstack/test/publish.test.ts` add a fake `git` that fails on one command only, in the block "cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch". Reuse that fake `git` here.
* **How it was found**: this case came up in the question round of #237. The maintainer kept it out of that ticket. Nobody has seen it happen yet: it comes from reading the code.

### Scope

1. In `pushBranch()`, treat exit code 1 of `git merge-base --is-ancestor` as "no", and keep today's refusal with code 1 for it.
2. In `pushBranch()`, treat any other failure as a failure of git. Throw `PublishFailure` with code 5 and the error output of git, and push nothing.
3. In `updateBranch()`, treat exit code 1 as "no", and keep today's merge or rebase for it.
4. In `updateBranch()`, treat any other failure as a failure of git. Throw `PublishFailure` with code 5 and the error output of git, and leave the branch as it was.
5. Check whether code 5 of `cstack publish` in `cstack/src/manifest.ts` and the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md` already cover this cause. Add it only when they do not.

### Acceptance (TDD)

* `cstack/test/publish.test.ts`: a fake `git` that exits with 128 on `merge-base` before the push makes `cstack publish` exit with 5, show the error of git and push nothing. Write this case first and watch it fail.
* The same file: a fake `git` that exits with 128 on `merge-base` during the update of the branch makes `cstack publish` exit with 5 and leaves the branch on the same commit.
* The cases that exist today keep passing. A real "no" before the push still exits with 1, and a real "no" during the update still runs the merge or the rebase.
* `npm test` and `npm run typecheck` are green in `cstack/`.

**Size: S** · Blocked by: #237 · Feeds: #259.

### Decisions already taken upstream

The parent project is epic #245, "Agents run the ticket" (https://github.com/gambitl/claude-code-stack/issues/245). Its specification is `docs/projects/agents-run-the-ticket.md`. This ticket belongs to its milestone A0, "Clear the ground". This is the decisions block of the epic, copied as it is.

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

**Open questions.** Section 9 of the specification lists them with a default each: where the page lives, the model of the builder, the size of the page, runs in progress during the upgrade, and front-end work without a design.

**ADRs to create.**

- ADR-ART-A, "The page replaces the plan file", in A1 (#253). It replaces ADR-PTP-B.
- ADR-ART-B, "What the run state holds", in A1 (#252). It amends ADR-SIC-B.
- ADR-ART-C, "When a run stops for the maintainer", in A1 (#251).
- ADR-ART-D, "The shape of a run", in A1 (#251).
- ADR-ART-E, "Results of step 3", in A3 (#266).

The epic names these existing ADRs:

- [ADR-MFR-A: Results of the baseline measure](../decisions/ADR-MFR-A-results-of-the-baseline-measure.md)
- [ADR-PTP-B: Plan format version 4](../decisions/ADR-PTP-B-plan-format-version-4.md)
- [ADR-SIC-B: Where the run state lives and how its formats are versioned](../decisions/ADR-SIC-B-run-state.md)

The milestones section of the epic says this about the ticket: "It also holds #242 and #243, two fixes of `cstack publish` that came from epic #221. They can run at the same time as that chain, and they must merge before #262 and #259, which change the same places."

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. `cstack/test/publish.test.ts`: a fake `git` that exits with 128 on `merge-base` before the push makes `cstack publish` exit with 5, show the error of git and push nothing. Write this case first and watch it fail.
2. The same file: a fake `git` that exits with 128 on `merge-base` during the update of the branch makes `cstack publish` exit with 5 and leaves the branch on the same commit.

## Dependencies

clear

## Code mapping

**Entry points.** Both checks live in `cstack/src/publish/branch.ts`. `pushBranch()` runs `git merge-base --is-ancestor --end-of-options <remote> HEAD` on line 45, after it fetched the remote branch. It treats every result that is not a success as "no", and it throws `PublishFailure` with code 1. `updateBranch()` runs the same command against `refs/remotes/origin/<target>` on line 67. It returns `false` on a success, and every other result goes on to the rebase or the merge. Both call `runProgram()` through a local `git` helper. `runProgram()` in `cstack/src/publish/program.ts` already returns `code`, which is `undefined` when a signal stopped the program or the program was missing.

**Callers.** `cstack/src/commands/publish.ts` is the only caller. It calls `updateBranch()` on line 241, and only when the branch is not on `origin` yet. It calls `pushBranch()` on line 329, after every check. A `PublishFailure` there becomes the exit code of the command.

**Pattern to follow.** #237 already gave both functions the same shape for a failed read of `HEAD`. The message says what git could not do, then says that nothing was pushed, then adds the error output of git on a new line. The error output goes through `redact()` from `cstack/src/publish/remote.ts`, which removes the credentials of a URL. Other failures of git in the same file, such as the fetch on lines 44 and 66, use code 5 too.

**Tests.** `cstack/test/publish.test.ts` holds every case. The block "cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch" starts on line 2325. It is the last block of the file. Its helper `install()` puts a fake `git` first on the `PATH` of the run. The fake runs a shell snippet first, then calls the real `git`. The new cases can reuse it with a snippet that exits with 128 on `merge-base --is-ancestor`. That block also shows how to make a branch on `origin` that is behind `HEAD`, and how to move `main` so that the update runs. The existing cases that must keep passing are "never forces a push when the remote branch has a commit that the local branch lacks" (line 407), the rebase and merge cases of the update block (lines 488 and 501), and the last case of the block on line 2412. That last case checks a real "no" before the push.

**Code 5 in the manifest and the guide.** The text of code 5 of `cstack publish` in `cstack/src/manifest.ts` (line 175) starts with "A tool that cstack ran failed." Its examples name "a push" and "a git command that reads `HEAD` or updates the branch". The section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md` (line 51) uses the same words. A test on line 2320 of `cstack/test/publish.test.ts` checks that sentence of the manifest word for word. So a change of that sentence makes the old version of that test fail on the new code, and it touches the two places that #242 and #249 also change.

**History.** `branch.ts` changed four times, last in #237 (commit `eae8b774`). It changes together with `cstack/src/commands/publish.ts` and `cstack/test/publish.test.ts`. No `WHY:` or `DECISION:` comment governs the two checks. No ADR names `--is-ancestor`.

**Risk outside the scope.** `commitOnBranch()` in `cstack/src/plan/commits.ts` runs the same command on lines 55 and 64, and it also reads any failure as "no". `cstack publish` calls it on line 286 of `cstack/src/commands/publish.ts`, through the check of gone commits. The ticket names only the two checks of `branch.ts`, so this ticket leaves `commitOnBranch()` as it is.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- Before the push, `pushBranch()` reads every result of `git merge-base --is-ancestor` that is not a success as "no". Source: `cstack/src/publish/branch.ts`, line 45: "if (!git(["merge-base", "--is-ancestor", "--end-of-options", remote, "HEAD"]).ok) {"
- Today that "no" gives a refusal with code 1 and a message about a commit that the local branch lacks. Source: `cstack/src/publish/branch.ts`, line 47: "on origin has a commit that your local branch does not have. cstack never forces a push, so nothing was pushed."
- During the update, `updateBranch()` returns at once on a success, and any other result goes on to the rebase or the merge. Source: `cstack/src/publish/branch.ts`, line 67: "if (git(["merge-base", "--is-ancestor", "--end-of-options", ref, "HEAD"]).ok) return false;"
- `runProgram()` already gives the exit code of the program, and gives `undefined` when no exit code exists, for example after a signal. Source: `cstack/src/publish/program.ts`, line 26: "code: r.status ?? undefined,"
- #237 gave both functions a pattern for a failure of git: a message that says what git could not do and that nothing was pushed, then the error output of git, with code 5. Source: `cstack/src/publish/branch.ts`, line 35: "`git could not read HEAD before the push, so nothing was pushed. Check the repository, then run cstack publish again.\n${read.error}`,"
- The error output of git goes through `redact()`, which removes the credentials of a URL. Source: `cstack/src/publish/remote.ts`, line 30: "export const redact = (text: string): string => text.replace(/(:\/\/)[^\s/]*@/g, "$1");"
- `cstack publish` calls `updateBranch()` only when the branch is not on `origin` yet. Source: `cstack/src/commands/publish.ts`, line 241: "remoteBranchHead(branch, options) === undefined && updateBranch("
- `cstack publish` calls `pushBranch()` after all its checks. Source: `cstack/src/commands/publish.ts`, line 329: "const pushed = pushBranch(plan.header.Branch, options);"
- Code 5 of `cstack publish` in the manifest starts with a general sentence, then names a push and a git command that updates the branch among its examples. Source: `cstack/src/manifest.ts`, line 175: "A tool that cstack ran failed. It can be a push, a forge call, a git command that reads `HEAD` or updates the branch"
- The section "Exit codes 4 and 5" of the publish guide uses the same words. Source: `cstack/guides/resolve-issue/publish.md`, line 51: "Exit code `5` means that a tool that `cstack publish` ran failed. It can be a push, a forge call, a git command that reads `HEAD` or updates the branch"
- A test checks that sentence of the manifest word for word. Source: `cstack/test/publish.test.ts`, line 2320: "expect(entry.exitCodes[5]).toContain("It can be a push, a forge call, a git command that reads `HEAD` or updates the branch"
- The block of tests that #237 added for the push and the update is the last block of the test file. Source: `cstack/test/publish.test.ts`, line 2325: "describe("cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch", () => {"
- That block has a helper that puts a fake `git` first on the `PATH` and runs a shell snippet before the real `git`. Source: `cstack/test/publish.test.ts`, line 2333: "const install = (env: PublishEnv, script: string) => {"
- `commitOnBranch()` runs the same command and also reads any failure as "no", but the ticket does not name it. Source: `cstack/src/plan/commits.ts`, line 55: "const inHead = git(repoDir, ["merge-base", "--is-ancestor", "--end-of-options", hash, "HEAD"]);"

## Decisions

- Exit code 1 of `git merge-base --is-ancestor` means "no". Any other failure of that command is a failure of git, and `cstack publish` exits with code 5. This holds for both checks, in `pushBranch()` and in `updateBranch()`. The user moved #243 into milestone A0 of epic #245 on 2026-12-15 with this behaviour, so do not ask about it again. (2026-12-15, from the brief of the run)
- Leave the text of code 5 of `cstack publish` in `cstack/src/manifest.ts` and the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md` as they are. They already cover this cause: both start with "a tool that `cstack publish` ran failed", and their examples name "a push" and "a git command that reads `HEAD` or updates the branch". (2026-12-15, the user, through the coordinator)
- Write the two new failure messages in the pattern of #237. Each says what git could not check and that nothing was pushed. The message of the update also says that the branch did not change. Each ends with the advice to check the repository and run `cstack publish` again, then gives the error output of git on a new line, through `redact()`. (2026-12-15, the user, through the coordinator)
- A result of `git merge-base --is-ancestor` with no exit code, such as after a signal or with a missing `git`, is a failure of git with code 5. Only exit code 1 means "no", so the code tests `code === 1` and never `!ok`. (2026-12-15, from the brief of the run)
- Keep the refusal with code 1 and its message for a real "no" before the push. Keep the rebase or the merge for a real "no" during the update. (2026-12-15, from the ticket)
- Put the two new test cases at the end of the block "cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch" in `cstack/test/publish.test.ts`, before its closing line. Reuse its helper `install()` with a snippet that exits with 128 on `merge-base --is-ancestor` only. Do not reorder the cases that exist. (2026-12-15, from the ticket and the brief of the run)
- Leave `commitOnBranch()` in `cstack/src/plan/commits.ts` as it is, even though it reads a failure of the same command as "no". The ticket names only the two checks of `cstack/src/publish/branch.ts`. #259 removes the check of gone commits, which is its only use in `cstack publish`, so no follow-up ticket is needed. (2026-12-15, the user, through the coordinator)
- The user leads like a CTO, without micromanagement. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. A ticket that reaches its pull request with no question is the normal case. This ticket changes how two git checks read an exit code, so none of these topics should come up unless the run finds something that the ticket did not foresee. (2026-12-15, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-15, from the brief of the run)
- This ticket adds new behaviour, so `## Implementation units` holds no `No new behaviour:` line. Its new cases, where a fake `git` exits with 128 on `merge-base`, fail on the old code. So `cstack publish` proves the ticket with them at the push. (2026-12-15, from the brief of the run)
- `cstack publish` runs the old version of each changed or deleted test file on the new code. A failure there is information for the pull request, and it never blocks the push. The pull request writes what `cstack publish` really printed, never a forecast, and it explains each failure in one sentence. (2026-12-15, from the brief of the run)
- Four tickets of epic #245 run at the same time, each in its own worktree. #249 removes `cstack audit`. #242 gives a time limit to `git apply` in `cstack publish`. #243 is this ticket. #251 writes the decision records ADR-ART-C and ADR-ART-D. #250 starts after #249. (2026-12-15, from the brief of the run)
- #242 also changes `cstack/test/publish.test.ts`. Add the new cases of this ticket next to the cases of `pushBranch()` and `updateBranch()`, and do not reorder the cases that exist. (2026-12-15, from the brief of the run)
- #242 changes the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md`, and #249 removes the block of mandatory steps at the top of every guide, `publish.md` included. In `publish.md`, change only the section "Exit codes 4 and 5", and only if it does not already cover this cause. (2026-12-15, from the brief of the run)
- #249 changes `cstack/src/manifest.ts`. In that file, change only the text of code 5 of `cstack publish`, and only if it does not already cover this cause. (2026-12-15, from the brief of the run)
- Keep the change in each shared file small, so that the second branch to merge updates without trouble. (2026-12-15, from the brief of the run)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. (2026-12-15, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-15, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-15, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer commits with plain git, and its commit carries the trailer `Cstack-Unit: <n>`. (2026-12-15, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-15, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-15, from the brief of the run)
- The retrospective lists each refusal or question of the hook and each refusal of `cstack publish`, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` 0.7.0 did. (2026-12-15, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-15, from the brief of the run)
- Never change `.cstack/settings.json` in this branch. (2026-12-15, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says, and never answer a question yourself. Questions after the build that can wait are not a stop. Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-15, from the brief of the run)
- When the run needs to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of the preamble of Orca. (2026-12-15, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-15, from the brief of the run)
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-15, from the brief of the run)
- Never merge the pull request, because the user merges it. Never push a tag that starts with `v`. (2026-12-15, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-15, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-15, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-15, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-15, from the brief of the run)
- This branch changes the source of the `cstack` that the user and the other runs use. Never run `npm install -g`, `npm link` or `cstack skills install`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-15, from the brief of the run)
- The repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, the plan file and the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-15, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, and `python3 -B scripts/private_names.py check <that file>` exits with 0. Never print the private list. (2026-12-15, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. (2026-12-15, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-15, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-15, from the brief of the run)
- Never use `git commit -a` for a fix. Run one action per shell call when an action changes files or commits. (2026-12-15, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-15, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-15, from the brief of the run)
- In the run of #248, `cstack tracker move` exited with 1 although it printed "Moved" and the label was set. If it happens again, check the label on GitHub and go on. Keep the full standard error output of the command, and copy it into the retrospective with the tag `[cli]`. (2026-12-15, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. (2026-12-15, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-15, from the brief of the run)
- Never name the folder of the run records, `<git dir>/cstack`, in a shell command, not even to read it or to wait on it. The hook refuses such a command. Use the `cstack` commands that the guides give. (2026-12-15, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-15, from the brief of the run)
- Before a helper reports, it waits until each background task that it started has finished, such as a test run. The same holds for the executor before its report. The prompt of each helper that runs tests says so. (2026-12-15, from the brief of the run)
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts`. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-15, from the brief of the run)
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-15, from the brief of the run)
- Four runs share this machine, so their test runs often go at the same time. A case can then pass the five-second timeout of vitest with no bug. When one test file fails during a full run, run it alone before you look for a bug. (2026-12-15, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts` on the new sentence, because the script does not cover them. (2026-12-15, from the brief of the run)

## Architecture

The change is small and the approach is locked. Both checks in `cstack/src/publish/branch.ts` read the exit code of `git merge-base --is-ancestor` instead of its success alone. Code 0 means yes, code 1 means no, and any other result throws `PublishFailure` with code 5. No new decision since the question round. The change touches no endpoint, no database query and no outside input, so there is no security surface, skip.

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

### Unit 1: Tell "no" from a git failure in the two merge-base checks of cstack publish
- Minimum code: in `cstack/src/publish/branch.ts`, make both checks read the exit code of `git merge-base --is-ancestor --end-of-options <commit> HEAD`. You may add one small private helper in that file that runs the command and gives yes, no, or the error output of git through `redact(r.stderr).trim()`. Only `code === 0` means yes, and only `code === 1` means no. Any other result, an undefined code included, is a failure of git. In `pushBranch()`, a "no" keeps today's refusal with code 1 and its message, word for word. A failure of git throws `PublishFailure` with code 5 and this message, word for word: `git could not check whether the branch ${branch} on origin is part of your local branch, so nothing was pushed. Check the repository, then run cstack publish again.\n${error}`. In `updateBranch()`, a "no" keeps today's rebase or merge. A failure of git throws `PublishFailure` with code 5 before any rebase or merge, with this message, word for word: `git could not check whether ${target} is part of your branch before the update, so nothing was pushed and the branch did not change. Check the repository, then run cstack publish again.\n${error}`. Keep the signatures of `pushBranch()` and `updateBranch()`. Its tests are two new cases in `cstack/test/publish.test.ts`, at the end of the block "cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch", before its closing line. Both reuse the helper `install()` of that block with this snippet: `if [ "$1" = merge-base ] && [ "$2" = --is-ancestor ]; then echo "fatal: the fake git cannot run merge-base" >&2; exit 128; fi`. The first case puts the branch on `origin` at `HEAD~1`, as the first case of the block does, then runs `cstack publish --grace 0`. It checks that the exit code is 5, that the error output holds `cstack publish: git could not check whether the branch gambitl/units on origin is part of your local branch, so nothing was pushed.` and `fatal: the fake git cannot run merge-base`, that it does not hold `has a commit that your local branch does not have`, that the number of pushes did not change, and that no pull request was created. The second case leaves the branch off `origin`, moves `main` on `origin` as the second case of the block does, and saves `HEAD`. It checks that the exit code is 5, that the error output holds `cstack publish: git could not check whether main is part of your branch before the update, so nothing was pushed and the branch did not change.` and `fatal: the fake git cannot run merge-base`, that `HEAD` is still the saved commit, and that nothing was pushed to the branch. Write the first case first and watch it fail on the code of `main`. Before the commit, run `cstack/test/publish.test.ts` alone, then `cd cstack && npm run typecheck && npm test`, with a shell timeout above two minutes. The existing cases must keep passing, in particular "never forces a push when the remote branch has a commit that the local branch lacks", the rebase and merge cases of the update block, and the last case of the block above, which checks a real "no" before the push.
- Refactor: none
- Commit message: fix(cli): tell a real no from a git failure in the merge-base checks of cstack publish
- Depends on: none

Do not change `cstack/src/manifest.ts`, `cstack/guides/resolve-issue/publish.md`, `cstack/src/plan/commits.ts` or any case that exists in `cstack/test/publish.test.ts`. Do not reorder the cases. If `cstack/node_modules` is missing, run `npm ci` in `cstack/` once before the tests. When a single test file fails on a busy machine, run it alone before you look for a bug. Wait until every test run that you started has finished before you report.

## Documentation duties

- Manifest: does not apply. The user chose on 2026-12-15 to keep the text of code 5 of `cstack publish` in `cstack/src/manifest.ts`, because it already covers a failure of git in the push or the update of the branch.
- Guide: does not apply. The user chose on 2026-12-15 to keep the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md`, for the same reason.
- README: does not apply. `README.md` says nothing about a failure of git in these two checks, and its sentence "`cstack publish` never forces a push." stays true.
- Decision record: does not apply. The meaning of the exit codes follows the documentation of git and the common codes of `cstack/src/manifest.ts`, and this ticket decides nothing new.
- Specification page: does not apply. No user story of `docs/projects/agents-run-the-ticket.md` describes these two checks.
- Ticket comment: applies, written to #243 in the document phase. It says that both checks now read only exit code 1 as "no", and that any other failure exits with code 5 and pushes nothing.
- Dependent tickets: applies, written to #259 in the document phase. The comment says that the two checks of `cstack/src/publish/branch.ts` now tell "no" from a failure of git. It also says that `commitOnBranch()` keeps the same flaw, and that the check of gone commits that #259 removes is its only use in `cstack publish`.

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

Impact notes. The changed symbols are `pushBranch()` and `updateBranch()` in `cstack/src/publish/branch.ts`, plus the new private helper `isAncestor()`. Their only caller is `cstack/src/commands/publish.ts`, and `cstack/test/publish.test.ts` tests them. The files that usually change with `branch.ts` are `publish.test.ts`, `commands/publish.ts` and `forge.ts`. None of them needs a change. `commitOnBranch()` in `cstack/src/plan/commits.ts` keeps the same flaw on purpose, as the Decisions say. The manifest and the publish guide stay as they are, as the Decisions say. No `WHY:` or `DECISION:` comment governs the two checks.

Reviewers. The four reviewers found no issue at confidence 80 or above. The correctness reviewer put the `main` version of `branch.ts` into a scratch copy. Both new cases then failed, with "expected 1 to be 5" before the push and "expected 0 to be 5" during the update, so each negative criterion has code and a test that fails without it. The security reviewer confirmed that the error output goes through `redact()`, that `--end-of-options` stays, and that an undefined exit code fails closed. The conventions reviewer found nothing. The simplicity reviewer suggested, with low confidence, to let `isAncestor()` throw the failure itself and save about six lines. Declined: the current shape is clear and matches `readHead()`. Two low-confidence notes say that a failure with no error output leaves a blank last line in the message. That is the same as in `readHead()`, so it stays.

Independent review: none. The reviewer changed nothing and found no bug, no missing criterion and no broken convention. It raised two judgment calls for the pull request body, and both follow recorded Decisions. First, the new messages tell the agent to run `cstack publish` again, but the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md` tells it to submit a failed report on code 5, and the guide stays unchanged. Second, `commitOnBranch()` keeps the same flaw, and #259 removes its only use.

Tests. The implementer ran `publish.test.ts` alone (162 passed), then `npm run typecheck` and the full `npm test` (2236 passed). No fix commit was needed.

## Briefing

### What you should know about what was built

The two checks of `cstack publish` that ask git whether one commit contains another now read the exit code. Only code 1 means "no". Any other result, including no exit code at all, stops the command with code 5 and the error of git. Nothing is pushed, and the branch does not move. This is what the ticket asked for. The two new tests fail on the old code and pass on the new one, and the full suite is green (2236 tests).

**What to watch.**

- The new messages tell the agent to run `cstack publish` again. The publish guide, which you chose to keep as it is, tells it to submit a failed report for any code 5. The agent follows the guide, so in practice it stops cleanly instead of retrying. The false lead is gone, but the automatic retry that the ticket describes does not happen. The fix of the "cannot read HEAD" case (#237) behaves the same way.
- `commitOnBranch()` keeps the same flaw until the ticket that moves `cstack publish` to the page (#259) removes the check of gone commits. Until then, a failure of git at that spot still gives a false refusal.
- The ticket that adds a time limit to `git apply` (#242) also adds tests near the end of `publish.test.ts`. Whichever of the two merges second will likely get a small conflict there. Keep both sets of cases.

#### Details

Commit `8f6a7fb7` adds a private helper `isAncestor()` in `cstack/src/publish/branch.ts`. It returns `true` only for `code === 0`, `false` only for `code === 1`, and otherwise the error output of git through `redact(r.stderr).trim()`. `pushBranch()` and `updateBranch()` call it after their fetch. In both, a failure of git throws `PublishFailure` with code 5 and the exact message the plan fixed. A real "no" keeps the refusal with code 1 before the push and the rebase or merge during the update. Both signatures are unchanged. `runProgram()` gives `code: undefined` after a signal or with a missing `git` (`cstack/src/publish/program.ts` line 26), so these cases fail closed with code 5. The two new cases in `cstack/test/publish.test.ts` sit at the end of the block on line 2325. They reuse its helper `install()` with a snippet that exits with 128 only on `merge-base --is-ancestor`. The correctness reviewer ran them against the `main` version of `branch.ts`, and both failed ("expected 1 to be 5" and "expected 0 to be 5"). So each negative criterion has a test that fails without the change.

The retry advice of the new messages does not match the guide. The section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md` (line 45 on this branch) says "Submit a failed report that names the problem" for any code 5. It names a separate retry only for "git could not read `HEAD` after the push". The two new messages say "Check the repository, then run cstack publish again", as `readHead()` does before the push. The decision to keep the guide was recorded on 2026-12-15 in `## Decisions`, and the independent reviewer raised the same point. The acceptance criteria do not require a retry, so the ticket is met. The plain-language part of the ticket says the agent "runs `cstack publish` once more", and that outcome does not happen. I do not reopen the decision. If the maintainer later wants the retry, a sentence in that guide section is the place, after #242 merges, because #242 changes the same section. By default, the agent submits a failed report and the user sees the real error of git.

`commitOnBranch()` is unchanged in `cstack/src/plan/commits.ts` lines 55 and 64, as recorded in `## Decisions`. #259 removes its only use in `cstack publish`. By default, the flaw lives until #259 merges.

The merge order with #242 matters a little. `git diff` between the branch point and `origin/main` shows no change to `cstack/src/publish/` or `cstack/test/publish.test.ts` on `main` yet. #249 has merged (`fac08402`), and it did not touch those files. #242 is still open and changes `cstack/test/publish.test.ts` and the publish guide. This branch appends two cases before the closing line of the last block of the test file, so a textual conflict there is likely and easy to resolve. `## Decisions` already asks for a type check after any conflict resolution.

The four questions of the question round are all resolved as recommended and recorded in `## Decisions`. The manifest and the guide are unchanged. The messages follow the #237 pattern. A missing exit code gives code 5. `commitOnBranch()` stays out of scope with no follow-up. The force-push edge case from the question round still holds: a branch force-pushed between `ls-remote` and the fetch now gives code 5 instead of code 1, and a second run gives the right answer.

The build raised no new question, and nothing needs a person.

I checked security, the data model, scale, operations and cost, reversibility and hidden coupling, and found nothing new in them. The change stays inside one file, adds no dependency, and one revert commit undoes it.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: fix(cli): tell a real no from a git failure in the merge-base checks of cstack publish

````markdown
## What this changes

`cstack publish` asks git twice whether one commit is already in the history of another, with `git merge-base --is-ancestor`. Git answers with its exit code. Code 1 means no. Any other non-zero code means that git could not answer.

Before this change, cstack read every failure as "no". Before the push, that gave a wrong refusal about a commit the local branch lacks. During the update of the branch, it started a merge or a rebase for nothing.

Now only exit code 1 means "no". Any other result, even one with no exit code, stops `cstack publish` with exit code 5. The error output of git is shown, nothing is pushed, and the branch does not change. A real "no" behaves as before: the push is refused with code 1, and the update still runs the merge or the rebase.

## Files touched

- `cstack/src/publish/branch.ts` has a new private helper, `isAncestor()`, which both checks use. Its error output goes through `redact()`.
- `cstack/test/publish.test.ts` has two new cases at the end of the block for failed git reads. They use a fake `git` that exits with 128 on this command. A reviewer checked that both fail on the old code.

## Decisions and judgment calls

- The text of code 5 in `cstack/src/manifest.ts` and the publish guide stay as they are. They already cover a failed git command in the push or the update.
- The new messages tell the agent to run `cstack publish` again. The publish guide tells it to submit a failed report on code 5. So in practice the agent stops cleanly. The case where git cannot read `HEAD` already behaves like this.
- `commitOnBranch()` in `cstack/src/plan/commits.ts` has the same flaw. The ticket names only the two checks of `branch.ts`. Its only use in `cstack publish` is the check of gone commits, which #259 removes.
- #242 also adds tests at the end of `publish.test.ts`. The second pull request to merge may need a small update there. Keep both sets of tests.

## Tests

`npm run typecheck` and the full `npm test` in `cstack/` pass, also after the rebase onto `main`. The plan file is `docs/plans/2026-12-15-243-tell-no-from-a-git-failure-in-the-merge-base-checks.md`.

Fixes #243
````

## Documentation

- Ticket comment on #243, posted with cstack tracker comment: https://github.com/gambitl/claude-code-stack/issues/243
- Comment on the dependent ticket #259, posted with cstack tracker comment: https://github.com/gambitl/claude-code-stack/issues/259
- Manifest, guide, README, decision record and specification page: nothing to write, as the Documentation duties say.

## Executor notes

- `cstack/node_modules` was missing in the worktree, so `npm ci` ran in `cstack/` before the first test.
- The implementer wrote the code and the tests together and did not watch the first new case fail on the old code. The correctness reviewer did that check in a scratch copy of the old `branch.ts`.
- A foreground `sleep` is blocked in the harness, so waiting for helpers used background `until` loops. I stopped each leftover loop with TaskStop.
- The briefing advisor noted a gap between the new messages ("run cstack publish again") and the publish guide (report failed on code 5). The user chose to keep the guide, so it is only in the pull request body.

## Hand-off log


- 2026-12-15: executor started the build. Moved #243 to "in progress" with cstack tracker move. Ran npm ci in cstack/.
- 2026-12-15: built unit 1 with one implementer, ran four reviewers and the independent review (no change needed), rebased onto main, documented #243 and #259, got the CTO briefing, drafted the pull request. Returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

No question for you this time. Nothing in this ticket touches the architecture, a shared structure, the complexity or the security.

**I will do this unless you say no.**

- I leave the text of exit code 5 in the manifest and in the publish guide as it is. Both already say "a tool that `cstack publish` ran failed", and a new example would break a word-for-word test and collide with two other tickets that change the same lines (#242, #249).
- The two new messages follow the shape of the "cannot read HEAD" fix (#237). They say what git could not check, that nothing was pushed, and then they give the error of git.
- I leave `commitOnBranch()` alone, and I do not suggest a follow-up ticket for it. It has the same flaw, but the ticket that moves `cstack publish` to the page (#259) removes the check of gone commits, which is its only use in `cstack publish`. Its other callers are plan code that the epic removes too.

**I checked it myself.**

- The new tests can put a fake `git` on the `PATH` of the run without side effects. The check of gone commits and the checks of the new and old tests call `git` with the environment of the process, not the one of the run, so the fake only reaches `branch.ts`.

**Good to know.**

- If someone force-pushes the branch between the read of `origin` and the fetch, git can no longer find the old commit. Today that gives the refusal with code 1, and after this ticket it gives code 5, and a second `cstack publish` then refuses correctly.

#### Details

Exit code 5 text. I agree with the draft answer to open question 1 (non-blocking). `cstack/src/manifest.ts` line 175 and `cstack/guides/resolve-issue/publish.md` line 51 both open with the general cause, a tool that `cstack publish` ran failed. The check before the push runs inside `pushBranch()`, so "a push" covers it, and the check during the update is part of "a git command that ... updates the branch". The word-for-word test at `cstack/test/publish.test.ts` line 2320 would fail on its old version if the sentence changed, and #242 and #249 edit the same places. By default, nothing changes in these two files. One small mismatch exists but predates this ticket: the ticket says the agent runs `cstack publish` again, while the guide tells it to submit a failed report for any code 5. The message itself advises a second run, as the messages of #237 do (`cstack/src/publish/branch.ts` line 35). I leave this as it is, because #237 set the same pattern and nobody asked to change it.

Messages. I agree with the draft answer to open question 2 (non-blocking). The pattern is in `cstack/src/publish/branch.ts` lines 35 and 72. The error output goes through `redact()` (`cstack/src/publish/remote.ts` line 30). The output of `merge-base` holds no URL, but using `redact()` keeps the two messages consistent with the rest of the file.

No exit code. I agree with the draft answer to open question 3 (non-blocking). `runProgram()` gives `code: undefined` after a signal or when `git` is missing (`cstack/src/publish/program.ts` line 26). So the code needs to read only `code === 1` as "no". Every other result, an undefined code included, is a failure with code 5.

`commitOnBranch()`. I change the draft recommendation of open question 4. The draft left the follow-up to the coordinator. I recommend no follow-up ticket at all. Its call in `cstack publish` is `cstack/src/commands/publish.ts` line 286, through `noGoneCommit()` from `cstack/src/phases.ts` line 122. Scope item 5 of #259 says: "Remove the rules on the open blocking questions, the `Status`, the `Ready for review at` time, the units and the gone commits. Remove `buildDone()` and `noGoneCommit()` from the imports". Its other callers, `cstack/src/run-progress.ts` line 37 and `cstack/src/report/reports.ts` line 83, feed the phase checks of the plan, which A2 of epic #245 removes ("Each ticket of A2 removes at once the plan code that it replaces"). A fix there would be thrown away within weeks. This question is non-blocking and is now resolved, so it does not need to reach the pull request. If nobody decides, the flaw stays until #259 removes the check.

Test isolation (checked by reading the code). The fake `git` of the block on line 2325 of `cstack/test/publish.test.ts` only changes `env.deps.env.PATH` (line 2337). `runProgram()` passes `options.env` to `spawnSync`, so every call of `branch.ts` sees the fake. `cstack/src/plan/commits.ts` line 12, `cstack/src/publish/new-tests.ts` line 37 and `cstack/src/publish/old-tests.ts` line 67 call `spawnSync("git", ...)` with no `env`, so they use the real `git`. So the new cases will not trip the check of gone commits or the proof of the tests before they reach `pushBranch()`. The snippet should still match only `$1 = merge-base` and `$2 = --is-ancestor`, as the plan says, because `new-tests.ts` line 49 and `old-tests.ts` line 88 run a plain `merge-base` and a later change could pass them the run environment. For the case before the push, the branch must be on `origin` at an older commit, as in the case at line 2353. Otherwise `remote` is undefined and the check is skipped (`branch.ts` line 42). For the case during the update, the branch must not be on `origin`, because `cstack/src/commands/publish.ts` line 241 calls `updateBranch()` only then.

Force-push edge case. `pushBranch()` takes `remote` from `git ls-remote` (`branch.ts` line 21), then fetches the branch (line 43), then asks `merge-base` about `remote` (line 45). If the branch was force-pushed between the two calls, and the old commit is not in the local repository, `merge-base` exits with 128 ("Not a valid commit name"). Today that becomes the code 1 refusal. After this ticket it becomes code 5. A second run reads the new tip and gives the right answer. This is acceptable and needs no extra code.

Locked decision. The meaning of the exit codes, 1 for "no" and anything else for code 5, was fixed by the user on 2026-12-15 (see `## Decisions`). I did not reopen it.

I checked security, the data model, scale, operations and cost, user-facing edge cases and reversibility, and found nothing in them. The change stays inside two functions of one file. It adds no dependency, and one revert commit undoes it.

### Open questions and answers

**1. Do code 5 of the manifest and the section "Exit codes 4 and 5" of the publish guide already cover a failure of `git merge-base --is-ancestor`?** Non-blocking. Recommended answer: yes, so neither file changes. I checked it in the code. Both texts start with a general sentence: a tool that `cstack publish` ran failed. Their examples name "a push" and "a git command that reads `HEAD` or updates the branch". The check during the update is a step of the update of the branch. The check before the push is a step of the push, inside `pushBranch()`. The guide tells the agent to submit a failed report for any code 5, which is the right action here too. A new example would also break the old version of the word-for-word test on line 2320 of `cstack/test/publish.test.ts`. It would touch the two places that #242 and #249 change as well. The user's answer, through the coordinator, on 2026-12-15: "Oui, ne change rien (recommandé)". Written in `## Decisions`.

**2. What do the two new messages say?** Non-blocking. Recommended answer: they follow the pattern of #237. Each says what git could not check, then that nothing was pushed, and for the update that the branch did not change. Each ends with the advice to check the repository and run `cstack publish` again. The error output of git follows on a new line, through `redact()`. The user's answer, through the coordinator, on 2026-12-15: "Oui, même forme que #237 (recommandé)". Written in `## Decisions`.

**3. What does a result with no exit code mean, such as a signal or a missing `git`?** Non-blocking. Recommended answer: a failure of git, with code 5. The brief says that only exit code 1 means "no". Written in `## Decisions`.

**4. Should `commitOnBranch()` in `cstack/src/plan/commits.ts` get the same fix?** Non-blocking, for the user. It runs the same command on lines 55 and 64, and it also reads a failure of git as "no". `cstack publish` uses it in the check of gone commits, so a failure of git there gives a false refusal. The ticket names only the two checks of `cstack/src/publish/branch.ts`. Recommended answer: leave it out of this ticket, with no follow-up ticket. Item 5 of the scope of #259 removes the check of gone commits from `cstack publish`, which is the only place where `cstack publish` calls it. Its other callers, in `cstack/src/run-progress.ts` and `cstack/src/report/reports.ts`, are plan code that milestone A2 removes. I checked the body of #259 on 2026-12-15. The user's answer, through the coordinator, on 2026-12-15: "Oui, hors du ticket, sans suivi (recommandé)". Written in `## Decisions`.

**Negative criteria.** The user confirmed the two negative criteria, through the coordinator, on 2026-12-15: "Ils sont bons (recommandé)".

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
