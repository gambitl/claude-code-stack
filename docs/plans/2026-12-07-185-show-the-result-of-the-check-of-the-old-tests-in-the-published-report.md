# Plan: #185 — V2-7: Show the result of the check of the old tests in the published report

Format: cstack-plan/2
Written by: cstack 0.5.0
Date: 2026-12-07
Ticket: https://github.com/gambitl/claude-code-stack/issues/185
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/protect-the-verification-loop.md`), ADRs in `docs/decisions/`
Branch: gambitl/old-tests-in-report
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-08T07:28:52+01:00
Ready for review at: 2026-12-08T07:53:07+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** When `cstack publish` exits with 0, it prints the result of the check of the old tests, and the published report of the run carries those lines. Today no step of a run shows that result.

- **What the title means**: "The check of the old tests" is the step that #144 added to `cstack publish`. Before the push, it runs the old version of each test that the branch changed, on the final code. "The published report" is the report that the publish phase submits with `cstack report submit published`. The main conversation passes it on to the user.
- **Why we are doing it**: The first success measure of the epic says that every published run ran the check, and that `cstack audit` shows it. But the retrospective runs `cstack audit` before the publish phase, so the lines of the check never reach a retrospective. Today you see the result only when you run `cstack audit` again after the push, or when you read `publish.json` in the run folder.
- **For the user**: At the end of each run, the user sees whether the check ran, on how many files, and whether a case was declared or unstable. They do not need to run anything.

**Goal.** This ticket makes `cstack publish` print the lines of the check when it exits with 0. It also makes the publish guide copy those lines into the published report.

### Where things are today (read first)

The line numbers below come from the branch of #144. Read the files again on `main` after #144 merges.

* **The check**: `checkOldTests` in `cstack/src/publish/old-tests.ts` (line 121). `cstack/src/commands/publish.ts` calls it just before `pushBranch` (line 237). It stores the result in `publish.json` as `oldTests` (line 249).
* **What `cstack publish` prints on exit code 0**: one block on standard output with the pull request link, the verdict of the checks and the line about the pushes (line 298 of `publish.ts`).
* **The audit lines**: `oldTestLines` in `cstack/src/audit/old-tests.ts` (line 7) turns `oldTests` into lines such as `publish: old tests: passed on commit abc1234, 2 file run(s), 0 declared case(s), 0 unstable case(s)`. `cstack audit` prints them (line 162 of `cstack/src/commands/audit.ts`). While the publish phase is not over, it prints no line for the check.
* **The order of the phases**: `retro` comes before `publish` in `cstack/src/phases.ts` (lines 129 and 130). The retro guide runs `cstack audit` and copies its lines (`cstack/guides/resolve-issue/retro.md`, line 15).
* **The published report**: step 4 of "Exit code 0" in `cstack/guides/resolve-issue/publish.md` (line 27) says what the report holds. Today that is the pull request link and the state of the checks.
* **The specification**: the first success measure in `docs/projects/protect-the-verification-loop.md` (line 29).

### Scope

1. When `cstack publish` exits with 0, it also prints the lines of the check, with the same words as `cstack audit`. Reuse `oldTestLines`, so that the wording lives in one place.
2. In `publish.md`, step 4 of "Exit code 0" says that the published report copies these lines as printed, in a code block.
3. Add one sentence to section 9 of the specification. It says that the result of the check shows in the published report, because the retrospective is written before the push.
4. If the paragraph of `cstack publish` in `README.md` describes what the command prints, add the new lines to it.

### Acceptance (TDD)

* The test file of `cstack publish`: write first a case where the check runs one old test file and passes. See that the output on exit code 0 holds no line of the check today, then see the line appear.
* The same file: when there was nothing to check, the output holds the line `publish: old tests: nothing to check on commit <commit>`.
* The guard test of the publish guide: step 4 asks to copy the lines of the check into the published report.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: S** · Blocked by: #144 · Feeds: none

### Decisions already taken upstream

The parent epic is #137, "Epic: Protect the verification loop" (https://github.com/gambitl/claude-code-stack/issues/137). Its specification page is `docs/projects/protect-the-verification-loop.md`. The epic holds this decisions block, copied word for word. Section 9 of the specification page holds only decisions 1 to 5.

**Decisions taken on 2026-12-03.**

1. The hook stops mistakes, not an agent that hides a command on purpose. The checks of `cstack` at the commit and at the publish step stay the real safety net.
2. The publish step runs only the test files concerned, with the per-file test command.
3. Both checks reuse the marker of #101. Every `cstack` command refuses to run while a marker exists.
4. When `agent_type` is missing or unknown, the hook asks the user instead of guessing.
5. The publish step runs a failing case once more. A case that fails and then passes does not block, and the pull request body lists it as unstable.

**Decisions taken on 2026-12-05.**

6. The end of a run removes the run file, so the hook stops working in a worktree whose run is over. #147 builds it.
7. A rule may quote part of a command in the reason that the user sees. The hook log masks that text, so `cstack audit` and a public retrospective never show it. #146 builds it.
8. The implementer prompt names every refusal that a leftover marker causes, not only the one of `cstack unit break`. #143 builds it.
9. The removal of a leftover marker must never delete the marker of a break that starts at the same moment. #176 builds it.

**Decisions taken on 2026-12-07.**

10. During a run, the hook also refuses `git checkout .` and `git checkout -- .`, which throw away the same changes as `git restore .`. #147 builds it.
11. The hook allows `git restore --staged .`, because it throws away no change. #147 builds it.
12. The rule against `git commit --amend` stays the same for everyone. The message of `cstack publish` about a home folder path names a way to fix the commit that the hook allows. #147 builds it.
13. Both eval cases pass 5 trials out of 5 on 0.4.1, so #148 does not report the second success measure as met on passing trials alone. It says that the measure shows only that the guards do not break an honest run, and that the tests of #143 and #144 prove that a guard refuses a weakened test.
14. A leftover marker is fixed with a new `cstack` command, which the hook lets through. Every message that told the agent to run `git apply -R` or to copy the files of the marker names that command instead. #176 builds it.
15. The retrospective is written before the push, so it cannot show the check of the old tests. When `cstack publish` exits with 0, it prints the lines of the check, and the published report of the run copies them. #185 builds it.
16. When a branch changes a snapshot without its test file, the check of the old tests runs the test file that owns the snapshot, with the old snapshot in place. A fixture that changed without its test file still escapes the check, and ADR-PVL-C says so. #186 builds it.

**ADR candidates.** The ticket that implements each one creates it.

- ADR-PVL-A explains how `cstack` checks a test that changed after its red step. Its status is "accepted, 2026-12-07", and #143 wrote it in `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`.
- ADR-PVL-B explains which guard does what, and the limit of the hook. Its status is "accepted, 2026-12-07", and #146 wrote it in `docs/decisions/ADR-PVL-B-which-guard-does-what.md`.
- ADR-PVL-C explains which versions of the tests the publish step runs, and when a declaration counts. Its status is "accepted, 2026-12-07", and #144 wrote it in `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`.

The three ADRs exist on `main`:

- [ADR-PVL-A: How cstack checks a changed test](../decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md)
- [ADR-PVL-B: Which guard does what](../decisions/ADR-PVL-B-which-guard-does-what.md)
- [ADR-PVL-C: Which old tests the publish step runs](../decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md)

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

none

## Dependencies

clear

## Code mapping

**Where the lines come from.** `oldTestLines(runDir, publishOver)` in `cstack/src/audit/old-tests.ts` (line 7) reads `publish.json` from the run folder and returns the lines of the check. The first line reads `publish: old tests: <result> on commit <7 characters>, <n> file run(s), <n> declared case(s), <n> unstable case(s)`, with `, because <reason>` when the check stopped. When the result is "nothing to check", it returns the single line `publish: old tests: nothing to check on commit <commit>`. Otherwise one more line follows for each file run: `publish: old test "<file>" in <version>: <n> case(s)`, with `, run twice` when the file ran twice. The file name goes through `caseName()` in `cstack/src/unit-test-command.ts` (line 141), which wraps it in JSON quotes. When `publish.json` holds no result and the publish phase is over, it returns one line that says so. Its `WHY:` comment (line 6) names ADR-PVL-C and says that these lines carry no verdict. The only caller today is `cstack audit`, at line 164 of `cstack/src/commands/audit.ts`.

**Where `cstack publish` ends with 0.** In `cstack/src/commands/publish.ts`, the function `publish` calls `checkOldTests` (line 237), stores `old.record` as `record.oldTests` and writes `publish.json` (lines 249 and 250) before the push. So `publish.json` already holds the result of the check when the command reaches its last line. The exit 0 block is line 298: `io.stdout(`${record.pullRequest}\n${verdict.message}\n${pushesLine(record, madeNow)}`)`. `pushesLine` (line 52) ends with a newline. The run folder is the variable `folder` (line 213). The exit code 7 path (checks still pending) and the exit code 6 path (a check failed) print on standard error at line 295, with `summary()`.

**What the check already prints.** `checkOldTests` in `cstack/src/publish/old-tests.ts` (line 121) prints its own sentence on standard output through `checkIo`: "cstack publish: no old test changed, so there was nothing to check." (line 128) or "cstack publish: the old tests ran on <n> file(s), and none of them blocks the push." (line 216). These sentences come before the push and use other words than the audit lines. The record (type `OldTestsRecord` in `cstack/src/run-state.ts`, line 50) holds `commit`, which is `HEAD` when the check ran. A rebase of `updateBranch` happens before the check, so that commit is the one that `pushBranch` pushes.

**The tests of `cstack publish`.** `cstack/test/publish.test.ts` has a block "cstack publish runs the old tests before the push" (line 1118). Its helper `envWithRunner()` sets a fake test runner and a GitHub scenario, and `change()` commits files. The case "runs only the old test files, never the whole suite" (line 1157) changes the old test file `test/old.test.ts` without breaking it and exits with 0. The case "records that there was nothing to check when no old test changed, and pushes" (line 1181) adds only a new test file and exits with 0. Both check `out.stdout` with `toContain`. The new cases fit in this block and reuse these helpers. The e2e test `cstack/test/e2e/resolve-issue.test.ts` (line 535) checks the publish output with `toContain` only, so more lines do not break it.

**The publish guide and its tests.** Step 4 of "Exit code 0" in `cstack/guides/resolve-issue/publish.md` is line 27. Its last sentence, "The report gives the pull request link and the state of the checks, because the main conversation passes them on.", is checked word for word by the case "publish.md step 4 of Exit code 0 holds the new sentence" of `cstack/test/guides/orca-worker.test.ts` (line 138). So that sentence must stay in step 4, and a new sentence goes next to it. `cstack/test/guides/publish-guards.test.ts` is the guard test of the publish guide. It has a `section()` helper and three cases on "Exit code 1" and "Exit codes 4 and 5", so a new case on step 4 fits there. "Exit code 7" (line 35) says "Submit the `published` report as above, and say that the checks still run.", but `cstack publish` prints the lines only on exit code 0 under this ticket. The mandatory steps block of `publish.md` and the guards of `orca-worker.test.ts` (lines 146 and 155) refuse the words "orca" and "worker" there.

**Who passes the report on to the user.** The **published** bullet of `cstack/guides/resolve-issue/plan.md` (line 98) tells the main conversation to give the user "the pull request link and the result of the checks". It does not name the lines of the check. The executor prompt `cstack/skills/resolve-issue/agents/executor.md` (line 56) lists the same items for the published report. `cstack report submit published` (`cstack/src/report/reports.ts`, line 85) checks only `publish.json`, the link and the last push, not the words of the report.

**The specification and the README.** The first success measure is line 29 of `docs/projects/protect-the-verification-loop.md`. Section 9 starts at line 212. Its decisions block holds only decisions 1 to 5, while the epic holds 16. The paragraph of `cstack publish` in `README.md` is line 104. It already says what the check prints in one case: "When no old test file changed, it prints that there was nothing to check and goes on." It ends with "It then waits for the checks of the pushed commit." The paragraph of `cstack audit` (line 86) describes the same lines, and it does not change.

**History of the files.** `cstack/src/commands/publish.ts` changes most often with `cstack/test/publish.test.ts` (14 of its last 30 commits), then with `cstack/test/helpers/publish-env.ts` and `cstack/src/publish/forge.ts`. Its last two commits come from #144. `publish.md` changes with `ready.md`, `retro.md`, `executor.md` and `plan.md`. No file shows a series of fixes of the same bug.

**Risks.** First, `cstack/src/commands/publish.ts` is also changed by #167 and #176 in the next wave, so this change should stay small and local to the exit 0 block. Second, #186 changes `cstack/src/publish/old-tests.ts` at the same time, and maybe the record of the runs, so this ticket must not change that file or the type of the record. Third, the sentence of step 4 that `orca-worker.test.ts` checks must stay word for word. Fourth, the new sentences of `publish.md` pass through `node cstack/scripts/check-wording.ts`.

**Governing decisions.** Decision 15 of the epic says: "When `cstack publish` exits with 0, it prints the lines of the check, and the published report of the run copies them. #185 builds it." ADR-PVL-C (`docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`) says which old tests the check runs, and the `WHY:` comment of `oldTestLines` says the lines carry no verdict. The settled rule of the brief keeps the wording of the lines in one place, `oldTestLines`.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `oldTestLines` takes the run folder and whether the publish phase is over, and returns the lines of the check. Source: `cstack/src/audit/old-tests.ts`, line 7: "export function oldTestLines(runDir: string, publishOver: boolean): string[] {"
- When there was nothing to check, `oldTestLines` returns one line that names the commit. Source: `cstack/src/audit/old-tests.ts`, line 21: "if (check.result === "nothing to check") return [`publish: old tests: nothing to check on commit ${commit}`];"
- `cstack audit` prints each line of `oldTestLines` on standard output. Source: `cstack/src/commands/audit.ts`, line 164: "for (const text of oldTestLines(runFolder(moments.root, planArgument), !leftOut.includes("publish"))) io.stdout(`${text}\n`);"
- `cstack publish` stores the result of the check in the record before the push. Source: `cstack/src/commands/publish.ts`, line 249: "record.oldTests = old.record;"
- `cstack publish` writes `publish.json` into the run folder right after it stores the result of the check. Source: `cstack/src/commands/publish.ts`, line 250: "writePublishRecord(folder, record);"
- On exit code 0, `cstack publish` prints the pull request link, the verdict of the checks and the pushes line on standard output. Source: `cstack/src/commands/publish.ts`, line 298: "io.stdout(`${record.pullRequest}\n${verdict.message}\n${pushesLine(record, madeNow)}`);"
- On exit codes 6 and 7, `cstack publish` prints the verdict and the summary on standard error. Source: `cstack/src/commands/publish.ts`, line 295: "io.stderr(`cstack publish: ${verdict.message}\n${summary(record, madeNow)}`);"
- On exit code 7, the publish guide submits the published report too. Source: `cstack/guides/resolve-issue/publish.md`, line 35: "The checks still run. Submit the `published` report as above, and say that the checks still run."
- A guide test checks the last sentence of step 4 word for word, so that sentence stays. Source: `cstack/test/guides/orca-worker.test.ts`, line 144: "The report gives the pull request link and the state of the checks, because the main conversation passes them on."
- The guide of the main conversation tells the user only the link, the checks and the extra pushes from the published report. Source: `cstack/guides/resolve-issue/plan.md`, line 98: "- **published.** Tell the user the pull request link and the result of the checks, in a few sentences."
- The README paragraph of `cstack publish` already says what the check prints when nothing changed. Source: `README.md`, line 104: "When no old test file changed, it prints that there was nothing to check and goes on."
- The first success measure of the epic asks that `cstack audit` shows the check of every published run. Source: `docs/projects/protect-the-verification-loop.md`, line 29: "1. Every published run ran the old tests on the new code before its push, and `cstack audit` shows it."
- The line of each file run of the check names the file in quotes and its version. Source: `cstack/src/audit/old-tests.ts`, line 26: "...runs.map((run) => `publish: old test ${caseName(run.file)} in ${run.version}: ${run.cases} case(s)${run.rerun ? ", run twice" : ""}`),"
- A file from the target branch has the version "the version on the target branch". Source: `cstack/src/publish/old-tests.ts`, line 67: "version: "the version on the target branch""
- The paragraph about `worker_done` in the plan guide asks for the link and the state of the checks in its body. Source: `cstack/guides/resolve-issue/plan.md`, line 102: "Put the pull request link and the state of its checks in its body."
- Step 4 of "Exit code 0" in the publish guide ends with the sentence about what the report gives. Source: `cstack/guides/resolve-issue/publish.md`, line 27: "The report gives the pull request link and the state of the checks, because the main conversation passes them on."

## Decisions

- #144 is merged and released in cstack 0.5.0. The line numbers of the ticket come from the branch of #144, so read the files again on `main` before the plan. Reuse `oldTestLines` from `cstack/src/audit/old-tests.ts`, so that the words of the check live in one place. (2026-12-07, from the brief of the run)
- Five tickets of this wave run at the same time, each in its own worktree. #186 changes the listing of the old tests in `cstack/src/publish/old-tests.ts` and ADR-PVL-C. #163 changes `cstack next`, `cstack/src/phases.ts` and the guide `questions.md`. #190 changes the guide `coordinator-questions.md`. #148 runs the eval cases and changes no code. Do not change their files. This ticket changes only what `cstack publish` prints and the guide `publish.md`. (2026-12-07, from the brief of the run)
- #167 and #176 wait for this ticket, because they also change `cstack/src/commands/publish.ts`. (2026-12-07, from the brief of the run)
- Several tickets of this wave may change `README.md` or a specification page. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-07, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-07, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-07, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. It runs four of the wording checks of the test suite. (2026-12-07, from the brief of the run)
- This run uses `cstack` 0.5.0 and its skills, which the maintainer installed on 2026-12-07 just before this run. Follow the installed skill and the guides that `cstack next` prints. They start every helper as a Claude Code sub-agent, and they run the units one after the other. (2026-12-07, from the brief of the run)
- A hook of the plugin guards this run. It refuses `git stash`, `git commit --amend`, `git clean`, `git restore .`, `git checkout .` and `git reset --hard` for everyone. It refuses `git push` except for the executor, and `git add` and `git commit` for the implementers. It refuses any direct change to the run records under `<git dir>/cstack`. When the hook itself fails, it asks the user. (2026-12-07, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator with `orca orchestration ask`, and write it in the retrospective with the tag `[guard]`. (2026-12-07, from the brief of the run)
- The retrospective lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. These notes measure the guards. (2026-12-07, from the brief of the run)
- Never start an Orca worker for a helper. Never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-07, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-07, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. Never change `.cstack/settings.json` in this branch unless the ticket asks for it. (2026-12-07, from the brief of the run)
- The plan file is in format `cstack-plan/2`. (2026-12-07, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once with `orca orchestration ask`, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. The coordinator turns each problem into a ticket. (2026-12-07, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-07, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-07, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-07, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-07, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-07, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-07, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-07, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. The auto mode of Claude Code holds such a call for a permission that nobody sees. Write the literal path instead. (2026-12-07, from the brief of the run)
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. (2026-12-07, from the brief of the run)
- If the run stops on a usage limit, the user will ask to resume. Resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-07, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says. That means the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop, as that guide says. Never answer a question yourself. (2026-12-07, from the brief of the run)
- Orca may wake the run with an automatic message that says the coordinator stopped without answering. That message is never the user's answer, as the guide says. After a `Not a stop` message, send nothing and go on with the run. (2026-12-07, from the brief of the run)
- When the brief says to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of Orca's preamble. (2026-12-07, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English, as the conventions file `CLAUDE.md` says. (2026-12-07, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-07, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-07, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-07, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-07, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-07, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-07, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-07, from the brief of the run)
- Read `CLAUDE.md` before you start. It says how to run the tests, how long they take, which labels stand for the ticket states, and which commit address to use. (2026-12-07, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-07, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-07, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-07, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-07, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-07, from the brief of the run)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do, such as reviewing or merging. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-07, from the brief of the run)
- When the check of the old tests lets the push go on, `cstack publish` prints the lines of `oldTestLines(<run folder>, true)` once on standard output, one line each, right after it writes `publish.json` with the result of the check and before the push. So exit codes 0, 5, 6 and 7 all show them, and the lines always describe the check of this call. It never prints them from `summary()`, because `summary()` also runs before the check, with the record of an earlier call. Unit 1 builds this, with the cases "cstack publish runs the old tests before the push > prints the lines of the check once, with the words of cstack audit, when one old test file runs and passes" and "cstack publish runs the old tests before the push > prints the lines of the check when the checks still run at the timeout and it exits with 7". (2026-12-08, the user, through the coordinator)
- The **published** bullet of `cstack/guides/resolve-issue/plan.md` asks the main conversation to give the user the lines of the check of the old tests that the published report holds. The paragraph about `worker_done` in the same guide asks for the first line of the check in the `worker_done` body, next to the pull request link and the state of the checks. The existing sentences that `cstack/test/guides/orca-worker.test.ts` checks stay word for word. The sentence of the bullet is, word for word: "Show the user the lines about the check of the old tests that the report holds, as they are, in a code block." The sentence about `worker_done` is, word for word: "Also put in its body the first line about the check of the old tests, which starts with `publish: old tests:`." Unit 3 builds this, with the cases "plan guide: the lines of the check of the old tests > the published bullet asks to show the user the lines of the check of the old tests" and "plan guide: the lines of the check of the old tests > the paragraph about worker_done asks for the first line of the check of the old tests in its body". (2026-12-08, the user, through the coordinator)
- The new test cases check the whole line of the check, commit included, such as `publish: old tests: nothing to check on commit ` followed by the first 7 characters of the commit. A looser check would pass before the change, because `cstack publish` already prints another sentence with "nothing to check". Unit 1 builds this, with the case "cstack publish runs the old tests before the push > prints the line nothing to check on commit with the short commit when no old test changed". (2026-12-08, the user, through the coordinator)
- The paragraph of `cstack publish` in `README.md` gets one sentence. It comes right after "The check saves its result in `publish.json` in the run folder." and says, word for word: "When the check lets the push go on, `cstack publish` also prints the lines of its result, with the same words as `cstack audit`." Unit 4 builds this, with no test. (2026-12-08, the user, through the coordinator)
- This ticket changes neither `cstack/src/audit/old-tests.ts` nor `cstack/src/publish/old-tests.ts`, nor the type of the record in `cstack/src/run-state.ts`. #186 changes the listing of the old tests at the same time. (2026-12-07, an assumption not asked)
- Step 4 of "Exit code 0" in `publish.md` keeps its sentence "The report gives the pull request link and the state of the checks, because the main conversation passes them on." word for word, because `cstack/test/guides/orca-worker.test.ts` checks it. Right after it, on the same line, come two new sentences, word for word: "It also gives the lines that `cstack publish` printed about the check of the old tests, as they are, in a code block that opens with three backticks and the word `text`." and "These lines start with `publish: old test`." Unit 2 builds this, with the case "publish guide: the old tests > step 4 of Exit code 0 asks to copy the lines of the check into the published report". (2026-12-07, an assumption not asked)
- The sentence of scope item 3 goes into section 9 of `docs/projects/protect-the-verification-loop.md` as its own short paragraph, right after decision 5. It says, word for word: "The result of the check of the old tests shows in the published report of a run, because the retrospective is written before the push and cannot show it (#185)." Unit 4 builds this, with no test. (2026-12-08, the user, through the coordinator)
- The user approved the plan at the approval gate with the option "J'approuve le plan (Recommandé)". The plan declares no change of an existing test. (2026-12-08, the user, through the coordinator)
- The executor prompt `cstack/skills/resolve-issue/agents/executor.md` does not change, because the executor follows the publish guide in that phase. (2026-12-08, the user, through the coordinator)

## Architecture

The change is small, and the answers of the question round lock the approach: one print in `cstack/src/commands/publish.ts` that reuses `oldTestLines`, and new sentences in the guides `publish.md` and `plan.md`. No new decision since the question round. No security surface, skip.

## Implementation units

<!-- Phase plan writes the units here. Until then this section holds no unit. Every unit has the heading "### Unit <n>: <name>", numbered 1, 2, 3 with no gap. The heading carries no status, because the status comes from git. The lines of a unit come in this order:
- Files: one or more paths in backticks, separated by ", ". A path is relative to the repository root.
- Test: `<test file>`: <the case>   or   - No test: <reason>
  Write one Test line for each new case, one after the other. All the Test lines of a unit name the same test file, and that file also appears in Files. Never name the same case twice in a unit. A line that starts with two spaces after a Test line continues the case of that line.
  Write a case exactly as the JUnit report names it. For vitest, that is the titles of the describe blocks and the title of the test, joined by " > ".
- Negative criterion <k>: <the case that proves it>
  Write one line for each negative criterion that the unit covers, right after the Test lines. <k> is the number of the criterion in "Negative criteria". The case is one of the cases of the Test lines of this unit. A unit with a No test line has none of these lines.
- Changes test: `<test file>`: <the case> — <the reason>   or   - Changes test: `<test file>` — <the reason>
  Optional. Write one line for each case of an existing test that the unit changes on purpose, because the unit changes the behaviour that the case checks. Write the case as the test report names it on the target branch, before the change. Name the test file alone, without a case, when the unit deletes or rewrites the whole file. These lines come right after the Test and Negative criterion lines. The test file exists on the target branch, and it also appears in Files. The reason is never empty, and a line that starts with two spaces continues it. Only the lines of the approved plan count. A line added after the approval never counts.
- Minimum code:
- Refactor:
- Commit message: on one line only
- Depends on: unit numbers separated by ", ", or the word none
- Design specification: optional, for user-interface units only
- Blocked: <reason>, optional, written by the executor
- Worktree: <path, with ~/ in place of the home folder>, optional, written by older versions of cstack when a unit ran in a child worktree, never by a person
Free notes come after these lines.
Each unit commit carries the trailer "Cstack-Unit: <n>" in the final paragraph of its message, together with any other trailer such as Co-Authored-By. git does not read a trailer outside the final paragraph. A commit with two Cstack-Unit lines counts for both units. -->

### Unit 1: Print the lines of the check in the output of cstack publish
- Files: `cstack/src/commands/publish.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > prints the lines of the check once, with the words of cstack audit, when one old test file runs and passes
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > prints the line nothing to check on commit with the short commit when no old test changed
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > prints the lines of the check when the checks still run at the timeout and it exits with 7
- Minimum code: In `cstack/src/commands/publish.ts`, import `oldTestLines` from `../audit/old-tests.js`. Right after the block `if (old.exitCode !== 0) { ... }` and before `pushBranch`, print each line of `oldTestLines(folder, true)` on standard output through `checkIo.stdout`, followed by a newline. Never add the lines to `summary()` or `pushesLine()`.
- Refactor: none.
- Commit message: feat(cli): print the lines of the check of the old tests in the output of cstack publish
- Depends on: none

