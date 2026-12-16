# Plan: #259 — A2-4: Let cstack publish read the page and the run state

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-16
Ticket: https://github.com/gambitl/claude-code-stack/issues/259
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/publish-page-state
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-16T16:55:50+01:00
Ready for review at: 2026-12-16T17:30:06+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Make the command that pushes the branch take what it needs from the page and the run state, and stop it from reading the plan file.

- **What the title means**: `cstack` is the command-line tool that guides and checks a run. `cstack publish` is its command that sends the branch once and opens the pull request, which is the request to merge the code. Then it waits for the checks of that request. The page is the short text that replaces the plan file of a run. The run state is the file `state.json` that `cstack` keeps for each run, and only `cstack` writes it.
- **Why we are doing it**: Today this command reads the plan file for the title and body of the pull request, for the branch, and for many checks. The plan file goes in this epic. Most of these checks only make sure that a section of the plan is filled.
- **For the user**: The text of the pull request comes from the page that the maintainer reads. The push still waits for every answer of the maintainer. It still needs a review by an agent that did not write the code, and it still proves the tests.

**Goal.** `cstack publish` takes the title and body of the pull request from the page. It takes the branch, the stops and the "no new behaviour" line from the run state. That line says that a ticket, such as a refactoring, needs no new failing test. The command keeps the proof of the tests and the refusal of a home folder path in public text. It also keeps the option `--checks-only`, which runs the checks without a push. Every reading of the plan file goes.

### Where things are today (read first)

* **The command**: `cstack/src/commands/publish.ts` → `publish()` finds the plan with `locatePlan()` and reads it with `readPlan()` (lines 210-211). `PUBLISH_USAGE` (lines 46-47) still names `--plan <file>`.
* **What #252 changes first**: #252 gives `cstack publish` the option `--run <name>` and a lookup of the run in place of `locatePlan()`. It keeps the plan path in the run state, so `cstack publish` still reads the plan after #252. It moves the run state to `cstack-run/2`, and it updates every mention of `--plan` in the guides.
* **What #254 records**: #254 adds the fields `branch`, `targetBranch`, `stops`, `verdicts` and `noNewBehaviour` to `state.json`. The builder records "no new behaviour" with `cstack report submit no-new-behaviour`. A missed stop is a stop that the kind `stop` with `--moment after-build` opens. `cstack report submit answer` records the answer to the oldest stop that waits.
* **The rules before any push**: `brokenRules()` (lines 82-141) lists every broken rule. It refuses an open blocking question (88-90), and a `Status` other than `ready for review` or a missing `Ready for review at` (91-96). It refuses a unit with no `Cstack-Unit` commit through `buildDone()` and `listUnitCommits()` (98-105). It refuses an empty `## Pull request` section (120-122), and a checked-out branch that differs from the `Branch` line (124-129). Lines 131-136 check the two branch names, and lines 138-139 run the home-folder check.
* **A hidden duty of the unit rule**: When the target branch does not exist, the unit rule is the one that says so, with the advice to run `git branch --track` (lines 102-103). `commitSubjectProblems()` in `cstack/src/publish/commit-subjects.ts` stays silent in that case (lines 16-17), because it counts on the unit rule. It also stays silent when `git log` fails (lines 23-24), for the same reason. Its message at line 37 says that the `Cstack-Unit` line must stay.
* **After the update of the branch**: `noGoneCommit()` refuses a commit hash in the "Review log" or the "Hand-off log" that a rebase made gone (lines 286-290). The branch and the target branch come from the plan header (lines 240-241, 329, 338 and 345). The title and body of a new pull request come from `plan.pullRequest` (line 345).
* **No new behaviour**: Line 301 passes the plan line `No new behaviour:` and `lineInApprovedPlan()` to the check of the new tests. `cstack/src/plan/approved.ts` (lines 11-22) reads the first approved commit of the plan, and `publish.ts` is its only caller. `checkNewTests()` in `cstack/src/publish/new-tests.ts` sets `late` from it (lines 177-182). `newTestLines()` (line 107) and `cstack/src/publish/section.ts` (lines 26-27) print the late notice. `NewTestsRecord.late` lives in `cstack/src/run-state.ts` (lines 78-79). `WAYS_OUT` in `new-tests.ts` (lines 149-150) tells the agent to add the line to `## Implementation units`.
* **The plan file in the check of the new tests**: `listNewTests()` leaves the plan file out of the old code (lines 47-55), because the plan sits on the branch. The page lives in the run folder, outside the worktree, so this exception goes.
* **The old tests and the units**: `listOldTests()` in `cstack/src/publish/old-tests.ts` (lines 86-122) builds two groups. The second group (lines 102-120) runs the version of a test from the newest unit commit that touched it. It finds those commits by their `Cstack-Unit` trailer, through `listUnitCommits()` (line 103). ADR-PVL-C chose these two groups.
* **What stays**: `--checks-only` (lines 324-327), the update of the branch and its tests (lines 240-265), the integration and end-to-end tests (lines 274-283), and both checks at the push. `homeFolderProblems()` in `cstack/src/publish/home-folder.ts` checks the title and the body of the pull request (lines 132-137). Its comment at line 94 still says that the plan names the branch.
* **The independent review**: `newestReviewerReport()` in `cstack/src/report/reports.ts` (line 211) returns the newest saved report of the independent reviewer. `cstack publish` does not read it today.
* **The words around the command**: Exit code 1 of `cstack publish` in `cstack/src/manifest.ts` (line 171) names the plan line `No new behaviour:`. `cstack/guides/resolve-issue/publish.md` names `cstack publish --plan <plan file>` at lines 15, 31, 39, 45, 47, 53 and 55, which #252 changes to `--run`. Its lines 45 and 47 explain the plan line and the unit rule. `cstack/test/guides/publish-guards.test.ts` checks those sentences (lines 47-56, 79-86 and 109-114). `cstack/test/manifest.test.ts` refuses a mention of a flag that the command does not have. Line 97 of `README.md` describes the command with the plan. ADR-PTP-A describes the plan line and the late notice at lines 30-32.
* **What #243 changes first**: #243 makes `pushBranch()` and `updateBranch()` in `cstack/src/publish/branch.ts` tell a real "no" of `git merge-base --is-ancestor` from a failure of git, which exits with code 5. Keep that difference when this ticket changes where the branch comes from.
* **Tests**: The cases of `cstack publish` live in six files, `cstack/test/publish-refusals.test.ts`, `publish-github.test.ts`, `publish-gitlab.test.ts`, `publish-update.test.ts`, `publish-old-tests.test.ts` and `publish-new-tests.test.ts`, which hold 20 `describe` blocks together. `cstack/test/helpers/publish-env.ts` → `makePublishEnv()` (line 140) commits the plan `test/fixtures/plans/ready-for-review.md` (lines 7 and 170) and two unit commits (lines 172-173). The option `plan` rewrites the plan text in 14 cases. The block "refuses while a unit is not done", in `publish-refusals.test.ts`, depends on the plan. So do the two no-new-behaviour cases, in the block "runs the new tests on the old code before the push" of `publish-new-tests.test.ts`, and three reads of `plan.pullRequest`, in the blocks "pushes once and opens the pull request on GitHub" and "updates the section of the checks at every push" of `publish-github.test.ts` and in the block "on GitLab" of `publish-gitlab.test.ts`. `cstack/test/publish-gone-commits.test.ts`, `cstack/test/plan/approved.test.ts`, the unit cases of `cstack/test/old-tests.test.ts` (lines 72-121 and 187-196) and of the block "runs the old tests before the push" in `publish-old-tests.test.ts`, `cstack/test/new-tests.test.ts` (lines 122-124) and `cstack/test/checks-section.test.ts` (lines 84-92) test what goes.
* **Specification**: US-11 AC1 and AC (negative), US-8 AC (negative), US-9 AC5 and AC (negative), and US-3 AC1 in `docs/projects/agents-run-the-ticket.md`. On 2026-12-15, after the specification, the maintainer also decided three things. Each ticket removes the plan code that it replaces. The option `--plan <file>` becomes `--run <name>`. The builder records the "no new behaviour" line with its reason in the run state.

### Scope

1. Keep the option `--run <name>` and the lookup of the run that #252 added. Stop reading the plan path of the run state, and remove `readPlan()` from the command.
2. Take the title and the body of the pull request from the place `## Pull request` of the stored page. Read it with the page reader of #253, in `cstack/src/page/read.ts`. Refuse a place that still holds `not yet`, and an empty title or body. Name the place of the page in the message.
3. Take the branch and the target branch from the fields `branch` and `targetBranch` of the run state. Refuse when one of them is missing. The message says that `cstack next` records them, as #262 makes it do. Keep the check that the checked-out branch is that branch, and the check of the two branch names.
4. Add three rules to `brokenRules()`. The first refuses while a stop of the run state waits for an answer, and names the stop. A missed stop is a stop too, so this rule covers it. The second refuses when the run folder holds no saved report of the independent reviewer, and names `cstack report submit independent-review`. The third refuses a target branch that does not exist, with the advice of lines 102-103.
5. Remove the rules on the open blocking questions, the `Status`, the `Ready for review at` time, the units and the gone commits. Remove `buildDone()` and `noGoneCommit()` from the imports, and the catch of `PlanFormatError` at lines 100-105.
6. Change `commitSubjectProblems()` so that it relies on the new rule about the target branch. When `git log` fails, it reports the failure itself. Remove the sentence about the `Cstack-Unit` line from its message.
7. Read the "no new behaviour" line and its reason from the field `noNewBehaviour` of the run state. Remove `lineInApprovedPlan()`, `cstack/src/plan/approved.ts` and its test. Remove `late` from `NewTestsRecord`, `checkNewTests()`, `newTestLines()` and `checksSection()`. Say "the run state says" in place of "the plan says" in the section of the checks. Make `WAYS_OUT` name `cstack report submit no-new-behaviour`.
8. Remove the `planFile` option of `listNewTests()` and `checkNewTests()`.
9. Remove the second group of `listOldTests()`, which needs the unit commits. Keep the first group, the rule for snapshots and the rerun of a failing file. Add a status line to ADR-PVL-C that says the second group went with the units.
10. Update `cstack/guides/resolve-issue/publish.md`, so that its lines 45 and 47 no longer explain the plan line and the unit rule. Update `publish-guards.test.ts` to match, line 171 of `manifest.ts`, line 97 of `README.md`, and the status line of ADR-PTP-A.
11. Move the fixtures of the tests to the page and the run state, as the first item of Acceptance says.

