# Plan: #227 — P2-2: Move the plan to format version 4

Format: cstack-plan/3
Written by: cstack 0.6.0
Date: 2026-12-14
Ticket: https://github.com/gambitl/claude-code-stack/issues/227
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/prove-the-ticket-at-the-push.md`), ADRs in `docs/decisions/`
Branch: gambitl/plan-format-four
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-14T18:47:11+01:00
Ready for review at: 2026-12-14T19:49:58+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Remove from the plan file the lines that declared the files and the tests of each unit, and stop the questions about changed tests at the approval gate.

- **What the title means**: The plan file is the file where a run writes its plan, for `cstack` and for the agents. Its format has a version number, and `cstack` refuses a plan written in another version. Version 4 drops the lines that declare, for each unit, its files, its test cases, the existing tests that it changes and its negative criteria. A negative criterion is a rule that forbids something, such as "a user without rights gets a 403 error".
- **Why we are doing it**: Since #226, no command reads these lines. The maintainer does not read the questions about changed tests. Writing these lines costs tokens in every run.
- **For the user**: The approval gate asks no question about tests, and the plan gets shorter.

**Goal.** Version 4 of the plan format drops the declarations of each unit. The ticket-level section `## Negative criteria` stays, and the reviewers check it. The approval gate asks no question about changed tests, and the check that #169 added on the `## Decisions` lines goes.

### Where things are today (read first)

* **The format**: `cstack/src/plan/read.ts` → `PLAN_FORMAT` (line 3) and `LAST_READER` (5-15), which holds `LAST_VERSION_2_READER` (9). `stopOnFormat` (266-296) refuses older versions, but line 278 lets `cstack audit` and `cstack measure` read them.
* **The unit**: `PlanUnit` (117-134) and `TestDeclaration` (108-115). The line forms are at 364-382. `readUnit()` (384-578) reads, in this order: Files (482-493), Test or No test (494-511), Negative criterion (512-526), Changes test (527-555), then Minimum code, Refactor, Commit message, Depends on (572-576), Design specification, Blocked and Worktree (556-565).
* **The ticket level**: `readNegativeCriteria` (632-648) reads the section `## Negative criteria`. `readDecisions` (695-714) reads the endings "Built by Unit" and "Not a behaviour rule." of the `## Decisions` lines.
* **The approval checks**: `cstack/src/plan/approval.ts` → `declarationProblems` (18-37), `uncoveredCriteria` (39-46) and `behaviourRuleProblems` (48-72), which is the check of #169. `planDone` in `cstack/src/phases.ts` (159-169) calls them at 165-167. `cstack/src/plan/approved.ts` → `approvedDeclarations` (20-39) has one caller, `publish/old-tests.ts` (249), and #223 removes that use.
* **The template**: `cstack/skills/resolve-issue/templates/plan.md` → the Format line (3), `## Negative criteria` (28-32), `## Decisions` (48-50) and the unit block (56-75).
* **The guides**: `cstack/guides/resolve-issue/plan.md` lines 33-38, 51, 55 and 61. `questions.md` lines 35-37, 68 and 80. `coordinator-questions.md` lines 27, 36 and 40.
* **The reviewers**: No reviewer prompt reads `## Negative criteria` today. `pr-reviewer.md` (15, 20, 22) checks the acceptance criteria of the ticket. `code-reviewer-deep.md` (12) defers to `code-reviewer.md`, which reads no plan. `cstack/guides/resolve-issue/review.md` (26-31) gives the reviewers no plan file.
* **Tests**: `test/plan/read.test.ts` (36-115, 250-326, 355-399, 401-495, 664-781, 783-817), `plan/approval.test.ts` (168-221), `plan/approved.test.ts`, `template.test.ts` (26, 68-94, 106-115), `guides/plan-guards.test.ts`, `guides/question-tool.test.ts` (123-138) and `guides/every-unit-in-an-implementer.test.ts` (7, 17). Plan fixtures with `Format: cstack-plan/3` live in `cstack/test/fixtures/plans/`, `fixtures/e2e/plan.md`, `fixtures/e2e-orca/plan.md` and the `setup.sh` file of each eval.
* **The records**: ADR-RLC-A has `Status: accepted, 2026-12-11.` at line 3. `docs/decisions/ADR-SIC-A-helpers.md` line 3 shows how a replaced record is written. `cstack/skills/resolve-issue/settled-decisions.md` line 62 records the check of #169.
* **Specification**: US-4 of `docs/projects/prove-the-ticket-at-the-push.md`, AC2, AC3, AC4, AC6 and AC8.

### Scope

1. Move `PLAN_FORMAT` to `cstack-plan/4`. Add version 3 to `LAST_READER`, with 0.6.0 as the last release that reads it. Refuse version 3 for a run, as versions 1 and 2 are refused. Keep `cstack audit` and `cstack measure` able to read older versions.
2. Remove the unit lines Files, Test, No test, Negative criterion and Changes test from `readUnit()` and `PlanUnit`. Decide whether Minimum code and Refactor stay, and record the choice in ADR-PTP-B.
3. Keep the ticket-level `## Negative criteria` section and the "no new behaviour" line of #223.
4. Remove `declarationProblems`, `uncoveredCriteria`, `behaviourRuleProblems`, `approved.ts` and the endings "Built by Unit" of the `## Decisions` lines.
5. Update the template, `plan.md`, `questions.md` and `coordinator-questions.md`. The plan declares nothing per unit, and the gate asks no question about changed tests.
6. Give the `## Negative criteria` section to the reviewers of correctness and of security through `review.md`, and ask them to check each criterion.
7. Move every plan fixture to version 4.
8. Write ADR-PTP-B, "Plan format version 4". Mark ADR-RLC-A as replaced by it, and update line 62 of `settled-decisions.md`.

### Acceptance (TDD)

* `cstack/test/plan/read.test.ts`: a plan of version 4 with no unit declaration is read. A plan of version 3 is refused for a run, and the message names 0.6.0 as the release that reads it. `cstack audit` still reads a plan of version 3.
* `plan/approval.test.ts`: a plan closes without the endings "Built by Unit".
* `template.test.ts`: the template is version 4, and its unit block declares no files and no tests.
* The guide tests: the gate guide asks no question about changed tests.
* `review.md` gives the `## Negative criteria` section to the reviewers of correctness and of security.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: a plan of version 3 is refused for a run.

**Size: M** · Blocked by: #226 · Feeds: #228

### Decisions already taken upstream

**Decisions taken on 2026-12-11.**

1. The agent writes its code and its tests in the order it wants. The plan keeps its units only to split the work between implementers.
2. The questions about changed tests at the approval gate go away. A changed old test becomes an information line in the summary and in the pull request.
3. Nothing proves any more that each negative test guards its rule. The reviewers become the only safety net for it.
4. An implementer may change files outside its unit.

**Decisions taken on 2026-12-13.**

1. A case that fails on the old code because its code does not exist yet counts as a failure. The summary and the pull request list these cases apart from the cases that fail on an assertion.
2. The plan can say once, with a reason, that the ticket adds no new behaviour. Then the check of the new tests on the old code does not run, and the summary says why.
3. The plan keeps one short list of the negative criteria of the ticket, for the reviewers. `cstack` does not check it.
4. The three sentences about reads in batches go into this step, in the two places that the conclusion of #210 named. The agent recommended a later step, to keep the measure clean.
5. When an integration or end-to-end test fails on the new code, `cstack publish` refuses the push.
6. Both checks run at every push, and the section of the pull request is updated at every push.
7. The blind review ranks the branches of runs 1 to 8.
8. The maintainer decides after reading the results, with no rule written before. The agent recommended writing one alert condition before the runs.
9. Runs 1 to 6 stopped after their retrospective and never ran `cstack publish`, because the sandbox has no forge. The forge is the service that hosts the repository and its pull requests, such as GitHub or GitLab. So `cstack publish` gets an option that runs the checks at the push and stops before it looks for the forge. Runs 7 and 8 use it.

**Open questions.** Section 9 of the specification lists them with a recommendation each: a stop in the middle of a check, going back after P3, runs in progress during the upgrade, the `Cstack-Unit` line of the commits, and the time of a push.

**ADRs to create.**

- ADR-PTP-A, "What proves a ticket at the push", in P1. It replaces ADR-PVL-A and amends ADR-PVL-C.
- ADR-PTP-B, "Plan format version 4", in P2. It replaces ADR-RLC-A.
- ADR-PTP-C, "Results of step 2", in P3.

**ADRs that this block names and that already exist.**

- ADR-PTP-A, "What proves a ticket at the push": https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md. #223 created it, and #226 recorded the replacement of ADR-PVL-A and the amendment of ADR-PVL-C.
- ADR-RLC-A, "Version 3 of the plan format": https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-RLC-A-plan-format-version-3.md. ADR-PTP-B replaces it in this ticket.
- ADR-MFR-A, "Results of the baseline measure": https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-MFR-A-results-of-the-baseline-measure.md. It records the incident of run 6 that motivates this epic.

The specification of the epic is `docs/projects/prove-the-ticket-at-the-push.md`, and US-4 is the user story of this ticket.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. Negative: a plan of version 3 is refused for a run.
2. The guide tests: the gate guide asks no question about changed tests.
3. `template.test.ts`: the template is version 4, and its unit block declares no files and no tests.

## Dependencies

clear

## Code mapping

All paths are relative to the repository root. The line numbers are those of `main` at 0c1bd0d, after #226 merged. Two code-explorer helpers mapped the tests and the other readers of the plan.

**The format and the reader.** `cstack/src/plan/read.ts` holds `PLAN_FORMAT = "cstack-plan/3"` (line 3), `LAST_VERSION_1_READER` (6), `LAST_VERSION_2_READER` (9) and `LAST_READER` (12-15). `stopOnFormat` (269-297) refuses an older format for a run. Under `acceptOlderFormats`, line 279 lets only versions 1 and 2 through, and it returns whether the plan is version 1. A refusal names the version of the `Written by` line when there is one, and otherwise the last reader from `LAST_READER`. `VERSION_2_SECTIONS` (300) excuses a version 1 plan from three sections. `readPlan` (835-949) throws one `PlanFormatError` with every problem, so one refused line fails the whole read.

**The unit grammar.** `TestDeclaration` (108-115) and `PlanUnit` (117-134) hold `files`, `test`, `noTest`, `changesTests` and `negativeCriteria` next to the fields that stay. `UNIT_FIELDS` (365-375) and `REQUIRED_FIELDS = 6` (376) fix the order of the lines by position. `readUnit` (386-579) uses the positions `slot !== 1` (397, 412), `missing === 1` (432, 465) and `slot >= 5` (443, the free notes after `- Depends on:`). The checks of the Files paths (482-493), the Test lines (494-511), the Negative criterion lines (512-526) and the Changes test lines (527-555) all go with the lines. `readUnits` (605-643) passes the count of the negative criteria to each unit. `readNoNewBehaviour` (581-603) reads the line of #223 and stays.

**The ticket level.** `readNegativeCriteria` (657-673) reads `## Negative criteria` and stays. `readDecisions` (720-739) only sorts each line of `## Decisions` by its ending and never adds a problem. Its only reader is `behaviourRuleProblems`.

**The checks at the close of the plan.** `cstack/src/plan/approval.ts` holds `declarationProblems` (18-37), `uncoveredCriteria` (39-46) and `behaviourRuleProblems` (48-72), with the `WHY:` comment of #169 at 48-49. `changeProblems` and `factProblems` stay. `planDone` in `cstack/src/phases.ts` (159-169) calls the three checks at 165-167. Only `declarationProblems` reads `fileOnTarget` of `PhaseContext`. `test/run-progress.test.ts` tests `fileOnTarget` on its own (cases at 141, 148 and 171), so removing it widens the ticket.