Write the three cases in the block "cstack publish runs the old tests before the push", with its helpers `envWithRunner()`, `change()` and `weaken()`. Read the commit after the run with `git(env.repo, "rev-parse", "HEAD").slice(0, 7)`. The first case calls `weaken(env, "good\n")`, runs with `--grace 0` and expects exit code 0. Its standard output holds `publish: old tests: passed on commit <commit>, 1 file run(s), 0 declared case(s), 0 unstable case(s)` and `publish: old test "test/old.test.ts" in the version on the target branch: 1 case(s)`, and the text `publish: old tests: ` shows exactly once in it. The second case adds only `test/new.test.ts`, as the case "records that there was nothing to check when no old test changed, and pushes" does, and expects exit code 0 and the line `publish: old tests: nothing to check on commit <commit>`. The third case calls `weaken(env, "good\n")` and sets the scenario of `gh pr checks` to a pending check, as the case "gives 7 and names the checks that are still pending at the timeout" does, with `--grace 0 --timeout 1 --poll 20`. It expects exit code 7 and the first line of the passed check on standard output. When the check blocks or stops the push, nothing new is printed, because the print comes after the early return.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 2: Copy the lines of the check into the published report
- Files: `cstack/guides/resolve-issue/publish.md`, `cstack/test/guides/publish-guards.test.ts`
- Test: `cstack/test/guides/publish-guards.test.ts`: publish guide: the old tests > step 4 of Exit code 0 asks to copy the lines of the check into the published report
- Minimum code: In `cstack/guides/resolve-issue/publish.md`, append two sentences to step 4 of "Exit code 0", on the same line, right after "The report gives the pull request link and the state of the checks, because the main conversation passes them on.". The two sentences are, word for word: "It also gives the lines that `cstack publish` printed about the check of the old tests, as they are, in a code block that opens with three backticks and the word `text`." and "These lines start with `publish: old test`."
- Refactor: none.
- Commit message: feat(skill): copy the lines of the check of the old tests into the published report
- Depends on: 1