### Acceptance (TDD)

* `cstack/test/helpers/publish-env.ts`: `makePublishEnv()` creates a run named after a ticket, with `runName()` of #252. It stores a page fixture with `cstack page save`. Its run state names the branch `gambitl/units` and the target `main`, holds no open stop, and has one saved report of the independent reviewer. Its two commits carry no `Cstack-Unit` trailer. The option `plan` becomes two options, `page` and `state`. The cases that used `Status: review` to cause one refusal use an unanswered stop instead.
* The `cstack publish` tests, written first: a run state whose stop waits for an answer is refused, the message names the stop, and nothing is pushed. A missed stop with no answer is refused in the same way. The same run passes once the answer is recorded.
* The `cstack publish` tests: a run state with no saved report of the independent reviewer is refused, and the message names `cstack report submit independent-review`.
* The tests in `publish-github.test.ts`: a new pull request takes the title of the page, and its body starts with the body of the page, then the section of the checks. The hostile title of the block "pushes once and opens the pull request on GitHub" still reaches the forge byte for byte and runs no shell. The cases of the block "refuses the home folder path", in `publish-refusals.test.ts`, still refuse a home folder path in the title and in the body, now taken from the page.
* The `cstack publish` tests: a page whose place `## Pull request` still holds `not yet` is refused, and the message names that place. A checked-out branch that differs from the run state is refused. A run state with no `targetBranch` is refused, and nothing is pushed.
* The tests in `publish-refusals.test.ts`: the case about the target branch, in the block "refusals before any push", moves to the new rule about the target branch. Without a local `main`, the push is refused with the advice `git branch --track main origin/main`. The case about the commit subjects, in the same block, moves to the rule about the commit subjects. A failed `git log` is refused, without that advice.
* The `cstack publish` tests: a branch whose commits carry no `Cstack-Unit` trailer is pushed. The rest of the block "refuses while a unit is not done" goes.
* The tests in `publish-new-tests.test.ts`: with the "no new behaviour" line in the run state, the check of the new tests does not run. The summary and the body of the pull request give its reason. No text says that the line came late.
* `old-tests.test.ts`: a test that one commit of the branch wrote and a later commit changed is not run in its earlier version. The unit cases at lines 72-121 and 187-196, and those of the block "runs the old tests before the push" in `publish-old-tests.test.ts`, go.
* `new-tests.test.ts` and `checks-section.test.ts`: the record has no `late` field, and the section says "the run state says".
* `publish-gone-commits.test.ts` and `plan/approved.test.ts` are deleted with the code that they test.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: a run whose state still holds a plan path, and whose folder holds no page, is refused. The message names the missing page, and `cstack publish` never opens the plan file.
* Negative: the title and the body of the pull request reach `gh` and `glab` as arguments, never through a shell.

**Size: M** · Blocked by: #243, #248, #253, #254, #275 · Feeds: #262

---

### CTO review — the checks that leaned on the units find another place (2026-12-15)

1. The second group of the check of the old tests goes with the units. Without the `Cstack-Unit` trailer, `cstack` cannot tell which commit wrote a test. A test that the branch wrote and then weakened is now left to the independent reviewer. ADR-PVL-C says so in its status line.
2. A missing target branch gets a rule of its own. `commitSubjectProblems()` no longer counts on the unit rule to report it.
3. The rule on the independent review checks only that a saved report exists for the run. It does not ask that the report covers the last commit. The deliver phase commits the documentation and the retrospective after the review, and the tests at the push prove the final code.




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

The ADRs that the epic and the ticket name:

- ADR-ART-A, "The page replaces the plan file": [`docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md`](../decisions/ADR-ART-A-the-page-replaces-the-plan-file.md), written by #253. It describes the page and its three fixed places.
- ADR-ART-B, "What the run state holds": [`docs/decisions/ADR-ART-B-what-the-run-state-holds.md`](../decisions/ADR-ART-B-what-the-run-state-holds.md), written by #252 and extended by #254. It gives the records that this ticket reads.
- ADR-ART-C, "When a run stops for the maintainer": [`docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`](../decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md), written by #251.
- ADR-ART-D, "The shape of a run": [`docs/decisions/ADR-ART-D-the-shape-of-a-run.md`](../decisions/ADR-ART-D-the-shape-of-a-run.md), written by #251.
- ADR-ART-E, "Results of step 3", which #266 writes in A3.
- ADR-PVL-C, "Which old tests the publish step runs": [`docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`](../decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md). This ticket adds a status line to it.
- ADR-PTP-A, "What proves a ticket at the push": [`docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`](../decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md). This ticket updates its status line.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. a run state whose stop waits for an answer is refused, the message names the stop, and nothing is pushed.
2. A missed stop with no answer is refused in the same way.
3. a run state with no saved report of the independent reviewer is refused, and the message names `cstack report submit independent-review`.
4. The hostile title of the block "pushes once and opens the pull request on GitHub" still reaches the forge byte for byte and runs no shell.
5. The cases of the block "refuses the home folder path", in `publish-refusals.test.ts`, still refuse a home folder path in the title and in the body, now taken from the page.
6. a page whose place `## Pull request` still holds `not yet` is refused, and the message names that place.
7. A checked-out branch that differs from the run state is refused.
8. A run state with no `targetBranch` is refused, and nothing is pushed.
9. Without a local `main`, the push is refused with the advice `git branch --track main origin/main`.
10. A failed `git log` is refused, without that advice.
11. with the "no new behaviour" line in the run state, the check of the new tests does not run.
12. No text says that the line came late.
13. a test that one commit of the branch wrote and a later commit changed is not run in its earlier version.
14. Negative: a run whose state still holds a plan path, and whose folder holds no page, is refused. The message names the missing page, and `cstack publish` never opens the plan file.
15. Negative: the title and the body of the pull request reach `gh` and `glab` as arguments, never through a shell.

## Dependencies

clear

## Code mapping

The line numbers of the ticket have moved. This map names each place by its content, as it stands on `main` at commit `5ad3ec7f`.

**Entry point.** `publish()` in `cstack/src/commands/publish.ts` finds the run with `locateRun(deps.cwd, parsed.values.run)`. It then calls `planOfRun(run)` and `readPlan(readFileSync(located.path, "utf8"))`. Everything after that reads `plan.header.Branch`, `plan.header["Target branch"]`, `plan.pullRequest` and `plan.noNewBehaviour`. `located.relative`, the plan path, goes to `checkNewTests()` as `planFile` and to `lineInApprovedPlan()`. `run.state` already holds the run state, read by `locateRun()`, and `run.folder` is the run folder.

**The rules before any push.** `brokenRules(root, plan, deps)` lists every broken rule, and the caller prints them all with exit code 1, after the lines about leftover markers. Its order today is: open blocking questions, `Status`, `Ready for review at`, the unit rule through `buildDone()` and `listUnitCommits()`, the commit subjects, the uncommitted tracked files, the `## Pull request` section, the checked-out branch, the two branch names through `git check-ref-format --branch`, the same branch twice, and `homeFolderProblems()`. The unit rule catches `PlanFormatError` and adds the advice ``Run `git branch --track <target> origin/<target>`, then run `cstack publish` again.`` when `refs/heads/<target>` does not exist.

**The gone commits.** After the tests of the update and the integration and end-to-end tests, `publish()` calls `noGoneCommit()` with `commitOnBranch()`. Both stay in `cstack/src/phases.ts` and `cstack/src/plan/commits.ts`, because the `update-branch` phase and `cstack/src/run-progress.ts` still use them. Only `publish.ts` stops using them, and the WHY comment above that call goes with it.

**The commit subjects.** `commitSubjectProblems()` in `cstack/src/publish/commit-subjects.ts` returns nothing when `commitSubjectPattern` is not set. It calls `targetRef()` from `cstack/src/plan/commits.ts` and returns nothing on `PlanFormatError`, with the comment "The rule about the units reports this problem." It returns nothing when `git log` fails, with the comment "The rule about the units runs the same range and reports a failure." Its message ends with the sentence about the `Cstack-Unit` line.

**The page.** `readPage(text)` in `cstack/src/page/read.ts` gives `pullRequest` as `"not yet"`, `{ title, body }` or `undefined`, and `problems` with a `line`, a `rule` and an optional `place`. The title regex `^Title: (\S.*)$` never gives an empty title, but the body can be empty. `pageFolder(runFolder)` and `PAGE_FILE` in `cstack/src/page/store.ts` give the stored page `<run folder>/page/page.md`. `pageHtml()` in `cstack/src/commands/page-html.ts` reads that file only when `lstat` shows a real folder and a regular file, through a local `isKind()`, and says ``no page is stored for the run <run> yet. Store one with cstack page save <file>.`` otherwise.