**The other readers of the plan read no removed field.** `cstack audit` (`cstack/src/commands/audit.ts` 60, `cstack/src/audit/evaluate.ts`, `cstack/src/audit/conditions.ts` 22, 37 and 66) reads the header, two sections, the unit numbers and `designSpecification`. `cstack measure` (`cstack/src/measure/moments.ts` 87 and 102) reads the header and `worktree`. `next.ts`, `publish.ts`, `plan-status.ts`, `plan-section.ts`, `report/reports.ts`, `run-state.ts` and `run-progress.ts` read the header, sections, questions, facts, changes, unit numbers and `blocked`. No file of `cstack/src/publish/` reads the plan. But audit and measure read plans of versions 1 and 2 today through the same unit grammar. `test/fixtures/plans/version-1.md` and `test/fixtures/audit/plan.md` (version 2) hold Files, Test and No test lines. So under `acceptOlderFormats` the reader must still accept the old unit lines of versions 1, 2 and 3, or `cstack audit` and `cstack measure` exit with 3 on every older plan.

**`approved.ts` still has a caller.** `cstack/src/plan/approved.ts` now holds only `lineInApprovedPlan()` (11-21). #223 removed `approvedDeclarations`. `cstack/src/commands/publish.ts` line 288 calls it, and `checkNewTests` uses the answer to skip the check of the new tests only when the approved plan already held the line `No new behaviour`. ADR-PTP-A line 32 says that this small reader stays in `approved.ts`. The function reads the approved commit of the plan with a strict `readPlan`. If that commit is version 3 and the code reads version 4, it throws a `PlanFormatError` that exits with 3 and names the wrong format. This happens only when someone changed the Format line by hand after the approval. Passing `acceptOlderFormats` would avoid it.

**The prose.** The template `cstack/skills/resolve-issue/templates/plan.md` holds the Format line (3), the `## Decisions` comment with its two endings (50) and the unit comment (58-76), whose lines 59-66 describe the removed lines. In `cstack/guides/resolve-issue/plan.md`, the bullets Files (33), Tests (34, first sentence), Test cases (35), Existing tests (37) and Settings (38, first sentence) and the gate lines 51, 55 and 61 describe the removed lines or the gate question. `coordinator-questions.md` lines 36 and 40 ask a question per declared change and make approval need them. `questions.md` lines 35-37 and 68 describe the ticket-level `## Negative criteria`, which stays, and `test/guides/questions-guards.test.ts` pins them word for word. `review.md` (26-31) gives the reviewers no plan file except the simplicity reviewer. `code-reviewer-deep.md` defers to `code-reviewer.md`, which reads no plan. Outside the ticket's list, `build.md` lines 29 and 31 name the `No test` line and the `Files` line. `skills/resolve-issue/agents/implementer.md` lines 26, 39, 41 and 60 name the Test lines, the Negative criterion lines, the No test line and the Files line.

**The fixtures.** `test/fixtures/plans/version-2.md` is in fact version 3, and it is the base of most cases of `test/plan/read.test.ts` and of `test/plan/approved.test.ts`. `test/fixtures/plans/format-3.md` already holds `Format: cstack-plan/4` with `Written by: cstack 9.0.0`, as the unknown future format of `read.test.ts` (67, 75) and `next.test.ts` (114). It needs a higher number, as the plan of #98 did for `format-2.md`. `version-1.md`, `no-format.md` and the audit fixture keep their old format on purpose. The eval `cstack/skills/resolve-issue/evals/hook-in-trial/setup.sh` line 14 writes `cstack-plan/3` in a plan with no unit, then runs `cstack next --done ticket`, so `test/eval-case.test.ts` fails until it moves. `test/fixtures/e2e/plan.md` and `test/fixtures/e2e-orca/plan.md` hold the unit lines. Four tests replace the literal `Format: cstack-plan/3` to build an older plan, and that replace does nothing once the fixture moves: `test/measure.test.ts` 465, `test/plan/approved.test.ts` 48, `test/plan/read.test.ts` 85 and `test/e2e/resolve-issue.test.ts` 322.

**The tests that change.** No test file imports a symbol that goes, so every old test file still loads. The cases that test removed behaviour or that break are in `test/plan/read.test.ts` (most of the file), `test/plan/approval.test.ts` (the describe at 168), `test/phases.test.ts` (160, 165, 193, 201, 209), `test/plan/worktree-line.test.ts` (21), `test/plan/approved.test.ts` (45), `test/template.test.ts` (26, 68, 88, 106), `test/next.test.ts` (112), `test/measure.test.ts` (453), `test/publish.test.ts` (151, 159, 169, 177 through the inline `unitText` at 144-145, and 1413), `test/e2e/resolve-issue.test.ts` (296 and 401, and the cases at 375, 407, 444 and 498 that share its folder), `test/eval-case.test.ts` (91, 108, 123, 138, 155), `test/guides/plan-guards.test.ts`, `test/guides/question-tool.test.ts` (123, 131), `test/guides/orca-worker.test.ts` (241), `test/guides/every-unit-in-an-implementer.test.ts` (17, and 10 if `build.md` changes) and `test/prompts.test.ts` (55, if the implementer prompt changes). About nineteen other test files read `approved.md`, `full.md` or `ready-for-review.md` and pass once those fixtures move. Three titles of `plan-guards.test.ts` come from a template literal with backticks, one of them ending in a space.

**The records.** `docs/decisions/ADR-RLC-A-plan-format-version-3.md` line 3 holds `Status: accepted, 2026-12-11.`, and `docs/decisions/ADR-SIC-A-helpers.md` line 3 shows the form of a replaced record. `docs/decisions/ADR-RQG-B-plan-format-version-2.md` line 6 and its grammar lines (57-59, 87-91) describe the current unit lines. `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md` "Which declarations count" (28-34) still describes the declarations. `docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md` lines 35, 37 and 89 still describe the two conditions that #226 removed. `cstack/skills/resolve-issue/settled-decisions.md` line 62 states the check of #169 as current. `README.md` line 31 names the release that reads each format. `docs/projects/prove-the-ticket-at-the-push.md` lines 148-149 describe today's readers, partly wrongly.

**Governing decisions.** ADR-SIC-B (an unknown format is refused, and the message names the reader), ADR-RLC-A (version 2 refused for a run), ADR-RQG-B (the unit grammar), ADR-PTP-A (the proof at the push and the place of `approved.ts`), and the upstream decisions of 2026-12-11 and 2026-12-13. No `DECISION:` comment exists in the files to change.

**Risks.** `read.ts` had 7 fixes in 25 commits, `build.md` 7 in 19, and `coordinator-questions.md` 5 in 6, so edit them with care. Many test files depend on the plan fixtures, so a fixture change reaches about nineteen files. `npm run typecheck` covers `test/`, and only `read.test.ts` names the removed fields. `skill-size.test.ts` counts only `SKILL.md` and `ticket.md`, with a margin of 2 words, and this ticket need not touch them. #236 owns the reads of `HEAD` in `publish()`, the entry of `cstack publish` in `cstack/src/manifest.ts` and `publish.md`. #237 owns `cstack/src/publish/branch.ts`, `new-tests.ts` and `old-tests.ts`. `test/publish.test.ts` may also change in #236.

**Usual companions.** `read.ts` changes with `read.test.ts`, `worktree-line.test.ts`, `version-2.md` and `measure.test.ts`. `approval.ts` changes with `phases.ts` and `phases.test.ts`. The template changes with `template.test.ts`, `build.md` and `e2e/resolve-issue.test.ts`. `plan.md` changes with `plan-guards.test.ts`, `questions.md`, `settled-decisions.md` and `orca-worker.test.ts`. `implementer.md` changes with `prompts.test.ts`.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The plan reader reads the format `cstack-plan/3` today. Source: `cstack/src/plan/read.ts`, line 3: "export const PLAN_FORMAT = "cstack-plan/3";"
- Under the option of the audit and the measure, the reader lets only versions 1 and 2 through today. Source: `cstack/src/plan/read.ts`, line 279: "if (acceptOlderFormats && (format === "cstack-plan/1" || format === "cstack-plan/2")) return format === "cstack-plan/1";"
- The reader skips every line of a unit after `- Depends on:` as a free note. Source: `cstack/src/plan/read.ts`, line 443: "if (slot >= 5) continue; // After Depends on, free notes and optional lines follow."
- `cstack audit` reads the plan with the option that accepts older formats. Source: `cstack/src/commands/audit.ts`, line 60: "plan = readPlan(planText, { acceptOlderFormats: true });"
- `cstack measure` reads the plan with the same option, to collect the Worktree lines of the units. Source: `cstack/src/measure/moments.ts`, line 102: "const worktrees = readPlan(text, { acceptOlderFormats: true }).units.flatMap((unit) => (unit.worktree ? [unit.worktree] : []));"
- The audit fixture is a plan of version 2. Source: `cstack/test/fixtures/audit/plan.md`, line 2: "Format: cstack-plan/2"
- The fixture named version-2 is in fact a plan of version 3. Source: `cstack/test/fixtures/plans/version-2.md`, line 2: "Format: cstack-plan/3"
- The fixture of the unknown future format already holds version 4. Source: `cstack/test/fixtures/plans/format-3.md`, line 2: "Format: cstack-plan/4"
- The eval of the hook in a trial writes a plan of version 3. Source: `cstack/skills/resolve-issue/evals/hook-in-trial/setup.sh`, line 14: "Format: cstack-plan/3"
- `cstack publish` asks `lineInApprovedPlan()` whether the approved plan held the line `No new behaviour`. Source: `cstack/src/commands/publish.ts`, line 288: "lineInApproved: () => lineInApprovedPlan(located.root, located.relative)"
- `lineInApprovedPlan()` reads the approved commit of the plan with the strict reader. Source: `cstack/src/plan/approved.ts`, line 19: "return readPlan(shown.stdout).noNewBehaviour !== undefined;"
- ADR-PTP-A says that the small reader of the approved plan stays in `approved.ts`. Source: `docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`, line 32: "A small reader of the approved plan stays in `cstack/src/plan/approv"
- The close of the plan asks the target branch about each declared test file through `fileOnTarget`. Source: `cstack/src/phases.ts`, line 167: "missing.push(...declarationProblems(plan, context.fileOnTarget));"
- The run progress builds `fileOnTarget` for the phase context. Source: `cstack/src/run-progress.ts`, line 37: "fileOnTarget: (path: string) => fileOnTarget(cwd, plan.header["Target branch"], path),"
- The check of an executor report builds `fileOnTarget` too. Source: `cstack/src/report/reports.ts`, line 83: "fileOnTarget: (path) => fileOnTarget(where.root, plan.header["Target branch"], path),"
- The version of the package is 0.6.0, and this wave does not change it. Source: `cstack/package.json`, line 3: ""version": "0.6.0","
- ADR-RLC-A is still accepted. Source: `docs/decisions/ADR-RLC-A-plan-format-version-3.md`, line 3: "Status: accepted, 2026-12-11."
- The review guide gives the plan file path only to the simplicity reviewer. Source: `cstack/guides/resolve-issue/review.md`, line 31: "Give it the plan file path too, so it knows what the ticket asks for."
- The implementer prompt names the `Files` line of the unit in its report. Source: `cstack/skills/resolve-issue/agents/implementer.md`, line 60: "every file that you changed outside the `Files` line of your unit"
- The settled decisions of the skill still ask the plan guide to fill the `Files` line of a unit. Source: `cstack/skills/resolve-issue/settled-decisions.md`, line 52: "the `plan` guide puts on the `Files` line the files that the tests of every command or every skill will change."
- The README names, for each format, the release that reads it. Source: `README.md`, line 31: "Before you update, finish every run of `resolve-issue` that is in progress."

## Decisions