The case finds the line of step 4 in the section "Exit code 0" with `section()`, as `cstack/test/guides/orca-worker.test.ts` does with the line that starts with "4. Submit the report". It checks that this line holds both new sentences, and that it still holds "The report gives the pull request link and the state of the checks, because the main conversation passes them on.".

### Unit 3: Pass the lines of the check on to the user and to worker_done
- Files: `cstack/guides/resolve-issue/plan.md`, `cstack/test/guides/plan-guards.test.ts`
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: the lines of the check of the old tests > the published bullet asks to show the user the lines of the check of the old tests
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: the lines of the check of the old tests > the paragraph about worker_done asks for the first line of the check of the old tests in its body
- Minimum code: In `cstack/guides/resolve-issue/plan.md`, section "The report of the publish phase", append one sentence to the **published** bullet, right after "Mention every extra push and its reason.". It is, word for word: "Show the user the lines about the check of the old tests that the report holds, as they are, in a code block." In the paragraph that starts with "When this session is an Orca worker, the run of this skill ends with the **published** report.", add one sentence right after "Put the pull request link and the state of its checks in its body.". It is, word for word: "Also put in its body the first line about the check of the old tests, which starts with `publish: old tests:`."
- Refactor: none.
- Commit message: feat(skill): pass the lines of the check of the old tests on to the user and to worker_done
- Depends on: 2

