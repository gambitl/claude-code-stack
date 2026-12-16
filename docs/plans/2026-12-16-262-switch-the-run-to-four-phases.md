# Plan: #262 — A2-7: Switch the run to four phases

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-16
Ticket: https://github.com/gambitl/claude-code-stack/issues/262
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/run-four-phases
Target branch: main
Conversation language: French
Status: approved
Approved at: 2026-12-16T18:23:45+01:00
Ready for review at: not yet

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Replace the fifteen steps of a run with four steps, each with one short guide, and keep only the checks that still protect the run.

- **What the title means**: A run of the `resolve-issue` skill takes one ticket all the way to a pull request, which is the request to merge its code. `cstack` is the command-line tool that guides and checks a run. A phase is one step of a run. For each phase, `cstack` prints a guide, records when the phase starts and ends, and checks its end. The four new phases are understand, check, build and deliver.
- **Why we are doing it**: Today a run has 15 phases, and their 16 guides hold about 77,000 characters. Most end checks only make sure that a section of the plan file is filled. The agents read a lot of prose that the new run no longer needs.
- **For the user**: A run stops for the maintainer only on a blocked ticket or on one of four topics, such as an architecture decision or a strong security decision. At a stop and at the end, the maintainer reads one short page, which replaces the plan file. The CTO advisor is the agent that reads that page before the code and decides whether the run must stop. `cstack publish` is the command that pushes the branch at the end.

**Goal.** A run goes through understand, check, build and deliver. The check phase ends only when the facts of the page pass and the verdict of the CTO advisor is recorded, with the maintainer's answer after a stop. The build cannot start before that, and the deliver phase ends with `cstack publish`. Four new guides replace the fifteen phase guides, and the coordinator guide and `SKILL.md` are rewritten.

### Where things are today (read first)

* **The phases**: `cstack/src/phases.ts` → `PhaseName` (lines 6-21) lists the 15 phases, and `PHASES` (lines 203-229) gives their order, places and checks. `PLANNING_PHASES` (line 231) names the five phases before the build. `checkPhaseList()` (lines 236-263) checks the list, and lines 258-261 hold a rule about the briefing.
* **The checks that read the plan**: `PhaseContext` (lines 24-39) carries the plan, the unit commits, `commitOnBranch` and the plan path. These checks read the plan: `filled()` (56-61), `ticketCopied` (65-68), `independentReviewLogged` (71-78), `handOffLogged` (81-94), `noGoneCommit` (122-140), `noOpenQuestion` (147-155), `planDone` (157-164), `buildDone` (166-169) and `publishStart` (184-190). `planDone` calls `changeProblems()` from `cstack/src/plan/approval.ts` (line 162).
* **The checks that stay useful**: `reviewerRunPassed()` (lines 97-119) needs a saved report of the independent reviewer whose test run passed on the current code. Its messages name `--plan` (line 98) and "the plan file" (line 116). `buildStart` (lines 171-182) refuses the build while the hook of the plugin has left no trace in the run.
* **The progress of a run**: In `cstack/src/run-progress.ts`, `isDone()` (lines 13-19) and `missingToStart()` (lines 63-65) hold a rule about a retrospective done before the ready phase. `phaseContext()` (lines 29-54) reads the unit commits and the last done report of the executor. `createRun()` in `cstack/src/run-state.ts` (lines 200-211) marks the planning phases done at the `Approved at` time of the plan (line 206).
* **The next command**: `cstack/src/commands/next.ts` → `next()` reads the plan (lines 140-142). Its usage (line 22) names `--plan <file>`. `runLine()` (lines 36-40) and the hand-over lines (203-210) say whether a phase runs in the main conversation or in the executor. A close writes header lines into the plan (lines 174-176). The close of the plan phase runs `factProblems()` (line 168). The warning about the hook says "before the plan is approved" (line 153). The retro rules sit at lines 164, 182 and 186-190, and the closing message asks for a published report (line 193).
* **The reports**: `cstack/src/report/reports.ts` → `checkExecutor()` (lines 73-109) reads the plan and calls `buildDone()`, `noOpenQuestion()` and `ticketCopied()` (lines 85-91) for the `done` report of the executor. `EXECUTOR_KINDS` (line 10) lists its four report kinds, and `lastAcceptedDoneReportAt()` (line 190) serves `publishStart`.
* **The guides**: `cstack/guides/resolve-issue/` holds 16 files, 77,136 bytes together. Fifteen of them are phase guides. `coordinator-questions.md` belongs to no phase, and its line 3 lists today's stops: the blocked ticket, the question round, the approval gate and a decision that a report needs. #249 removes the blocks of mandatory steps from the guides.
* **The skill**: `cstack/skills/resolve-issue/SKILL.md` (61 lines) explains the run with the executor (line 22), the plan file and the blocking question (lines 45-46), and the stops of today (lines 59-61).
* **The size limit**: `cstack/test/skill-size.test.ts` adds the words of `SKILL.md` and of the guide of `PHASES[0]` (line 46). The sum must stay under a fifth of the frozen prose skill, which holds 6,131 and 1,128 words. So the limit is 1,451 words. Today `SKILL.md` has 835 words and `ticket.md` has 614 words without its block, which leaves two words of margin.
* **Tests that read the phases and the guides**: `cstack/test/phases.test.ts` (303 lines) checks the fifteen phases (line 31) and the five planning phases (line 51). `cstack/test/next.test.ts` (773 lines) and `cstack/test/run-progress.test.ts` (150 lines) use the old phases and `--plan`. `cstack/test/guides/` holds 24 test files, and most of them read one old guide by name. `cstack/test/guides/phases-have-guides.test.ts` refuses a guide that belongs to no phase. `cstack/test/prompts.test.ts` (lines 139-145) checks a sentence of `SKILL.md` about the executor. `cstack/test/pack.test.ts` (lines 38-55) lists the fifteen guides.
* **Tests that name one guide on purpose**: `cstack/test/e2e/no-orca.test.ts` (lines 11-13) reads `ticket.md`, `document.md` and `publish.md`. Its helper `follow()` in `cstack/test/e2e/chain.ts` (lines 126-143) checks that the guide writes the exact tracker command. `cstack/test/manifest.test.ts` (line 39), `cstack/test/check-wording.test.ts` (line 70) and `cstack/test/guides/settings-applied.test.ts` (line 47) name `update-branch.md`.
* **The one guide that may start an Orca worker**: `REVIEW_GUIDE_PLACE` in `cstack/test/helpers/orca-workers.ts` (line 1) names `independent-review.md`. It is the only guide that may tell Claude to start an Orca worker, for an independent review by another agent (its line 23). `cstack/test/guides/helpers-are-sub-agents.test.ts` (line 11) and `cstack/scripts/check-wording.ts` use this exception.
* **The eval**: `cstack/skills/resolve-issue/evals/hook-in-trial/setup.sh` starts its run with `cstack next --done ticket --plan docs/plans/hook.md` (line 111). `cstack/test/eval-case.test.ts` runs that setup with a built `cstack` (line 28).
* **The conventions file**: Line 28 of `CLAUDE.md` gives `cstack/guides/resolve-issue/plan.md` as an example place, and says that `skill-size.test.ts` counts `SKILL.md` and `ticket.md`.
* **What the earlier tickets bring**: #252 adds `--run <name>`, and it keeps `--plan <file>` on `cstack next` alone, for the run of 15 phases. #254 records the verdicts, the stops and the answers through new kinds of `cstack report submit`. A verdict is `go`, `stop` or `send-back`, with `--moment before-code` or `--moment after-build`. The kind `question` opens a stop that comes from no verdict, and `answer` closes the oldest stop that waits. #254 also adds the fields `branch` and `targetBranch`, with a function that records them, but no command calls it yet. #253 adds `cstack page save`, which stores the page, and a function that checks the sourced facts of a page. #255 adds `cstack page html`, which lays out the page as one HTML file. #257 writes the builder, whose final message is its report. #256 gives the CTO advisor its moments `before-code` and `after-build`.
* **The advice of #242**: #242 adds to the section "Exit codes 4 and 5" of `publish.md` what to do when a `git apply` of `cstack publish` runs out of time. Carry that advice into `deliver.md` when you remove `publish.md`.
* **Specification**: US-4 AC1 to AC7 and AC (negative), US-5 AC1 to AC6, US-7 AC4, and US-10 AC1 and AC (negative) in `docs/projects/agents-run-the-ticket.md`. ADR-ART-C, written in #251, says when a run stops. ADR-ART-D, written in #251, gives the shape of a run and the hand-off to the builder. It also says who launches the independent reviewer, and when the branch of the run is recorded in the run state.

### Scope