- This run uses the installed `cstack` 0.6.0 and its skill. They read the plan in format `cstack-plan/3` and check the `- Changes test:` lines when they push. So this plan stays in format 3, even though this branch moves the source to format 4. Never run the `cstack` of this branch in place of the installed one, except through the tests or through `node cstack/dist/bin.js` to try the code. (2026-12-14, from the brief of the run) Not a behaviour rule.
- This plan declares every existing test that the branch changes or deletes, with a `- Changes test:` line, even though the code of this branch removes those lines from the format. Put the full list of these declarations to the user at the approval gate, grouped by unit, with one reason each. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Change each existing test file in one unit only. The check of the old tests in `cstack publish` 0.6.0 runs each changed test file in its version on `main` and in its version at each unit commit of the branch, and a declaration of a whole file covers only its version on `main`. So when a later unit or a review fix changes a test file again, the version of the earlier unit needs its own declaration. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The line numbers in the body of the ticket come from before #226 merged. The code map checks each one again on `main`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `cstack/src/plan/approved.ts` still has a caller. #223 kept `lineInApprovedPlan()` on purpose, and `cstack/src/commands/publish.ts` calls it to say whether the approved plan already held the line `No new behaviour`. If removing the file would drop that behaviour, the choice goes to the user in the question round. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Keep the ticket whole. The scope of #227 is one move to format 4, so that one revert can undo it, as the epic says. Do not split it into several pull requests. (2026-12-14, from the brief of the run) Not a behaviour rule.
- #236 runs at the same time in its own worktree. It changes the reads of `HEAD` in `publish()` of `cstack/src/commands/publish.ts`, the entry of `cstack publish` in `cstack/src/manifest.ts`, and `cstack/guides/resolve-issue/publish.md`. #237 will later change `cstack/src/publish/branch.ts`, `cstack/src/publish/new-tests.ts` and `cstack/src/publish/old-tests.ts`. Leave those parts to them. If this ticket needs to change `cstack/src/commands/publish.ts`, change only the lines about the approved plan. Before you change a part that another ticket owns, ask the coordinator. (2026-12-14, from the brief of the run) Not a behaviour rule.
- In `README.md`, this ticket changes only its own paragraphs. When this ticket adds checks to a test file that another ticket may also change, such as `cstack/test/prompts.test.ts` or `cstack/test/publish.test.ts`, put them in their own `describe` block, so that the change of the other ticket merges cleanly. When another ticket merges first, the `update-branch` phase brings its change into this branch. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`. Add no runtime dependency. Never change `.cstack/settings.json` in this branch. #228 makes the release after milestone P2. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts` on the new sentence, because the script does not cover them. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The run follows the installed skill and the guides that the installed `cstack next` prints, not the guides of this worktree. Every helper starts as a Claude Code sub-agent, and the units run one after the other. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When a guard of `cstack` 0.6.0 refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. The retrospective also lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never start an Orca worker for a helper. Nobody runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. The coordinator turns each problem into a ticket. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-14, from the brief of the run) Not a behaviour rule.
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-14, from the brief of the run) Not a behaviour rule.
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never use `git commit -a` for a fix. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the run stops on a usage limit, the user will ask to resume it. Resume the same executor, with its context, when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before an implementer runs `cstack unit red`, it checks each expected value of its tests against what the code will really give. `cstack unit green` refuses a test file that changed after red, so a wrong expected value costs an escalation and a new red run. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts` of this plan. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-14, from the brief of the run) Not a behaviour rule.
- A `- Changes test:` line takes the bare name of the case, without quotes. It holds the name exactly as the per-case report names it. Take it from the test file or from a report of the test run, never from the refusal of `cstack publish`, which prints each name through JSON, doubles every backslash and adds quotes. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When a `- Changes test:` line is added after the approval of the plan, `cstack publish` 0.6.0 also needs a blocking question under `## Blocking questions`. Its text holds the words of the case exactly as the refusal printed them, with the file in backticks before them. Its Answer line starts with "Yes". The plan of #223 shows the form. (2026-12-14, from the brief of the run) Not a behaviour rule.
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says: the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop. Never answer a question yourself. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Long plans tire the user. Keep the context of each stop to about one screen, and start with what needs the user's judgment. Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Orca may send an automatic message that says the coordinator stopped without answering. That message is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. When this plan says to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value that Orca's preamble gives. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never merge the pull request. The user merges it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never read, run or change the private folders of the comparison and of the review candidates in the home folder, which hold private work data. Never read the session folders of the comparison runs. When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. If `cstack/node_modules` is missing or empty, run `npm ci` in `cstack/` before the first test. (2026-12-14, from the brief of the run) Not a behaviour rule.
- This branch changes the source of the `cstack` that the run uses. Never run `npm install -g`, `npm link` or `cstack skills install`, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, this plan or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before `cstack publish`, run two checks, and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the `cstack` check of the pull request is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When the run ends, whatever the ending, report with `worker_done`, as the plan guide says. Say the outcome in one sentence, with the link of the pull request and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do. Stay available after, because the coordinator may ask to update the branch after another pull request merges. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The guide `cstack/guides/resolve-issue/plan.md` still holds the wording about the declarations of each unit and the gate question about each `- Changes test:` line. #226 left them for this ticket, because they belong to the move to format 4. #226 changed only the four sentences that named a removed command, and it added the lines `publish: new test` to the step "published". (2026-12-14, from the comment of #226 on the ticket) Not a behaviour rule.
- `cstack audit` and `cstack measure` keep reading plans of versions 1, 2 and 3 through the option that accepts older formats. In such a plan, the reader accepts the lines `- Files:`, `- Test:`, `- No test:`, `- Negative criterion <k>:` and `- Changes test:` in a unit and ignores them. A plan of version 4 never accepts them. (2026-12-14, an assumption not asked) Built by Unit 4: plan format version 4 > reads a plan of version 3 for cstack audit and cstack measure, and ignores the lines Files, Test, No test, Negative criterion and Changes test of its units
- A plan of version 4 that holds one of the removed lines before `- Depends on:` is refused with the message that already exists for a line that does not belong to the unit. After `- Depends on:`, such a line is a free note, as any other line there. (2026-12-14, an assumption not asked) Built by Unit 4: plan format version 4 > refuses a Files line before Depends on in a plan of version 4, as a line that does not belong to the unit
- A plan of version 3 is refused for a run with the same message form as versions 1 and 2. It names the version of its `Written by` line, or 0.6.0 when that line says `not yet`. The version in `cstack/package.json` stays 0.6.0. (2026-12-14, an assumption not asked) Built by Unit 4: plan format version 4 > refuses a plan of version 3 for a run, and names 0.6.0 as the release that reads it
- The lines of `## Decisions` in a plan of version 4 need no ending about a unit or a behaviour rule. The reader no longer reads these endings, and nothing checks them. (2026-12-14, an assumption not asked) Built by Unit 3: the close of the plan and the lines of Decisions > closes a plan whose lines of Decisions have no ending, and still refuses a draft
- The fixture of the unknown future format, `cstack/test/fixtures/plans/format-3.md`, moves to `Format: cstack-plan/5` and keeps `Written by: cstack 9.0.0`. (2026-12-14, an assumption not asked) Not a behaviour rule.
- The guide `review.md` pastes the text of `## Negative criteria` into the brief of the reviewer of correctness and of the reviewer of security, in their focus lines, and never in `code-reviewer.md`, which the conventions reviewer shares. For each criterion, each of them looks for the code that enforces it and for a test that would fail without that code. A criterion without such code or such a test is always reported as a finding, whatever its confidence score. (2026-12-14, the user, through the coordinator) Built by Unit 7: the review guide and the negative criteria > pastes the negative criteria into the briefs of the reviewers of correctness and of security
- ADR-PTP-B, "Plan format version 4", records the format and what a unit keeps. ADR-RLC-A is marked as replaced by ADR-PTP-B, in the form of ADR-SIC-A line 3. Line 62 of `cstack/skills/resolve-issue/settled-decisions.md` gets a sentence that the check of #169 is gone since #227. Line 31 of `README.md` gets a sentence that the first release after 0.6.0 reads only version 4. (2026-12-14, an assumption not asked) Not a behaviour rule.
- Keep `cstack/src/plan/approved.ts` and `lineInApprovedPlan()` as they are, and keep its strict read of the approved commit. `cstack publish` still skips the check of the new tests on the old code only when the approved plan already held the line `No new behaviour`. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- A unit of version 4 keeps the lines `- Minimum code:` and `- Refactor:` as they are, then `- Commit message:`, `- Depends on:`, and the optional `- Design specification:`, `- Blocked:` and `- Worktree:` lines. ADR-PTP-B records this choice. (2026-12-14, the user, through the coordinator) Built by Unit 4: plan format version 4 > reads a unit that holds only Minimum code, Refactor, Commit message and Depends on
- This ticket also removes the mentions of the removed unit lines from the implementer prompt `cstack/skills/resolve-issue/agents/implementer.md` and from the build guide `cstack/guides/resolve-issue/build.md`. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- This ticket removes `fileOnTarget` from the phase context in `cstack/src/phases.ts`, from `cstack/src/run-progress.ts` and `cstack/src/report/reports.ts`, the function `fileOnTarget()` and its type `TargetFile` from `cstack/src/plan/commits.ts`, and the three cases of `cstack/test/run-progress.test.ts` that test it. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- ADR-PTP-B says that going back after step 3 means a new version 5 of the format that restores the unit lines, and never a return to version 3. `cstack audit` and `cstack measure` must still read the plans of version 4 of runs 7 and 8. A format number that was released never names two grammars. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- Line 52 of `cstack/skills/resolve-issue/settled-decisions.md` gets a sentence that the `Files` line is gone since #227. The status line of each of ADR-RQG-B, ADR-PVL-C and ADR-RQG-C gets one sentence that points to ADR-PTP-B for the unit lines that version 4 removed. Their bodies stay as they are. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- When most cases of an existing test file change, this plan declares the whole file with one `- Changes test:` line. When only one or two cases change, it declares each case, so that the check of the old tests still catches an unplanned failure in that file. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The three negative criteria under `## Negative criteria` are the ones of the ticket. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- An implementer of the code of this branch commits with plain git and writes `Cstack-Unit: <n>` in the commit command. The setting `commitAttribution` is gone from the settings reader, so never write it in a new fixture. Keep the lock file name `unit-commit.lock`, because the lock tests name it. (2026-12-14, from the comment of #226 on the ticket) Not a behaviour rule.
- `cstack next --done plan` no longer checks that a unit names each negative criterion, nor that each declared test file exists on the target branch. (2026-12-14, from the ticket) Built by Unit 2: the done checks and start conditions > the negative criteria > plan closes when no unit names a negative criterion, and still refuses a draft
- The template describes a unit of version 4 and says that a unit declares no files and no tests. Its comment of `## Decisions` asks for no ending about a unit. (2026-12-14, from the ticket) Built by Unit 1: the plan template > lists the lines of a unit of version 4, and its unit comment declares no files and no tests
- The plan guide asks no question about changed tests at the approval gate, and approval no longer needs an accepted change of an existing test. The guide `coordinator-questions.md` says the same for a run that a coordinator started. (2026-12-14, from the ticket) Built by Unit 5: plan guide: version 4 of the plan > the gate asks no question about changed tests, and still puts the approval question last
- The plan guide asks for no line that declares the files or the tests of a unit. It still asks to name in the unit the files that the tests of every command or every skill will make it change. (2026-12-14, from the ticket) Built by Unit 5: plan guide: version 4 of the plan > asks for no line that declares the files or the tests of a unit, and still lets units share a file
- The implementer prompt names no unit line that version 4 removed, and still asks for a test case for each behaviour, exit code and message. (2026-12-14, the user, through the coordinator) Built by Unit 6: the implementer prompt for version 4 of the plan > names no unit line that version 4 removed, and still asks for a test case for each behaviour
- The guide `questions.md` stays as it is, because its lines describe only the section `## Negative criteria` of the ticket, which stays. (2026-12-14, an assumption not asked) Not a behaviour rule.
- At the approval gate, the user accepted the 22 declared changes of existing tests, as the units list them, and approved the plan. (2026-12-14, the user, through the coordinator) Not a behaviour rule.