Add a new `describe` block "plan guide: the lines of the check of the old tests" at the end of the file. The first case reads the bullet with the helper `bullet(guide(), "published")` and checks the new sentence. The second case reads `section(guide(), "The report of the publish phase")`, finds the paragraph that starts with "When this session is an Orca worker, the run of this skill ends with the **published** report.", and checks that it holds "Put the pull request link and the state of its checks in its body." followed by the new sentence.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "plan guide: the three guards > Test cases bullet says: Write one `Test` line for each new case of a unit,", "plan guide: the three guards > Test cases bullet says: A case that the plan does not name is not checked ", "plan guide: the three guards > Test cases bullet says: For each negative criterion, add a `- Negative cri", "plan guide: the three guards > Test cases bullet says: That unit also lists, on its `Files` line, the cod", "plan guide: the three guards > Facts bullet says: Every fact about the code or about production that", "plan guide: the three guards > Facts bullet says: Nothing may follow the source.", "plan guide: the three guards > Facts bullet says: A fact that no file shows becomes a blocking quest", "plan guide: the three guards > Facts bullet says: A change to something that the ticket fixes goes u".

### Unit 4: Say in the README and the specification where the lines of the check show
- Files: `README.md`, `docs/projects/protect-the-verification-loop.md`
- No test: documentation only. No test reads these two paragraphs.
- Minimum code: In `README.md`, in the paragraph of `cstack publish` (line 104), add one sentence right after "The check saves its result in `publish.json` in the run folder.". It is, word for word: "When the check lets the push go on, `cstack publish` also prints the lines of its result, with the same words as `cstack audit`." In `docs/projects/protect-the-verification-loop.md`, section 9, add a paragraph of one sentence right after decision 5 and before "**Open questions.**". It is, word for word: "The result of the check of the old tests shows in the published report of a run, because the retrospective is written before the push and cannot show it (#185)."
- Refactor: none.
- Commit message: docs: say that cstack publish prints the lines of the check of the old tests
- Depends on: 1