**The run state.** `RunState` in `cstack/src/run-state.ts` has the optional fields `stops`, `noNewBehaviour`, `branch` and `targetBranch`. A stop with no `answer` waits. `waitingStop()` gives the waiting stop with the lowest number. `recordBranches()` exists, and nothing calls it before #262. `writeState()` writes a state, and tests may call it directly. `NewTestsRecord.late` is the field to remove.

**The independent review.** `newestReviewerReport(where)` in `cstack/src/report/reports.ts` gives the newest saved record of the kind `independent-review` in `<run folder>/reports/`, or `undefined`. Its `Where` type requires `planFile`, which only filters the list `changedSince`. `saveReport(where, record)` writes a record, and the test helper can use it. `cstack report submit independent-review` still calls `planOfRun()` on `main`, which is outside this ticket.

**The check of the new tests.** `listNewTests(root, targetBranch, planFile?)` and `CheckNewTestsOptions.planFile` leave the plan file out of the old code. `checkNewTests()` sets `late` from `lineInApproved`. `newTestLines()` prints the late line. `WAYS_OUT` tells the agent to add the plan line. `cstack/src/plan/approved.ts` is the only user of `headerValue()` from `cstack/src/measure/moments.ts`, and #260 kept that function only for it.

**The check of the old tests.** `listOldTests()` in `cstack/src/publish/old-tests.ts` returns `{ target, units }`. The second group uses `listUnitCommits()` and `listCommitFiles()`. `OldTestFile` has a field `units`. `checkOldTests()` runs `[listed.target, listed.units]` as two groups, with the comment "The second pass puts back the versions of the unit commits". The rule for snapshots, `oldTestRuns()`, and the rerun of a failing file stay.

**The section of the checks.** `newTestsPart()` in `cstack/src/publish/section.ts` writes "the plan says" and the late sentence.

**The words around the command.** The manifest entry of `cstack publish` in `cstack/src/manifest.ts` names the plan in exit codes 1 and 3. In `cstack/guides/resolve-issue/publish.md`, the part "Exit code 1" has three paragraphs. The first names an open blocking question. The second explains the plan line `No new behaviour:`. The third explains the unit rule. `cstack/test/guides/publish-guards.test.ts` checks the first two by their exact words. In `README.md`, the long line about `cstack publish` describes the plan, the unit rule, the plan line, the late notice, the unit version of an old test, the body of the plan and the gone commits. The line about implementers says that `cstack publish` reads the `Cstack-Unit` line. ADR-PTP-A and ADR-PVL-C each have one `Status:` line.

**The tests.** `makePublishEnv()` in `cstack/test/helpers/publish-env.ts` commits the plan fixture `cstack/test/fixtures/plans/ready-for-review.md` as `docs/plans/ready.md`. It calls `createRun()` with the plan, and makes two commits with `Cstack-Unit` trailers through `commitFiles()`. `RUN_NAME` is `"7"` and `BRANCH` is `"gambitl/units"`. The commit subject cases use the pattern `^(docs|feat)(\([a-z]+\))?: `, so the commits of the helper must keep subjects of that form. The cases that rewrite the plan live in `publish-refusals.test.ts` (the blocks "refusals before any push", "refuses while a unit is not done", "input errors" and "refuses the home folder path"), `publish-github.test.ts`, `publish-gitlab.test.ts` and `publish-new-tests.test.ts`. `publish-old-tests.test.ts` has three cases that use a unit commit, including the snapshot case that runs a file "once for each version". `publish-new-tests.test.ts` has two cases about the plan file on the disk. `old-tests.test.ts` has five unit cases. `new-tests.test.ts` and `checks-section.test.ts` each test the late field once.

**Risks.** `publish.ts` changed 28 times in its last 30 commits, and its tests changed with it 22 times, so the rewrite of the fixture touches about 150 cases in seven files. The machine is busy, so a slow case can pass the timeout of vitest. A missing `branch` or `targetBranch` makes the other branch rules impossible to run, so they must skip instead of crashing. `cstack publish` on `main` refuses every real run until #262 records the branches, which the epic accepts.

**Governing decisions.** ADR-PTP-A (the proof at the push and the line "no new behaviour"), ADR-PVL-C (the two groups of the old tests and the snapshots), ADR-ART-A (the page and its fixed places), ADR-ART-B (the run state, its records and `--run`), and the rule of #243 in `cstack/src/publish/branch.ts`. The WHY comments of `new-tests.ts` and `old-tests.ts` name ADR-PTP-A and ADR-PVL-C, and they stay.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `cstack publish` finds the plan file of the run right after it finds the run. Source: `cstack/src/commands/publish.ts`, line 212: "    const located = { root: run.root, ...planOfRun(run) };"
- The run state can hold the line "no new behaviour" with its reason. Source: `cstack/src/run-state.ts`, line 79: "  noNewBehaviour?: NoNewBehaviourRecord;"
- The run state can hold the branch of the run. Source: `cstack/src/run-state.ts`, line 81: "  branch?: string;"
- The run state can hold the target branch of the pull request. Source: `cstack/src/run-state.ts`, line 83: "  targetBranch?: string;"
- The record of the check of the new tests has the field `late`, which this ticket removes. Source: `cstack/src/run-state.ts`, line 132: "  late?: boolean;"
- `waitingStop()` already gives the waiting stop with the lowest number. Source: `cstack/src/run-state.ts`, line 264: "export function waitingStop(state: RunState): StopRecord | undefined {"
- The page reader gives the place `## Pull request` as `not yet`, a title and a body, or nothing when the place is missing or badly written. Source: `cstack/src/page/read.ts`, line 13: "  pullRequest: { title: string; body: string } | "not yet" | undefined;"
- The stored page is the file `page.md` of the page folder of the run. Source: `cstack/src/page/store.ts`, line 7: "export const PAGE_FILE = "page.md";"
- The place type of the saved reports requires a plan path today. Source: `cstack/src/report/reports.ts`, line 23: "  planFile: string;"
- `cstack report submit independent-review` still finds the plan of the run on `main`, and this ticket does not change it. Source: `cstack/src/commands/report-submit.ts`, line 95: "    const where = { root: located.root, run: located.run, planFile: planOfRun(located).relative };"
- The phase `update-branch` still uses the check of the gone commits, so it stays in `phases.ts`. Source: `cstack/src/phases.ts`, line 220: "  phase("update-branch", "9", EXEC, ["independent-review"], { done: allOf(noGoneCommit) }),"
- `commitSubjectProblems()` stays silent when the target branch cannot be read, because it counts on the unit rule. Source: `cstack/src/publish/commit-subjects.ts`, line 17: "    if (error instanceof PlanFormatError) return [];"
- `commitSubjectProblems()` stays silent when `git log` fails. Source: `cstack/src/publish/commit-subjects.ts`, line 24: "  if (!log.ok) return [];"
- The second group of the old tests finds its commits through their `Cstack-Unit` trailer. Source: `cstack/src/publish/old-tests.ts`, line 104: "  for (const [unit, hashes] of Object.entries(listUnitCommits(root, targetBranch).units)) {"
- The check of the new tests leaves the plan file out of the old code. Source: `cstack/src/publish/new-tests.ts`, line 55: "    if (file === planFile) continue;"
- `approved.ts` is the last user of `headerValue()`. Source: `cstack/src/plan/approved.ts`, line 2: "import { GIT_OPTIONS, headerValue } from "../measure/moments.js";"
- `cstack page html` reads the stored page only when the page folder is a real folder and the page is a regular file. Source: `cstack/src/commands/page-html.ts`, line 43: "    if (!isKind(folder, "folder") || !isKind(pagePath, "file")) {"
- The test helper makes its commits with a `Cstack-Unit` trailer today. Source: `cstack/test/helpers/publish-env.ts`, line 178: "  commitFiles(repo, ["src/a1.ts"], 1);"

## Decisions