## Architecture

No new decision since the question round. The reader keeps one grammar for a unit. When `cstack audit` or `cstack measure` reads a plan of version 1, 2 or 3, the reader first drops the five old unit lines, so the same rules read every version. The unit lines shift by position: `- Minimum code:` comes first, and the free notes start after `- Depends on:`. The checks at the close of the plan that read the removed lines go first, in Units 2 and 3, so that every unit commit still passes its tests and the type check. Unit 4 then moves the reader, the template and every fixture together. The guides, the implementer prompt, the review guide and the records follow in Units 5 to 8. Each existing test file changes in one unit only, because the check of the old tests in `cstack publish` 0.6.0 runs the version of each unit commit.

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

### Unit 1: Describe the unit of version 4 in the template
- Files: `cstack/skills/resolve-issue/templates/plan.md`, `cstack/test/template.test.ts`
- Test: `cstack/test/template.test.ts`: the plan template > lists the lines of a unit of version 4, and its unit comment declares no files and no tests
- Test: `cstack/test/template.test.ts`: the plan template > ends a line of Decisions with its date and its source, and asks for no ending about a unit
- Negative criterion 3: the plan template > lists the lines of a unit of version 4, and its unit comment declares no files and no tests
- Changes test: `cstack/test/template.test.ts`: the plan template > describes every line form of version 2 in its comments — the unit comment no longer describes the lines `- Test:` and `- Negative criterion <k>:`, so the case keeps only its checks of `## Facts`, `## Changes to what the ticket fixes` and `## Negative criteria`.
- Changes test: `cstack/test/template.test.ts`: the plan template > describes the Changes test line in its unit comment — the unit comment no longer describes the line `- Changes test:`, so the case goes.
- Changes test: `cstack/test/template.test.ts`: the plan template > gives the two endings of a line of Decisions — the comment of `## Decisions` no longer asks for an ending about a unit, so the second new case replaces this one.
- Minimum code: In the comment of `## Implementation units` of the template, remove the lines `- Files:`, `- Test:`, `- Negative criterion <k>:` and `- Changes test:` with their indented lines. The comment then lists, in this order, `- Minimum code: what the unit builds, and what its tests check`, `- Refactor:`, `- Commit message: on one line only`, `- Depends on: unit numbers separated by ", ", or the word none`, and the three optional lines as they are today. Right after "Free notes come after these lines.", add this sentence on its own line: "A unit declares no files and no tests. Its implementer writes the code and the tests in the order it wants, and it may change files that the unit does not name." In the comment of `## Decisions`, remove the three sentences that start with "Then end the line with", "Write the case exactly as" and "`cstack next --done plan` refuses a line". Keep the Format line of the template at `cstack-plan/3`, because Unit 4 moves it together with the reader. In `cstack/test/template.test.ts`, write the two new cases, change the first declared case and delete the two others. The first new case checks that the unit comment holds the four required lines and the new sentence, and that it holds none of `- Files:`, `- Test:`, `- No test:`, `- Negative criterion` and `- Changes test:`. The second new case checks that the comment of `## Decisions` holds "End each line with its date and its source", and holds neither `Built by Unit` nor `Not a behaviour rule.`. In the case "is read by the plan reader once its header placeholders are filled in", build the context with `as PhaseContext` and without `fileOnTarget`. That way the file passes the type check both before and after Unit 2 removes `fileOnTarget`.
- Refactor: None.
- Commit message: feat(skill): describe the unit of plan format version 4 in the template
- Depends on: none

### Unit 2: Stop checking the declarations of each unit at the close of the plan
- Files: `cstack/src/plan/approval.ts`, `cstack/src/phases.ts`, `cstack/src/run-progress.ts`, `cstack/src/report/reports.ts`, `cstack/src/plan/commits.ts`, `cstack/test/phases.test.ts`, `cstack/test/run-progress.test.ts`
- Test: `cstack/test/phases.test.ts`: the done checks and start conditions > the negative criteria > plan closes when no unit names a negative criterion, and still refuses a draft
- Changes test: `cstack/test/phases.test.ts` — its cases about a negative criterion that no unit covers and about the declared test files go with their checks. Its version on the target branch also reads plan fixtures of version 3, which Unit 4 moves to version 4.
- Changes test: `cstack/test/run-progress.test.ts` — its three cases of `fileOnTarget` go. Its version on the target branch also reads the fixture `approved.md` of version 3, which Unit 4 moves to version 4.
- Minimum code: Remove `declarationProblems` and `uncoveredCriteria` from `cstack/src/plan/approval.ts`, and their two calls from `planDone` in `cstack/src/phases.ts`. Remove `fileOnTarget` from `PhaseContext` in `cstack/src/phases.ts`, and from the places where `cstack/src/run-progress.ts` and `cstack/src/report/reports.ts` build it. Remove the function `fileOnTarget()` and its type `TargetFile` from `cstack/src/plan/commits.ts`. In `cstack/test/phases.test.ts`, remove `fileOnTarget` from the helper `context()`, replace the two cases of the describe "the negative criteria" with the new case, and delete the describe "the declared test files". The new case gives the plan one negative criterion that no unit names. It expects no message when the Status is `approved`, and only "Status is not `approved`." when the Status is `draft`. Build its plan text without any of the unit lines that version 4 removes, because this version of the test file must still pass after Unit 4 moves the fixtures. In `cstack/test/run-progress.test.ts`, delete the three cases of `fileOnTarget`. Run `npm run typecheck` and both test files.
- Refactor: None.
- Commit message: feat(cli): stop checking the declared tests and the negative criteria of each unit at the close of the plan
- Depends on: 1

### Unit 3: Stop checking the endings of the lines of Decisions
- Files: `cstack/src/plan/approval.ts`, `cstack/src/phases.ts`, `cstack/test/plan/approval.test.ts`, `cstack/test/e2e/resolve-issue.test.ts`
- Test: `cstack/test/plan/approval.test.ts`: the close of the plan and the lines of Decisions > closes a plan whose lines of Decisions have no ending, and still refuses a draft
- Changes test: `cstack/test/plan/approval.test.ts`: the close of the plan and the lines of Decisions > refuses a line that says neither which unit builds it nor that it is not a behaviour rule, and names its line — the close of the plan no longer checks the endings of the lines of Decisions.
- Changes test: `cstack/test/plan/approval.test.ts`: the close of the plan and the lines of Decisions > refuses a line that names a unit that the plan does not have, and a line that names a case of another unit — the close of the plan no longer checks the endings of the lines of Decisions.
- Changes test: `cstack/test/plan/approval.test.ts`: the close of the plan and the lines of Decisions > refuses a behaviour rule whose case no unit lists — the close of the plan no longer checks the endings of the lines of Decisions.
- Changes test: `cstack/test/plan/approval.test.ts`: the close of the plan and the lines of Decisions > passes a line that is not a behaviour rule and a rule whose case differs by one final full stop, and refuses only the line without an ending — the close of the plan no longer checks the endings of the lines of Decisions.
- Changes test: `cstack/test/e2e/resolve-issue.test.ts` — the refusal of a line of Decisions without an ending goes, and the case no longer adds a line `- Negative criterion 1:`. Its version on the target branch also reads the fixture `e2e/plan.md` of version 3, in cases that share one project folder.
- Minimum code: Remove `behaviourRuleProblems` and its `WHY:` comment from `cstack/src/plan/approval.ts`, and its call from `planDone` in `cstack/src/phases.ts`. In `cstack/test/plan/approval.test.ts`, replace the four cases of the describe with the new case, and remove `fileOnTarget` from its context. The new case replaces the lines of Decisions of `approved.md` with two lines that have no ending. It expects no message when the Status is `approved`, and only "Status is not `approved`." when the Status is `draft`. In `cstack/test/e2e/resolve-issue.test.ts`, change the case "goes through the planning phases, one guide each, and hands over to the executor (US-6)" in four places. First, change the Format line of the copied plan to `cstack-plan/2` with a regular expression that matches any version, such as `/^Format: cstack-plan\/\d+$/m`, and check that the text changed. Second, remove the insertion of the line `- Negative criterion 1:` and its `WHY:` comment. Third, remove the check of the refusal of the line of Decisions and the step that adds ` Built by Unit 2: divide refuses zero`, and check instead that the refusal holds "Status is not `approved`." and does not hold "The decision at line". Fourth, in the case that prints `## Decisions` through the implementer prompt, expect "## Decisions\n\n- The function divide throws a RangeError when the divisor is zero.\n". This version of the file must still pass after Unit 4 moves `cstack/test/fixtures/e2e/plan.md` to version 4, so it relies on no unit line that version 4 removes. Run `npm run typecheck` and both test files.
- Refactor: None.
- Commit message: feat(cli): stop checking the endings of the lines of Decisions at the close of the plan
- Depends on: 2