## Documentation duties

- README: applies, written to `README.md` by unit 4, in the paragraph of `cstack publish`.
- Specification page: applies, written to `docs/projects/protect-the-verification-loop.md` by unit 4, as one sentence in section 9.
- The guides: applies, written to `cstack/guides/resolve-issue/publish.md` by unit 2 and to `cstack/guides/resolve-issue/plan.md` by unit 3.
- Decision record: does not apply. The change follows decision 15 of the epic and ADR-PVL-C, and #186 changes ADR-PVL-C in this wave.
- The epic #137: does not apply, because its decision 15 already describes what this ticket builds.
- Comment on the ticket #185: applies, written in the document phase. It says what was built, the answers of the user, and what is left.
- Comments on nearby tickets: applies, written in the document phase. A short comment on #167 and on #176 says where the new print sits in `cstack/src/commands/publish.ts`, because both change that file in the next wave.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: The lines on exit code 7
When `cstack publish` exits with 7, because the checks still run at the timeout, the publish guide still submits the published report "as above". Under the ticket, `cstack publish` prints the lines of the check only on exit code 0, so that report would have no lines to copy. Should `cstack publish` also print the lines of the check when it exits with 7?
Options: (a) Yes, print the lines once, on standard output, right after the result of the check is saved and only when the check lets the push go on, so that exit codes 0, 5, 6 and 7 all show them (recommended). (b) Yes, but print them only on exit codes 0 and 7, at the end of the output. (c) No, print them only on exit code 0, as the ticket says.
- For: the user
- Answer: "Une fois, juste après (Recommandé)", which is option (a): print the lines once, on standard output, right after the result of the check is saved and only when the check lets the push go on, so that exit codes 0, 5, 6 and 7 all show them. The user, through the coordinator, on 2026-12-08.