1. In `phases.ts`, make `PhaseName` the four names understand, check, build and deliver, each depending on the one before. Make `PLANNING_PHASES` hold understand and check. Remove every check that reads the plan, and the plan fields of `PhaseContext`. A function of `cstack/src/plan/` that only these checks used goes too, such as `changeProblems()`. Remove the rule about the briefing from `checkPhaseList()`.
2. Give the understand phase no end check, as US-4 AC6 asks.
3. Close the check phase only when three things hold. First, a page is stored, and its sourced facts pass the function of #253 that runs `factProblems()` on the facts of a page. Second, the newest verdict with the moment `before-code` is `go`, or it is `stop` and its stop has an answer. A verdict `send-back` keeps the phase open. When the CTO advisor failed, the lead session opens a stop with the kind `question` and the topic `advisor-failed`. An answered stop with that topic takes the place of the verdict when no verdict of the moment `before-code` comes after it. Third, the checked-out branch is not the target branch. Name each missing part in the refusal. The lead session counts the verdicts `send-back` itself, and a third one opens a stop with the topic `blocked`, as ADR-ART-C says. cstack does not enforce that limit.
4. Start the build phase only after the check phase, and keep `buildStart`. Close it with `reviewerRunPassed()`, whose messages now name `--run` and no plan file. Refuse the close while a stop waits for an answer.
5. Start the deliver phase after the build phase. Make `cstack publish` record the end of the deliver phase when it exits with 0, with or without `--checks-only`.
6. In `run-progress.ts`, remove the retro rule and the reading of the unit commits and of the done reports. In `createRun()`, stop reading the plan.
7. In `next.ts`, remove `--plan <file>`, which #252 kept for the run of 15 phases. A run starts with `--run <key>` alone. Remove the plan reading, `setHeaderValues()`, `headerValues()` and the call to `factProblems()`. Give `Phase.runsIn` the places that ADR-ART-D names, and make the run line and the hand-over lines follow them. The warning about the hook says "before the build starts". Print the digest notice when the run ends, and drop the request for a published report. Update the entry of `cstack next` in `cstack/src/manifest.ts`.
8. Record the fields `branch` and `targetBranch` of the run state when the check phase closes, as ADR-ART-D sets, through the function of #254. `cstack next` records the checked-out branch. It records the target branch from the option `--target <branch>`, or else the default branch of the repository. Today the ticket guide picks the target branch by the same rule (line 44 of `ticket.md`).
9. In `reports.ts`, remove the four report kinds of the executor, `checkExecutor()` and `lastAcceptedDoneReportAt()`. The builder of #257 reports in its final message, so it needs no kind. The kind `independent-review` stays, and so do the kinds `go`, `stop`, `send-back`, `question`, `answer` and `no-new-behaviour` of #254.
10. Write `understand.md`, `check.md`, `build.md` and `deliver.md` in `cstack/guides/resolve-issue/`, and remove the fifteen old phase guides. No guide repeats what a message of `cstack` already prints. The next four steps say what each guide holds.
11. `understand.md` reads the ticket with `cstack tracker read '<key>' --tracker <name>`, and the tickets that it links to. It moves the ticket to "in progress". The lead session explores the code through helpers and writes the page with `cstack page save`. `cstack tracker read` returns no comments of the ticket, so the lead session copies onto the page the comments that matter, such as those that earlier tickets left.
12. `check.md` launches the CTO advisor at its moment before the code, as #256 writes it. The advisor records its own verdict. At a stop, the lead session lays out the page with `cstack page html` and gives the maintainer the path that it prints. It asks the decision with the question tool of the harness, then records the answer with `cstack report submit answer`.
13. `build.md` hands the build to the builder as ADR-ART-D says. It gives the builder the inputs that the table of ADR-ART-D names, and nothing from the conversation. After the builder's `done`, the lead session launches the independent reviewer, with the agent and the model of the `review` setting. Then it launches the CTO advisor at its moment `after-build`, as #256 writes it, and only then closes the build phase. When the advisor flags a missed stop, the lead session puts it first on the page and asks the maintainer before the build phase closes. When the answer changes a decision, the builder changes the code, and the review and the reading of the advisor run again. The sentence about a launcher for another agent moves from `independent-review.md` to the guide that starts the review. A stop of the builder reaches the maintainer as a stop of the check phase does.
14. In `deliver.md`, the lead session completes the page, with the decisions taken alone first. Then the guide covers the documentation and the comment on each dependent ticket with `cstack tracker comment '<key>' --body-file <file> --tracker <name>`. It covers the retrospective and `cstack publish`. It moves the ticket with `cstack tracker move '<key>' --to "in review" --tracker <name>`.
15. Rewrite `coordinator-questions.md` for the stops of ADR-ART-C. These are the verdict "stop" before the code, a CTO advisor that failed, a blocked ticket, a stop of the builder and a missed stop after the build. Keep the relay through `orca orchestration ask` and the shape of the message.
16. Rewrite `SKILL.md` for the four phases and the stops of ADR-ART-C. Replace the words plan file, blocking question and executor with the page, the run state and a stop. Keep `SKILL.md` and `understand.md` together under the size limit.
17. Change line 111 of the eval `setup.sh` so that it starts the run the new way. Update line 28 of `CLAUDE.md` so that it names guides that exist.

### Acceptance (TDD)

* `cstack/test/phases.test.ts`, written first: the phase list is understand, check, build and deliver, in this order, and it passes `checkPhaseList()`. Closing the check phase is refused with no verdict, and with a newest verdict "send back". Each message names what is missing.
* `phases.test.ts`: the check phase refuses a verdict "stop" whose stop has no answer, and passes once the answer is recorded. It passes with no verdict when a stop with the topic `advisor-failed` has an answer. It refuses the close while the checked-out branch is the target branch. It refuses a page fact whose quoted text differs from its line, and names the fact.
* `cstack/test/next.test.ts`: `cstack next --phase build` is refused while the check phase is not done. The case of line 705 still refuses the build without the trace of the hook. A fresh run prints the understand guide. The cases that pass `--plan` drop it, and the cases of the old phases go.
* `next.test.ts`: the run records the checked-out branch and the target branch given by `--target`. Without `--target`, it records the default branch of the repository. `cstack next --plan x` exits with 2.
* `next.test.ts`: closing the build phase is refused without a passing report of the independent reviewer, and while a stop waits for an answer. The digest notice comes at the end of the run.
* The `cstack publish` tests, in the six files `cstack/test/publish-*.test.ts` that were split from `publish.test.ts`: a `cstack publish` that exits with 0 records the end of the deliver phase, with and without `--checks-only`. A refused `cstack publish` records nothing.
* `cstack/test/run-progress.test.ts`: `nextPhase()` starts with understand. The cases of the retro rule (lines 39-57) go. The cases of the unit commits and of the target branch in the phase context (lines 117-150) go too.
* `cstack/test/report.test.ts`: the four kinds of the executor are refused as unknown kinds, and `independent-review` still saves its report.
* `cstack/test/guides/phases-have-guides.test.ts` passes with the four guides and `coordinator-questions.md` alone in the folder.
* The guide tests that check a behaviour that stays move to the new guides: `ticket-read`, `tracker-writes`, `settings-applied`, `helpers-are-sub-agents`, `orca-worker`, `question-tool` and `publish-guards`. The guide tests of behaviours that go are deleted, such as `plan-guards`, `questions-guards`, `build-helpers` and `executor-launch`.
* `cstack/test/skill-size.test.ts` passes with `SKILL.md` and `understand.md`. `cstack/test/prompts.test.ts` checks that `SKILL.md` names the four phases, in place of the sentence about the executor.
* `cstack/test/e2e/no-orca.test.ts` reads `understand.md` and `deliver.md`, and `follow()` finds the same tracker commands there.
* `pack.test.ts`, `manifest.test.ts`, `check-wording.test.ts` and `settings-applied.test.ts` name guides that exist. `cstack/test/eval-case.test.ts` passes with the new start of the run in `setup.sh`.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: `cstack` refuses to start the build phase while the check phase has no verdict of the CTO advisor (US-4 AC negative). The only exception is the answered stop with the topic `advisor-failed` of a CTO advisor that failed (US-5 AC5).
* Negative: no new guide and no line of `SKILL.md` names the plan file, `docs/plans/`, the executor or an implementer.
* Negative: only the guide that starts the independent review may tell Claude to start an Orca worker. The test of `helpers-are-sub-agents` fails for any other guide that does.

**Size: L** · Blocked by: #242, #255, #256, #257, #259, #260 · Feeds: #263

---

### CTO review — the switch checks only what the protections ask for (2026-12-15)

1. The check phase closes only when the facts of the page pass and the newest verdict is "go", or "stop" followed by a recorded answer. When the CTO advisor failed, the maintainer's answer takes the place of the verdict, because US-5 AC5 lets the maintainer decide what to do. No end check is added between the check phase and the push. The two exceptions are the trace of the hook before the build and the independent review at the end of the build, which the protections ask for.
2. `cstack publish` alone records the end of the deliver phase, when it exits with 0. No other command reads the forge to close the run.
3. The exception of the rule against Orca workers moves from `independent-review.md` to the one guide that starts the independent review. It stays a single file, named by `REVIEW_GUIDE_PLACE`.

### Decisions already taken upstream

These are the decisions of epic #245, "Agents run the ticket", copied from its body.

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