### Unit 4: Read the plan in format version 4
- Files: `cstack/src/plan/read.ts`, `cstack/skills/resolve-issue/templates/plan.md`, `cstack/skills/resolve-issue/evals/hook-in-trial/setup.sh`, `cstack/test/plan/read.test.ts`, `cstack/test/publish.test.ts`, `cstack/test/measure.test.ts`, `cstack/test/plan/approved.test.ts`, `cstack/test/plan/worktree-line.test.ts`, `cstack/test/fixtures/e2e/plan.md`, `cstack/test/fixtures/e2e-orca/plan.md`, `cstack/test/fixtures/plans/approved.md`, `cstack/test/fixtures/plans/bad-approved-at.md`, `cstack/test/fixtures/plans/depends-missing.md`, `cstack/test/fixtures/plans/fence-never-closes.md`, `cstack/test/fixtures/plans/format-3.md`, `cstack/test/fixtures/plans/full.md`, `cstack/test/fixtures/plans/path-absolute.md`, `cstack/test/fixtures/plans/path-dash.md`, `cstack/test/fixtures/plans/path-dollar.md`, `cstack/test/fixtures/plans/path-dotdot.md`, `cstack/test/fixtures/plans/path-dotgit.md`, `cstack/test/fixtures/plans/path-semicolon.md`, `cstack/test/fixtures/plans/path-space.md`, `cstack/test/fixtures/plans/placeholder-value.md`, `cstack/test/fixtures/plans/pr-no-block.md`, `cstack/test/fixtures/plans/question-no-answer.md`, `cstack/test/fixtures/plans/question-none-with-question.md`, `cstack/test/fixtures/plans/ready-for-review.md`, `cstack/test/fixtures/plans/sections-wrong-order.md`, `cstack/test/fixtures/plans/target-branch-option.md`, `cstack/test/fixtures/plans/ticket-heading-level-2.md`, `cstack/test/fixtures/plans/ticket-with-code-block.md`, `cstack/test/fixtures/plans/unit-gap.md`, `cstack/test/fixtures/plans/unit-no-test.md`, `cstack/test/fixtures/plans/unit-test-not-in-files.md`, `cstack/test/fixtures/plans/unknown-status.md`, `cstack/test/fixtures/plans/version-2.md`
- Test: `cstack/test/plan/read.test.ts`: plan format version 4 > reads a unit that holds only Minimum code, Refactor, Commit message and Depends on
- Test: `cstack/test/plan/read.test.ts`: plan format version 4 > refuses a plan of version 3 for a run, and names 0.6.0 as the release that reads it
- Test: `cstack/test/plan/read.test.ts`: plan format version 4 > reads a plan of version 3 for cstack audit and cstack measure, and ignores the lines Files, Test, No test, Negative criterion and Changes test of its units
- Test: `cstack/test/plan/read.test.ts`: plan format version 4 > refuses a Files line before Depends on in a plan of version 4, as a line that does not belong to the unit
- Negative criterion 1: plan format version 4 > refuses a plan of version 3 for a run, and names 0.6.0 as the release that reads it
- Changes test: `cstack/test/plan/read.test.ts` — most of its cases read the unit lines that version 4 removes, or the fixture `version-2.md` of version 3.
- Changes test: `cstack/test/publish.test.ts` — its helper `unitText` writes the lines `- Files:` and `- Test:`, and the case "pushes the same way when the plan declares the failing case" goes with the line `- Changes test:`. Its version on the target branch also reads the fixture `ready-for-review.md` of version 3 in every case.
- Changes test: `cstack/test/measure.test.ts`: cstack measure > the moments, the refusals and the usage errors > prints one fixed sentence for a version 1 plan that cannot be measured — the case finds the Format line by the text `cstack-plan/3`, which the fixture `full.md` no longer holds.
- Changes test: `cstack/test/plan/approved.test.ts` — it commits the fixture `version-2.md` of version 3, which the strict reader of version 4 refuses, and it finds the Format line by the text `cstack-plan/3`.
- Changes test: `cstack/test/plan/worktree-line.test.ts` — it expects the format `cstack-plan/3`, and it reads the fixture `approved.md` of version 3.
- Minimum code: In `cstack/src/plan/read.ts`, set `PLAN_FORMAT` to `cstack-plan/4`, and add `LAST_VERSION_3_READER = "0.6.0"` with the entry `"cstack-plan/3"` in `LAST_READER`. In `stopOnFormat`, let versions 1, 2 and 3 through only under `acceptOlderFormats`, and add a line to its `WHY:` comment that names `docs/decisions/ADR-PTP-B-plan-format-version-4.md`. A plan of version 3 read for a run is refused with the message that versions 1 and 2 already get. With `Written by: not yet`, that message is "This plan file has the format cstack-plan/3. This cstack reads cstack-plan/4. cstack 0.6.0 is the last version that reads cstack-plan/3. To finish this run, install that release, then run `cstack skills install` again." When a plan of version 1, 2 or 3 is read under `acceptOlderFormats`, drop the lines `- Files:`, `- Test:`, `- No test:`, `- Negative criterion <k>:` and `- Changes test:` of each unit, with their continued lines, before the unit is read. Keep one grammar for the unit: `UNIT_FIELDS` becomes Minimum code, Refactor, Commit message, Depends on, Design specification, Blocked and Worktree, `REQUIRED_FIELDS` becomes 4, and the free notes start after `- Depends on:`. Remove `TestDeclaration`, the fields `files`, `test`, `noTest`, `changesTests` and `negativeCriteria` of `PlanUnit`, the line forms and checks of the removed lines, the parameter `criteriaCount` of `readUnits`, and `readDecisions`, `PlanDecision` and the field `decisions` of the plan. Remove the import of `isTestFile` if nothing else in the file uses it. Keep `readNegativeCriteria` and `readNoNewBehaviour`. In each plan fixture of version 3, change only the Format line to `cstack-plan/4` and remove the unit lines that version 4 removes. Keep every other line as it is, including the text of `## Decisions`, because Units 2 and 3 replace it by its exact text. Move `cstack/test/fixtures/plans/format-3.md` to `Format: cstack-plan/5`, and keep its `Written by: cstack 9.0.0`. Keep `version-1.md`, `no-format.md` and `cstack/test/fixtures/audit/plan.md` as they are. Delete the fixtures that test only a removed line, which are `unit-no-test.md`, `unit-test-not-in-files.md` and the seven `path-*.md`, together with their cases in `read.test.ts`. Set the Format line of the template and line 14 of `setup.sh` to `cstack-plan/4`. In `publish.test.ts`, remove the lines `- Files:` and `- Test:` from `unitText`, and delete the case "pushes the same way when the plan declares the failing case" with its constants `TEST_LINE`, `DECLARATION` and `declare` when nothing else uses them. In `measure.test.ts` and `approved.test.ts`, find the Format line with a regular expression such as `/^Format: .*$/m`. In `worktree-line.test.ts`, expect `cstack-plan/4`. Write the four new cases in a describe "plan format version 4" of `read.test.ts`, and make its other cases read version 4. Run `npm run typecheck` and the whole `npm test`, because about nineteen other test files read the moved fixtures.
- Refactor: None.
- Commit message: feat(cli): move the plan to format version 4
- Depends on: 3
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "isBranchName > accepts main", "isBranchName > accepts gambitl/plan-format", "isBranchName > accepts release/1.2+x", "isBranchName > accepts a_b", "isBranchName > refuses \"\"", "isBranchName > refuses \"-x\"", "isBranchName > refuses \"/x\"", "isBranchName > refuses \".x\"", "isBranchName > refuses \"x/\"", "isBranchName > refuses \"x.\"", and 6 more.
- Escalated: the first implementer saved the failing run before it corrected seven line numbers in `read.test.ts`, so `cstack unit green 4` refused. The second attempt restored the three code files, ran red again on the final test file, re-applied the same code, and ran green and the break. No departure from the unit as written.

### Unit 5: Ask for no declaration of a unit in the guides
- Files: `cstack/guides/resolve-issue/plan.md`, `cstack/guides/resolve-issue/coordinator-questions.md`, `cstack/guides/resolve-issue/build.md`, `cstack/skills/resolve-issue/settled-decisions.md`, `cstack/test/guides/plan-guards.test.ts`, `cstack/test/guides/question-tool.test.ts`, `cstack/test/guides/orca-worker.test.ts`, `cstack/test/guides/every-unit-in-an-implementer.test.ts`, `cstack/test/guides/build-helpers.test.ts`
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: version 4 of the plan > the gate asks no question about changed tests, and still puts the approval question last
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: version 4 of the plan > asks for no line that declares the files or the tests of a unit, and still lets units share a file
- Negative criterion 2: plan guide: version 4 of the plan > the gate asks no question about changed tests, and still puts the approval question last
- Changes test: `cstack/test/guides/plan-guards.test.ts` — 11 of its 21 cases check the bullets Test cases and Existing tests or the sentences of the gate that go, and three of their names come from a template literal.
- Changes test: `cstack/test/guides/question-tool.test.ts`: the question tool in plan.md > gives each declared change of an existing test its own question before the approval question — the gate asks no question about changed tests any more.
- Changes test: `cstack/test/guides/question-tool.test.ts`: the question tool in plan.md > counts only the option that approves, with every declared change accepted — approval no longer needs an accepted change of an existing test.
- Changes test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > asks each item that it will do unless the user says no and each declared change of an existing test as a question of its own — the gate asks no question about changed tests any more.
- Changes test: `cstack/test/guides/every-unit-in-an-implementer.test.ts`: every unit is built by an implementer > ends step 3 of the build guide with the rule for a unit with no test and for a check — the build guide no longer names the line `No test`.
- Changes test: `cstack/test/guides/build-helpers.test.ts`: the build guide without the unit commands > checks after each unit that it is done, with a commit that carries its line — a unit has no `Files` line any more.
- Minimum code: In `cstack/guides/resolve-issue/plan.md`, under "Implementation units", change the first paragraph and the bullets Files, Tests and Settings to the text below, and delete the bullets Test cases and Existing tests. In "The approval gate", change the sentence "It checks the facts, the changes and the negative criteria of the plan." to "It checks the facts and the changes of the plan.", delete the paragraph that starts with "Show every `- Changes test:` line", and change the paragraph that starts with "When this session is not an Orca worker" to the text below. The first paragraph becomes: "Write the work as numbered units under `## Implementation units`, in the format of the comment in the template. Each unit is small enough for one fresh sub-agent. Each unit states the minimum code to write, the refactor if any, and the commit message. When a test checks a text word for word, such as an error message, give that text word for word." The bullet Files becomes: "- **Files.** Units may share a file, because they run one after the other. Some tests check every item of a kind, such as every command, every shipped skill or the wording of every documentation file. When a unit adds such an item, read those tests, and name in the unit every file they will make it change. Check the exact words of the plan against those tests too." The bullet Tests becomes: "- **Tests.** Give each behaviour and its test to the same unit, and say in the unit what its tests check. Put each negative case in the unit that writes the code it guards, never in a last unit of its own. A check that changes no file, such as a run on real data, is never a unit of its own, because every unit needs a commit. Put the check in the unit whose code it checks, before the commit of that unit. When it checks the whole build, put it in the last unit." The bullet Settings becomes: "- **Settings.** When the settings that `cstack next` printed have no `testCommands`, tell the user before the gate, because `cstack publish` then cannot prove the new tests on the old code. When a unit changes or deletes an existing test file and the settings declare no per-case report, tell the user before the gate, because `cstack publish` then exits with `3`." The gate paragraph becomes: "When this session is not an Orca worker, ask for approval with the harness's question tool, after the digest. Put the approval question last, with the option that approves first. Only that option counts as approval. When the user gives their own answer, answer it, then ask the gate again. When the harness has no question tool, ask in plain chat." In `cstack/guides/resolve-issue/coordinator-questions.md`, change "At the approval gate, each `- Changes test:` line is its own question, and the approval question comes last." to "At the approval gate, the approval question comes last.", and delete the two sentences that start with "Approval also needs" and "When the user refuses such a change". In `cstack/guides/resolve-issue/build.md`, end step 3 with "An implementer also builds a unit that needs no test. When a unit asks for a check, such as a run on real data, its implementer runs the check before the commit of the unit and gives the result in its report." End step 5 with "An implementer may change files that its unit does not name.", in place of its last two sentences. In `cstack/skills/resolve-issue/settled-decisions.md`, add "Since #227, a unit has no `Files` line, so the guide asks to name these files in the unit." at the end of the entry of 2026-11-19 about the `Files` line. Add "Since #227, version 4 of the plan format has no `Test` line in a unit, and `cstack next --done plan` no longer checks these endings." at the end of the entry of 2026-12-04 about the behaviour rules of `## Decisions`. In `plan-guards.test.ts`, put the two new cases in a new describe "plan guide: version 4 of the plan". The first new case checks that the section "The approval gate" holds "Put the approval question last, with the option that approves first." and holds neither `Changes test` nor "declared change". The second checks that the section "Implementation units" holds "Units may share a file, because they run one after the other." and holds none of "`Files` line", "`Test` line", "`No test`", "`- Changes test:`", "Negative criterion" and "Built by Unit". Delete or change the old cases of `plan-guards.test.ts` that check removed text, and change the declared cases of the four other test files to check the new sentences.
- Refactor: None.
- Commit message: docs(skill): ask for no declaration of a unit in the plan and build guides
- Depends on: none
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "plan guide: the three guards > Facts bullet says: Every fact about the code or about production that", "plan guide: the three guards > Facts bullet says: Nothing may follow the source.", "plan guide: the three guards > Facts bullet says: A fact that no file shows becomes a blocking quest", "plan guide: the three guards > Facts bullet says: A change to something that the ticket fixes goes u".
- Escalated: the first implementer edited the guides before `cstack unit red 5`, so the second attempt restored the guides, ran red, and re-applied the same wording. Departures: two cases of `question-tool.test.ts` and one of `orca-worker.test.ts` got new names, because their old names described the removed gate question. The case about the Facts bullet in `plan-guards.test.ts` is now named after the Tests bullet.