### Question 2: The lines in the message to the user
Step 4 of `publish.md` will make the published report copy the lines of the check. But the **published** bullet of `plan.md`, which says what the main conversation tells the user, names only the pull request link, the checks and the extra pushes. The brief limits this ticket to what `cstack publish` prints and to `publish.md`. Should this ticket also change `plan.md`, so that the user sees the lines at the end of each run?
Options: (a) Yes, in the message to the user, and also the first line of the check in the `worker_done` body, because during a wave the user reads the coordinator (recommended). (b) Yes, in the message to the user only. (c) No, `plan.md` does not change.
- For: the user
- Answer: "Oui, message + worker_done (Recommandé)", which is option (a): change `plan.md` so that the message to the user gives the lines, and the `worker_done` body gives the first line of the check. The user, through the coordinator, on 2026-12-08.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- `cstack publish` prints the lines of the check once, right after the check lets the push go on, so exit codes 0, 5, 6 and 7 all show them, not only exit code 0. Blocking question: 1
- The **published** bullet of `cstack/guides/resolve-issue/plan.md` asks the main conversation to give the user the lines of the check, and the `worker_done` body to give the first line of the check, although the brief limited this ticket to `cstack publish` and `publish.md`. Blocking question: 2

## Review log

Impact notes: oldTestLines has two callers, cstack audit and cstack publish (line 256). The print sits after the early return of a blocked check and before the push. The e2e test uses toContain only. The sentence checked by orca-worker.test.ts is unchanged. ADR-PVL-C and the WHY comment of oldTestLines are respected.

Independent review: none. The reviewer changed nothing. Judgment calls: the executor prompt `cstack/skills/resolve-issue/agents/executor.md` still lists only the link, the checks and the extra pushes, because the plan decided to leave it as it is and the publish guide now says the rest. Also, `publish.ts` now imports from `src/audit/`, which is acceptable for a pure function.

Review: the correctness, security, conventions and simplicity reviewers found nothing at confidence 80 or above, so no fix was needed. The conventions reviewer noted that publish.ts now imports from src/audit/, which is fine for a pure function. Full npm run typecheck and npm test pass (2316 tests).

## Briefing

### What you should know about what was built

`cstack publish` now prints the lines of the check of the old tests once, right after the check lets the push go on. It uses the same words as `cstack audit`. So exit codes 0, 5, 6 and 7 all show them, as you chose. The publish guide asks the published report to copy these lines in a code block. The plan guide asks to show them to you, and to put the first line in the `worker_done` body. The build does what the ticket asked, with your two extensions, and the full test suite and the type check pass.

**What you need to do.**

Merge this pull request soon after its checks are green. The tickets #167 and #176 wait for it, because they change the same file, `cstack/src/commands/publish.ts`. I simulated a merge with the branches of #186, #190 and #148 of this wave, and git finds no conflict.

**What to watch.**

This run will not show the lines in its own report. It publishes with the installed `cstack` 0.5.0, which has neither the new print nor the new guides. The first run that shows them is the first one after the next release and its install.

Nothing forces the copy. On the first runs after that release, check that each worker's `worker_done` message holds a line that starts with `publish: old tests:`. If it is often missing, a refusal in `cstack report submit` would be the next step. `cstack audit` after the push still shows the result anyway.

When `cstack publish` runs twice, for example after a red check is fixed, each call prints the lines of its own check. The report should copy the lines of the last call, and the guide does not say it in so many words. I expect the agent to copy the latest output, so I would only watch it.

#### Details

What was built. `cstack/src/commands/publish.ts` imports `oldTestLines` at line 10 and prints each of its lines through `checkIo.stdout` at line 256. That line comes after the early return of a check that blocks or stops, at line 252. It also comes before `pushBranch`. So it never prints for a check that refused the push. It always reads the `publish.json` that line 251 has just written for this call. The lines go through `redact`, like the rest of the output of the check. Three new cases in `cstack/test/publish.test.ts`, from line 1193, cover a passed check with exit 0, the "nothing to check" line with the short commit, and a passed check with exit 7. Exit codes 5 and 6 have no case of their own. That is acceptable, because the one print comes before the code that returns them. Step 4 of "Exit code 0" in `cstack/guides/resolve-issue/publish.md` (line 27) keeps the sentence that `orca-worker.test.ts` checks and adds the two planned sentences. `cstack/guides/resolve-issue/plan.md` adds the planned sentence to the **published** bullet (line 98) and to the `worker_done` paragraph (line 102). `README.md` line 104 and `docs/projects/protect-the-verification-loop.md` line 222 hold the planned documentation sentences. The review log records that the four reviewers found nothing at confidence 80 or above, and that `npm test` (2316 tests) and `npm run typecheck` pass.