- ADR-ART-A, "The page replaces the plan file": `docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md`.
- ADR-ART-B, "What the run state holds": `docs/decisions/ADR-ART-B-what-the-run-state-holds.md`.
- ADR-ART-C, "When a run stops for the maintainer": `docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`.
- ADR-ART-D, "The shape of a run": `docs/decisions/ADR-ART-D-the-shape-of-a-run.md`.
- ADR-ART-E, "Results of step 3", is written later in A3 (#266).

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. Closing the check phase is refused with no verdict, and with a newest verdict "send back". Each message names what is missing.
2. `phases.test.ts`: the check phase refuses a verdict "stop" whose stop has no answer, and passes once the answer is recorded.
3. It refuses the close while the checked-out branch is the target branch. It refuses a page fact whose quoted text differs from its line, and names the fact.
4. `cstack/test/next.test.ts`: `cstack next --phase build` is refused while the check phase is not done. The case of line 705 still refuses the build without the trace of the hook.
5. `cstack next --plan x` exits with 2.
6. `next.test.ts`: closing the build phase is refused without a passing report of the independent reviewer, and while a stop waits for an answer.
7. A refused `cstack publish` records nothing.
8. `cstack/test/report.test.ts`: the four kinds of the executor are refused as unknown kinds, and `independent-review` still saves its report.
9. Negative: `cstack` refuses to start the build phase while the check phase has no verdict of the CTO advisor (US-4 AC negative). The only exception is the answered stop with the topic `advisor-failed` of a CTO advisor that failed (US-5 AC5).
10. Negative: no new guide and no line of `SKILL.md` names the plan file, `docs/plans/`, the executor or an implementer.
11. Negative: only the guide that starts the independent review may tell Claude to start an Orca worker. The test of `helpers-are-sub-agents` fails for any other guide that does.

## Dependencies

clear

## Code mapping

All paths below start at the repository root. The line numbers are those of `main` at commit 639d868b, the base of this branch.

### Entry points

- `cstack/src/phases.ts` holds `PhaseName` (15 names), `PhaseContext`, every phase check and `PHASES`. The checks `filled()`, `ticketCopied`, `independentReviewLogged`, `handOffLogged`, `noGoneCommit`, `noOpenQuestion`, `planDone`, `buildDone` and `publishStart` read the plan or the done reports. `reviewerRunPassed` (line 99) and `buildStart` (line 173) stay. `checkPhaseList()` (line 238) ends with the rule about the briefing (lines 260-263).
- `cstack/src/run-progress.ts` holds `isDone()` with the retro rule (lines 13-19), `nextPhase()`, `phaseContext()` (lines 29-55), `missingToStart()` with the retro message (lines 58-69), `markStarted()` and `markDone()`. `update()` (line 71) overwrites `startedAt` each time.
- `cstack/src/commands/next.ts` parses `--done`, `--phase`, `--new`, `--run` and `--plan` (lines 84-111). It creates the run only under `--done ticket --run --plan` (lines 131-145). It reads the plan (lines 146-149), warns about the hook "before the plan is approved" (line 156), runs `factProblems(..., "plan")` at the close of the plan (line 171), writes header lines with `setHeaderValues()` (lines 177-179), prints the digest notice only after `--done retro` (line 185), and asks for a published report when the run ends (line 196). The hand-over lines are at lines 206-214.
- `cstack/src/run-state.ts` holds `RunState`, `VerdictRecord` (line 45), `StopRecord` (line 32), `SavedReport.kind` with the four executor kinds (line 88), `waitingStop()` (line 262), `recordBranches()` (line 267, no caller in `src/`) and `createRun()` (line 277, which takes a plan and marks the planning phases done).
- `cstack/src/run-locate.ts` holds `locateRun()`, whose message for a missing run names `cstack next --done ticket --run '<key>' --plan <plan file>` (line 60), and `planOfRun()` and `planOfFlag()`.
- `cstack/src/report/reports.ts` holds `EXECUTOR_KINDS` (line 10), `REPORT_KINDS` (line 12), `checkExecutor()` (lines 74-110), `checkReport()` (lines 116-130), `lastAcceptedDoneReportAt()` (lines 193-199) and `newestReviewerReport()` (lines 214-228). `cstack/src/report/records.ts` builds `ALL_KINDS` from `REPORT_KINDS` (line 8) and writes the verdict and its stop with the same `time` in one call (lines 50-58).
- `cstack/src/commands/report-submit.ts` calls `planOfRun()` for every kind that is not a record kind (line 95). So `independent-review` exits with 3 in a run whose state holds no plan path.
- `cstack/src/commands/publish.ts` exits with 0 at two places only: the `--checks-only` path (lines 342-345) and the end after the push and the checks (lines 421-422). It never writes `state.json` today. Its refusal for missing branch fields says that `cstack next` records them (lines 101-102).
- `cstack/src/page/check.ts` holds `pageFactProblems(root, page)`. `cstack/src/page/store.ts` holds `readStoredPage(runFolder)`. `cstack/src/page/html.ts` holds `choosePageState()`, which shows the delivery banner after any verdict of the moment `after-build` (line 52).
- `cstack/src/hook/run-records.ts` holds `WRITE_REASON` (lines 8-9), the refusal of an Edit or a Write in the run records, which tells every agent to run `cstack page save <file>`. `cstack/src/hook/input.ts` maps `agent_type` to a role (lines 32-38). The builder, the CTO advisor and the independent reviewer all map to "plugin helper", so a rule cannot tell them apart.
- `cstack/src/manifest.ts` holds the entry of `cstack next` (lines 91-99, with `--plan`) and of `cstack report submit` (lines 112-120).
- `cstack/guides/resolve-issue/` holds 16 files and 12,583 words. `cstack/skills/resolve-issue/SKILL.md` has 835 words.

### Patterns to follow

- A command prints through `io`, returns its exit code, and checks its arguments before it reads git (conventions file).
- A phase check returns a list of missing parts, and an empty list means it passes. `next.ts` prints each missing part on its own line after "cstack: the phase <name> cannot be closed.".
- A record of the run state is written by reading the state fresh and writing it back at once (`applyRecord()`, `recordBranches()`).
- Branch names are checked with `git check-ref-format --branch` and refused when they start with `-` (`publish.ts`, around line 147). The checked-out branch is read with `git symbolic-ref --short -q HEAD` (`publish.ts` line 134, `cstack/src/publish/home-folder.ts` line 95). No code reads the default branch of the repository today.
- The publish tests build their run with `makePublishEnv()` in `cstack/test/helpers/publish-env.ts`. It writes a state with `branch` and `targetBranch` and no plan, stores a page, saves a reviewer report, and uses a fake clock. No publish test reads `state.json` after the command.
- `cstack/test/fixtures/next/guides/resolve-issue/` holds one marker guide per phase, such as "Guide of X. marker-X". `next.test.ts` checks these markers.

### Constraints that the tests impose

- `cstack/test/skill-size.test.ts` counts `SKILL.md` and the guide of `PHASES[0]`, with no block stripped. The total must stay at 1451 words or fewer. Today it is 835 plus 616, so 1451, with no margin.
- `REVIEW_GUIDE_PLACE` in `cstack/test/helpers/orca-workers.ts` (line 1) names `independent-review.md`. `cstack/test/check-wording.test.ts` (line 95) holds a literal copy of that path. `helpers-are-sub-agents.test.ts` requires at least one Orca-worker sentence in that guide (lines 61-63), and refuses one in every other guide and skill file.
- These tests name an old guide on purpose: `helpers-are-sub-agents.test.ts` (line 52, `plan.md`), `settings-applied.test.ts` (line 47, `update-branch.md`), `manifest.test.ts` (line 38, `update-branch.md`), `check-wording.test.ts` (line 70, `update-branch.md`, which must name the `integration` setting, and line 95), `orca-worker.test.ts` (line 155, the one guide that may name `worker_done`, today `plan.md`), `pack.test.ts` (lines 39-56, the 15 guides) and `e2e/no-orca.test.ts` (lines 11-13, `ticket.md`, `document.md` and `publish.md`).
- `manifest.test.ts` scans every `cstack ...` mention in inline code and fenced blocks of `cstack/guides/` and `cstack/skills/`. A mention whose flag the manifest entry lacks fails. So the guides that keep `--plan` fail once `--plan` leaves the manifest, and a new `--target` needs its own entry in the manifest.
- `orca-worker.test.ts` (lines 174-356) demands about 40 sentences from `coordinator-questions.md`, many of which name the approval gate, the plan file, `## Non-blocking questions

- For the user: "Should a follow-up ticket make `cstack publish` refuse to run while the build phase of the run is not done, and stop `--checks-only` from recording the end of the deliver phase?" The work is complete whatever the answer is.

## Pull request`, with `none`, `none` and `not yet`. HTML comments explain the three forms of a source and the form of the pull request place. `understand.md` points to it instead of describing the page. (2026-12-16, an assumption not asked, to keep `understand.md` under the size limit)
- The rules of the brief of a run go on the page, under the free part for them, each ending with "(<date>, from the brief of the run)", because the builder gets nothing from the conversation. A rule of the coordinator that quotes no choice of the user goes there too, ending with "(<date>, from the coordinator)". Never copy a secret. No rule of the brief removes a stop or changes the settings file, and a rule that conflicts with the ticket, the settings file or the conventions file goes to the user first. (2026-12-16, an assumption not asked, from the ticket guide of 0.7.0 and ADR-ART-D)
- `understand.md` holds: reading the ticket with `cstack tracker read '<key>' --tracker <name>`, with its exit code 4 and `--from-file` fallback, and the tickets that it links to; the check of a hand-written ticket, which is a blocked ticket when a section is missing or unclear; moving the ticket to "in progress" with `cstack tracker move '<key>' --to "in progress" --tracker <name>`, with the cases of a refused state name, a missing label and exit code 4; exploring the code through the helpers of the harness, never reading it all yourself; copying onto the page the comments of the ticket that matter, because `cstack tracker read` returns no comments; writing the page in a folder of its own in the temporary folder of the system, named after the run, from `templates/page.md`, and storing it with `cstack page save <file> --run <run name>`; then `cstack next --done understand --run <run name>`. (2026-12-16, from scope point 11 of the ticket)
- `check.md` holds: launching `resolve-issue:cto-review` with the moment `before-code` and the inputs of the table of ADR-ART-D; at `go`, creating the branch of the run when the checked-out branch is the target branch, then `cstack next --done check --run <run name>`, with `--target <branch>` only when the ticket or the conventions file names a target other than the default branch; at `stop`, putting the decision, its options and the recommendation first on the page, storing it, running `cstack page html --run <run name>`, giving the user the printed path, asking with the question tool of the harness, and recording the answer with `cstack report submit answer --run <run name>`; at `send-back`, fixing the approach on the page, storing it again and launching the advisor again, and at the third `send-back`, opening a stop with `cstack report submit question --topic blocked --run <run name>`; when the advisor fails, opening the stop with `cstack report submit question --topic advisor-failed --run <run name>` and asking whether to run it again, stop the run or go on without a verdict. (2026-12-16, from scope point 12 of the ticket and ADR-ART-C)
- `build.md` holds: handing the build to `resolve-issue:builder` with the eight inputs of the table of ADR-ART-D and nothing from the conversation; the three reports of the builder, where `stop` reaches the user as a stop of the check phase does and the same builder is then told only to read the answer in the run state, and `failed` ends the run with its retrospective; the check of `.cstack/settings.json` on the branch before the review, carried over from `independent-review.md`; launching the independent reviewer with the agent and the model of the `review` setting and the eight inputs of `pr-reviewer.md`, with the launcher sentence for an agent other than Claude, and giving such an agent the body of `pr-reviewer.md` without its header; then the CTO advisor at the moment `after-build`, with the target branch; at a missed stop, putting it first on the page and asking the user, and when the answer changes a decision, the builder changes the code and the review and the reading after the build run again; putting a question for a person outside the run on the page; then `cstack next --done build --run <run name>`. (2026-12-16, from scope point 13 of the ticket, ADR-ART-D and the comments of #257, #256 and #258 on it)
- `deliver.md` holds: copying the stored page again before completing it, because the builder may have saved it; writing the decisions taken alone first, then the real complexity and the scalability from the verdict `go` after the build; filling `## Pull request` with the title and the body, which ends with the closing reference of the tracker and never holds a question for a person outside the run; the comment on the ticket and on each dependent ticket with `cstack tracker comment '<key>' --body-file <file> --tracker <name>`, with `--after-publish` when a comment needs the link; the decision records with their `WHY:` comments, written as `document.md` says today; the retrospective from its five sources, committed with a `docs` commit; `cstack publish --run <run name>` and each of its exit codes, including the advice of #242 about a git command that did not end within its time limit and the resolution of a conflict with the `integration` setting at exit code 8; moving the ticket with `cstack tracker move '<key>' --to "in review" --tracker <name>`; then `cstack next --run <run name>`, which ends the run and may print the digest notice; and, for an Orca worker, one `worker_done` at the end of the run, with `--outcome failed` when the run ends without a pull request. (2026-12-16, from scope point 14 of the ticket and the comments of #242 and #261 on it)
- `coordinator-questions.md` lists the stops of ADR-ART-C: the verdict `stop` before the code, a CTO advisor that failed, a blocked ticket, a stop of the builder and a missed stop after the build. It keeps the relay through `orca orchestration ask`, the four parts of the message, the text for the coordinator, the rules for a quoted choice and for a rule of the coordinator, and the handling of the automatic message of Orca. An answer is recorded with `cstack report submit answer`. The question round, the approval gate, the items "I will do this unless you say no", the plan file and the questions after the build that can wait leave it. (2026-12-16, from scope point 15 of the ticket)
- `SKILL.md` explains the run of four phases and the stops of ADR-ART-C. Its vocabulary names the page, the run state and a stop in place of the plan file and the blocking question, and it never names the executor. Step 2 of "How a run goes" runs `cstack next --run '<key>'` with the ticket key, never a link. It keeps the lines that `settings-applied.test.ts` needs: `.cstack/settings.json`, `cstack next` and "win over". (2026-12-16, from scope point 16 of the ticket)
- The guide tests of a behaviour that stays move to the new guides: `ticket-read`, `tracker-writes`, `settings-applied`, `helpers-are-sub-agents`, `orca-worker`, `question-tool`, `publish-guards`, and also `brief-rules`, `document-guide`, `retro-sources`, `independent-review-entry` and the tracker move of `build-start`. Their sentences change where they named the plan file, the gate, the executor or a removed report kind. The guide tests of a behaviour that goes are deleted: `plan-guards`, `questions-guards`, `build-helpers`, `executor-launch`, `every-unit-in-an-implementer`, `review-negative-criteria`, `build-guides` and `planning-guides`, with their fixtures, and the block of `executor-bookkeeping` that reads the old guides. The blocks of `executor-bookkeeping` that read `executor.md` stay until #263. (2026-12-16, from the acceptance of the ticket and an assumption not asked for the tests that it does not name)
- Between the commit that switches the phases in cstack and the end of the units that rewrite the guides, the tests that tie the phase list to the guide files fail, such as `phases-have-guides`, `skill-size` and `manifest`. The phase list and the guide files must change together, while the conventions file keeps code and guides in separate commits. The unit that removes the old guides ends with the whole suite green. (2026-12-16, an assumption not asked, from the conventions file `CLAUDE.md` and the brief of the run)
- The documentation commit updates `README.md` where this ticket makes it false: the item of `cstack next`, the report kinds of `cstack report submit`, the item about an implementer that commits its unit, and the sentence about units that run one after the other. It updates the example place and the sentence about `ticket.md` in line 28 of `CLAUDE.md`, and it adds the paragraph about the stop number of a verdict and the end of `--plan` to ADR-ART-B. (2026-12-16, from scope point 17 of the ticket and the brief of the run)

## Architecture

ADR-ART-D, the ticket and its CTO review lock the approach, so no architecture choice remains. The code moves first, in eight units: the records of the run state, the banner of the page, the report kinds, the phase list, the branches, the end of the deliver phase, the dead plan code and the hook. The guides move next, in four units, one for each new guide. Each guide unit deletes the old guides whose content it takes over, with their tests. No new decision since the question round: the rule of the hook came from the question round, and the user answered it.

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

### Unit 1: keep the stop number on a verdict
- Minimum code: `VerdictRecord` in `cstack/src/run-state.ts` gets an optional field `stop?: number`, the number of the stop that a verdict `stop` opens. `applyRecord()` in `cstack/src/report/records.ts` writes it for the kind `stop` only, with the same number as the new stop record. The verdicts `go` and `send-back` never carry it. The tests check that a verdict `stop` holds the number of the stop recorded in the same call, that the second verdict `stop` of a run holds 2, and that `go` and `send-back` hold no field `stop`.
- Refactor: none
- Commit message: feat(cli): keep the number of its stop on a verdict "stop"
- Depends on: none

### Unit 2: show the delivery banner only after a go
- Minimum code: `choosePageState()` in `cstack/src/page/html.ts` gives the state `delivery` only when the last verdict of the moment `after-build`, in the order of the list of verdicts, has the value `go`. A last verdict `stop` or `send-back` after the build gives the state that the other rules of the function give, in their present order. The tests of `cstack page html` check a run whose verdicts after the build are `send-back` then `go` (delivery), a run whose last verdict after the build is `stop` (not delivery), and a run whose last one is `send-back` (not delivery).
- Refactor: none
- Commit message: fix(cli): show the delivery banner only when the last verdict after the build is go
- Depends on: none

### Unit 3: remove the report kinds of the executor
- Minimum code: remove `EXECUTOR_KINDS`, `checkExecutor()` and `readPublish()` from `cstack/src/report/reports.ts`, with every branch of `cstack/src/commands/report-submit.ts` that serves the kinds `done`, `needs-decision`, `failed` and `published`. `REPORT_KINDS` holds `independent-review` alone. `checkReport()` takes no plan file and never reads a plan. `cstack report submit independent-review` no longer calls `planOfRun()`, and its `where` holds the repository root and the run name only. The save of a review uses `changedPaths()` where it used `changedWithoutPlan()`, and `changedWithoutPlan()` goes when nothing else calls it. The tests check that each of the four removed kinds exits with 3 and the message `The kind <kind> is not allowed. Allowed kinds: independent-review, go, stop, send-back, question, answer, no-new-behaviour.` from `checkWords()`, that `independent-review` still saves its report in a run that has no plan file, and that the record kinds still work. Change or delete the tests that used a removed kind, such as `cstack/test/report.test.ts` (the case with `failed` and the list of messages), `cstack/test/marker-warning.test.ts` (the case with `published`) and `cstack/test/publish-record.test.ts` (the case of the published report).
- Refactor: none
- Commit message: feat(cli): remove the report kinds of the executor
- Depends on: none
Keep `lastAcceptedDoneReportAt()` and the value `"done"` in the type `SavedReport.kind` in this unit, because the old phase checks still call it. Unit 4 removes them.

### Unit 4: switch the run to four phases
- Minimum code: apply every line of `## Decisions` about `PhaseName`, `PLANNING_PHASES`, `Phase.runsIn`, `PhaseContext`, the understand phase, the close of the check phase (the stored page and the part of the CTO advisor only, because unit 5 adds the branch), the build phase, `markStarted()`, the retro rule, `createRun()`, `cstack next --run '<key>'`, `--plan`, `planOfFlag()`, `planOfRun()`, `locateRun()`, `next.ts`, `lastAcceptedDoneReportAt()`, `SavedReport.kind`, the casts of `cstack measure` and the eval `setup.sh`. The files are `cstack/src/phases.ts`, `cstack/src/run-progress.ts`, `cstack/src/run-state.ts`, `cstack/src/run-locate.ts`, `cstack/src/commands/next.ts`, `cstack/src/report/reports.ts`, the entry of `cstack next` in `cstack/src/manifest.ts`, the marker guides of `cstack/test/fixtures/next/guides/resolve-issue/` (one per new phase, the old ones deleted), every test that calls `createRun()` with a plan, and `cstack/skills/resolve-issue/evals/hook-in-trial/setup.sh` with its `README.md`. The usage line of `cstack next` becomes `Usage: cstack next [--done <phase>] [--phase <phase>] [--run <name>] [--new]` in `next.ts` and in the manifest. The tests check every acceptance line of the ticket for `phases.test.ts`, `next.test.ts` and `run-progress.test.ts` that does not name the branch, `--target`, `cstack publish` or the deliver phase. They include the refusals with no verdict, with a newest verdict `send-back`, with a verdict `stop` whose stop waits, with a page fact whose quoted text differs from its line, with no stored page, `--phase build` while the check phase is not done, the build without the trace of the hook, the close of the build without a passing review and while a stop waits, `cstack next --plan x` exiting with 2, a start written only once, and the digest notice at the end of the run. They also check the pass with an answered stop `advisor-failed` and no later verdict before the code, and the refusal when a verdict before the code comes after an answered stop `advisor-failed` and is `send-back`. Use two different times for a verdict and a stop, never the same time.
- Refactor: none
- Commit message: feat(cli): switch the run to the four phases understand, check, build and deliver
- Depends on: 1, 3
The messages of the close of the check phase are these, word for word, with `<run>` replaced by the run name, one per line. With no stored page: "The run has no stored page. Write the page in a folder of its own outside the worktree, then run `cstack page save <file> --run <run>`." With neither a verdict before the code nor a stop `advisor-failed`: "The CTO advisor has recorded no verdict of the moment `before-code`. Launch it as the guide of the check phase says." With a newest verdict `send-back`: "The newest verdict of the moment `before-code` is `send-back`. Fix the approach on the page, store it again, then launch the CTO advisor again." With a verdict `stop` that names no stop of the run: "The newest verdict of the moment `before-code` is `stop`, and it names no stop of the run, so it counts as a stop without an answer." With a stop that waits, at the close of the check phase or of the build phase: "Stop <n> (topic <topic>) waits for an answer. Record the answer of the user with `cstack report submit answer --run <run>`."
In this unit and until unit 12, the tests that tie the phase list to the guide files fail, such as `cstack/test/guides/phases-have-guides.test.ts`, `cstack/test/skill-size.test.ts` and the guide tests that read a guide by its phase name. Do not change a guide or `SKILL.md` to make them pass, because units 9 to 12 rewrite them. Every other test passes at the end of this unit, and `npm run typecheck` passes.

### Unit 5: record the branches at the close of the check phase
- Minimum code: apply the lines of `## Decisions` about the checked-out branch, the target branch, `--target <branch>` and `recordBranches()`. The close of the check phase gets its third condition. The usage line of `cstack next` becomes `Usage: cstack next [--done <phase>] [--phase <phase>] [--run <name>] [--target <branch>] [--new]` in `next.ts` and in `cstack/src/manifest.ts`, and the manifest entry lists `--target`. The tests create `refs/remotes/origin/HEAD` themselves, for example with `git symbolic-ref refs/remotes/origin/HEAD refs/remotes/origin/main`, because `git init` does not write it. They check that a passing close records `branch` and `targetBranch` in the run state, that `--target` wins over the default branch, and each refusal below. They also check that a refused close records no branch.
- Refactor: none
- Commit message: feat(cli): record the branch and the target branch when the check phase closes
- Depends on: 4
The refusals are these, word for word. With a detached `HEAD`: "No branch is checked out. Check out the branch of the run, then close the check phase again." When the checked-out branch is the target branch: "The checked-out branch `<branch>` is the target branch. Create the branch of the run, then close the check phase again." With no `--target` and no `refs/remotes/origin/HEAD`: "cstack cannot find the default branch, because `refs/remotes/origin/HEAD` is missing. Name the target branch with `--target <branch>`." These three exit with 1. A target that `git check-ref-format --branch` refuses, or that starts with `-`, exits with 2 and prints "The target branch `<target>` is not a valid branch name." `--target` without `--done check` exits with 2 before it reads git, and prints "--target works only with --done check." with the usage line.

### Unit 6: let `cstack publish` end the deliver phase
- Minimum code: apply the lines of `## Decisions` about `cstack publish` and `cstack next --done deliver`. `cstack publish` records `phases.deliver.doneAt` at its two exits with 0, the `--checks-only` path and the end after the push, only when the deliver phase has no end yet, with the clock of its deps. `cstack next --done deliver` exits with 1 and prints "The deliver phase ends when `cstack publish` exits with 0. Run `cstack publish --run <run>`, and do not close the phase by hand." The tests check the end written after `--checks-only`, the end written after a push, a second publish that keeps the first time, a refused publish and a failed publish that write nothing in the run state, and the refusal of `cstack next --done deliver`.
- Refactor: none
- Commit message: feat(cli): let cstack publish record the end of the deliver phase
- Depends on: 4

### Unit 7: remove the plan code that no check uses
- Minimum code: remove `cstack/src/plan/approval.ts` with `changeProblems()`, `cstack/src/plan/header-write.ts` with `setHeaderValues()`, and `commitOnBranch()`, `listUnitCommits()` and their types from `cstack/src/plan/commits.ts`, with their tests, such as `cstack/test/plan/approval.test.ts`, `cstack/test/plan/header-write.test.ts` and the cases of `cstack/test/plan/commits.test.ts` for the removed functions. `targetRef()` and `cstack/src/plan/read.ts` stay. Remove only code that nothing else calls, and check it with `npm run typecheck`.
- Refactor: none
- Commit message: refactor(cli): remove the plan code that no phase check uses any more
- Depends on: 3, 4

### Unit 8: guard who records a verdict, an answer or the page
- Minimum code: apply the lines of `## Decisions` about the new rule of the hook and about `WRITE_REASON`. The new rule lives in a file of its own in `cstack/src/hook/`, is named `report-roles`, and joins `RULES` in `cstack/src/hook/rules.ts`. It finds each `cstack report submit <kind>` in a Bash command with `commandsOf()` and the matcher `isCstack` of `cstack/src/hook/run-records.ts`, which it exports. It skips the options `--moment`, `--topic` and `--run` with their values to find the kind. When a chain holds several guarded commands, a role is refused when any of them refuses it, with the reason of the first such command. The tests check one case for each row of each table, a command in a chain after `cd <folder> &&`, a kind that the rule does not guard, such as `question` from the main session and `independent-review` from a plugin helper, and the answer of the engine for the role `unknown`. The test of `cstack/test/hook.test.ts` that compares `WRITE_REASON` word for word changes with it.
- Refactor: none
- Commit message: feat(cli): let only the CTO advisor record a verdict and only the main session record an answer
- Depends on: 3
The refusal of a verdict from the main session is this, word for word, with `<kind>` replaced: "This cstack run refuses `cstack report submit <kind>` from the main session, because only the CTO advisor records its own verdict. Launch the CTO advisor as the guide of the phase says. If you cannot go on without it, stop and report the refusal, and do not try another form of the command." The refusal of an answer from a sub-agent is this, word for word: "This cstack run refuses `cstack report submit answer` from a sub-agent, because only the main session records the answer of the user. Put the question in your final message instead. If you cannot go on without it, stop and report the refusal, and do not try another form of the command." In `WRITE_REASON`, the sentence "To store the page of the run, write your draft in a folder of its own outside the worktree, then run `cstack page save <file>`." becomes "Only the lead session and the builder store the page of the run. They write a draft in a folder of its own outside the worktree, then run `cstack page save <file>`."

### Unit 9: write the guide of the understand phase and the new SKILL.md
- Minimum code: write `cstack/guides/resolve-issue/understand.md`, the new `cstack/skills/resolve-issue/SKILL.md` and `cstack/skills/resolve-issue/templates/page.md`, as the lines of `## Decisions` about these files say. Read the old guides `ticket.md`, `dependencies.md` and `code-map.md` first, keep what the new run still needs, then delete them. Move the guide tests that read them to `understand.md`: `cstack/test/guides/ticket-read.test.ts`, `cstack/test/guides/brief-rules.test.ts`, the tracker parts of `cstack/test/guides/tracker-writes.test.ts` and `cstack/test/guides/build-start.test.ts`, and the sentences of `cstack/test/prompts.test.ts` and `cstack/test/guides/settings-applied.test.ts` that read `SKILL.md` or the deleted guides. Change a sentence of a test only where it named the plan file, `--plan`, the gate, the executor or a removed report kind. Every test that names a guide that this unit deletes changes in this unit, such as `cstack/test/pack.test.ts` and `cstack/test/manifest.test.ts`. The tests check that `SKILL.md` and `understand.md` hold 1451 words or fewer together, and that neither names the plan file, `docs/plans/`, the executor or an implementer.
- Refactor: none
- Commit message: feat(skill): write the guide of the understand phase and the SKILL.md of four phases
- Depends on: 4, 5, 8
Run `node cstack/scripts/check-wording.ts <draft> <place>` from the repository root on each new file before you commit, and count the words of `SKILL.md` and `understand.md` with `wc -w` after each change. The guide tests that read `check.md`, `build.md` or `deliver.md` still fail until units 10 to 12.

### Unit 10: write the guide of the check phase and the guide of the coordinator's questions
- Minimum code: write `cstack/guides/resolve-issue/check.md` and rewrite `cstack/guides/resolve-issue/coordinator-questions.md`, as the lines of `## Decisions` about these files say, with the sentences that define an Orca worker and the three sentences about the limits of the question tool, word for word. Read the old guides `questions.md` and `plan.md` first, keep what the new run still needs, then delete them. Move `cstack/test/guides/question-tool.test.ts`, `cstack/test/guides/orca-worker.test.ts` and `cstack/test/guides/helpers-are-sub-agents.test.ts` to the new guides. Delete `cstack/test/guides/plan-guards.test.ts`, `cstack/test/guides/questions-guards.test.ts`, `cstack/test/guides/planning-guides.test.ts` and `cstack/test/guides/executor-launch.test.ts`, with their fixtures. Every test that names a guide that this unit deletes changes in this unit. The tests check that `check.md` tells the lead session to launch the CTO advisor again before it closes the check phase when the answer to the stop `advisor-failed` asks for it, and that `check.md` names no Orca worker to start.
- Refactor: none
- Commit message: feat(skill): write the guide of the check phase and the stops for the coordinator
- Depends on: 9

### Unit 11: write the guide of the build phase
- Minimum code: write the new `cstack/guides/resolve-issue/build.md`, as the line of `## Decisions` about it says, and add the sentence of `## Decisions` to the part `## Moment after-build` of `cstack/skills/resolve-issue/agents/cto-review.md`. Read the old guides `build.md`, `review.md`, `independent-review.md`, `after-build-questions.md` and `briefing.md` first, keep what the new run still needs, then delete the four that the new `build.md` does not replace by name. `REVIEW_GUIDE_PLACE` in `cstack/test/helpers/orca-workers.ts` names `cstack/guides/resolve-issue/build.md`, and the literal copy of that path in `cstack/test/check-wording.test.ts` changes with it. Move `cstack/test/guides/independent-review-entry.test.ts` to the new `build.md`. Delete `cstack/test/guides/build-helpers.test.ts`, `cstack/test/guides/every-unit-in-an-implementer.test.ts`, `cstack/test/guides/review-negative-criteria.test.ts` and `cstack/test/guides/build-guides.test.ts`, with their fixtures, and the block of `cstack/test/guides/executor-bookkeeping.test.ts` that reads the old guides. Change the sentences of `cstack/test/prompts.test.ts` and `cstack/test/e2e/no-orca.test.ts` that read the deleted guides. Every test that names a guide that this unit deletes changes in this unit. The tests check that the new `build.md` holds the launcher sentence for an agent other than Claude, and that `cto-review.md` holds the new sentence.
- Refactor: none
- Commit message: feat(skill): write the guide of the build phase with the review and the reading after the build
- Depends on: 10

### Unit 12: write the guide of the deliver phase
- Minimum code: write `cstack/guides/resolve-issue/deliver.md`, as the line of `## Decisions` about it says. Read the old guides `document.md`, `ready.md`, `retro.md`, `publish.md` and `update-branch.md` first, keep what the new run still needs, then delete them. Move `cstack/test/guides/publish-guards.test.ts`, `cstack/test/guides/document-guide.test.ts`, `cstack/test/guides/retro-sources.test.ts`, the line of `cstack/test/guides/settings-applied.test.ts` that reads `update-branch.md`, the case of `cstack/test/check-wording.test.ts` that reads `update-branch.md` and the sentences of `cstack/test/prompts.test.ts` that read `update-branch.md` to `deliver.md`. The sentences about exit code 5 stay word for word. Every test that names a guide that this unit deletes changes in this unit. At the end of this unit, the fifteen old phase guides are gone, and `cd cstack && npm run typecheck && npm test` passes in full.
- Refactor: none
- Commit message: feat(skill): write the guide of the deliver phase and remove the old phase guides
- Depends on: 11

## Documentation duties

- The README: applies, written to `README.md`. The item of `cstack next`, the report kinds of `cstack report submit`, the paragraph about an implementer that commits its unit and the sentence about units that run one after the other become true again. The part about the hook gets one paragraph on the rule that guards who records a verdict or an answer.
- A decision record: applies, written to `docs/decisions/ADR-ART-B-what-the-run-state-holds.md`. One dated paragraph says that a verdict `stop` keeps the number of its stop, that `--plan` is gone and that the hook guards who records a verdict or an answer.
- The conventions file: applies, written to `CLAUDE.md`. Line 28 names guides that exist, such as `cstack/guides/resolve-issue/understand.md`.
- The specification page: does not apply. The page `docs/projects/agents-run-the-ticket.md` already describes the run of four phases.
- The comments on the tracker: applies, written to the comments of #262 and of each ticket that depends on it. The comment on #263 says that `writing.md` and `settled-decisions.md` of the skill still name the plan file and the executor.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: who may record a verdict or an answer
Should the hook refuse the kinds `go`, `stop` and `send-back` of `cstack report submit` when they come from the main session, and refuse the kind `answer` when it comes from a sub-agent? Without such a rule, the lead session could record a verdict `go` itself and close the check phase without the CTO advisor, and a sub-agent could record an answer in the maintainer's name. The recommended answer is yes: one rule of the hook with one answer per role, like the rule about `git push`, and one test per role.
- For: the user
- Answer: Yes. The hook refuses `go`, `stop` and `send-back` from the main session, and `answer` from a sub-agent. Source: the user, through the coordinator, on 2026-12-16.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes: a search of the repository found no caller left for the removed symbols (planOfRun, planOfFlag, changeProblems, setHeaderValues, commitOnBranch, listUnitCommits, checkExecutor, EXECUTOR_KINDS, lastAcceptedDoneReportAt) and no mention of the deleted guides outside line 28 of CLAUDE.md, which the documentation commit changes.

Four reviewers ran: correctness, security, conventions and simplicity.

Fixed:
- Correctness and security, confidence 85: no test checked `deliver.md` and `coordinator-questions.md` for the plan-file words. Added `cstack/test/guides/no-plan-words.test.ts`, which checks every guide and `SKILL.md`, case-insensitive.
- Security, confidence 80: with a `--target` other than the default branch, a run could close the check phase on the default branch and later push it. The close of the check phase now also refuses the default branch, and `check.md` says so. Two new cases in `next.test.ts`.
- Security, confidence 70: `--target` also goes through the stricter branch-name rule of `cstack/src/plan/read.ts`, so `@{-1}` is refused.

Declined or left as follow-ups:
- Security 65, require the hook trace to close the check phase: it goes against the decision that the trace is asked at the start of the build.
- Security 65, `cstack publish` does not check that the build phase is done: this is the behaviour of #259 on `main`, outside this ticket. Follow-up.
- Simplicity, about 10 lines of possible cuts in `phases.ts`, `report-roles.ts` and `reports.ts`: none is needed, so they are left.
- Conventions: `cstack publish` marks the deliver phase done on `--checks-only` and with no forge. The plan decides this on purpose.

Independent review: two small cleanups of dead code that this branch added, with no bug found. Fix 6a519222 removes an unused import in `cstack/src/phases.ts`. Fix 11ad732d removes an unused helper in `orca-worker.test.ts` and an unused import in `plan/commits.test.ts`. Judgment calls for the pull request body: the hook gives the builder, the CTO advisor and the independent reviewer the same role, so it cannot stop a sub-agent from recording a verdict `go`; `cstack publish` does not check that the build phase is done before it marks the deliver phase done, which is a follow-up; and `README.md` still describes `--plan` and the old report kinds until the documentation commit changes it.

## Briefing

### What you should know about what was built

`cstack` now runs a ticket in four phases: understand, check, build and deliver. The fifteen phase guides are gone, and four guides replace them, which brings the guides from about 12,600 words to about 5,700. The build does what the ticket asks. On 2026-12-16 I ran `npm run typecheck` and `npm test` again on the final branch, and both passed: 116 files and 1,973 tests.

**What you need to do**

- Install a build of `main` only once every run of `cstack` 0.7.0 has finished, this one included. The new `cstack` no longer knows `--plan`, so it cannot continue a run that 0.7.0 started.
- The pull request will list many old tests that fail on the new code. That is expected, because the push runs the old version of each test file that this branch changed or deleted. It does not block the merge.

**What to watch**

- The hook stops the main session from recording a verdict, but it gives every sub-agent the same role. So the builder or the independent reviewer could still record a verdict "go" itself. Only the guides prevent that.
- `cstack publish` records the end of the deliver phase at its first success, even with `--checks-only`. `cstack measure` stops counting the minutes of a run there. If someone runs `--checks-only` before the real push in runs 9 and 10, the minutes measured for those runs will be too short.
- No test runs a whole ticket from start to end any more. The four guides have only been checked sentence by sentence. The first real run with a build of `main` is their true test, so watch the save of the page and the hook trace at the start of the build.

**What changed since the plan**

- A report kind that was removed exits with 2, not 3, because the check of the kind runs first.
- After the review, closing the check phase also refuses the default branch, and not only the target branch. `--target` also refuses odd names such as `@{-1}`.
- A new test checks that no guide and no line of `SKILL.md` names the plan file.

#### Details

The build matches the twelve units of the plan, with the fixes of the review on top. I ran `npm run typecheck` and `npm test` in `cstack/` on commit beac9dcc. Both exited with 0, with 116 test files and 1,973 tests passing in 81 seconds, and the worktree stayed clean on `gambitl/run-four-phases`. The guides of `cstack/guides/resolve-issue/` now hold 5,740 words in five files, against 12,583 words in sixteen files before (`wc -w`). `SKILL.md` and `understand.md` hold 669 and 768 words, 1,437 together, which leaves 14 words under the limit of `cstack/test/skill-size.test.ts`.

The new `cstack` cannot finish a run that 0.7.0 started. `--plan` has left `cstack next`, and `createRun()` writes no plan field. The run state of `main` has been `cstack-run/2` since #252, while 0.7.0 writes `cstack-run/1`. `README.md`, line 31, already tells the reader to finish every run before an update. This run uses the installed 0.7.0 on purpose, as `## Decisions` says, so the maintainer has to choose when to install a build of `main`. A good moment is after #263 merges, because that ticket also runs on 0.7.0. If nobody decides, the next run simply keeps using 0.7.0 and the old fifteen phases. That run would not test this ticket's work.

The many old test failures that the pull request will list come from the way `cstack publish` 0.7.0 proves a ticket. It runs the old version of each changed or deleted test file on the new code, and this ticket deletes or rewrites dozens of them. `## Decisions` already says that such failures never block the push, and that the pull request copies the line that `cstack publish` prints, word for word. I mention it only so that the maintainer does not read those lines as a regression when merging.

The hook rule of Blocking question 1 is built as answered, in `cstack/src/hook/report-roles.ts` (commit 4380c030). It refuses `go`, `stop` and `send-back` from the main session, and `answer` from every sub-agent. It skips `--moment`, `--topic` and `--run` with their values, and it also handles the `--name=value` form. The limit that the review log names stays. `cstack/src/hook/input.ts`, line 37, gives one role, "plugin helper", to the builder, the CTO advisor and the independent reviewer. So a builder that records `go` itself goes through. This is a guard against a mistake of the lead session, as the earlier block said, not a full split of the roles. Telling the sub-agents apart would need the hook to read `agent_type` beyond its prefix, which is a later change, if ever.

The end of the deliver phase is written by `cstack publish` at its first exit with 0, in `cstack/src/commands/publish.ts`, lines 72-75, and later runs never move it. `cstack/src/measure/moments.ts`, line 68, ends the minutes of a run at `phases.deliver.doneAt`. `deliver.md` does not tell the run to use `--checks-only`, so a normal run is not affected. A run where someone runs `--checks-only` by hand before the push, though, would stop its measured minutes too early, and runs 9 and 10 are the runs that step 3 of the roadmap measures. The plan chose this behaviour on purpose (`## Decisions`, the line about `cstack publish`, and the conventions reviewer's point in the review log). The same review log records the follow-up that `cstack publish` does not check that the build phase is done.

A0 removed the end-to-end test of a whole run. Since then, the guides have been checked only by the tests of `cstack/test/guides/`, which look for exact sentences. These tests cannot show that the steps follow each other well. For example, they cannot show that the lead session stores the page before `--done understand`, or that the hook trace exists before `--phase build`. So the first real run on a build of `main` is the first full test of this ticket's work. Two places deserve a look in that run: the save of the page in `understand.md`, and the start of the build, which `buildStart` refuses without the trace of the hook.

The build differs from the plan in three ways. First, unit 3 planned exit code 3 for a removed report kind, but `checkWords()` runs first and exits with 2, so the unit kept 2 (`## Executor notes`). `README.md`, line 91, says "A wrong kind, moment or topic exits with 2", which matches. Second, after the security review, commit a28e4875 also refuses to close the check phase on the default branch of the repository when `--target` names another branch (`cstack/src/phases.ts`, lines 113-115). It also checks `--target` with the stricter branch rule of `cstack/src/plan/read.ts`, and `cae32acd` tells `check.md` about it. Third, commit 549fd44c adds `cstack/test/guides/no-plan-words.test.ts`, which checks every guide and `SKILL.md` for the words of the plan file. Unit 9 also has two commits, 50bdfe0a and 7c0055f0, because of a staging slip.

The earlier questions were resolved as follows. Blocking question 1, about the hook rule, was answered yes by the user and built in `report-roles.ts`. The safeguard about running the CTO advisor again after it failed is in `cstack/guides/resolve-issue/check.md`, line 52. The default branch comes from `refs/remotes/origin/HEAD`, and the close refuses with a request for `--target` when that reference is missing (`cstack/src/phases.ts`, line 108). The size limit holds with 14 words of margin. The sentence about checking the code against an answer is in `cstack/skills/resolve-issue/agents/cto-review.md`, line 86.

One new question can wait, because the work is correct whatever the answer. It is for the maintainer, in English: "Should a follow-up ticket make `cstack publish` refuse to run while the build phase of the run is not done, and stop `--checks-only` from recording the end of the deliver phase?" It is non-blocking. The review log already lists the first half as a follow-up. The second half only matters for the minutes that `cstack measure` counts.

I checked security, the data model of the run state, scale, failure and rollback, edge cases of the command line, operations and cost, reversibility and hidden coupling. Beyond the points above, I found nothing. The new optional field `stop` on a verdict needs no migration before milestone A3, and the way back is to install 0.7.0 again.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

<phase pull-request: the drafted title and body, with the closing reference. Phase publish opens the pull request with them. The link is not written here, because that would need another push; the forge, the ticket and the decision records carry it.>

## Documentation

- Comment on #262, saved as a waiting comment (`--after-publish`), posted by `cstack publish` once the checks are green: https://github.com/gambitl/claude-code-stack/issues/262
- Comment on #263, saved the same way: https://github.com/gambitl/claude-code-stack/issues/263. It says that `writing.md` and `settled-decisions.md` still name the plan file and the executor.
- Decision record: `docs/decisions/ADR-ART-B-what-the-run-state-holds.md` has a dated update about the stop number of a verdict, the end of `--plan` and the hook rule. `WHY:` comments in `cstack/src/phases.ts` name ADR-ART-C.
- `README.md`: the items of `cstack next`, `cstack report submit` and `cstack publish`, the sentence about the builder, and a new paragraph on the hook rule.
- `CLAUDE.md`: line 28 now names `check.md` and `understand.md`.
- Specification page: no change, as the plan says.

## Executor notes

- Unit 3: the plan says removed report kinds exit with 3, but `checkWords()` makes `report submit` exit with 2, so the unit kept 2 (reported by its implementer).
- Unit 4: two commit attempts hit a transient `index.lock` and a zsh word-splitting slip; nothing was lost (reported by its implementer).
- Unit 9: a first `git add` slip staged only the deletions, so the unit has two commits, 50bdfe0 and 7c0055f. `SKILL.md` and `understand.md` hold 1437 words, 14 under the limit.
- Units 4 to 11: tests that tie phases to guides failed on purpose until unit 12, as the plan said. The full suite passed only at unit 12.
- `cstack plan section` printed nothing for one implementer, which read the plan file with sed instead.

## Hand-off log

- 2026-12-16: moved #262 to "in progress", committed the plan, and built units 1 to 12 with one implementer each, all reported done with a `Cstack-Unit` commit. Typecheck and the full test suite passed at unit 12. No unit was blocked or escalated.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

One point needs the maintainer's answer. The rest of the plan holds, and I add one small safeguard to the check guide.

**I need your answer before I plan**

**Should the hook stop the lead session from recording a verdict of the CTO advisor, and stop any sub-agent from recording the maintainer's answer?** Today any agent can run `cstack report submit go`. So the lead session could skip the CTO advisor, and the check phase would still close. That breaks the first protection of the epic, and it would also distort the count of missed stops in runs 9 and 10. The plan says no, because the hook gives the builder, the CTO advisor and the reviewer the same role. But the hook does tell the main session apart from every sub-agent, and a rule can already answer differently for each role, as the rule about `git push` does. I recommend one small hook rule: `go`, `stop` and `send-back` are refused from the main session, and `answer` is refused from any sub-agent. It costs one rule and a few tests, and it blocks exactly the shortcut that matters.

**I will do this unless you say no**

- `check.md` will say that when the maintainer answers "run the CTO advisor again" after a failure, the lead session runs it again before it closes the check phase. cstack cannot read the text of an answer, so any answered stop of a failed advisor closes the phase, while ADR-ART-C counts only the answer "go on without a verdict".

**I checked it myself**

- I compared the other choices of the plan with the code and the ticket comments: the stop number on a verdict, the second reading after the build, the refusal of the hook, the start with `--run`, the default branch, the refused `--done deliver` and the page template. They hold.

**Good to know**

- The default branch comes from `refs/remotes/origin/HEAD`. `git clone` writes it, but `git init` followed by `git remote add` does not, and it stays old after a rename on GitHub. The close then refuses and asks for `--target`, which is safe, but the tests must set that reference themselves.
- `SKILL.md` and `ticket.md` hold exactly 1,451 words today, which is the limit, and `understand.md` takes on more than `ticket.md` held. Write the two files together from the start, and move every detail you can into `templates/page.md`.

#### Details

The limit of who may record a verdict or an answer is a blocking question, and no test can answer it, because it is the maintainer's choice. The comment on #262 that came from #254 says that `cstack` does not know which agent runs `cstack report submit`, so any agent could record a verdict `go` or an answer of the maintainer, and it leaves the choice to this ticket. The plan answers no (point 2 of "Open questions and answers"), with the reason that the hook cannot see a reviewer that is not Claude and gives the builder, the CTO advisor and the reviewer one role. That reason is only half true. A reviewer that is not Claude sends only the kind `independent-review`, which this rule would not touch. The CTO advisor is always the sub-agent `resolve-issue:cto-review`. And the hook does tell the main session apart: `cstack/src/hook/input.ts`, line 33, returns "main session" only when the input has neither `agent_type` nor `agent_id`. The rule engine already supports one answer per role (`cstack/src/hook/rule.ts`, line 24), and the rule about `git push` uses it (`cstack/src/hook/git-rules.ts`, lines 84-90). The realistic risk is not an attacker. It is a lead session that takes a shortcut, for example when the CTO advisor is slow or failed, or when the lead session feels sure of its approach, and records `go` itself. The check phase would then close with no reading by an agent that did not write the approach, which is what US-4 AC (negative) forbids (`docs/projects/agents-run-the-ticket.md`, line 121). It would also distort decision 10 of the epic, which counts the missed stops of runs 9 and 10 against the decisions of the comparison ticket. The recommended rule refuses the kinds `go`, `stop` and `send-back` from the main session, and refuses the kind `answer` from any sub-agent. Every legitimate path still works: the CTO advisor records its verdicts as a sub-agent, the builder records `question` and `no-new-behaviour`, and the lead session records `question --topic advisor-failed`, `question --topic blocked` and `answer`. An unknown role gets an "ask", as the engine does for every rule whose rows differ, so a CTO advisor launched without the plugin type triggers a prompt and never a silent refusal. I rejected a check inside `cstack report submit`, because the command cannot know who calls it. I also rejected a full table for every kind, because the independent reviewer already checks the reason of a line `no-new-behaviour`. The rule has limits. It works only in Claude Code with the plugin, and a session that hides the command in a script gets past it. It guards against a mistake, not against an attacker. It does not add a sixth protection to the five of decision 6 of the epic, because it only makes the first protection hold. If nobody decides, the plan keeps its answer no, and the protection rests on the guides alone. If the maintainer accepts, the plan adds a line under `## Decisions`, the code unit of the hook gets the rule with one test per row, and point 2 of "Open questions and answers" changes.

The answer to a stop of a failed CTO advisor is non-blocking, and the plan already leans this way. Scope point 3 of the ticket, which is locked, lets an answered stop with the topic `advisor-failed` take the place of the verdict when no verdict of the moment `before-code` comes after it. ADR-ART-C, line 56, counts only the answer "go on without a verdict". `cstack` cannot read the free text of an answer, so it will pass the close after any answer, including "run it again". The gap is the time between that answer and the new verdict: a lead session that closes the check phase there would skip the CTO advisor. The fix belongs in `check.md`, which says that the lead session launches the CTO advisor again before it closes the check phase when the answer asks for that. I rejected a fixed first word in the answer text that `cstack` would read, because it changes the answer format that #254 shipped and it is fragile. The plan compares the times of the newest verdict and of the newest stop `advisor-failed`, and the verdict decides on a tie. A test with a fake clock can produce that tie, so the test of that rule should use two different times.

I checked the draft points that the plan decided alone against their sources, by reading the code and the comments on #262. Point 1, the stop number on a verdict, matches `cstack/src/report/records.ts`, line 56, and the comment of #254. Point 3 matches the sentence on a repeated reading in `cstack/skills/resolve-issue/agents/cto-review.md`, line 78. Point 4 matches the role mapping in `cstack/src/hook/input.ts`, line 37. Point 6 matches the push to `origin` in `cstack/src/publish/branch.ts`, line 68. Point 7 matches item 2 of the CTO review of the ticket. The single write of the end of the deliver phase and the start written once both match the comment of #260 on the ticket.

The default branch is read from `refs/remotes/origin/HEAD`. `git clone` creates that reference, but a repository made with `git init` and `git remote add` has none until `git remote set-head origin --auto` runs. The reference also stays on the old name after the default branch is renamed on GitHub. In both cases the plan refuses the close and asks for `--target <branch>`, which fails closed. The tests in `next.test.ts` need to create the reference themselves in their temporary repository, for example with `git symbolic-ref refs/remotes/origin/HEAD refs/remotes/origin/main`.

The size limit has no margin. `cstack/test/skill-size.test.ts`, line 18, refuses a total of a fifth of the frozen skill or more, and `SKILL.md` plus `ticket.md` hold 835 and 616 words today, 1,451 together. The decision for `understand.md` lists more content than `ticket.md` holds, and `SKILL.md` is rewritten at the same time. Writing the two files in one unit, counting with `wc -w` after each change, and moving the shape of the page into `templates/page.md` keeps the build from a late rewrite.

I checked data model lock-in, scale and performance, operations and cost, edge cases of the command line, reversibility and hidden coupling, and found nothing more. The new optional field on a verdict needs no migration before milestone A3, the way back is to install 0.7.0 again, and the comment of #260 already covers what `cstack measure` reads.

### Open questions and answers

The ticket, its CTO review, its fourteen comments, ADR-ART-B, ADR-ART-C, ADR-ART-D and the brief settle almost everything. After that filter, one point needs the user's answer before the plan, because it decides who may do what, which is a strong security decision. Each other point below is decided alone, with its reason, and each one is written as a rule under `## Decisions`.

1. Non-blocking, decided alone. Does a verdict `stop` keep the number of its stop? Recommended and chosen: yes. The verdict gets an optional field `stop` with the number of the stop that it opens, and ADR-ART-B gets one paragraph in the same pull request. The reason is that the close of the check phase ties the newest verdict to its stop by a number, not by two equal times. The maintainer left this choice to the ticket on 2026-12-15, so the new field of the run state is not a stop.
2. Blocking, raised by the CTO advisor. Is each kind of report limited to the role that may send it? See Blocking question 1. A first draft answered no, because the hook gives the builder, the CTO advisor and the reviewer one role. The CTO advisor showed that the hook does tell the main session apart from every sub-agent, which is enough to guard the verdicts and the answers. The recommended answer is now yes, and it touches a strong security decision, so it goes to the user. The user answered yes, through the coordinator, on 2026-12-16. The user also accepted the safeguard of `check.md` about running the CTO advisor again, and the negative criteria as they are.
3. Non-blocking, decided alone. When the CTO advisor reads the code a second time after the build, because an answer changed a decision, does it check that the code follows that answer? Recommended and chosen: yes, through one sentence in the part `## Moment after-build` of `cto-review.md`. It mirrors the sentence on a repeated reading before the code. The launch inputs then stay those of the table of ADR-ART-D, and the lead session passes nothing from the conversation.
4. Non-blocking, decided alone. Should the refusal of the hook shown to the CTO advisor leave out the sentence about `cstack page save`? Recommended and chosen: the one refusal says that only the lead session and the builder store the page. The hook cannot tell the CTO advisor from the builder, and the lead session cannot see who saved a page, so a check in the build guide could not work.
5. Non-blocking, an obvious default. How does a run start once `--plan` is gone? `cstack next --run '<key>'` creates the run when it does not exist, records the start of the understand phase and prints its guide. This follows scope point 7 of the ticket.
6. Non-blocking, an obvious default. Where does the default branch come from when `--target` is missing? It comes from `refs/remotes/origin/HEAD`, because `cstack publish` pushes to `origin`. When that reference is missing, the close of the check phase is refused, and the message asks for `--target <branch>`. cstack never guesses a branch.
7. Non-blocking, an obvious default. What does `cstack next --done deliver` do? It is refused with exit code 1, because the CTO review of the ticket says that `cstack publish` alone records the end of the deliver phase.
8. Non-blocking, an obvious default. Where does the shape of the page live? In a new template `cstack/skills/resolve-issue/templates/page.md`, so that `understand.md` stays under the size limit. cstack still reads only the three fixed places.
9. Non-blocking, an obvious default. The file `writing.md` of the skill still names the plan file and the executor. The ticket does not name it, so it stays as it is, and the comment on #263 names it.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