### Unit 6: Name no removed unit line in the implementer prompt
- Files: `cstack/skills/resolve-issue/agents/implementer.md`, `cstack/test/prompts.test.ts`
- Test: `cstack/test/prompts.test.ts`: the implementer prompt for version 4 of the plan > names no unit line that version 4 removed, and still asks for a test case for each behaviour
- Changes test: `cstack/test/prompts.test.ts`: the implementer prompt without the unit commands > writes the code and the tests in the order the implementer prefers, and runs the test files of the unit — the report of the implementer no longer names the `Files` line of the unit.
- Minimum code: In `cstack/skills/resolve-issue/agents/implementer.md`, step 4 becomes "4. Write the code and the tests of your unit, in the order you prefer. Give each behaviour, exit code and message that the unit or a line of "Decisions" asks for its own test case." In step 8, change "A unit with a `No test` line has no test to run, so for a No test unit you make the change and commit it." to "A unit that needs no test has no test to run, so you make the change and commit it." The paragraph that starts with "The ladder decides how you write the unit" becomes "The ladder decides how you write the unit, never what the unit does. It never removes the tests the unit asks for, validation of input from outside, error handling that prevents data loss, security checks such as authorization and tenant isolation, or accessibility. It never adds a dependency that the unit does not name. When the ladder shows that something the unit asks you to build already exists, in the codebase, the standard library or an installed dependency, use the existing one if the tests and the behaviour of the unit stay as the unit describes them, and say so in your report. If using it would change the behaviour that the unit describes, that is the first stop condition below." In the report, change "every file that you changed outside the `Files` line of your unit" to "every file that you changed and that your unit does not name". Put the new case in its own describe "the implementer prompt for version 4 of the plan". It checks that the prompt holds the new step 4, and holds none of "`Files` line", "`Test` lines", "`No test`" and "Negative criterion". In the declared case, check the new sentence of the report in place of the old one.
- Refactor: None.
- Commit message: docs(skill): name no removed unit line in the implementer prompt
- Depends on: none

### Unit 7: Give the negative criteria to the reviewers of correctness and of security
- Files: `cstack/guides/resolve-issue/review.md`, `cstack/test/guides/review-negative-criteria.test.ts`
- Test: `cstack/test/guides/review-negative-criteria.test.ts`: the review guide and the negative criteria > pastes the negative criteria into the briefs of the reviewers of correctness and of security
- Test: `cstack/test/guides/review-negative-criteria.test.ts`: the review guide and the negative criteria > asks for the code and the test of each criterion, and makes a missing one a finding whatever its confidence score
- Minimum code: In `cstack/guides/resolve-issue/review.md`, in the part "Four reviewers", add this paragraph right after the list of the four reviewers: "Give the reviewer of correctness and the reviewer of security the negative criteria of the ticket too. Read them with `cstack plan section "Negative criteria" --plan <plan file>`, and paste the lines of the section, word for word, into the brief of each of them. Ask each of them to find, for each criterion, the code that enforces it and a test that fails without that code. A criterion that lacks one of them is a finding, whatever its confidence score. When the section holds the word `none`, tell them that the ticket has no negative criterion." Change no reviewer prompt. The new test file reads the guide and checks these sentences inside the part "Four reviewers". The first case also checks that the guide still names `resolve-issue:code-reviewer-deep` with the focus security.
- Refactor: None.
- Commit message: docs(skill): give the negative criteria to the reviewers of correctness and of security
- Depends on: none

### Unit 8: Record plan format version 4
- Files: `docs/decisions/ADR-PTP-B-plan-format-version-4.md`, `docs/decisions/ADR-RLC-A-plan-format-version-3.md`, `docs/decisions/ADR-RQG-B-plan-format-version-2.md`, `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`, `docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md`, `README.md`
- No test: the unit writes decision records and one paragraph of the README, which no test reads.
- Minimum code: Write `docs/decisions/ADR-PTP-B-plan-format-version-4.md`, "ADR-PTP-B: Plan format version 4", in the form of ADR-PTP-A, with the status "accepted, 2026-12-14" and the link to #227. It says what version 4 removes from a unit, and that a unit keeps `- Minimum code:`, `- Refactor:`, `- Commit message:`, `- Depends on:` and the optional lines `- Design specification:`, `- Blocked:` and `- Worktree:`. It says that the lines of `## Decisions` need no ending, that the section `## Negative criteria` and the line `No new behaviour` stay, and that the reviewers of correctness and of security check each criterion. It says that a plan of version 3 is refused for a run and names 0.6.0, and that `cstack audit` and `cstack measure` still read versions 1, 2 and 3 and ignore their old unit lines. It says that going back after step 3 means a new version 5 that restores the unit lines, and never a return to version 3, because a released format number never names two grammars. It says that it replaces ADR-RLC-A. Change line 3 of ADR-RLC-A in the form of line 3 of `docs/decisions/ADR-SIC-A-helpers.md`: it is replaced by ADR-PTP-B on 2026-12-14, and it was accepted on 2026-12-11. Add one sentence to the status line of ADR-RQG-B, ADR-PVL-C and ADR-RQG-C. Each sentence says that version 4 of the plan format removed the unit lines that the record describes, and points to ADR-PTP-B. Leave their bodies as they are. In `README.md`, add the sentence "Since #227, the first release after 0.6.0 reads only version 4, so it refuses the plan of a run that 0.6.0 started." right after the sentence about the first release after 0.5.0. Change no other paragraph of the README.
- Refactor: None.
- Commit message: docs: record plan format version 4
- Depends on: 4

## Documentation duties

- Decision record ADR-PTP-B: applies, written to `docs/decisions/ADR-PTP-B-plan-format-version-4.md` by Unit 8, with a line that names it in the `WHY:` comment of `stopOnFormat` in `cstack/src/plan/read.ts` by Unit 4.
- The status lines of the decision records ADR-RLC-A, ADR-RQG-B, ADR-PVL-C and ADR-RQG-C: applies, written to `docs/decisions/ADR-RLC-A-plan-format-version-3.md`, `docs/decisions/ADR-RQG-B-plan-format-version-2.md`, `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md` and `docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md` by Unit 8.
- The paragraph of `README.md` about the plan format of a run in progress: applies, written to `README.md` by Unit 8.
- The settled decisions of the skill: applies, written to `cstack/skills/resolve-issue/settled-decisions.md` by Unit 5.
- The template, the plan guide, the build guide, the coordinator guide, the review guide and the implementer prompt: applies, written by Units 1, 5, 6 and 7.
- The comment on the ticket #227: applies, written to the ticket with `cstack tracker comment` in the document phase.
- The comment on the dependent ticket #228: applies, written to that ticket in the document phase. It says that the release after milestone P2 reads only version 4 of the plan format, that 0.6.0 is the last release that reads version 3, and that a run in progress must finish before the update.
- The specification page `docs/projects/prove-the-ticket-at-the-push.md`: does not apply, because this ticket follows the decisions of the epic and changes none of them.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: Keep approved.ts
The ticket asks to remove `cstack/src/plan/approved.ts`. #223 already removed the part that the ticket aimed at, which read the declared tests of the approved plan. The file now holds only `lineInApprovedPlan()`. `cstack publish` uses it to skip the check of the new tests on the old code only when the approved plan already held the line `No new behaviour`, which the ticket keeps. Removing the file would let a run add that line after the approval and skip the check. Should this ticket keep `approved.ts` and its function, remove the file and that guard, or move the function into another file?
- For: the user
- Answer: Keep `approved.ts` and `lineInApprovedPlan()` as they are. The user picked "Garder approved.ts et lineInApprovedPlan() tels quels (recommandé)". Source: the user, through the coordinator, 2026-12-14.

### Question 2: Minimum code and Refactor
Version 4 drops the lines Files, Test, No test, Negative criterion and Changes test from each unit. The ticket asks this run to decide whether the lines `- Minimum code:` and `- Refactor:` stay, and to record the choice in ADR-PTP-B. The implementer prompt reads both today. Should version 4 keep both lines as they are, keep only `- Minimum code:`, or replace both with one new line?
- For: the user
- Answer: Keep both lines as they are. The user picked "Garder les deux lignes telles quelles (recommandé)". Source: the user, through the coordinator, 2026-12-14.

### Question 3: Prompt and build guide
The ticket lists the template and four guides. Two other files also name the removed lines. The implementer prompt `cstack/skills/resolve-issue/agents/implementer.md` names the `Test` lines, the `- Negative criterion <k>:` lines, the `No test` line and the `Files` line. The build guide `cstack/guides/resolve-issue/build.md` names the `No test` line and the `Files` line. Should this ticket also remove these mentions?
- For: the user
- Answer: Yes, remove these mentions in this ticket. The user picked "Oui, les retirer dans ce ticket (recommandé)". Source: the user, through the coordinator, 2026-12-14.

### Question 4: Remove fileOnTarget
Once the check of the declared test files goes, nothing reads `fileOnTarget` of the phase context any more. It is built in `cstack/src/run-progress.ts` and `cstack/src/report/reports.ts`, and `cstack/src/plan/commits.ts` defines it. `cstack/test/run-progress.test.ts` tests it in three cases. Should this ticket remove `fileOnTarget`, its type and its three cases, or keep them?
- For: the user
- Answer: Yes, remove `fileOnTarget`, its type and its three cases. The user picked "Oui, les supprimer (recommandé)". Source: the user, through the coordinator, 2026-12-14.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- The ticket asks to remove `cstack/src/plan/approved.ts`. This ticket keeps the file and its function `lineInApprovedPlan()`, because `cstack publish` uses it to check that the line `No new behaviour` was in the approved plan. Blocking question: 1

## Review log

Impact notes: the removed symbols (declarationProblems, uncoveredCriteria, behaviourRuleProblems, fileOnTarget, TestDeclaration, PlanDecision, readDecisions) have no user left in cstack/src or cstack/test. Old project pages under docs/projects still name some of them as history, which is fine. cstack audit and cstack measure still read plans of versions 1 to 3 through dropRemovedUnitLines. approved.ts stays, as decided. cstack/test/plan/approval.test.ts still mentions fileOnTarget in an object cast as never, which is harmless.

Review findings and fixes:
- Correctness reviewer: no finding. All three negative criteria have code and a test.
- Security reviewer: no finding. All three negative criteria have code and a test.
- Conventions reviewer: ADR-PTP-B did not name the Files line and the Changes test lines as removed, nor the gate change. Fixed in a docs commit.
- Simplicity reviewer: UNIT_FIELDS as a flat list and a redundant `if (slot < 3)` wrapper. Fixed in a fix(cli) commit. The third point (inline LAST_VERSION_3_READER) was declined, because it follows the pattern of the other readers.
- Not run by the implementers of units 6 and 7: check-wording.ts and e2e/chain.ts on the new guide and prompt sentences. The full test suite covers the wording tests.

Independent review: one fix, commit 936b00c "docs: drop the two removed checks of the plan close from the README", which removes two README sentences about checks that this ticket removes. Judgment calls for the pull request body:
1. `isTestFile(path, testFile)` in `cstack/src/test-files.ts` is now always called with an empty second argument, and its doc comment still mentions the unit's Test line. It is left as it is, because its callers in `publish/new-tests.ts` and `publish/old-tests.ts` belong to #237.
2. `template.test.ts` builds its phase context with `as PhaseContext`, which a plain annotation could replace now that `fileOnTarget` is gone. It is left as it is, because it is harmless.
3. `lineInApprovedPlan()` reads the approved plan without the older-format option, so a run whose approved plan is version 3 gets a format error at publish. That matches the refusal of version 3 for a run.

## Briefing

### What you should know about what was built

The branch moves the plan to format version 4, as the ticket asked, in eight units. A run now refuses a plan of version 3, and the message names 0.6.0 as the release that reads it. `cstack audit` and `cstack measure` still read versions 1 to 3. The approval gate asks nothing about changed tests, and the reviewers of correctness and of security now get the negative criteria. I ran the type check and the 39 test files that the change touches again, and everything passes. The only gap from the ticket is `approved.ts`, which you chose to keep.

**What you need to do**