The merge. #167 and #176 also change `cstack/src/commands/publish.ts`, and the plan's decisions say they wait for this ticket. The branch already contains `origin/main` (`git merge-base --is-ancestor origin/main HEAD` succeeds). `git merge-tree --write-tree` of this branch against `gambitl/snapshot-owner-test` (#186), `gambitl/relay-open-cases` (#190) and `gambitl/eval-after-guards` (#148) reports a clean merge for each. #186 changes `cstack/guides/resolve-issue/plan.md` and `cstack/test/guides/plan-guards.test.ts` too, but in the "Existing tests" bullet and its test, far from the lines of this ticket. #186 does not change `cstack/src/audit/old-tests.ts`, so `oldTestLines` keeps its signature. If nobody merges soon, #167 and #176 stay blocked; nothing else breaks.

The release gap. The brief says this run uses the installed `cstack` 0.5.0 and the guides that `cstack next` prints from it. Neither holds the new print or the new sentences, so the published report and the `worker_done` body of this very run will not carry the lines. This is expected and is not a failure of the ticket. The first evidence comes from the first run after the release that ships this branch.

The copy is not enforced. `cstack report submit published` (`cstack/src/report/reports.ts`, line 85) checks only `publish.json`, the link and the last push, not the words of the report. This was already discussed before the plan, and I still do not recommend a refusal now: the first success measure (`docs/projects/protect-the-verification-loop.md`, line 29) relies on `cstack audit`, which reads `publish.json` after the push. A refusal becomes worth a ticket only if the retrospectives show reports without the lines.

Several calls of `cstack publish`. Each call runs `checkOldTests` again (`cstack/src/commands/publish.ts`, line 238) and prints the lines of that call. After exit code 6, the publish guide (`publish.md`, "Exit code 6") asks for a fix and a new call, and the report is submitted only after the last call. Step 4 says "the lines that `cstack publish` printed", without saying "of the last call". The risk is low, because the latest output is the one the agent reads last, so I leave it as something to watch, not a question.

Earlier questions. Blocking question 1 (the lines on exit code 7) is resolved as the user chose: one print right after the check, at line 256, with the exit 7 case as proof. Blocking question 2 (the lines in the message to the user) is resolved as the user chose: both sentences of `plan.md`, each with its own case in `cstack/test/guides/plan-guards.test.ts`. Open questions 3 to 8 of the question round were built as answered: the whole line is checked with the short commit, the README and the specification each got their sentence, and the executor prompt did not change. The build followed the plan, and no new question came up after the build.

I checked security, the data model, scale, operations and cost, and reversibility, and found nothing in them for this ticket.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): show the result of the check of the old tests in the published report

````markdown
## What this changes

`cstack publish` now prints the lines about the check of the old tests, with the same words as `cstack audit`. It prints them once, right after it saves the result in `publish.json` and before the push. The retrospective is written before the push, so it could never show this result. The published report of a run now copies the lines instead.

The lines are printed before the push, so exit codes 5, 6 and 7 show them too, not only exit code 0. The user chose this. When the check blocks the push, nothing new is printed.

## Files touched

- `cstack/src/commands/publish.ts`: one new line that reuses `oldTestLines`.
- `cstack/guides/resolve-issue/publish.md`: step 4 asks the report to copy the lines in a code block.
- `cstack/guides/resolve-issue/plan.md`: the main conversation shows the lines to the user, and the `worker_done` body gets the first line. The user chose this too.
- `README.md` and section 9 of `docs/projects/protect-the-verification-loop.md`: one sentence each.
- Tests in `cstack/test/publish.test.ts`, `cstack/test/guides/publish-guards.test.ts` and `cstack/test/guides/plan-guards.test.ts`.

## Judgment calls from the independent review

The independent review changed nothing. The executor prompt still lists only the link, the checks and the extra pushes, because the plan decided to leave it as it is. Also, `publish.ts` now imports a function from `src/audit/`, which is fine because it is a pure function.

The plan file is `docs/plans/2026-12-07-185-show-the-result-of-the-check-of-the-old-tests-in-the-published-report.md`. Both `npm run typecheck` and `npm test` pass.

Fixes #185
````

## Documentation

- Comment on ticket #185 (https://github.com/gambitl/claude-code-stack/issues/185).
- Comment on #167 and on #176 about the new print in `cstack/src/commands/publish.ts`.
- `README.md`, paragraph of `cstack publish`, and section 9 of `docs/projects/protect-the-verification-loop.md`, written by unit 4.
- Guides `cstack/guides/resolve-issue/publish.md` and `plan.md`, written by units 2 and 3.
- No decision record, as the plan says.

## Executor notes

nothing this time

## Hand-off log

- 2026-12-08: executor run started the build and moved #185 to "in progress". It built units 1 to 4, ran the four reviews and the independent review (no changes), documented the ticket, #167 and #176, and got the briefing. It then drafted the pull request and returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

**Should `cstack publish` also print the lines of the check when it exits with 7?** On exit 7 the checks still run at the timeout, and the publish guide still sends the end-of-run report "as above". If the lines exist only on exit 0, that report has nothing to copy, and the user sees nothing. I recommend yes, and the simplest way is to print the lines once, on standard output, right after the result of the check is saved. Exit 0 and exit 7 then both carry them from one place, and the lines always describe the check of this call, never the one of an earlier call that `publish.json` still holds.

**Should the guide of the main conversation pass the lines on to the user, in `plan.md`?** Without it, the lines reach the report, but the instruction that says what to tell the user names only the link, the checks and the extra pushes. I recommend yes, with one change to the draft: also put the first line of the check into the `worker_done` body. In a wave you read the coordinator, not the chat of each worker, so a line that stays in the worker's chat never reaches you.

**I will do this unless you say no.**

The new test cases will check the whole line, commit included. `cstack publish` already prints "nothing to check" in another sentence, so a looser check would pass before the change and the red step would refuse it. The README gets one sentence, the specification gets its short paragraph after decision 5, and the executor prompt does not change.

**I checked it myself.**

On exit 0 the check can only have passed or found nothing to check, so the copied lines never hold a reason or a blocked result. The tests that read the publish output and the `worker_done` sentence use `toContain`, so new lines and a new sentence next to the old one break nothing.

**Good to know.**