- The decisions of this ticket are already made, in its body, its section "CTO review" and its comments. `cstack publish` takes the title and the body of the pull request from the place `## Pull request` of the stored page. It takes the branch, the target branch, the stops and the record `noNewBehaviour` from the run state. It refuses while a stop waits for an answer, when no saved report of the independent reviewer exists, and when the target branch does not exist. The second group of the check of the old tests goes with the units, and the independent reviewer now checks a test that the branch weakened. Every reading of the plan file goes. The maintainer took these decisions on 2026-12-15, so do not ask about them again. (2026-12-16, from the brief of the run)
- The user leads like a CTO, without micromanagement. A ticket that reaches its pull request with no question is the normal case. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. The refusals of `cstack publish` guard the push, but the ticket and its CTO review already decide them. So ask only when you find something that they did not foresee. (2026-12-16, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-16, from the brief of the run)
- This ticket adds cases that fail on the old code, so `## Implementation units` has no `No new behaviour:` line. The first is a case where the run state holds a stop that waits for an answer, and `cstack publish` must refuse it. `cstack publish` 0.7.0 proves the ticket with it at the push. (2026-12-16, from the brief of the run)
- `cstack publish` runs the old version of each changed or deleted test file on the new code. A failure there is information for the pull request, and it never blocks the push. The pull request says what `cstack publish` really printed, never a forecast, and explains each kind of failure in one sentence. (2026-12-16, from the brief of the run)
- When `cstack publish` exits with an error, follow the publish guide, and send the problem to the coordinator before you do anything else. Never fix `cstack` in this branch to get past it, and never publish with the build of this branch. (2026-12-16, from the brief of the run)
- Ticket #259 belongs to epic #245, "Agents run the ticket", in milestone A2, "The new resolve-issue". The specification is `docs/projects/agents-run-the-ticket.md`. Read the epic and user stories US-3, US-8, US-9 and US-11 before you plan. Read every comment on #259 too. The first comment, from #243, says how `cstack/src/publish/branch.ts` tells a real "no" from a failure of git. The second, from #275, says where the blocks of the `cstack publish` tests now live. The third, from #253, describes the page and `readPage()`. The fourth, from #254, gives the records of the run state that this ticket reads. (2026-12-16, from the brief of the run)
- #252, #275, #253, #254, #255, #256, #257 and #260 have merged. #252 added `locateRun()` in `cstack/src/run-locate.ts`, `runName()` in `cstack/src/run-state.ts`, and the option `--run <name>` on every command. #275 split the tests of `cstack publish` into six files named `cstack/test/publish-<topic>.test.ts`. #253 added `cstack page save` and the page reader `readPage()`. #254 added the stops, the verdicts, the answers, the branches and the record `noNewBehaviour` to the run state, and new kinds of `cstack report submit`. #255 added `cstack page html`. #256 gave the CTO advisor its two moments. #257 added the builder prompt `cstack/skills/resolve-issue/agents/builder.md`. #260 moved `cstack measure` to the run state. (2026-12-16, from the brief of the run)
- Keep the rule of #243 in `pushBranch()` and `updateBranch()` of `cstack/src/publish/branch.ts`. Only exit code 1 of `git merge-base --is-ancestor` means "no", and any other result stops `cstack publish` with exit code 5, through the private helper `isAncestor()`. (2026-12-16, from the first comment on the ticket)
- `readPage(text)` in `cstack/src/page/read.ts` returns `facts`, `decisions`, `pullRequest`, `visuals` and `problems`. The value `pullRequest` is `"not yet"`, an object with `title` and `body`, or `undefined` when the place is missing or badly written. The three place names are in `PAGE_PLACES`, and they stay in English in every language of the page. `cstack page save <file> [--run <name>]` stores the page in `<run folder>/page/` as `page.md`, and `pageFolder(runFolder)` in `cstack/src/page/store.ts` gives that folder. A page can change after a save, because the agents save it again during the build. (2026-12-16, from the third comment on the ticket)
- The optional fields of `RunState` are `stops`, `verdicts`, `noNewBehaviour`, `branch` and `targetBranch`. A stop holds `number`, `time`, `topic`, `question`, an optional `moment` and an optional `answer` with `time` and `text`. `noNewBehaviour` holds `reason` and `time`. `waitingStop()` gives the stop that `answer` will close. The state has no lock, so a command that writes it reads it fresh and writes it back at once. `recordBranches(cwd, run, branch, targetBranch)` exists, and nothing calls it before #262. (2026-12-16, from the fourth comment on the ticket)
- The line numbers of the ticket have moved since it was written, because these merges changed many of the files that it names. Find each place by its content, never by its line number. (2026-12-16, from the brief of the run)
- Four tickets run at the same time, each in its own worktree: #258, #259, #261 and #284. #258 rewrites the prompt of the independent reviewer only. #261 rewrites `cstack/skills/resolve-issue/settled-decisions.md`. #284 adds a warning to `cstack measure`. The only file this ticket shares with them is `README.md`. This ticket changes only the sentence about `cstack publish` there, and #284 changes only the section "Measure a run". In a shared file, change only what this ticket needs, and never reorder or reformat what is already there. (2026-12-16, from the brief of the run)
- When another of these tickets merges first, `cstack publish` brings this branch up to date with `main`. When the update meets a conflict in a shared file, keep both sides, because each side is the work of one ticket. Then run `npm run typecheck` in `cstack/` before the tests. If a conflict touches more than such additions, stop and tell the coordinator. (2026-12-16, from the brief of the run)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. Never change `.cstack/settings.json` in this branch. (2026-12-16, from the brief of the run)
- A commit that changes code, prompts or tests uses its layer label as scope, such as `feat(cli): ...`, and a fix after a review keeps that scope. Commit code and documentation separately. Commit the status lines of ADR-PVL-C and ADR-PTP-A apart from the code. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-16, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-16, from the brief of the run)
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
- `publish()` keeps `locateRun()` and `--run <name>`, and never calls `planOfRun()` or `readPlan()`. It takes the branch from `run.state.branch`, the target branch from `run.state.targetBranch`, the stops from `run.state.stops` and the line "no new behaviour" from `run.state.noNewBehaviour`, all read once by `locateRun()` at the start. A field `plan` in the run state is ignored. (2026-12-16, an assumption not asked, from scope points 1, 3 and 7)
- Add `readStoredPage(runFolder)` to `cstack/src/page/store.ts`. It returns the text of `<run folder>/page/page.md`, or `undefined` when `lstat` shows that the page folder is not a real folder or the page is not a regular file. `cstack page html` uses it in place of its own `isKind()` checks, with the same message as today. `cstack publish` uses it and reads the text with `readPage()`. (2026-12-16, an assumption not asked, to reuse the check of `cstack page html`)
- `brokenRules()` takes the root, the run, the text of the stored page or `undefined`, and the deps. It keeps one list of problems, and the caller still prints every problem with exit code 1 after the lines about leftover markers. The order of the rules is: the waiting stops, the report of the independent reviewer, the missing branch fields, the uncommitted tracked files, the place `## Pull request`, the checked-out branch, the two branch names, the same branch twice, the target branch that does not exist, the commit subjects, and the home folder. (2026-12-16, an assumption not asked, from scope points 2 to 6)
- The rule on the stops adds one problem for each stop with no `answer`, by its number: ``Stop <n>, about <topic>, still waits for an answer: "<the first line of its question>". Record the answer with `cstack report submit answer`, then run `cstack publish` again.`` The topic and the question pass through `plain()` of `cstack/src/publish/home-folder.ts`, so no control character reaches the terminal. A missed stop, which has the moment `after-build`, gets the same sentence. (2026-12-16, an assumption not asked, from scope point 4)
- The rule on the independent review calls `newestReviewerReport()` of `cstack/src/report/reports.ts` with the root and the run. Make `planFile` optional in its type `Where`, and pass no plan path. When it returns nothing, the problem is ``The run <run> holds no saved report of the independent reviewer. The reviewer saves it with `cstack report submit independent-review`.`` Any saved record of the kind `independent-review` counts, even one saved before its test run, as the CTO review of the ticket says. (2026-12-16, an assumption not asked, from scope point 4 and the CTO review)
- `cstack publish` refuses a line "no new behaviour" that the run state recorded after the newest saved report of the independent reviewer. The rule runs right after the rule on the independent review, and only when both `run.state.noNewBehaviour` and a report from `newestReviewerReport()` exist. It refuses when `Date.parse()` of the time of the line is greater than `Date.parse()` of the time of that report. Equal times, and a time that does not parse, give no problem. The problem is ``The run state records the line "no new behaviour" at <time of the line>, after the newest report of the independent reviewer at <time of the report>. Launch the independent reviewer again, so that it checks the reason, then run `cstack publish` again.`` A test records the line after the saved report and expects exit code 1, this message and no push. This case fails on the old code, which reads no line from the run state. (2026-12-16, the user, through the coordinator)
- The user kept the seven defaults of the question round, which are the lines of this section marked "an assumption not asked". (2026-12-16, the user, through the coordinator)
- The user confirmed the fifteen negative criteria as they are. (2026-12-16, the user, through the coordinator)
- Ticket #262 makes `cstack report submit independent-review` save a review for a run whose state holds no plan path. The question stays in the pull request, and a comment on #262 says so. (2026-12-16, the user, through the coordinator)
- The pull request body explains each kind of old test failure that the check at the push lists, in one sentence each. (2026-12-16, from the coordinator)
- When the run state holds no `branch`, the problem is ``The run state holds no branch. `cstack next` records the branch and the target branch of the run.`` When it holds no `targetBranch`, the problem is ``The run state holds no target branch. `cstack next` records the branch and the target branch of the run.`` Each later rule runs only when the fields it needs exist. The checked-out branch needs `branch`. The commit subjects, the home folder and the target branch that does not exist need `targetBranch`. The same branch twice needs both. (2026-12-16, an assumption not asked, from scope point 3)
- The place `## Pull request` gives these problems. With no stored page: ``No page is stored for the run <run>, so the pull request has no title and no body. Store the page with `cstack page save <file>`.`` With `not yet`: ``The place `## Pull request` of the page still holds `not yet`. Write the title and the body of the pull request there, then store the page again with `cstack page save <file>`.`` With `undefined`: ``The place `## Pull request` of the page is missing or badly written:`` followed by the line and the rule of each problem of `readPage()` whose place is `Pull request`. With a body that is empty after `trim()`: ``The place `## Pull request` of the page has an empty body.`` (2026-12-16, an assumption not asked, from scope point 2)
- The messages about the branches name the run state instead of the plan. A detached HEAD gives ``HEAD is detached, but the run state names the branch <branch>. Check out that branch.`` Another branch gives ``The checked-out branch is <current>, but the run state names the branch <branch>.`` A bad name gives ``The run state names the branch "<name>", which git does not accept as a branch name.`` or the same sentence with "the target branch". The same name twice gives ``The run state names the same branch, <branch>, as the branch and the target branch.`` (2026-12-16, an assumption not asked, from scope point 3)
- The rule on the target branch runs only when the target name passes `git check-ref-format --branch` and does not start with `-`. It checks `git rev-parse --verify --quiet refs/heads/<target>`. When that fails, the problem is ``The target branch <target> does not exist in this repository. Run `git branch --track <target> origin/<target>`, then run `cstack publish` again.`` (2026-12-16, an assumption not asked, from scope point 4)
- `commitSubjectProblems()` still returns nothing when `targetRef()` throws `PlanFormatError`, with the comment "The rule about the target branch reports this problem." When `git log` fails, it returns one problem: ``cstack could not read the commits of the branch to check their subjects: git log failed: <the first line of the error output of git, through plain()>.`` Its message drops the last sentence about the `Cstack-Unit` line. `targetRef()` stays in `cstack/src/plan/commits.ts`, because the checks of the new and the old tests use it too. (2026-12-16, an assumption not asked, from scope point 6)
- Remove `noGoneCommit()` and `buildDone()` from the imports of `publish.ts`, with `commitOnBranch()`, `listUnitCommits()`, `PlanFormatError`, `readPlan()`, `planOfRun()` and `lineInApprovedPlan()`, and the WHY comment about the gone commits. `noGoneCommit()`, `buildDone()`, `commitOnBranch()` and `listUnitCommits()` stay where they are, because `cstack next` still uses them. (2026-12-16, an assumption not asked, from scope point 5 and the code mapping)
- Delete `cstack/src/plan/approved.ts` and `cstack/test/plan/approved.test.ts`. Remove `headerValue()` and its comment from `cstack/src/measure/moments.ts`, because `approved.ts` was its last user, and stop exporting `GIT_OPTIONS`, which only that file still uses. (2026-12-16, an assumption not asked, from scope point 7 and the decision of #260 to keep them until this ticket)
- Remove the field `late` from `NewTestsRecord`, the option `lineInApproved` from `CheckNewTestsOptions`, the late line of `newTestLines()` and the late sentence of `checksSection()`. The section says ``This check did not run, because the run state says that this ticket adds no new behaviour: <reason>``. `WAYS_OUT` becomes ``Write or fix a test that fails without the code of this branch. When the ticket adds no new behaviour, such as a refactoring or a change of documentation, record it with `cstack report submit no-new-behaviour`, with the reason on standard input.`` (2026-12-16, an assumption not asked, from scope point 7)
- Remove the option `planFile` of `CheckNewTestsOptions` and the third argument of `listNewTests()`, with the comment about the plan file. (2026-12-16, an assumption not asked, from scope point 8)
- `listOldTests()` returns `{ target }` only. Remove the field `units` of `OldTests` and of `OldTestFile`, the second group with its uses of `listUnitCommits()` and `listCommitFiles()`, and its comment. `checkOldTests()` runs the target group only. The doc comments of both functions name only the files that the branch changed or deleted since the merge base. (2026-12-16, an assumption not asked, from scope point 9)
- In `cstack/test/helpers/publish-env.ts`, `makePublishEnv()` writes the run state with `writeState()`: format `RUN_FORMAT`, the run `runName("#7")`, the ticket `#7`, no phase, the branch `gambitl/units` and the target `main`. It stores the new fixture `cstack/test/fixtures/pages/ready.md` with `pageSave()` from a folder outside the repository, and saves one record of the kind `independent-review` with `saveReport()`. Its two commits keep the subjects `feat(cli): add a1` and `docs: add x`, without a trailer, so the commit subject cases still match. The options `page` and `state` rewrite the page text, with the home folder as second argument, and the run state before it is written. `PLAN_PATH` and the import of the plan reader go from the helper. (2026-12-16, an assumption not asked, from the first item of the acceptance)
- The page fixture `cstack/test/fixtures/pages/ready.md` has the three places. `## Sourced facts` and `## Decisions taken alone` hold `none` and one decision. `## Pull request` holds `Title: feat(cli): read the page` and a body of "Some words.", a fenced `bash` block with the line `## not a heading of the page`, a heading `## Summary` and the line "It reads the page.". (2026-12-16, an assumption not asked, so the hostile title and home folder cases keep a body with a code block)
- The negative case about a plan path writes a run state whose `plan` names `docs/plans/ready.md`, a file that does not exist, and stores no page. `cstack publish` exits with 1, names the missing page, and pushes nothing. On the old code it exits with 3, because the plan file does not exist. A second case reads the source of `cstack/src/commands/publish.ts` and of every file in `cstack/src/publish/`, and finds no `readPlan`, `planOfRun` or `approved.js`. (2026-12-16, an assumption not asked, from the negative criteria)
- The cases that proved the removal of the units fail on the old code this way. In `old-tests.test.ts`, a test that a commit with the trailer `Cstack-Unit: 1` wrote and a later commit changed gives no entry at all from `listOldTests()`. In `publish-old-tests.test.ts`, the same branch runs no old test file and prints that there was nothing to check. A branch whose commits carry no trailer is pushed. (2026-12-16, an assumption not asked, from the acceptance)
- In `publish-new-tests.test.ts`, remove the case "keeps the plan file on the disk during the check", and the case "says that the line was added after the approval of the plan". Remove the plan file from the title and the checks of the case "runs the test files without a patch when the branch changes only test files and the plan file". The case of the line "no new behaviour" records it in the run state, and checks the summary, the body and that no text says the line came late. Delete `cstack/test/publish-gone-commits.test.ts`. (2026-12-16, an assumption not asked, from the acceptance)
- In `cstack/guides/resolve-issue/publish.md`, the sentence at the top that says `cstack publish` opens the pull request "with the title and body of the plan file" says "with the title and body of the page" instead. The part "Exit code 1" changes three places. The sentence about an open blocking question names a stop that still waits for an answer instead. The two sentences about the plan line become one sentence that records the line with `cstack report submit no-new-behaviour --run <run name>`, with the reason on standard input, and one sentence that says the summary and the pull request show the reason. The paragraph about a unit with no commit goes. `publish-guards.test.ts` checks the new sentences and checks that the part no longer names `## Implementation units` or a unit with no commit. Check each new sentence with `node cstack/scripts/check-wording.ts` first. (2026-12-16, an assumption not asked, from scope point 10)
- In `cstack/src/manifest.ts`, exit code 1 of `cstack publish` ends with "and the run state does not record the line \"no new behaviour\"", and exit code 3 no longer names the plan file. (2026-12-16, an assumption not asked, from scope point 10)
- In `README.md`, change only the sentences of the line about `cstack publish` that describe the plan, the unit rule, the plan line, the late notice, the version of a unit commit, the body of the plan and the gone commits. Add the three new refusals and say that the title and the body come from the place `## Pull request` of the page. In the line about the commit of an implementer, write that `cstack` reads the `Cstack-Unit` line, instead of `cstack publish`. Change nothing else in `README.md`, because #284 changes its section "Measure a run". (2026-12-16, an assumption not asked, from scope point 10 and the brief of the run)
- Add one sentence to the `Status:` line of ADR-PVL-C: the second group, which ran the version of a unit commit, went with the units on 2026-12-16 in #259, and the independent reviewer now checks a test that the branch wrote and then weakened. Add one sentence to the `Status:` line of ADR-PTP-A: since #259, the run state holds the line "no new behaviour", the builder records it with `cstack report submit no-new-behaviour`, and the notice of a late line and `cstack/src/plan/approved.ts` went. Commit both in one `docs` commit, apart from the code. (2026-12-16, an assumption not asked, from scope points 9 and 10 and the brief of the run)

## Architecture

The approach is locked by the ticket, its CTO review and the answers of the question round, so no architecture choice remains. No new decision since the question round.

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

### Unit 1: Stop reading the approved plan and the plan file in the check of the new tests
- Minimum code: In `cstack/src/publish/new-tests.ts`, remove the option `planFile` of `CheckNewTestsOptions`, the third argument of `listNewTests()` with its comment about the plan file, the option `lineInApproved`, the line of `checkNewTests()` that sets `late`, and the late line of `newTestLines()`. Give `WAYS_OUT` the text of `## Decisions`. Remove `late` from `NewTestsRecord` in `cstack/src/run-state.ts`. In `cstack/src/publish/section.ts`, the part of the new tests says "the run state says" and drops the late sentence. In `cstack/src/commands/publish.ts`, pass neither `planFile` nor `lineInApproved`, and remove the import of `lineInApprovedPlan`. `publish()` still takes the line from the plan until unit 4. Delete `cstack/src/plan/approved.ts` and `cstack/test/plan/approved.test.ts`. Remove `headerValue()` and its comment from `cstack/src/measure/moments.ts`, and stop exporting `GIT_OPTIONS`. Tests: `cstack/test/new-tests.test.ts` checks that `newTestLines()` prints only `publish: new tests: no new behaviour on commit abcdef1: a rename` for the line "no new behaviour", and calls `listNewTests()` with two arguments. `cstack/test/checks-section.test.ts` checks the sentence `This check did not run, because the run state says that this ticket adds no new behaviour: a rename` and that the section never holds "after the approval of the plan". In `cstack/test/publish-new-tests.test.ts`, the constant `WAYS_OUT` takes the new text, and the cases "says that the line was added after the approval of the plan" and "keeps the plan file on the disk during the check, so cstack marker fix still finds the plan" go. The case "runs the test files without a patch when the branch changes only test files and the plan file" loses the plan file from its title and its checks. The case of the line "no new behaviour" checks the new sentence in the body, and that no output and no body says "after the approval of the plan".
- Refactor: none
- Commit message: `feat(cli): stop reading the approved plan and the plan file in the check of the new tests`
- Depends on: none

### Unit 2: Run only the version on the target branch of an old test
- Minimum code: In `cstack/src/publish/old-tests.ts`, `listOldTests()` returns `{ target }` only, as `## Decisions` says. Remove the second group, the field `units` of `OldTests` and of `OldTestFile`, the imports of `listUnitCommits()` and `listCommitFiles()`, and the comment about the second pass. `checkOldTests()` runs the target group only. Tests: in `cstack/test/old-tests.test.ts`, the five unit cases go. They are "lists a test file that a later commit changed in its version from the newest unit commit that touched it", "leaves out a unit test whose version equals HEAD and a test file that its newest unit commit deleted", "lists a unit test that a later commit deleted, as a file that HEAD lacks", "leaves out a unit test that differs from HEAD only because a merge of the target branch changed it" and "marks a snapshot of a unit commit with the test file that owns it". The other cases stop checking `units`. A new case commits `test/u.test.ts` with the trailer `Cstack-Unit: 1`, changes it in a later commit, and expects `Object.values(listOldTests(dir, "main")).flat()` to be empty. In `cstack/test/publish-old-tests.test.ts`, the three cases that make a unit commit go. They are "runs the version of unit 1 of a test that a review fix changed", "runs the version of unit 1 of a test that a review fix deleted" and "runs a test file that changed together with its snapshot once for each version". A new case builds the same branch as the first of them. It checks that no old test file runs, that the output holds `cstack publish: no old test changed, so there was nothing to check.`, and that the branch is pushed.
- Refactor: none
- Commit message: `feat(cli): run only the version on the target branch of an old test before the push`
- Depends on: none

### Unit 3: Read the stored page of a run in one place
- Minimum code: Add `readStoredPage(runFolder)` to `cstack/src/page/store.ts`, as `## Decisions` says. `cstack page html` uses it in place of its local `isKind()` checks of the folder and the page, and keeps its message for a page that is not stored. Tests in a new `cstack/test/page/store.test.ts`: the function returns the text of a page stored in a real folder. It returns `undefined` when the page folder is missing, when the page is missing, when the page is a symbolic link to a file, and when the page folder is a symbolic link to a folder that holds a page. `cstack/test/page-html.test.ts` still passes unchanged.
- Refactor: none
- Commit message: `refactor(cli): read the stored page of a run in one place`
- Depends on: none

### Unit 4: Let cstack publish read the page and the run state
- Minimum code: In `cstack/src/commands/publish.ts`, `publish()` stops calling `planOfRun()` and `readPlan()`, and reads the stored page with `readStoredPage()`. `brokenRules()` follows every line of `## Decisions` about the rules: their order, the waiting stops, the report of the independent reviewer, the line "no new behaviour" recorded after that report, the missing branch fields, the place `## Pull request`, the messages about the branches, the target branch that does not exist, and the commit subjects. The branch, the target branch and the line "no new behaviour" come from the run state everywhere in `publish()`. Remove the check of the gone commits and every import that `## Decisions` names. In `cstack/src/publish/commit-subjects.ts`, report a failed `git log` and drop the sentence about the `Cstack-Unit` line. In `cstack/src/publish/home-folder.ts`, the comment of `homeFolderProblems()` names the run state instead of the plan. Make `planFile` optional in `Where` of `cstack/src/report/reports.ts`. In `cstack/src/manifest.ts`, change the texts of exit codes 1 and 3 of `cstack publish`. Rewrite `cstack/test/helpers/publish-env.ts` and add `cstack/test/fixtures/pages/ready.md`, as `## Decisions` says, and move every case of the `cstack publish` tests from the option `plan` to the options `page` and `state`. The cases that used `Status: review` to cause one refusal use a stop with no answer instead. Delete `cstack/test/publish-gone-commits.test.ts`. Tests, the first written before the code: a run state whose stop waits for an answer is refused with exit code 1, the message names the stop, and nothing is pushed. A missed stop, with the moment `after-build` and no answer, is refused the same way. The same run is pushed once the answer is recorded. A run with no saved report of the independent reviewer is refused, and the message names `cstack report submit independent-review`. A line "no new behaviour" recorded after the newest report is refused with its message, and nothing is pushed. A new pull request takes the title of the page, and its body starts with the body of the page, a blank line, then the section of the checks. The hostile title and the home folder cases keep their checks, with the title and the body taken from the page. A page whose place `## Pull request` holds `not yet` is refused, and the message names that place. A checked-out branch that differs from the run state is refused. A run state with no `targetBranch` is refused, and nothing is pushed. Without a local `main`, the push is refused with ``Run `git branch --track main origin/main`, then run `cstack publish` again.`` With a `commitSubjectPattern` set and a failed `git log`, the push is refused with the new message and without that advice. A branch whose commits carry no `Cstack-Unit` trailer is pushed. The line "no new behaviour" in the run state skips the check of the new tests, and the summary and the body give its reason. The negative case about a plan path and the source check follow `## Decisions`. The block "refuses while a unit is not done" goes, except its two cases about the target branch and `git log`, which move to the block "refusals before any push". The case "gives 3 for a missing plan file" becomes "gives 3 for a run that does not exist".
- Refactor: none
- Commit message: `feat(cli): let cstack publish read the page and the run state`
- Depends on: 1, 2, 3
Run the whole suite before the commit, because this unit changes about 150 cases in seven files. When a case passes its five-second timeout during the full run, run its file alone before you look for a bug.

### Unit 5: Describe the refusals of cstack publish that read the page and the run state in the publish guide
- Minimum code: In `cstack/guides/resolve-issue/publish.md`, change the sentence at the top about the title and the body, and the part "Exit code 1", as `## Decisions` says. The new part "Exit code 1" reads: "Read the reasons. A stop that still waits for an answer leads to a needs-decision report that names it. A reason about commit subjects that do not match `commitSubjectPattern` leads to a needs-decision report that lists those commits, because only the user may rewrite them. Fix any other reason, and run the command again." Then a blank line, then: "A reason can say that the new and changed tests prove no change, because none of their cases fails on the old code or because the branch adds or changes no test file. Write or fix a test that fails without the code of the branch, in a fix commit, and run `cstack publish --run <run name>` again. When the ticket adds no new behaviour, such as a refactoring or a change of documentation, record it instead with `cstack report submit no-new-behaviour --run <run name>`, with the reason on standard input. The summary and the pull request show this reason." The paragraph about a unit with no commit goes. Tests: `cstack/test/guides/publish-guards.test.ts` checks the new sentences word for word, including "A stop that still waits for an answer leads to a needs-decision report that names it. A reason about commit subjects", and checks that the part "Exit code 1" no longer holds `## Implementation units`, "No new behaviour: <the reason>" or "has no commit with its trailer". Run `node cstack/scripts/check-wording.ts` on the new sentences before they go in, and run `cstack/test/skill-size.test.ts` and `cstack/test/e2e/no-orca.test.ts` after.
- Refactor: none
- Commit message: `feat(skill): describe the refusals of cstack publish that read the page and the run state`
- Depends on: 4

### Unit 6: Describe cstack publish with the page and the run state in the README
- Minimum code: In `README.md`, change only the sentences that `## Decisions` names, in the line about `cstack publish` and in the line about the commit of an implementer. The line about `cstack publish` no longer holds the word "plan". It says that the branch and the target branch come from the run state, that the title and the body come from the place `## Pull request` of the page that `cstack page save` stored, and that `cstack publish` refuses a stop that waits for an answer, a run with no saved report of the independent reviewer, a line "no new behaviour" recorded after that report, a target branch that does not exist, and a page that is missing or still holds `not yet`. It says that `cstack report submit no-new-behaviour` records the line "no new behaviour". It drops the unit rule, the late notice, the version of a unit commit and the gone commits. Change nothing in the section "Measure a run".
- Refactor: none
- Commit message: `docs: describe cstack publish with the page and the run state in the README`
- Depends on: 4

### Unit 7: Record in ADR-PVL-C and ADR-PTP-A what moved to the run state
- Minimum code: Add one sentence to the `Status:` line of `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md` and one to the `Status:` line of `docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`, as `## Decisions` says. Change no other line of either record.
- Refactor: none
- Commit message: `docs: record in ADR-PVL-C and ADR-PTP-A what moved to the run state`
- Depends on: 1, 2

## Documentation duties

- `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`: applies, written to its `Status:` line by unit 7.
- `docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`: applies, written to its `Status:` line by unit 7.
- README: applies, written to the line about `cstack publish` and the line about the commit of an implementer in `README.md` by unit 6.
- Ticket comment on #259: applies, a comment that says what `cstack publish` now reads and refuses.
- Comment on #262, which this ticket feeds: applies. It says that `cstack publish` refuses every run until `cstack next` records `branch` and `targetBranch` with `recordBranches()`, and that the publish guide still describes the plan file in its other parts.
- Comment on #258, which rewrites the prompt of the independent reviewer: applies. It says that the reviewer now checks a test that the branch wrote and then weakened, and the reason of the line "no new behaviour", and that `cstack publish` refuses that line when it was recorded after the newest report of the reviewer.
- Specification page `docs/projects/agents-run-the-ticket.md`: does not apply, because this ticket follows US-11 AC1, US-8 AC (negative) and US-9 AC5 without changing them.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: A late line "no new behaviour"
Should `cstack publish` refuse the push when the run state records the line "no new behaviour" after the newest saved report of the independent reviewer? The rule would compare the time of the line with the time of that report, and its message would ask to launch the independent reviewer again.
- For: the user
- Answer: yes, refuse a line recorded after the newest review, so the push waits for a new independent review. Source: the user, through the coordinator, 2026-12-16

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- `cstack publish` also refuses the push when the run state records the line "no new behaviour" after the newest saved report of the independent reviewer. Blocking question: 1

## Review log

Impact notes. The removed symbols (`lineInApprovedPlan`, `approved.ts`, `headerValue`, `late`, the `planFile` option, the unit group of `listOldTests()`) have no caller left in `cstack/src` or `cstack/test`. `noGoneCommit`, `buildDone`, `commitOnBranch`, `listUnitCommits` and `listCommitFiles` stay, because `cstack next` and `run-progress` use them. The body of ADR-PTP-A still describes the late notice, and only its Status line changed, as the decisions say. The publish guide still mentions the plan file outside the parts that this ticket changes, and #262 follows.

Correctness reviewer: no finding. It checked all 15 negative criteria against code and tests, and ran a mutation on the `git log` failure that the test caught.
Security reviewer: no finding. The title and body reach the forge as arguments without a shell, and the page is read through `lstat` from the git folder.
Conventions reviewer: one stale comment on `noNewBehaviour` in `new-tests.ts`. Fixed in a `fix(cli)` commit. Its two other notes are below.
Simplicity reviewer: three cuts of about 14 lines in total.
- Making `listOldTests()` return the list without the `{ target }` object: declined, because `## Decisions` says it returns `{ target }`.
- Letting `brokenRules()` return the parsed pull request, to remove the casts, and merging the `targetUsable` flag: declined as follow-ups. They work and are tested, and the rewrite risks the rule order that the decisions fix.
- A stronger test that `cstack publish` never opens the plan file: declined, because the source scan already covers it.
Notes below the bar, with no change: `readStoredPage()` hides a read error as "no page", and the guide paragraph on the no-new-behaviour record does not say that a new review is needed, though the refusal says it.

Independent review: one fix, in commit 8a01f688. `listCommitFiles()` in `cstack/src/plan/commits.ts` had no caller left once `listOldTests()` lost its unit group, so the reviewer removed it with its two test cases. This corrects the impact note above, which said it stays. Judgment calls for the pull request body: `readStoredPage()` reports any read error as "no page is stored". The part "Exit code 1" of the publish guide does not name the two new refusals about the independent reviewer, but their messages say what to do. The first paragraphs of the guide still mention the plan file, and #262 changes them.

## Briefing

### What you should know about what was built

`cstack publish` now takes the title and the body of the pull request from the stored page. It takes the branch, the target branch, the stops and the "no new behaviour" line from the run state, and it never opens the plan file. It does what the ticket asked, plus the refusal you added for a "no new behaviour" line recorded after the newest independent review. I ran the type check and the full suite on the branch, and all 2,119 tests pass. The branch also merges with today's `main` and with the open pull request of the `cstack measure` warning (#284) without a conflict.

**What to watch.**

- Once this merges, `cstack publish` on `main` refuses every run of the new shape until the ticket that switches the run to four phases (#262) records the branches. The epic accepts this, and nothing ships before A3, but do not try a real push with a build of `main` in between.
- The check of the old tests no longer runs the earlier version of a test that the branch wrote and then changed. Only the independent reviewer catches a weakened assertion now. Its prompt, merged with #258, asks for exactly that check, so make sure its next reports really mention it.
- The new reader of the stored page reports any read error, such as a permission problem, as "no page is stored". If that message appears while the page is there, look at the file rights first.

**What changed since the plan.**

- The independent reviewer also removed `listCommitFiles()`, which had no caller left. The plan had said it stays.

#### Details

The build follows the plan. Units 1 to 7 are in commits 2878cab8, a6f5e655, 92c1f12b, 922fcf0e, 2a2edae6, 6f6575bb and cfde6c20, with one review fix in b8de7f1a and one independent-review fix in 8a01f688. I ran `npm run typecheck` and `npm test` in `cstack/` on HEAD bec70bff: the type check is clean and 121 files with 2,119 tests pass in 80 seconds. `git merge-tree --write-tree HEAD origin/main` and the same command against the head of `gambitl/measure-fallback-warning` (pull request #286, ticket #284) both return a tree with no conflict. The only files that #261 changed on `main` since this branch started are `cstack/skills/resolve-issue/settled-decisions.md`, its test, `cstack/test/guides/orca-worker.test.ts` and its own plan and retrospective, and none of them overlaps this branch.

Blocking question 1, about a "no new behaviour" line recorded after the newest independent review, is resolved as the user decided. `brokenRules()` in `cstack/src/commands/publish.ts` refuses when `Date.parse()` of the line is greater than `Date.parse()` of the newest report from `newestReviewerReport()`, with the message that `## Decisions` fixes. The case "refuses a line no new behaviour that the run state recorded after the newest report of the independent reviewer" covers it (`cstack/test/publish-refusals.test.ts`, line 65). The seven defaults of the question round are all in the code as written. The point of the first briefing about `headerValue()` and #284 is resolved too: the branch of #284 uses neither `headerValue()` nor `GIT_OPTIONS` outside `cstack/src/measure/moments.ts`, so removing them is safe. The point about `--checks-only` stands as written before the plan: the three new refusals and the branch fields apply to it too, because `brokenRules()` runs before the option is read.

The refusal of every new-shape run on `main` comes from the two lines of `brokenRules()` that refuse a missing `branch` or `targetBranch`. `recordBranches()` in `cstack/src/run-state.ts` exists, and no command calls it before #262. The epic accepts the gap (decision 9 of 2026-12-15, no release before A3), and the comment that this run left on #262 says so. Nothing breaks for the runs that use the installed 0.7.0, which still reads the plan.

The second group of the old tests went with the units, as the CTO review of the ticket decided. The prompt of the independent reviewer on `main`, `cstack/skills/resolve-issue/agents/pr-reviewer.md`, now asks the reviewer to read `git log -p <target branch>..HEAD -- <file>` for each changed test file and to check that no later commit loosened an assertion (its "Correctness" angle). It also asks for a verdict on the reason of the "no new behaviour" line (its section "The line \"no new behaviour\""). So the guard moved and exists. The risk left is that a reviewer skips that step, which only its reports can show.

`readStoredPage()` in `cstack/src/page/store.ts` catches every error of `lstatSync()` and `readFileSync()` and returns `undefined`. `cstack publish` then says that no page is stored, and `cstack page html` says the same. The conventions reviewer noted this below its bar, and the independent reviewer listed it as a judgment call for the pull request body. A permission error or a read error would get the wrong message, but nothing is pushed in that case, so the failure is safe.

The plan said that `listCommitFiles()` stays in `cstack/src/plan/commits.ts`. The independent reviewer found no caller left once `listOldTests()` lost its unit group, and removed it with its two test cases in 8a01f688. The Review log records the correction.

The part "Exit code 1" of `cstack/guides/resolve-issue/publish.md` does not name the refusal for a missing report of the independent reviewer or the refusal for a late "no new behaviour" line. The plan fixed the words of that part without them, so this is not a change. Both messages say what to do, and #262 rewrites the rest of that guide.

One new question, non-blocking for this pull request, for the maintainer as owner of #262, to be posted on #262 in English: "On `main`, `cstack report submit independent-review` still calls `planOfRun()` in `cstack/src/commands/report-submit.ts` (line 95), so it exits with code 3 for a run whose state holds no plan path. Since #259, `cstack publish` refuses a run with no saved report of the independent reviewer. Should #262 make `cstack report submit independent-review` pass no `planFile` to `checkReport()`, which `Where.planFile` now allows, so that a run of four phases can save its review?" I checked the code: `planOfRun()` throws `RunLocationError` with code 3 when `state.plan` is undefined (`cstack/src/run-locate.ts`, line 96), and `checkReport()` for the kind `independent-review` never reads `planFile` except to leave it out of the changed files. The body of #262 removes the executor kinds in its scope point 9 but does not name this call. The work of this ticket stays correct whatever the answer, because `cstack publish` only reads saved reports.

I checked security and authorization, the data model, scale, failure modes and rollback, edge cases, operations and cost, and reversibility, and found nothing beyond the points above. The title and the body still reach `gh` and `glab` as arguments, the stop topic and question pass through `plain()`, and the change adds no stored format and no cost.

## Non-blocking questions

- For the maintainer, as owner of #262: "On `main`, `cstack report submit independent-review` still calls `planOfRun()` in `cstack/src/commands/report-submit.ts` (line 95), so it exits with code 3 for a run whose state holds no plan path. Since #259, `cstack publish` refuses a run with no saved report of the independent reviewer. Should #262 make `cstack report submit independent-review` pass no `planFile` to `checkReport()`, which `Where.planFile` now allows, so that a run of four phases can save its review?"

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): let cstack publish read the page and the run state

````markdown
## Summary

`cstack publish` no longer reads the plan file. It takes the title and the body of the pull request from the place `## Pull request` of the stored page. It takes the branch, the target branch, the stops and the line "no new behaviour" from the run state.

The command now also refuses four things before the push. It refuses a stop that still waits for an answer, a run with no saved report of the independent reviewer, a target branch that does not exist, and a page that is missing or still holds `not yet`. The user decided one more rule while we planned: it refuses a "no new behaviour" line recorded after the newest report of the independent reviewer, so the reviewer checks its reason.

## Key decisions

- The second group of the check of the old tests went with the units, because without the `Cstack-Unit` trailer `cstack` cannot tell which commit wrote a test. The independent reviewer now checks a test that the branch wrote and then weakened. ADR-PVL-C says so.
- The late notice of the "no new behaviour" line went with `cstack/src/plan/approved.ts`. ADR-PTP-A says so.
- `readStoredPage()` in `cstack/src/page/store.ts` reads the stored page in one place. `cstack page html` uses it too.
- A missing target branch has its own rule. `commitSubjectProblems()` now reports a failed `git log` itself.

## Files touched

The command is in `cstack/src/commands/publish.ts`. The other code is in `cstack/src/publish/`, `cstack/src/page/store.ts`, `cstack/src/report/reports.ts`, `cstack/src/run-state.ts` and `cstack/src/manifest.ts`. The tests and their helper are in `cstack/test/`, with a new page fixture. The publish guide, `README.md`, ADR-PVL-C and ADR-PTP-A changed too. The plan is `docs/plans/2026-12-16-259-let-cstack-publish-read-the-page-and-the-run-state.md`.

## Risks and judgment calls

- Until ticket #262 makes `cstack next` record the branches, `cstack publish` on `main` refuses every real run. The epic accepts this.
- `readStoredPage()` reports any read error as "no page is stored".
- The independent reviewer also removed `listCommitFiles()`, which no code called after the old tests lost their unit group.
- The part "Exit code 1" of the publish guide does not name the two refusals about the independent reviewer. Their messages say what to do. The first paragraphs of the guide still mention the plan file, and #262 changes them.

## Why old tests fail on the new code

The check at the push lists 141 old cases that fail on the new code. Each kind of failure comes from a change that this ticket makes on purpose.

- The 124 cases of the six `cstack/test/publish-*.test.ts` files run with their old helper, which sets up a run with a plan file only. The new `cstack publish` finds no stored page, no branch in the run state and no saved review in that run, so it refuses before it reaches what the case checks.
- The 6 cases of `cstack/test/old-tests.test.ts` fail because `listOldTests()` lost its group of unit commits and no longer returns the field `units`.
- The 5 cases of `cstack/test/plan/approved.test.ts` fail because this ticket deleted `cstack/src/plan/approved.ts`, which read the line "no new behaviour" from the approved plan.
- The 2 cases of `cstack/test/plan/commits.test.ts` fail because the independent reviewer removed `listCommitFiles()`, which no code called any more.
- The cases of `cstack/test/new-tests.test.ts` and `cstack/test/checks-section.test.ts` fail because they expect the notice that the line "no new behaviour" was added after the approval of the plan, and that notice went.
- The 2 cases of `cstack/test/guides/publish-guards.test.ts` check word for word the old sentences of the part "Exit code 1" of the publish guide, which this ticket rewrote.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- For the maintainer, as owner of #262: "On `main`, `cstack report submit independent-review` still calls `planOfRun()` in `cstack/src/commands/report-submit.ts` (line 95), so it exits with code 3 for a run whose state holds no plan path. Since #259, `cstack publish` refuses a run with no saved report of the independent reviewer. Should #262 make `cstack report submit independent-review` pass no `planFile` to `checkReport()`, which `Where.planFile` now allows, so that a run of four phases can save its review?" The maintainer decided that #262 handles it, and a comment on #262 says so.

Fixes #259
````

## Documentation

- Ticket comment on #259: https://github.com/gambitl/claude-code-stack/issues/259. It waits for the pull request link and is posted by `cstack publish` once the checks are green.
- Comment on #262, the ticket that this one feeds: https://github.com/gambitl/claude-code-stack/issues/262
- Comment on #258, the ticket that rewrites the prompt of the independent reviewer: https://github.com/gambitl/claude-code-stack/issues/258
- `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md` and `docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`: Status lines updated in commit cfde6c20.
- `README.md`: the line about `cstack publish` and the line about the commit of an implementer.

## Executor notes

- The worktree had no cstack/node_modules, so `npm ci` ran first, as the conventions file says.
- The implementer of unit 5 did not run `check-wording.ts` on its new guide sentences. The guide tests and `skill-size.test.ts` passed on the real file.

## Hand-off log
- 2026-12-16: executor run built units 1 to 7, ran the four reviews and the independent review (one fix), rebased onto main without conflict, documented the ticket, and drafted the pull request. Returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

The ticket and its CTO review cover almost everything. I have one point that they did not foresee.

**I need your answer before I plan.**

**Should `cstack publish` refuse a "no new behaviour" line recorded after the newest independent review?** Today the plan line has a guard: the notice that says the line came after the approval of the plan. This ticket removes that notice, and the independent reviewer becomes the only guard, because it checks the reason. That check holds only if the review comes after the line. The builder prompt records the line just before its `done` report, so the normal order is right. But nothing at the push checks it, and a line recorded late would switch off the proof of the tests with no check at all. I recommend one more refusal that compares the two times that the run state and the saved report already hold. It costs one rule and one test, and the message tells the agent to launch the independent reviewer again.

**I will do this unless you say no.** I keep the seven defaults of the question round, which are already written in the decisions of this plan.

**I checked it myself.** The run state stores the time of the line, and every saved report of the independent reviewer stores its own time, so the comparison needs no new field.

**Good to know.** This ticket deletes `headerValue()` from the code of `cstack measure`, and the ticket that adds a warning to `cstack measure` (#284) runs at the same time. If it merges first, the type check after the update of the branch shows any clash at once.

#### Details

The point about the order of the line and the review is blocking, and it needs the maintainer, because it adds a refusal that the ticket does not list. The acceptance item "No text says that the line came late" aims at the old notice tied to the approval of the plan, but a new refusal still changes what the ticket builds. The old notice exists because an agent that cannot make a new test fail could add the line late to skip the proof. Decision 5 of the cutting of the tickets moves that guard to the independent reviewer, and US-8 AC5 says the reviewer checks the reason. The builder prompt records the line "after your last commit and just before your `done` report" (`cstack/skills/resolve-issue/agents/builder.md`, line 97), and ADR-ART-D launches the reviewer after `done` (`docs/decisions/ADR-ART-D-the-shape-of-a-run.md`, line 34). Nothing enforces that order. `cstack report submit no-new-behaviour` accepts the record at any time and refuses only a second one (`cstack/src/report/records.ts`, lines 69-72). The phase gate of ADR-ART-D compares the review with the current commit, and recording the line makes no commit, so that gate would not see it either. The record holds `time` from `now.toISOString()` (`cstack/src/report/records.ts`, line 46 and line 72). A saved report holds its own `time` (`cstack/src/report/reports.ts`, line 137), and `newestReviewerReport()` already returns the newest one (`cstack/src/report/reports.ts`, line 213). The recommended rule runs only when both exist, compares them with `Date.parse()`, and refuses when the line is newer than the newest review. A suggested message: ``The run state records the line "no new behaviour" at <time>, after the newest report of the independent reviewer at <time>. Launch the independent reviewer again, so that it checks the reason, then run `cstack publish` again.`` I rejected a notice in the section of the checks instead of a refusal, because a notice lets the push go without any check of the reason. I also rejected leaving it to #262, because the push is the last place where `cstack` can see the order. If nobody decides, the plan follows the ticket as written, and a late line goes through unchecked. The prompt of the independent reviewer on `main` does not mention the line yet (`cstack/skills/resolve-issue/agents/pr-reviewer.md`), and #258 rewrites that prompt in parallel, so the check of the reason itself is outside this ticket.

The seven draft questions of the round are non-blocking, and I keep each recommended answer. Each one is already a line of `## Decisions` marked as an assumption not asked. I found nothing to correct in them. The order of the rules in `brokenRules()` puts the stops and the review report first, which makes a refusal cheap, since the rules run before any test (`cstack/src/commands/publish.ts`, line 226).

`brokenRules()` runs before the code reads `--checks-only` (`cstack/src/commands/publish.ts`, lines 226 and 231). So the three new refusals and the branch fields also apply to `--checks-only`. That suits runs 9 and 10 in the sandbox (`docs/projects/agents-run-the-ticket.md`, line 209), because they go through the whole new run with its independent review and its recorded branches. This is non-blocking.

The plan removes `headerValue()` and the export of `GIT_OPTIONS` from `cstack/src/measure/moments.ts` (lines 28 and 40), whose last outside user is `cstack/src/plan/approved.ts` (line 2). #284 adds a warning to `cstack measure` in a parallel worktree. Its branch shows no change to that file yet, so I could not confirm a clash. If #284 starts to use either name and merges first, `npm run typecheck` after the update of the branch fails at once, and the fix is to keep the export. This is non-blocking.

I checked security and authorization, the data model, scale, failure modes and rollback, edge cases, operations and cost, reversibility and hidden coupling. Beyond the points above, I found nothing in them that the ticket, its CTO review and the decisions of this plan do not already settle. The page is read only as a regular file in a real folder, the title and the body still reach `gh` and `glab` as arguments, the reads are of one small file each, and nothing here is a lasting format or a new cost.

### Open questions and answers

The ticket, its CTO review and its four comments decide every point that touches the four topics. The round has no question that needs the user. The points below had an obvious default, so each one became a line of `## Decisions` as an assumption not asked.

1. Non-blocking. How does `cstack publish` read the stored page? Recommended: through a new `readStoredPage()` in `cstack/src/page/store.ts`, which `cstack page html` uses too, so the check that the page is a regular file lives in one place.
2. Non-blocking. What does the rule on the stops print? Recommended: one line per waiting stop, with its number, its topic and the first line of its question, without control characters, and the command that records the answer.
3. Non-blocking. How does the rule on the independent review find a saved report? Recommended: through `newestReviewerReport()`, with `planFile` made optional in its type `Where`.
4. Non-blocking. What happens to the other branch rules when the run state lacks `branch` or `targetBranch`? Recommended: each one runs only when the fields it needs exist, so a missing field gives one clear line and no crash.
5. Non-blocking. Does the ticket remove `headerValue()` from `cstack/src/measure/moments.ts`? Recommended: yes, because #260 kept it only for `approved.ts`, which this ticket deletes.
6. Non-blocking. How far does the change of `publish.md` and `README.md` go? Recommended: only the sentences that describe the plan rules that go, plus the sentence of the open blocking question in `publish.md` and the sentence in `README.md` that says `cstack publish` reads the `Cstack-Unit` line.
7. Non-blocking. How does a test prove the removal of the second group of the old tests? Recommended: a branch whose first commit carries the trailer `Cstack-Unit: 1` and whose later commit changes the test, so the case fails on the old code.
8. Blocking question 1, raised by the CTO advisor. Recommended: yes, refuse a line "no new behaviour" recorded after the newest report of the independent reviewer, because the reviewer is now the only check of its reason.

The user answered through the coordinator on 2026-12-16. They chose to add the refusal of blocking question 1. They kept the seven defaults of points 1 to 7, so these stay as written in `## Decisions` (accepted by default). They confirmed the fifteen negative criteria as they are.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>

- 2026-12-16: executor run started the build. Moved the ticket to "in progress" with cstack tracker move. Ran npm ci in cstack/.