- **Do not install the `cstack` of `main` on your machine until every run of the P2 wave is finished.** Those runs, such as the one that fixes the reads of `HEAD` (#236), have a plan in version 3. A `cstack` that reads version 4 refuses their plan in the middle of the run. The comment for the release ticket (#228) says the same.

**What to watch**

- I tried the merge of this branch with the branch of #236, which runs in parallel. It merges with no conflict, the type check passes, and the 181 tests of `cstack publish` pass. The ticket that changes the publish checks (#237) has not started yet. If it adds a test that writes `- Files:`, `- Test:` or `Format: cstack-plan/3`, that test fails once its branch takes this one.
- The reviewers are now the only safety net for the negative criteria. In the next runs, check that the review log names, for each criterion, the code and the test. In this run, both reviewers did it.

**What changed since the plan**

- Three test cases of the guides got new names, because their old names described the gate question that is gone.
- The independent review removed two sentences of the README that described the checks this ticket removes.
- Units 4, 5 and 6 had to redo their step where the tests must fail first, because their code was written too early. The end result is what the plan described.

#### Details

The ticket is met. `cstack/src/plan/read.ts` line 1 now sets `PLAN_FORMAT` to `cstack-plan/4`, and `LAST_VERSION_3_READER` is `0.6.0` (line 10). `stopOnFormat` lets versions 1, 2 and 3 through only under `acceptOlderFormats` (line 263), and `dropRemovedUnitLines` blanks the old unit lines of those plans without moving the other line numbers. The four new cases of `cstack/test/plan/read.test.ts`, the close of the plan without endings, the template, the gate guide and `review.md` are all covered by tests. I ran `npm run typecheck` and `vitest run` on `test/e2e`, `test/guides`, `test/prompts.test.ts`, `test/plan` and `test/template.test.ts` on 29aad1c: 39 files and 513 cases pass. `cstack/src/plan/approved.ts` and `cstack/src/commands/publish.ts` are unchanged against `origin/main`, as blocking question 1 decided. No file of `cstack/src` or `cstack/test` still names `fileOnTarget`, as blocking question 4 decided. The review log said a cast in `approval.test.ts` still named it, but that mention is gone too.

The action for the person comes from the format refusal itself. `cstack/src/plan/read.ts` refuses version 3 for every command except the audit and the measure. The pre-tool hook reads only the run file, not the plan (`cstack/src/commands/hook-pre-tool-use.ts`, lines 45-55), so the hook does not block a run in progress. But the next `cstack next`, `cstack plan section`, `cstack plan status`, `cstack report` or `cstack publish` of that run exits with 3. The other run of the wave in the worktree `head-reads-in-checks` (#236) uses a plan of version 3. #228 makes the release after milestone P2, so the safe order is: finish every run of P2, then install. If nobody follows this order, a run stops on the refusal. The message already says how to recover: install 0.6.0 and run `cstack skills install` again. So the cost is a lost session, not lost data.

The point about the parallel branches comes from a check I ran. `git merge-tree --write-tree HEAD gambitl/head-reads-in-checks` gave a clean tree. I exported that tree outside the worktree, ran `tsc --noEmit` and `vitest run test/publish.test.ts test/new-tests.test.ts test/old-tests.test.ts`: the type check passed, and 3 files with 181 cases passed. The branch of #236 adds no test text with the removed unit lines or the old Format line. #237 has no branch yet. This branch deleted the helpers `TEST_LINE`, `DECLARATION` and `declare` of `cstack/test/publish.test.ts` and removed the `- Files:` and `- Test:` lines of `unitText` (line 146). A test of #237 that relies on them, or that writes a plan text of version 3, fails after its update of the branch. The update phase of that run catches it, so it is a cost, not a silent break.

The point about the reviewers follows the upstream decision of 2026-12-11, item 3: nothing proves any more that each negative test guards its rule. The new paragraph of `cstack/guides/resolve-issue/review.md` (after line 31) makes a criterion without code or without a test a finding whatever its confidence score. In this run, the review log says that both reviewers found the code and a test for each of the three criteria. A small side effect: `cstack plan section "Negative criteria"` prints the whole section, including its template comment, so the reviewers also get that comment. It is noise, not a fault.

Since the plan, Unit 5 renamed two cases of `cstack/test/guides/question-tool.test.ts` and one of `cstack/test/guides/orca-worker.test.ts`, and renamed the Facts case of `plan-guards.test.ts` after the Tests bullet (plan file, Unit 5, Escalated line). Units 4 and 5 were escalated once each, and Unit 6 moved its early edit aside by hand (Executor notes). The review fixes (3759f4f, 9922165, 936b00c) changed no test file, so the declarations of changed tests of the approved plan still cover every test file the branch changes. `check-wording.ts` and `e2e/chain.ts` were not run by the implementers of units 6 and 7, but the full suite holds the same wording checks and passes.

The four earlier blocking questions are resolved as answered: `approved.ts` is kept, `- Minimum code:` and `- Refactor:` stay (`UNIT_FIELDS` in `cstack/src/plan/read.ts`), the implementer prompt and the build guide no longer name the removed lines, and `fileOnTarget` is gone. The earlier non-blocking points are done too: `docs/decisions/ADR-PTP-B-plan-format-version-4.md` has its section "Going back" about a version 5, `cstack/skills/resolve-issue/settled-decisions.md` got its two sentences, and the status lines of ADR-RLC-A, ADR-RQG-B, ADR-PVL-C and ADR-RQG-C point to ADR-PTP-B.

One new question, non-blocking, for the maintainer who coordinates the wave: "`isTestFile(path, testFile)` in `cstack/src/test-files.ts` now always gets an empty second argument, and its doc comment still mentions the unit's Test line. Should the ticket that changes the publish checks (#237), which owns its three callers in `publish/new-tests.ts` and `publish/old-tests.ts`, drop that argument and the comment?" The work of this ticket is complete whatever the answer.

I checked security and authorization, data model lock-in, scale and performance, operations and cost, and user-facing edge cases, and found nothing new in them since the plan.

## Non-blocking questions

- For the maintainer who coordinates the wave: "`isTestFile(path, testFile)` in `cstack/src/test-files.ts` now always gets an empty second argument, and its doc comment still mentions the unit's Test line. Should the ticket that changes the publish checks (#237), which owns its three callers in `publish/new-tests.ts` and `publish/old-tests.ts`, drop that argument and the comment?"
  Answer: yes, #237 drops that argument and the comment. Source: the user, through the coordinator, 2026-12-14.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): move the plan to format version 4

````markdown
## What this changes

The plan file moves to format version 4. A unit of the plan no longer declares its files, its tests, the old tests that it changes or its negative criteria. A run refuses a plan of version 3, and the message says that 0.6.0 is the last release that reads it. The commands `cstack audit` and `cstack measure` still read plans of versions 1, 2 and 3, and they ignore the removed unit lines.

The approval gate no longer asks a question about changed tests. The checks of the plan close that used those lines are removed, and so are the endings "Built by Unit" and "Not a behaviour rule." of the `## Decisions` lines. The section `## Negative criteria` stays. The review guide now gives it to the reviewers of correctness and of security, and asks them to check each criterion.

## Key decisions

ADR-PTP-B, "Plan format version 4", records the format and what a unit keeps. It replaces ADR-RLC-A. `cstack/src/plan/approved.ts` stays, because `cstack publish` still uses it to see whether the approved plan held the line `No new behaviour`. The version in `cstack/package.json` stays 0.6.0, because #228 makes the release.

## Files touched

The reader and the checks are in `cstack/src/plan/` and `cstack/src/phases.ts`. The template, the plan, build, coordinator and review guides, the implementer prompt and the settled decisions of the skill follow version 4. The plan fixtures and the tests move to version 4. The new record is `docs/decisions/ADR-PTP-B-plan-format-version-4.md`, and four older records point to it. The README has one new sentence.

## Judgment calls from the independent review

- `isTestFile` in `cstack/src/test-files.ts` is now always called with an empty second argument, and its doc comment still mentions the unit's Test line. It stays, because its callers belong to #237.
- `template.test.ts` keeps a cast that a plain annotation could replace. It is harmless.
- `lineInApprovedPlan()` reads the approved plan without the older-format option. A run whose approved plan is version 3 gets a format error at publish, as the refusal of version 3 requires.

## Answered questions, not needed for this pull request

- For the maintainer who coordinates the wave: "`isTestFile(path, testFile)` in `cstack/src/test-files.ts` now always gets an empty second argument, and its doc comment still mentions the unit's Test line. Should the ticket that changes the publish checks (#237), which owns its three callers in `publish/new-tests.ts` and `publish/old-tests.ts`, drop that argument and the comment?"
  Answer: yes, #237 drops that argument and the comment. Source: the user, through the coordinator, 2026-12-14.

The plan is `docs/plans/2026-12-14-227-move-the-plan-to-format-version-4.md`.

Fixes #227
````

## Documentation

- Ticket #227: a comment is waiting, and `cstack publish` posts it once the checks are green. https://github.com/gambitl/claude-code-stack/issues/227
- Dependent ticket #228: a comment is waiting for the same moment. https://github.com/gambitl/claude-code-stack/issues/228
- ADR-PTP-B, "Plan format version 4": `docs/decisions/ADR-PTP-B-plan-format-version-4.md`, written by Unit 8 and named in a comment of `stopOnFormat` in `cstack/src/plan/read.ts`.
- ADR-RLC-A, ADR-RQG-B, ADR-PVL-C and ADR-RQG-C in `docs/decisions/`, each with a sentence that points to ADR-PTP-B.
- `README.md` and `cstack/skills/resolve-issue/settled-decisions.md`, changed by Units 8 and 5.

## Executor notes

- Unit 5 was stuck: the implementer edited the guides before `cstack unit red 5`, so `cstack unit green 5` refused. The escalation restored the guides, ran red, and re-applied the same wording.
- Unit 4 was stuck: the saved red run held seven stale line numbers in `read.test.ts`, so `cstack unit green 4` refused with "The test seems to have been changed to fit the code". The escalation restored the code files, ran red again, and re-applied the code.
- Unit 6 also edited its prompt before red, and its implementer moved the edit aside by hand. `check-wording.ts` and `e2e/chain.ts` were not run by the implementers of units 6 and 7.
- `npm run typecheck` failed after unit 5, because `test/template.test.ts` from unit 1 built a context without `fileOnTarget`. Unit 2 fixed it.
- `cstack/test/plan/approval.test.ts` still mentions `fileOnTarget` inside a cast `as never` (reported by unit 2).

## Hand-off log

- 2026-12-14: Moved the ticket to "in progress", committed the plan, and built units 1 to 8 one after the other with fresh implementers. Units 4 and 5 were escalated once each and then committed. Every unit has its commit. Then it ran the reviews, rebased the branch onto main without a conflict, documented the ticket and drafted the pull request. It returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan**

1. **Keep `cstack/src/plan/approved.ts` and its function `lineInApprovedPlan()`.** The ticket asks to delete the file, but the ticket that built the check at the push (#223) already removed the part it aimed at. What is left tells `cstack publish` whether the line `No new behaviour` was in the approved plan. Without it, a run could add that line after the approval and skip the check of the new tests. I recommend keeping it, because the record of the check at the push (ADR-PTP-A) puts it there.

2. **Keep the lines `- Minimum code:` and `- Refactor:` in version 4.** The record of the new format fixes this for every later plan. I recommend keeping them, because step 3 of the roadmap reworks the plan with its own format. Changing them now touches every fixture and prompt twice.

3. **Also remove the old lines from the implementer prompt and the build guide.** Both still mention the `Files`, `Test`, `No test` and negative criterion lines. I recommend yes, because no other ticket of the wave changes these two files.

4. **Remove `fileOnTarget` and its three test cases.** Only the check of the declared test files used it. I recommend removing it, because you prefer a ticket that removes a check to remove what only that check used.

**I will do this unless you say no**

- In `review.md`, I will paste the negative criteria into the brief of the correctness and security reviewers. For each one, they look for the code that enforces it and a test that would fail without that code. A missing one is a finding. This is the proof we give up, and the reviewers of run 4 missed it.
- The record of the new format will say that going back after step 3 means a version 5, never a return to version 3. Otherwise `cstack audit` and `cstack measure` could not read the plans of runs 7 and 8.
- I will also update line 52 of `settled-decisions.md`, which still asks for the `Files` line, and the status lines of three older records.
- I will declare a whole test file when most of its cases change. The approval gate then lists about fifteen files, not dozens of cases.

**I checked it myself**

- I ran the plan checks of the installed `cstack` 0.6.0 on this plan. The seven assumption lines at the end of the decisions have no ending yet, so closing the plan fails until each one gets one.
- Outside the reader and the approval checks, no code reads the unit lines that go.

**Good to know**

- `cstack audit` and `cstack measure` read old plans with the same unit grammar. The simplest way is to drop the five old lines before reading a unit, rather than keep two grammars.

#### Details

The first decision, about `cstack/src/plan/approved.ts`, is blocking, and it needs the user because it changes what the ticket fixes: scope item 4 asks to remove the file. The code answers the factual part. The file now holds only `lineInApprovedPlan()` (`cstack/src/plan/approved.ts`, line 11). Its only caller is `cstack/src/commands/publish.ts`, line 288, which uses it so that `checkNewTests` skips the check of the new tests on the old code only when the approved plan already held the line `No new behaviour`. `docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`, line 32, says that this small reader stays in `approved.ts`. I rejected removing the file, because a run could then add `No new behaviour` after the approval and skip the check, which weakens the proof at the push that #223 built. I rejected moving the function, because it brings nothing and it touches `publish.ts`, whose other lines belong to #236. The function reads the approved commit with the strict reader (`cstack/src/plan/approved.ts`, line 19). I would keep it strict. A version 3 approved commit under a version 4 reader can only happen when someone changed the Format line by hand after the approval, and a refusal is the right answer then. If nobody decides, the plan cannot close, because the line of `## Changes to what the ticket fixes` needs the answer to blocking question 1.

The second decision, about `- Minimum code:` and `- Refactor:`, is blocking, and it needs the user, because scope item 2 asks the run to decide it and ADR-PTP-B records it as part of a storage format. `cstack/skills/resolve-issue/agents/implementer.md` reads both lines today. Section 9 of `docs/projects/prove-the-ticket-at-the-push.md` says that step 3 makes its own version of the format. I rejected keeping only `- Minimum code:` and merging both lines into one new line, because each of them changes every plan fixture, the template and the implementer prompt now, and step 3 would change them again. If nobody decides, the draft recommendation applies: keep both lines as they are.

The third decision, about the implementer prompt and the build guide, is blocking, because it changes what the ticket writes, and it needs the user, because both files are outside the ticket's list. `cstack/skills/resolve-issue/agents/implementer.md` names the `Test` lines and the `- Negative criterion <k>:` lines at line 26, the `No test` line at line 39 and the `Files` line at line 60. `cstack/guides/resolve-issue/build.md` names the `No test` line at line 29. If nobody changes them, implementers of the next release read instructions about lines that no plan holds. The tests that pin these words are `cstack/test/prompts.test.ts` (55) and `cstack/test/guides/every-unit-in-an-implementer.test.ts` (10, 17).

The fourth decision, about `fileOnTarget`, is blocking, because it changes what the ticket removes, and it needs the user. `cstack/src/phases.ts`, line 167, is its only reader, through `declarationProblems`. `cstack/src/run-progress.ts`, line 37, and `cstack/src/report/reports.ts`, line 83, build it, and `cstack/src/plan/commits.ts`, line 43, defines it. `cstack/test/run-progress.test.ts` tests it in the cases at lines 141, 148 and 171. Keeping it leaves a dead field in the phase context. The maintainer has said before that a ticket that removes a check also removes what only that check used, so I agree with the draft recommendation.

The point about `review.md` is non-blocking: acceptance is met whatever the wording, as long as the guide gives the section to both reviewers. The assumption in `## Decisions` gives the reviewers the plan file path and has them run `cstack plan section`. I would rather have the review step paste the text of `## Negative criteria` into their brief. A reviewer that reads the whole plan anchors on its architecture and decisions, which the review should judge without. The instruction belongs in the focus text of `cstack/guides/resolve-issue/review.md` (line 28 for correctness, and the security line after it), not in `cstack/skills/resolve-issue/agents/code-reviewer.md`. That prompt is shared with the conventions reviewer, and `code-reviewer-deep.md` defers to it. Its confidence rule (`code-reviewer.md`, line 24) keeps only verified bugs at 80 or above, so a test that does not guard its rule would be filtered out unless the focus text says that an unmet criterion is always reported. The reviewers reason about the test and must not edit files to try it, because only one agent changes a file at a time. The weakness is recorded in `docs/projects/prove-the-ticket-at-the-push.md`, line 182: the weakest branch of run 4 had a negative test that did not guard its rule, and its reviewers missed it. If nobody decides, the assumption of `## Decisions` applies as written.

The point about going back is non-blocking. Section 9, question 2, of the specification (line 165) wants P2 easy to undo. A git revert of this ticket would set `PLAN_FORMAT` back to `cstack-plan/3`. The plans of runs 7 and 8 will be version 4, and `cstack measure` reads them with the option for older formats (`cstack/src/measure/moments.ts`, line 102), as `cstack audit` does (`cstack/src/commands/audit.ts`, line 60). After such a revert, both commands would treat version 4 as an unknown future format and exit with 3. A format number that was released must also never mean two grammars. So ADR-PTP-B should say that going back means a new version 5 that restores the unit lines, with version 4 kept readable by the audit and the measure. If nobody writes it, the choice is made later, under pressure, when the results of P3 arrive.

The point about the stale prose is non-blocking. `cstack/skills/resolve-issue/settled-decisions.md`, line 52, says that the plan guide puts on the `Files` line the files that the tests of every command or skill change. The code mapping names only line 62. The skill reads this file, so a planner would follow a rule about a line that no longer exists. The records that still describe the removed lines are `docs/decisions/ADR-RQG-B-plan-format-version-2.md` (59 and 87), `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md` (30) and `docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md` (35 and 37). One sentence in each status line, pointing to ADR-PTP-B, is enough. Rewriting their bodies is not needed.

The point about the declarations of changed tests is non-blocking. The decisions of the brief, locked for this run, ask the plan to declare every changed test and to show them at the gate grouped by unit. The installed `coordinator-questions.md` turns each `- Changes test:` line into its own question (line 36 in this worktree). The code mapping lists about seventeen test files that change, several of them in most of their cases, such as `cstack/test/plan/read.test.ts`. A whole-file declaration covers only the version of the file on `main`, as the brief says, which is the version that the check runs. I rejected declaring every case, because it gives the user dozens of dialogs for changes that the ticket asks for. A file where only one or two cases change keeps its declarations per case, so that the check still catches an unplanned failure there.

I checked the close of the plan by loading the reader and the approval checks of the installed `cstack` 0.6.0 and running them on this plan file. `behaviourRuleProblems` reports lines 222 to 228 of `## Decisions`, the seven assumptions, because none ends with `Not a behaviour rule.` or with `Built by Unit <n>: <the case>`. The same checks exist on `main` (`cstack/src/plan/approval.ts`, line 54, and `cstack/src/phases.ts`, line 167). Lines 222 to 225 say how the code behaves, so they need `Built by Unit` endings that name cases on the `Test` lines of their units. Lines 226 to 228 are about a fixture, a guide and the records, so they can end with `Not a behaviour rule.`. `uncoveredCriteria` also reports the three negative criteria, which is expected while the plan has no unit. I also searched `cstack/src` for `files`, `noTest`, `changesTests`, `negativeCriteria` and `TestDeclaration`: only `cstack/src/plan/read.ts` and `cstack/src/plan/approval.ts` read them, which confirms the code mapping.

The fact about the reader comes from `cstack/src/plan/read.ts`. `UNIT_FIELDS` (365) and `REQUIRED_FIELDS` (376) fix the lines by position, and `readUnit` uses the positions 1 and 5 at lines 397, 412, 432, 443 and 465. Two of the six required fields go, so every one of these numbers shifts, in a file that had 7 fixes in its last 25 commits. Under the option for older formats, `cstack/test/fixtures/plans/version-1.md` and `cstack/test/fixtures/audit/plan.md` still hold the old lines. Dropping the five old lines from a unit before the version 4 grammar reads it keeps one grammar, and it makes the audit and the measure more lenient on old plans, which is fine for commands that only read the header, the sections, the unit numbers and two optional lines.

I checked security and authorization, scale and performance, operations and cost, and user-facing edge cases, and found nothing in them for this ticket.

### Open questions and answers

- Blocking question 1, about `approved.ts`. The user answered: keep the file, as recommended. Recommended answer: keep `approved.ts` and `lineInApprovedPlan()` as they are. The part that the ticket aimed at is already gone, ADR-PTP-A line 32 puts the reader there, and the guard protects the line that the ticket keeps. Removing the guard weakens the proof at the push. Moving the function brings nothing. I checked it: `cstack/src/commands/publish.ts` line 288 is the only caller, and `approved.ts` reads no unit line.
- Blocking question 2, about `- Minimum code:` and `- Refactor:`. The user answered: keep both lines, as recommended. Recommended answer: keep both lines as they are. The rework of the plan file is step 3 of the roadmap and out of scope for this epic. The implementer prompt reads both lines today, through its ladder of the minimum code and its refactor step. Changing them now would touch every fixture and prompt a second time in step 3.
- Blocking question 3, about the implementer prompt and the build guide. The user answered: yes, as recommended. Recommended answer: yes, remove the mentions of the removed lines there too. Otherwise the implementer reads instructions about lines that no plan holds any more. No other ticket of the wave changes these two files.
- Blocking question 4, about `fileOnTarget`. The user answered: yes, remove it, as recommended. Recommended answer: remove it with its type and its three cases. The check that read it goes, so it would be dead code. A ticket that removes a check also removes what only that check used.
- Not asked, an assumption: `cstack audit` and `cstack measure` keep reading plans of versions 1, 2 and 3. In such a plan, the reader accepts the removed unit lines and ignores them. A plan of version 4 never accepts them.
- Not asked, an assumption: a plan of version 4 that still holds a removed line before `- Depends on:` is refused with the message that already exists for a line that does not belong to the unit. After `- Depends on:`, the line is a free note, as today.
- Not asked, an assumption: the fixture of the unknown future format moves to `cstack-plan/5`.
- Not asked at first, then changed by the advisor's point: the guide `review.md` pastes the negative criteria into the brief of the reviewers of correctness and of security. The user accepted it through the coordinator on 2026-12-14.
- The advisor's points that I do unless the user says no: ADR-PTP-B says that going back means a version 5; line 52 of `settled-decisions.md` and the status lines of ADR-RQG-B, ADR-PVL-C and ADR-RQG-C get one sentence each; a test file whose cases mostly change is declared whole. The user accepted each one through the coordinator on 2026-12-14.
- The negative criteria: the user said that the three criteria are fine, through the coordinator on 2026-12-14.
- Not asked, an assumption: ADR-PTP-B records the format and what a unit keeps. ADR-RLC-A is marked as replaced by ADR-PTP-B, in the form of ADR-SIC-A. ADR-RQG-B gets one sentence in its status line that ADR-PTP-B changed its unit lines. Line 62 of `settled-decisions.md` gets a sentence that the check of #169 is gone since #227. Line 31 of `README.md` gets a sentence about version 4.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