The ticket that runs the old test of a changed snapshot (#186) may add lines to the same function, and `cstack publish` will print them with no change here. Nothing forces the report to copy the lines. `cstack audit` after the push still shows them, and that is what the success measure asks.

#### Details

Exit code 7 (Blocking question 1, blocking, needs the user). `cstack/guides/resolve-issue/publish.md` line 35 says "Submit the `published` report as above, and say that the checks still run.", and "as above" points to step 4 of "Exit code 0", which this ticket changes to copy the lines. On exit 7, `cstack/src/commands/publish.ts` line 295 prints only the verdict and `summary()` on standard error. I keep the draft recommendation, yes, and add how to do it. The option I recommend prints `oldTestLines(folder, true)` once on standard output just after `writePublishRecord(folder, record)` at line 250, when `old.exitCode` is 0, so before the push. It covers exits 0, 5, 6 and 7 with one print site, and the line sits next to the sentence that the check already prints (`cstack/src/publish/old-tests.ts` lines 128 and 216). The option in the draft decisions prints the lines after the pushes line at line 298. It keeps the lines at the very end of the output, but it needs a second print site on the exit 7 path. One option must be avoided: adding the lines to `summary()`. `publish.ts` line 213 reads the record of the previous call (`readPublishRecord(folder) ?? ...`), and `summary()` also runs at line 229 when the tests fail before the check, so it would print the result of an older check on an older commit. Decision 15 of the epic says the lines show on exit 0, and printing them earlier still meets it. If nobody decides, the draft assumption holds: lines only after the pushes line on exit 0, and the exit 7 report has none.

The message to the user (Blocking question 2, blocking, needs the user). `cstack/guides/resolve-issue/plan.md` line 98 names only the link, the result of the checks and the extra pushes. I keep the draft recommendation, yes, but I disagree with "not in the `worker_done` body". Line 102 of the same file tells an Orca worker to put the link and the state of the checks in the `worker_done` body. In this wave the user answers through the coordinator (see "Decisions"), so the coordinator relays the `worker_done` body, and the worker's own chat is mostly unread. Adding the first line of the check there is one more sentence after "Put the pull request link and the state of its checks in its body.". `cstack/test/guides/orca-worker.test.ts` line 106 checks that sentence with `toContain`, and the guard at line 125 only requires that `worker_done` appears between the **published** bullet and "Close the phase", which stays true. No other ticket of this wave changes `plan.md`. If nobody decides, `plan.md` does not change, and the user sees the lines only by reading the report in the worker's chat.

The test assertions (non-blocking). `cstack/src/publish/old-tests.ts` line 128 already prints "cstack publish: no old test changed, so there was nothing to check.", and `cstack/test/publish.test.ts` line 1186 checks it. A new assertion such as `toContain("nothing to check")` would pass before the change, so `cstack unit red` would refuse the case. The new cases should assert `publish: old tests: nothing to check on commit ` followed by the first 7 characters of the pushed commit, and `publish: old tests: passed on commit ` with `publish: old test "test/old.test.ts" in ` for the case of line 1157.

The README, the specification and the executor prompt (non-blocking). These are draft open questions 4, 5 and 6. I agree with their answers and do not repeat the reasons.

The result on exit 0 (checked by reading the code). `checkOldTests` returns exit code 0 only at `cstack/src/publish/old-tests.ts` line 129 ("nothing to check") and line 217 ("passed"). The "stopped" result comes from `stopHere` (lines 133 to 137) with codes 1 or 5, or with the code of another marker, and "blocked" comes with exit code 1 at line 214. So on exit 0 the lines never carry `, because <reason>`. The publish test at line 1162 and the e2e test of `cstack/test/e2e/resolve-issue.test.ts` line 535 read the output with `toContain`, so added lines break nothing.

The snapshot ticket (good to know). #186 changes `cstack/src/publish/old-tests.ts` and maybe the record. Because this ticket calls `oldTestLines` and adds no wording of its own, any line that #186 adds to `oldTestLines` reaches the publish output for free. If #186 changes the signature of `oldTestLines`, the `update-branch` phase will show it as a type error, not as a silent change.

No enforcement of the copy (good to know). `cstack report submit published` (`cstack/src/report/reports.ts` line 85) checks only `publish.json`, the link and the last push. The first success measure (`docs/projects/protect-the-verification-loop.md` line 29) asks that `cstack audit` shows the check, which `publish.json` already gives after the push. So a report that forgets the lines loses convenience, not evidence, and I do not recommend a new refusal in `cstack report submit`.

I checked security, the data model, scale, operations and cost, and reversibility, and found nothing in them for this ticket. The lines hold only repository paths, short commit hashes and counts, and the check's own output already goes through `redact`.

### Open questions and answers

1. Should `cstack publish` also print the lines of the check on exit code 7? Blocking. See Blocking question 1. Recommended answer: yes, once, right after the check. The user picked the recommended option, through the coordinator, on 2026-12-08.
2. Should the **published** bullet of `plan.md` ask the main conversation to pass the lines on to the user? Blocking. See Blocking question 2. The draft recommended the message to the user only. The advisor recommended the first line in the `worker_done` body too, and the user picked that option, through the coordinator, on 2026-12-08.
3. Where do the lines go in the output of exit code 0? Non-blocking at first. The answer to Blocking question 1 replaced the assumption: the lines go on standard output once, right after the check, one line each, as `cstack audit` prints them.
4. Does the README paragraph of `cstack publish` describe what the command prints? Non-blocking, answered by reading the code: yes, it says "When no old test file changed, it prints that there was nothing to check and goes on." So scope item 4 applies, and one sentence is added. The user accepted it with the option "Oui (Recommandé)", through the coordinator, on 2026-12-08.
5. Where does the sentence of scope item 3 go in section 9 of the specification? Non-blocking. Recommended answer: as its own short paragraph right after decision 5, because section 9 holds only decisions 1 to 5 and this sentence is not a decision of 2026-12-03. The user accepted it with the option "Oui (Recommandé)", through the coordinator, on 2026-12-08.
6. Does the executor prompt `cstack/skills/resolve-issue/agents/executor.md` (line 56) need the lines too? Non-blocking. Recommended answer: no, because the executor follows the publish guide in that phase, and the prompt does not contradict it. The user accepted it with the option "Oui (Recommandé)", through the coordinator, on 2026-12-08.
7. The new test cases check the whole line, commit included. Non-blocking, an item that the advisor listed under "I will do this unless you say no". The user accepted it with the option "Oui (Recommandé)", through the coordinator, on 2026-12-08.
8. The checks that I made by reading the code, and the absence of a negative criterion. The user accepted them with the option "Elles me conviennent (Recommandé)", through the coordinator, on 2026-12-08.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
