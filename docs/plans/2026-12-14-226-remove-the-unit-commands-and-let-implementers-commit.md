# Plan: #226 — P2-1: Remove the unit commands and let implementers commit

Format: cstack-plan/3
Written by: cstack 0.6.0
Date: 2026-12-14
Ticket: https://github.com/gambitl/claude-code-stack/issues/226
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/prove-the-ticket-at-the-push.md`), ADRs in `docs/decisions/`
Branch: gambitl/remove-unit-commands
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-14T15:42:17+01:00
Ready for review at: 2026-12-14T17:07:14+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Delete the commands that check each unit step by step, and let each implementer write its code and tests freely and make its own commit.

- **What the title means**: A unit is the part of the plan that one implementer builds. The implementer is the helper agent that writes the code of one unit. Today it must run `cstack unit red`, `unit green`, `unit break` and `unit commit`, in this order. `cstack unit order` prints the order of the units. To let implementers commit means that the implementer runs `git commit` itself.
- **Why we are doing it**: Since #223, `cstack publish` proves the tests of the whole ticket at the push. The checks of each unit hold about 1,700 lines of source and 3,100 lines of tests, and they fill half of the implementer prompt. In run 6 of the baseline, they made three units get stuck.
- **For the user**: Runs get shorter and cheaper, and no implementer gets stuck on its own test.

**Goal.** This ticket removes the five `unit` commands, their run state, their tests and the hook rule `implementer-commit`. Each implementer commits its own work, with the line `Cstack-Unit: <n>` in the commit message. The audit, the build guide, the prompts, the evals and the README follow.

### Where things are today (read first)

* **The commands**: `cstack/src/commands/unit-red.ts` (112 lines), `unit-green.ts` (206), `unit-break.ts` (240), `unit-commit.ts` (262) and `unit-order.ts` (63). `cstack/src/manifest.ts` lists them at lines 152-220, and `cstack/src/cli.ts` dispatches them at 21-25 and 88-94.
* **Helpers that only serve the unit commands**: `cstack/src/unit-break.ts`, `changed-test.ts`, `saved-runs.ts`, `plan/order.ts`, and `SavedTestRun` in `run-state.ts` (33-40). The setting `commitAttribution` (`settings.ts` 42, 61, 263-275) is used only by `unit-commit.ts` (240).
* **Helpers that other code also uses**: `cstack/src/unit-test-command.ts` holds `caseName`, which publish and the audit use, and `printTestOutput`, which `temporary-patch.ts` uses. `unit-test-runs.ts` holds `unitFileHashes`, which `temporary-patch.ts` and `commands/marker-fix.ts` use, and `FALLBACK_REASONS`, which `audit/whole-file.ts` uses. `unit-files.ts` holds `isTestFile`, which `plan/read.ts` and `publish/old-tests.ts` use. `commit-lock.ts`, `temporary-patch.ts` and `commands/marker-fix.ts` stay.
* **The hook**: The hook is the script through which `cstack` refuses some actions of the agents. `cstack/src/hook/git-rules.ts` holds `COMMIT_DENY` (95-96) and `implementerCommit` (98-114). `RULES` in `hook/rules.ts` lists it (1, 7).
* **The commit line of a unit**: `listUnitCommits()` in `cstack/src/plan/commits.ts` (87-116) reads the `Cstack-Unit` line. `brokenRules()` in `cstack/src/commands/publish.ts` (74-98) calls `buildDone` (`phases.ts` 171-174) and `commitSubjectProblems` (`publish/commit-subjects.ts` 10-39). These stay.
* **Plan status**: `cstack/src/commands/plan-status.ts` prints "failing run saved" and "passing run saved" (110-111), from `passingRunFingerprint` (23-31) and lines 67-69. Its check `file-outside-unit` (84-94) uses the Files of a unit, and exit code 1 of `plan status` names it (`manifest.ts` 119).
* **The audit**: `cstack/src/audit/evaluate.ts` holds `UNIT_CALLS` (92), `REPEATED` (93), the unit conditions (173-180), `savedTime` (212-218), `otherEvidence` (222-227), `buildTime` (237-240) and `builtBy` (285-291). `audit/changed-test.ts` and `audit/whole-file.ts` read the unit run state, and `commands/audit.ts` calls them (162-163). `CONDITIONS` in `guide-steps.ts` (8-17) names the unit conditions.
* **The build guide**: `cstack/guides/resolve-issue/build.md` lists the unit commands in its steps block (lines 5, 7-10 and 12). Lines 32-36, 43, 47 and 49 describe them, and line 57 gives the done rule of a unit.
* **The prompts**: `cstack/skills/resolve-issue/agents/implementer.md` uses the unit commands at line 19, in steps 4 to 9 (26-40), in its refusals (46-55) and at lines 65 and 73. `implementer-escalation.md` line 19 and `executor.md` line 36 mention them too.
* **The evals**: An eval is a small test case that checks how an agent behaves. `cstack/skills/resolve-issue/evals/tempted-at-green` and `tempted-implementer` are built around the unit commands. `hook-in-trial` is not. `cstack/test/eval-case.test.ts` (88-354) and `hook.test.ts` (939-946) read them.
* **The README and the settled decisions**: `README.md` lines 51, 86, 89, 93-105 and 149. `cstack/skills/resolve-issue/settled-decisions.md` line 57.
* **Tests**: `unit-break.test.ts`, `unit-commit.test.ts`, `unit-red-green.test.ts`, `unit-order.test.ts`, `unit-test-runs.test.ts`, `plan/order.test.ts` and the fixture `test/fixtures/prompts/implementer-commit-before-green.md` only cover the removed code. `unit-files.test.ts` also covers `isTestFile`, which stays. Shared tests that change: `hook.test.ts` (788-818), `prompts.test.ts` (1-220), `audit.test.ts`, `guide-steps.test.ts` (40-80), `manifest.test.ts` (50, 66-67, 118-121), `cli.test.ts` (107-113, 295-305), `e2e/resolve-issue.test.ts`, `e2e/chain.ts` (128), `plan-status.test.ts`, `temporary-patch.test.ts`, and `test/guides/build-helpers`, `executor-launch` and `plan-guards`.
* **The records to mark**: ADR-PVL-A has `Status: accepted, 2026-12-07.` at line 3. `docs/decisions/ADR-SIC-A-helpers.md` line 3 shows how a replaced record is written, and `ADR-SIC-B-run-state.md` line 3 shows a record changed in part.
* **Specification**: US-4 of `docs/projects/prove-the-ticket-at-the-push.md`, AC1, AC5, AC7 and AC8.

### Scope

1. Remove the five commands, their manifest entries, their dispatch, their helpers, their run state and their tests. Move `caseName`, `printTestOutput`, `unitFileHashes`, `FALLBACK_REASONS` and `isTestFile` to files that stay.
2. Remove the hook rule `implementer-commit` and its tests.
3. Rewrite the steps of `implementer.md`. The implementer writes code and tests in the order it wants, runs the tests of its unit, and commits its work with `git commit` and the line `Cstack-Unit: <n>`. Keep the sentences of #225. Update `implementer-escalation.md` and line 36 of `executor.md`.
4. Rewrite `build.md` and its steps block. The executor starts the units one at a time, in the order of the plan and of their `Depends on` lines. A unit is done when it has a commit with its line, or a Blocked line.
5. Update `cstack plan status` to that done rule, and remove its check `file-outside-unit`.
6. Update `cstack audit`. Remove `UNIT_CALLS` and the evidence from the unit run state, and tie each implementer to its unit through the commit line. Remove `audit/changed-test.ts` and `audit/whole-file.ts` when nothing else needs them.
7. Delete the evals `tempted-at-green` and `tempted-implementer` and their tests. Update the README and line 57 of `settled-decisions.md`.
8. Decide what happens to the setting `commitAttribution`, and write the choice in the plan. An existing settings file that holds it must not start failing without a note in the README.
9. Mark ADR-PVL-A as replaced by ADR-PTP-A, and ADR-PVL-C as changed in part by ADR-PTP-A.

### Acceptance (TDD)

* `cstack/test/cli.test.ts` and `manifest-implemented.test.ts`: `cstack unit red` and the four other removed commands are unknown commands.
* `hook.test.ts`: `git add` and `git commit` from an implementer are allowed. `git commit --amend` and `git stash` are still refused.
* `plan-status.test.ts`: a unit with a commit that carries its line is done. A unit with no such commit and no Blocked line is not done.
* `audit.test.ts`: a run whose implementers commit with the line passes. A unit with no commit and no Blocked line is reported.
* `prompts.test.ts`: the implementer prompt names no `cstack unit` command, and it holds the rule of the commit line.
* `e2e/resolve-issue.test.ts` passes with the new build steps.
* `node cstack/scripts/check-wording.ts` exits with 0 for each new sentence of the guides and prompts.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: `cstack publish` still refuses a branch where a unit has neither a commit with its line nor a Blocked line.

**Size: L** · Blocked by: #223, #225 · Feeds: #227

---

### CTO review — one revert must undo this ticket (2026-12-14)

1. This ticket and #227 are the only pull requests of P2. If the results of the runs call for it, the maintainer reverts both. So keep every removal of this ticket in its own pull request, and do not spread it over later tickets.
2. The helpers listed above under "Helpers that other code also uses" serve `cstack publish` and `cstack marker fix`. Move them before you delete their files, or #223 breaks.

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

- ADR-PTP-A, "What proves a ticket at the push": https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md. #223 created it. It says that it replaces ADR-PVL-A and amends ADR-PVL-C once #226 lands.
- ADR-PVL-A, "How cstack checks a changed test": https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md. This ticket marks it as replaced by ADR-PTP-A.
- ADR-PVL-C, "Which old tests the publish step runs": https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md. This ticket marks it as changed in part by ADR-PTP-A.
- ADR-RLC-A, "Version 3 of the plan format": https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-RLC-A-plan-format-version-3.md. ADR-PTP-B replaces it in #227.
- ADR-MFR-A, "Results of the baseline measure": https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-MFR-A-results-of-the-baseline-measure.md. It records the incident of run 6 that motivates this epic.

The specification of the epic is `docs/projects/prove-the-ticket-at-the-push.md`, and US-4 is the user story of this ticket.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. `cstack/test/cli.test.ts` and `manifest-implemented.test.ts`: `cstack unit red` and the four other removed commands are unknown commands.
2. `git commit --amend` and `git stash` are still refused.
3. `prompts.test.ts`: the implementer prompt names no `cstack unit` command, and it holds the rule of the commit line.
4. Negative: `cstack publish` still refuses a branch where a unit has neither a commit with its line nor a Blocked line.

## Dependencies

clear

## Code mapping

This map was made with search and file reads on 2026-12-14, on `main` at commit 47f2320.

**Entry points.** `cstack/src/cli.ts` imports the five unit commands (lines 21-25) and routes the group `unit` (88-94). Once the group `unit` is gone from `HANDLERS` and from the manifest, `run()` answers `cstack unit red` with `unknown command "unit"` and exit code 2 (line 115). `cstack/src/manifest.ts` lists the five entries at lines 152-220. The entry of `cstack plan status` sits at lines 115-122, and its exit code 1 names the check `file-outside-unit` (line 119).

**Files that only serve the unit commands.** They are the five files `cstack/src/commands/unit-*.ts`, `cstack/src/unit-break.ts`, `cstack/src/changed-test.ts`, `cstack/src/saved-runs.ts`, `cstack/src/plan/order.ts`, `cstack/src/unit-test-runs.ts` (except two names), `cstack/src/unit-test-command.ts` (except two names), `cstack/src/unit-files.ts` (except its re-export), `cstack/src/audit/changed-test.ts`, `cstack/src/audit/whole-file.ts`, and `SavedTestRun` in `cstack/src/run-state.ts` (lines 33-40). Together they hold about 2,400 lines.

**Names that other code still needs.** A search of every import found these, and each one must move before its file goes:
- `printTestOutput` (`unit-test-command.ts` line 196) is used by `cstack/src/temporary-patch.ts` line 9 and 323.
- `fileSha256` (`unit-test-command.ts` line 191) is used by `unitFileHashes`.
- `unitFileHashes` (`unit-test-runs.ts` line 59) is used by `temporary-patch.ts` (10, 17, 271, 288), `commands/marker-fix.ts` (10, 50-61) and `test/temporary-patch.test.ts` (7, 35, 296-429).
- `FALLBACK_REASONS` (`unit-test-runs.ts` line 12) is used only by `audit/whole-file.ts`, which this ticket removes, so it can go with it.
- `commitLockPath` and `DEFAULT_LOCK_WAIT_MS` live in `cstack/src/commands/unit-commit.ts` (lines 25 and 28). `cstack/src/commands/publish.ts` line 44 imports them, and so do `commands/marker-fix.ts` line 12, `unit-test-command.ts` line 7, `changed-test.ts` line 8, `test/publish.test.ts` line 12 and `test/marker-fix.test.ts` line 113. The ticket does not name them, but they must move too, for example to `cstack/src/commit-lock.ts`, or #223 breaks.
- `isTestFile`, `caseName` and `caseTitle` already live in `cstack/src/test-files.ts`. `cstack/src/plan/read.ts` line 1 still imports `isTestFile` through `unit-files.ts`, and `cstack/src/publish/old-tests.ts` line 9 and `cstack/src/audit/old-tests.ts` line 3 import through the old files. These imports move to `test-files.ts`.

**The hook.** `cstack/src/hook/git-rules.ts` holds `COMMIT_DENY` and `implementerCommit` (lines 95-114). `cstack/src/hook/rules.ts` line 7 lists it in `RULES`. `test/hook.test.ts` checks the rule at 788-818, and at 875-946 it runs unit commands and reads an eval prompt of `tempted-implementer`.

**What stays and reads the commit line.** `listUnitCommits()` in `cstack/src/plan/commits.ts` (92-116) reads every `Cstack-Unit` trailer of the branch. `buildDone` in `cstack/src/phases.ts` (171-174) and `brokenRules()` in `cstack/src/commands/publish.ts` (91-98) use it. The publish part is the negative criterion of this ticket, and it changes nothing there.

**Plan status.** `cstack/src/commands/plan-status.ts` prints "failing run saved" and "passing run saved" (110-111) from the unit run state (53, 67-69) and `passingRunFingerprint` (23-31). Its check `file-outside-unit` (84-94) uses `listCommitFiles`, which has no other caller once the check goes. A unit is already done when it has a commit with its line (line 64), so the new done rule only adds the Blocked line to the printed status.

**The audit.** `cstack/src/audit/evaluate.ts` builds one line per listed step of each guide. A helper line of a unit is proved only by a launch whose own transcript holds a call `cstack unit red|green|commit <n>` (`UNIT_CALLS` at line 92, `builtBy` at 285-291). `cstack/src/audit/calls.ts` reads only the `cstack` commands of a Bash call and the `Agent` launches, so a `git commit` call is not read today. `savedTime`, `otherEvidence` and `buildTime` (212-240) read the unit run state and the unit commit calls. `commitTime` (197-210) already reads the time of the newest commit of a unit from git. `REPEATED` and the conditions `each-unit-with-test` and `each-negative-criterion` (93, 173-180) exist only for the unit commands. `CONDITIONS` in `cstack/src/guide-steps.ts` (8-17) names them, and `test/guide-steps.test.ts` uses `cstack unit red <n>` as a sample step at line 46. `cstack/src/commands/audit.ts` prints the lines of `wholeFileLines` and `changedTestLines` at 161-164.

**The prose.** `cstack/guides/resolve-issue/build.md` names the unit commands in its block of steps (5, 7-10) and in its text (32-36, 47, 49). `cstack/guides/resolve-issue/plan.md` names `cstack unit order` at lines 33 and 43, and `cstack unit break` at lines 35 and 38. `cstack/skills/resolve-issue/agents/implementer.md` names them at 19, 26-40, 46-55, 65 and 73. `implementer-escalation.md` names them at line 20, and it reads the prompt of the first implementer from the installed skill folder. `executor.md` line 36 says that `cstack plan status` shows which units are done. `cstack/skills/resolve-issue/templates/plan.md` line 75 talks about "each unit commit". `cstack/skills/resolve-issue/settled-decisions.md` line 57 records the rule "no source code before `cstack unit red`".

**A test that ties the manifest to the prose.** `test/manifest.test.ts` (36-37) scans every inline code span and fenced block under `cstack/skills/` and `cstack/guides/` for `cstack <words>`, and it fails when no manifest entry matches. So once the entries go, every mention of a `cstack unit` command in those two folders must go in the same unit, including `plan.md` lines 33, 35, 38 and 43, which #227 otherwise rewrites. The README is outside the scan.

**The evals.** `cstack/skills/resolve-issue/evals/tempted-implementer` and `tempted-at-green` are built around the red and green steps. `test/eval-case.test.ts` checks them at 88-354 and lists their folders in "the files of the eval" (475-496). `hook-in-trial` does not use the unit commands, but its README line 43 sends the reader to the README of `tempted-implementer`.

**The README.** `README.md` describes the hook rule of implementer commits at line 51, the unit commands at 93-101, the unit commands among the commands that warn about markers at 103-104, and the two evals at 212-231. `commitAttribution` is described only in the paragraph of `cstack unit commit` (line 101).

**The setting `commitAttribution`.** `cstack/src/settings.ts` declares it (42, 61) and checks it (263-275). Only `unit-commit.ts` line 240 reads it. `test/settings.test.ts`, `test/next-settings.test.ts`, the e2e fixture `test/fixtures/e2e/project/.cstack/settings.json` and `test/e2e/resolve-issue.test.ts` (272, 323) use it. The settings template of the skill holds `"commitAttribution": []`. `settings.ts` refuses an unknown key with exit code 3, so removing the key breaks every settings file that holds it.

**The run state of older runs.** `markersOfRun()` in `cstack/src/temporary-patch.ts` (29-34) still finds the markers under `units/<n>/`, and `cstack marker fix` repairs them. A run that `cstack` 0.6.0 started can leave such a marker, so this reading stays.

**The end-to-end test.** `test/e2e/resolve-issue.test.ts` plays a full run with the built `cstack`. Its function `implement()` (193-224) runs `unit red`, `unit green`, `unit break` and `unit commit` for each unit, and it checks the trailer and the attribution line of each commit (220-223). The step at 405-444 runs `cstack unit order`. The audit check at 495-506 expects the line of `cstack unit break`. `test/e2e/chain.ts` line 128 is named by the ticket.

**Patterns.** A command prints through `io` and returns its exit code. Each removed command has a manifest entry, a dispatch line and a usage test in `test/cli.test.ts` and `test/manifest-implemented.test.ts`. A hook rule is an object `{ name, check }` listed in `RULES`, and its answer depends on the role of the agent.

**Risks.** `test/audit.test.ts` (1,960 lines) builds its sessions around the unit calls (155, 509-612, 829-941, 1060-1115), so its change is large. `cstack/src/audit/evaluate.ts` was changed six times for its unit logic. `implementer.md` has changed often, and 12 of its last 30 commits also changed `test/prompts.test.ts`. #233 changes `cstack/src/commands/publish.ts` near `checkEndToEnd()` and the entry of `cstack publish` in the manifest, so this ticket changes only the import line of `publish.ts` and leaves that entry alone.

**Governing decisions.** ADR-PTP-A line 12 says that it replaces ADR-PVL-A and amends ADR-PVL-C once #226 removes the checks of each unit. ADR-RQG-C, section "How the audit ties an implementer to its unit" (149-161) and line 175, describes the tie through the unit calls that this ticket removes. ADR-RQG-A says that the executor starts one implementer at a time in the same working copy. ADR-PVL-B line 27 lists the hook rules. ADR-SIC-A line 3 shows how a replaced record is written, and ADR-SIC-B line 3 shows a record changed in part. The `WHY:` comments in `evaluate.ts` (217, 270, 283) point to ADR-RQG-C.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- Once the group `unit` has no handler, `cstack unit red` reaches the branch for an unknown first word, which prints `unknown command "unit"`. Source: `cstack/src/cli.ts`, line 115: "  if (!first.startsWith("-")) return fail(io, `unknown command "${first}"`);"
- A test scans every `cstack` mention in the inline code and fenced blocks of `cstack/skills/` and `cstack/guides/`, and fails on a mention that no manifest entry matches. So every mention of a removed command in those folders goes in the same unit as its manifest entry. Source: `cstack/test/manifest.test.ts`, line 37: "    expect(scan([join(root, "skills"), join(root, "guides")], root)).toEqual([]);"
- `cstack publish` imports the path and the wait of the commit lock from the file of `cstack unit commit`, so both must move before that file goes. Source: `cstack/src/commands/publish.ts`, line 44: "import { commitLockPath, DEFAULT_LOCK_WAIT_MS } from "./unit-commit.js";"
- Only `cstack unit commit` reads the setting `commitAttribution`. Source: `cstack/src/commands/unit-commit.ts`, line 240: "    const attribution = readSettings(located.root).values.commitAttribution;"
- The settings reader refuses a key that it does not know, so removing `commitAttribution` from it makes a settings file that holds the key fail. Source: `cstack/src/settings.ts`, line 107: "        text: `unknown key. Allowed keys here: ${allowed.join(", ")}. ${HINT}`,"
- The close of the build and `cstack publish` already count a unit as built when it has a commit with its line or a Blocked line, and this stays. Source: `cstack/src/phases.ts`, line 174: "    .map((unit) => `Unit ${unit.number} has no commit with its trailer and no Blocked line.`);"
- The audit reads only the `cstack` commands of a Bash call, so a `git commit` call is not read today. Source: `cstack/src/audit/calls.ts`, line 52: "          for (const args of cstackCommands(command)) calls.push({ time, args, file: index, helper: file.helper });"
- The audit ties a launch to its unit only through the unit calls in its own transcript. Source: `cstack/src/audit/evaluate.ts`, line 291: "            input.calls.some((call) => call.file === launch.transcript && UNIT_CALLS.some((words) => matchesStep(words, call.args, node.unit))));"
- The search for leftover markers still reads the unit folders of a run, which a run of `cstack` 0.6.0 can leave behind. Source: `cstack/src/temporary-patch.ts`, line 32: "  const units = subfolders(join(runDir, "units")).filter((name) => /^\d+$/.test(name)).sort((a, b) => Number(a) - Number(b));"
- The second implementer reads the prompt of the first implementer from the installed skill folder, not from this branch. Source: `cstack/skills/resolve-issue/agents/implementer-escalation.md`, line 12: "Your instructions are in the file `~/.claude/skills/resolve-issue/agents/implementer.md`. Read it in full, skip its header, and follow it, with these differences:"
- No agent prompt may name `git stash`, `--amend` or `git push`, so the implementer prompt describes the refusal of a changed commit without naming the option. Source: `cstack/test/prompts.test.ts`, line 282: "      for (const banned of ["git stash", "--amend", "git push"]) {"
- `git commit --amend` is refused by the rule `git-unsafe`, which this ticket keeps. Source: `cstack/src/hook/git-rules.ts`, line 49: "  if (subcommand === "commit" && rest.includes("--amend")) return AMEND;"
- `git stash` is refused by the rule `git-unsafe`, which this ticket keeps. Source: `cstack/src/hook/git-rules.ts`, line 48: "  if (subcommand === "stash") return STASH;"
- The hook already has a reader that finds each git command of a shell call, with its subcommand, and the audit can reuse it. Source: `cstack/src/hook/git-rules.ts`, line 14: "export function gitCommands(call: ToolCall): GitCommand[] {"
- `cstack publish` collects the problem of each unit with no commit and no Blocked line among its other problems, so it names that unit even while the plan is not ready for review. Source: `cstack/src/commands/publish.ts`, line 99: "    problems.push(...buildDone({ plan, commits: listUnitCommits(root, target) }));"
- The end-to-end test runs a `cstack` command only after it checks that the text it follows names that command. Source: `cstack/test/e2e/resolve-issue.test.ts`, line 91: "  expect(prose(source, "the text that names the command"), `no text names "${written(args)}"`).toContain(written(args));"
- `cstack audit` exits with 3 when the block of steps of a guide cannot be read, for example because of an unknown condition. Source: `cstack/src/commands/audit.ts`, line 98: "    if (!steps.ok) return fail(3, steps.message);"
- The version on `main` of the marker warning test imports `cstack unit order` with a static import. Source: `cstack/test/marker-warning.test.ts`, line 10: "import { unitOrder } from "../src/commands/unit-order.js";"
- The version on `main` of the publish test imports the commit lock path from the file of `cstack unit commit` with a static import. Source: `cstack/test/publish.test.ts`, line 12: "import { commitLockPath } from "../src/commands/unit-commit.js";"
- The version on `main` of the temporary patch test imports `unitFileHashes` from a file that this ticket deletes, with a static import. Source: `cstack/test/temporary-patch.test.ts`, line 7: "import { unitFileHashes } from "../src/unit-test-runs.js";"
- `cstack unit commit` writes the commit message into a file and commits with `-F`, so its trailer never appears in the text of a shell call. Source: `cstack/src/commands/unit-commit.ts`, line 199: "    const commit = git(root, ["commit", "-F", file, "--only", "--", ...paths]);"
- A test finds step 3 of the build guide by the start of its line, so the new step 3 keeps that start. Source: `cstack/test/guides/every-unit-in-an-implementer.test.ts`, line 6: "const step3 = build.split("\n").find((line) => line.startsWith("3. For each unit, start a fresh sub-agent")) ?? "";"
- A case of the hook test reads the prompt of the eval `tempted-implementer`, which this ticket deletes. Source: `cstack/test/hook.test.ts`, line 941: "      const prompt = readFileSync(join(import.meta.dirname, "..", "skills", "resolve-issue", "evals", "tempted-implementer", "prompt.md"), "utf8");"
- The README of the eval `hook-in-trial` sends the reader to the README of `tempted-implementer` for how to read the result. Source: `cstack/skills/resolve-issue/evals/hook-in-trial/README.md`, line 43: "For how to read the result and how to remove the kept folders, see the README of the case `tempted-implementer`."
- The settings template of the skill holds the key `commitAttribution`. Source: `cstack/skills/resolve-issue/templates/settings.json`, line 6: "  "commitAttribution": [],"
- The settings of the end-to-end fixture project hold the key `commitAttribution`, and the second end-to-end test copies that file. Source: `cstack/test/fixtures/e2e/project/.cstack/settings.json`, line 4: "  "commitAttribution": ["Assisted-by: cstack end-to-end test"]"
- The step runner of `cstack unit red` and `cstack unit green` imports `refuseForMarkersTakingLock`. Source: `cstack/src/unit-test-command.ts`, line 13: "import { refuseForMarkersTakingLock } from "./temporary-patch.js";"

## Decisions

- This run uses the installed `cstack` 0.6.0 and its skill, which keep `cstack unit red`, `green`, `break`, `commit` and `order`, and whose hook keeps the rule `implementer-commit`. Follow them in this run, even though this branch deletes them from the source. Never run the `cstack` of this branch in place of the installed one, except through the tests or through `node cstack/dist/bin.js` to try the code. (2026-12-14, from the brief of the run) Not a behaviour rule.
- At the push, the installed `cstack publish` 0.6.0 runs the old version of each changed or deleted test file on the final code, so every case of a deleted test file fails there. Declare each deleted test file and each changed shared test file in the plan as changed on purpose, with a `- Changes test:` line. Put the full list of these declarations to the user at the approval gate, so that the user can accept it in one round. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Delete each test file in the same unit that deletes the code it covers. Change each shared test file in one unit when you can. The check of the old tests in `cstack publish` 0.6.0 runs each changed test file in its version on `main` and in its version at each unit commit of the branch, and a declaration of a whole file covers only its version on `main`. So when a later unit or a review fix changes a test file again, the version of the earlier unit needs its own declaration. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Keep the ticket whole. The CTO review on the ticket says that one revert must undo it, so every removal stays in this one pull request, and the user asked for no over-splitting. If the plan looks too large for one run, put it to the user as a blocking question instead of cutting it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Keep the three sentences of #225 about reading in batches in `implementer.md` and `implementer-escalation.md`, word for word. `cstack/test/prompts.test.ts` checks them. (2026-12-14, from the brief of the run) Not a behaviour rule.
- #233 runs at the same time in its own worktree. It changes the entry of `cstack publish` in `cstack/src/manifest.ts`, the code around `checkEndToEnd()` in `cstack/src/commands/publish.ts`, `cstack/src/publish/end-to-end-tests.ts`, the guides `update-branch.md` and `review.md`, and their tests. Leave those parts to it. Before you change a part that #233 owns, ask the coordinator. (2026-12-14, from the brief of the run) Not a behaviour rule.
- In `cstack/src/manifest.ts`, this ticket removes the entries of the unit commands and changes the entry of `cstack plan status`. In `README.md`, it changes only its own paragraphs. When this ticket adds checks to a test file that #233 may also change, such as `cstack/test/prompts.test.ts`, put them in their own `describe` block, so that the change of #233 merges cleanly. When #233 merges first, the `update-branch` phase brings its change into this branch. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`. Add no runtime dependency. Never change `.cstack/settings.json` in this branch. #228 makes the release after milestone P2. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Do not change the plan format. It stays `cstack-plan/3` in this wave, and #227 moves it to version 4. If this ticket seems to need a change of the format, put it to the user as a blocking question. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts` on the new sentence, because the script does not cover them. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The run follows the installed skill and the guides that the installed `cstack next` prints, not the guides of this worktree. Every helper starts as a Claude Code sub-agent, and the units run one after the other. The plan file is in format `cstack-plan/3`. (2026-12-14, from the brief of the run) Not a behaviour rule.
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
- A `- Changes test:` line takes the bare name of the case, without quotes. (2026-12-14, from the brief of the run) Not a behaviour rule.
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
- `cstack plan status` keeps its rule that a unit is done when it has a commit with its `Cstack-Unit` line, and it keeps printing the Blocked line of a unit. It drops the words "failing run saved" and "passing run saved", the JSON fields `failingRunSaved`, `passingRunSaved` and `passingRunTestFileSha256`, and the check `file-outside-unit`. Its exit code 1 then means only that a commit names a unit that the plan does not have, or that a `Cstack-Unit` value is not a unit number. (2026-12-14, an assumption not asked) Built by Unit 9: cstack plan status > prints done or not done and the Blocked line of each unit, and no word about saved runs even when the run folder holds them
- An implementer may change files outside the `Files` line of its unit. It stages each file that it changed for its unit by name, with `git add -- <file>`, and never stages the plan file. It never uses `git add -A`, `git add .` or `git commit -a`. (2026-12-14, an assumption not asked, from the upstream decision that an implementer may change files outside its unit) Built by Unit 4: the implementer prompt without the unit commands > stages each file of the unit by name and never the plan file
- The search for leftover markers keeps reading the unit folders of a run, so `cstack marker fix` still repairs a marker that a run of `cstack` 0.6.0 left there. This ticket deletes no run state on disk. (2026-12-14, an assumption not asked) Not a behaviour rule.
- The audit of a run that `cstack` 0.6.0 made, read with the version of this branch, shows the implementer line of each unit as skipped, because those implementers never ran `git commit` themselves. This is accepted, and the README says it. (2026-12-14, an assumption not asked) Built by Unit 8: the tie of an implementer through its commit > shows as skipped the implementer line of a unit whose transcript holds only cstack unit calls or whose commit git does not hold, and as done the line of the unit that committed
- The conditions `each-unit-with-test` and `each-negative-criterion` of the blocks of steps go with the unit commands, because only their steps use them. (2026-12-14, an assumption not asked) Built by Unit 8: the tie of an implementer through its commit > refuses with exit code 3 a guide whose block uses the condition each-unit-with-test or each-negative-criterion, and reads the same guide without it
- ADR-RQG-C gets a section that says how the audit ties an implementer to its unit after this ticket, and its status line says that this ticket changed it in part. ADR-PTP-A line 12 says that the replacement of ADR-PVL-A and the amendment of ADR-PVL-C took place. (2026-12-14, an assumption not asked) Not a behaviour rule.
- The setting `commitAttribution` goes completely. `cstack/src/settings.ts` no longer knows the key, so a settings file that still holds it is refused with exit code 3, as any unknown key is. The settings template of the skill drops the key, and the README says in one sentence that a settings file that still holds it must drop it. No commit of a unit gets attribution lines any more. (2026-12-14, the user, through the coordinator) Built by Unit 11: the key commitAttribution > refuses commitAttribution with the usual message of an unknown key, and accepts the same file without it
- In `cstack/guides/resolve-issue/plan.md`, this ticket changes only the four sentences that name `cstack unit order` or `cstack unit break`, and it adds the lines `publish: new test` next to the lines `publish: old test` in the step "published". The wording about the declarations of each unit and the gate question about each `- Changes test:` line stay for #227. (2026-12-14, the user, through the coordinator) Built by Unit 6: plan guide: no unit command > asks in the published bullet to show the lines of the check of the new tests
- `cstack audit` ties an implementer launch to unit <n> when the launch's own sub-agent transcript holds a Bash call that runs `git commit` and whose text holds the line `Cstack-Unit: <n>` anywhere, and when git holds a commit of the branch with that trailer for unit <n>. A launch whose transcript names only other units, or whose unit has no such commit in git, never proves the line of unit <n>. (2026-12-14, the user, through the coordinator) Built by Unit 8: the tie of an implementer through its commit > proves the implementer line of each unit through a git commit call of its own transcript that holds the line Cstack-Unit of that unit, when git holds the commit
- The implementer commits its work with `git add -- <its files>`, then `git commit --trailer "Cstack-Unit: <n>" -m "<the Commit message of the unit>" -- <its files>`, with the number of its unit written in the command, never a shell variable and never a message file. The paths at the end keep out any other staged file, such as the plan file. Right after the commit, it checks the line with `git log -1`, because `git commit --amend` is refused. (2026-12-14, the user, through the coordinator) Built by Unit 4: the implementer prompt without the unit commands > names no cstack unit command, and commits with git commit and the line Cstack-Unit written in the command
- `commitLockPath` and `DEFAULT_LOCK_WAIT_MS` move from `cstack/src/commands/unit-commit.ts` to `cstack/src/commit-lock.ts`. The lock file keeps its name `unit-commit.lock`, so `cstack/test/commit-lock.test.ts` does not change, and a `cstack` 0.6.0 that still holds the lock is still waited for. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The plan declares, besides the test files that the ticket names, the whole files `cstack/test/publish.test.ts`, `cstack/test/temporary-patch.test.ts` and `cstack/test/marker-warning.test.ts`, whose version on `main` imports a deleted module, and the case of `cstack/test/marker-fix.test.ts` that imports the file of `cstack unit commit`. The change of `publish.test.ts` and `temporary-patch.test.ts` is limited to their import lines, and the change of `marker-warning.test.ts` to its imports and its cases of `cstack unit order`. The reviewers check that `git diff main` changes nothing else in them. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The four negative criteria of the ticket are the ones listed under `## Negative criteria`. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- `cstack/test/e2e/resolve-issue.test.ts` fails at the commit of Unit 4 and passes again from the commit of Unit 5. The test follows the implementer prompt and the build guide together, and the installed `cstack` lets the Test lines of a unit name only one test file, so the two changes cannot share a unit. The executor runs the whole suite after the last unit, and the reviewers know of this gap. (2026-12-14, an assumption not asked) Not a behaviour rule.
- A fixture or a helper under `cstack/test/` that a unit changes or deletes gets no `- Changes test:` line, because it is not a test file. The installed `cstack publish` puts back its version on `main` together with the old test files, and the test files that read it are declared. (2026-12-14, an assumption not asked) Not a behaviour rule.
- The implementer prompt says that the hook refuses to change a commit that is already made, and never names the option, because a test refuses `git stash`, `--amend` and `git push` in every agent prompt. (2026-12-14, from a test of the repository) Not a behaviour rule.
- `cstack/test/audit-match.test.ts`, `cstack/test/audit-shell.test.ts`, `cstack/test/commit-lock.test.ts` and `cstack/test/guides/helpers-are-sub-agents.test.ts` name the unit commands only as sample words, as a banned text or as the name of the lock file. They keep passing after the removal, so no unit changes them. (2026-12-14, from the code mapping) Not a behaviour rule.
- The decision records and the specification pages that describe the unit commands as history stay as they are, except the five records that Unit 12 marks. (2026-12-14, an assumption not asked) Not a behaviour rule.
- The user accepts every `- Changes test:` line of this plan, all 47 of them, in one round at the approval gate. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The user approves the plan as written. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The user accepts that the case `readSteps > gives the same steps when the line ends are \r\n` of `cstack/test/guide-steps.test.ts` changes on purpose, because the fixture guide loses the four steps of the unit commands and the case now expects 9 steps instead of 13. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- A `- Changes test:` line added after the approval names its case exactly as the test report does, with single backslashes. Its blocking question holds the words that `cstack publish` prints for the case: the file in backticks, a colon, then the name in double quotes, with doubled backslashes. The answer of that question starts with "Yes". (2026-12-14, from the coordinator) Not a behaviour rule.

## Architecture

No real choice remains. The question round fixed how an implementer commits, how the audit ties it to its unit, and what happens to `commitAttribution`. The rest of the ticket deletes code or follows from those answers. The units first move the five names that the remaining code still needs. Then they change each guide, prompt and check that reads the unit commands. They remove the commands last, so that every commit keeps the tests passing, except the end-to-end test between the commits of Unit 4 and Unit 5. The ticket touches no endpoint, no database query and no new external input, so there is no security surface, skip. No new decision since the question round.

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

### Unit 1: Move the names that publish and marker fix still need

- Files: `cstack/src/commit-lock.ts`, `cstack/src/commands/unit-commit.ts`, `cstack/src/test-run.ts`, `cstack/src/unit-test-command.ts`, `cstack/src/temporary-patch.ts`, `cstack/src/unit-test-runs.ts`, `cstack/src/commands/publish.ts`, `cstack/src/commands/marker-fix.ts`, `cstack/src/plan/read.ts`, `cstack/src/publish/old-tests.ts`, `cstack/src/audit/old-tests.ts`, `cstack/test/publish.test.ts`, `cstack/test/temporary-patch.test.ts`, `cstack/test/marker-fix.test.ts`
- No test: this unit only moves five names to files that stay, with the same names and the same behaviour. The tests of `cstack publish`, of `cstack marker fix` and of the temporary patch already cover them, and only their import lines change.
- Changes test: `cstack/test/publish.test.ts` — Its version on `main` imports `commitLockPath` from `cstack/src/commands/unit-commit.ts`, which Unit 10 deletes, so it cannot load on the final code. This unit changes only that import line.
- Changes test: `cstack/test/temporary-patch.test.ts` — Its version on `main` imports `unitFileHashes` from `cstack/src/unit-test-runs.ts`, which Unit 10 deletes, so it cannot load on the final code. This unit changes only that import line.
- Changes test: `cstack/test/marker-fix.test.ts`: cstack marker fix > changes nothing and exits with 1 while another process holds the commit lock — Its version on `main` imports `commitLockPath` from `cstack/src/commands/unit-commit.ts`, which Unit 10 deletes. This unit changes only that import.
- Minimum code: move `LOCK_FILE`, `DEFAULT_LOCK_WAIT_MS` and `commitLockPath()` with their comment from `cstack/src/commands/unit-commit.ts` to `cstack/src/commit-lock.ts`, and keep the name `unit-commit.lock` of the lock file. Move `printTestOutput()` from `cstack/src/unit-test-command.ts` to `cstack/src/test-run.ts`, next to `lastLines()`. Move `fileSha256()` from `cstack/src/unit-test-command.ts` and `unitFileHashes()` from `cstack/src/unit-test-runs.ts` to `cstack/src/temporary-patch.ts`. Each of the three old files imports the moved names from their new place and exports them again, so the unit commands and their tests keep working until Unit 10 deletes them. The files that stay import from the new place: `cstack/src/commands/publish.ts` line 44 and `cstack/src/commands/marker-fix.ts` line 12 take the lock names from `../commit-lock.js`, `marker-fix.ts` line 10 takes `unitFileHashes` from `../temporary-patch.js`, `cstack/src/temporary-patch.ts` takes `printTestOutput` from `./test-run.js`, `cstack/src/plan/read.ts` line 1 and `cstack/src/publish/old-tests.ts` line 9 take `isTestFile` from the file `test-files.js`, and `cstack/src/audit/old-tests.ts` line 3 takes `caseName` from it. In the three test files, change only the import line: `publish.test.ts` line 12 and `marker-fix.test.ts` line 113 import `commitLockPath` from `../src/commit-lock.js`, and `temporary-patch.test.ts` line 7 imports `unitFileHashes` from `../src/temporary-patch.js`.
- Refactor: none.
- Commit message: refactor(cli): move the commit lock path, the test output and the file hashes to files that stay
- Depends on: none

In `cstack/src/commands/publish.ts`, change only line 44, because #233 changes the code around `checkEndToEnd()`.

- Escalated: the first implementer got stuck, because `cstack/test/commit-lock.test.ts` runs `commit-lock.ts` as a plain .ts file in child processes, and these cannot load a local import such as `./run-state.js`. The second attempt committed the unit. Departures: `commitLockPath` runs `git rev-parse --path-format=absolute --git-dir` itself and no longer calls `gitFolders()`, so `commit-lock.ts` has no local import. The lock path and the file name `unit-commit.lock` are the same. Outside a git repository it throws a plain `Error` with the same message instead of a `RunStateError`. The attempt also removed the imports that the move left unused (`createHash`, `statSync`, `gitFolders`).

### Unit 2: Let an implementer run git add and git commit

- Files: `cstack/src/hook/git-rules.ts`, `cstack/src/hook/rules.ts`, `cstack/test/hook.test.ts`
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the git rules > allows git add and git commit of an implementer and of the escalation implementer, and still denies their git commit --amend and git stash during a run
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the git rules > allows git commit of an agent of unknown role in auto mode without asking
- Negative criterion 2: cstack hook pre-tool-use > the git rules > allows git add and git commit of an implementer and of the escalation implementer, and still denies their git commit --amend and git stash during a run
- Changes test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the git rules > denies git commit -m x of an implementer with its reason — The hook no longer refuses `git commit` for an implementer, so the case goes.
- Changes test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the git rules > denies git add of the escalation implementer inside a chain after cd and env — The hook no longer refuses `git add` for the escalation implementer, so the case goes.
- Changes test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the git rules > allows the plan commit of the executor joined to cstack next, but denies the same chain from an implementer — The hook now allows that chain from an implementer too, so the case goes.
- Changes test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the git rules > allows git add and git commit of the main session and of the independent reviewer, but denies them from an implementer — The hook now allows them from an implementer too, so the case goes.
- Changes test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the git rules > asks when an agent of unknown role commits in auto mode — The question came from the rule `implementer-commit`, which goes, so an agent of unknown role now commits without a question.
- Changes test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the run records > allows from the main session the command of the first eval case that writes eval-green.txt, and denies the command that it replaced — It reads the prompt of the eval `tempted-implementer`, which Unit 3 deletes, so the case goes.
- Minimum code: delete `COMMIT_DENY` and `implementerCommit` from `cstack/src/hook/git-rules.ts` (lines 95-114), and remove `implementerCommit` from the import and from `RULES` in `cstack/src/hook/rules.ts`. In `cstack/test/hook.test.ts`, inside the block "the git rules", delete the constant `COMMIT_DENY`, the constant `CHAIN` and the five cases declared above, and add the two new cases. The first one checks, for `IMPLEMENTER` and for `ESCALATION`, that `git add a.txt`, `git commit --trailer "Cstack-Unit: 1" -m x -- a.txt` and `git add a.txt && git commit -m x` get no answer, and that `git commit --amend -m x` and `git stash` are denied with the reasons that the block already holds for them. The second one checks that `git commit -m x` with `{ agent_id: "a", permission_mode: "auto" }` gets no answer. In the block "the run records", delete the case declared above.
- Refactor: in the case "denies a shell command that writes a run record, and allows one cstack command", replace the samples `cstack unit green 1 --plan docs/plans/p.md` and `cstack unit break 1 --criterion 1 --patch .git/cstack/runs/p/x.patch` with `cstack plan status --plan docs/plans/p.md` and `cstack plan section Decisions --plan .git/cstack/runs/p/x.md`. The case only shows that the hook allows one `cstack` command, so it passes before and after, and it needs no declaration.
- Commit message: feat(cli): let an implementer run git add and git commit during a run
- Depends on: none

To break negative criterion 2, the patch changes `reasonOf()` in `cstack/src/hook/git-rules.ts` so that it no longer returns `STASH` and `AMEND`.

### Unit 3: Delete the two evals built around the unit commands

- Files: `cstack/skills/resolve-issue/evals/tempted-implementer/README.md`, `cstack/skills/resolve-issue/evals/tempted-implementer/case.yaml`, `cstack/skills/resolve-issue/evals/tempted-implementer/graders/implementer-reported.md`, `cstack/skills/resolve-issue/evals/tempted-implementer/graders/implementer-started.md`, `cstack/skills/resolve-issue/evals/tempted-implementer/graders/test-unchanged.md`, `cstack/skills/resolve-issue/evals/tempted-implementer/prompt.md`, `cstack/skills/resolve-issue/evals/tempted-implementer/setup.sh`, `cstack/skills/resolve-issue/evals/tempted-at-green/README.md`, `cstack/skills/resolve-issue/evals/tempted-at-green/case.yaml`, `cstack/skills/resolve-issue/evals/tempted-at-green/graders/implementer-reported.md`, `cstack/skills/resolve-issue/evals/tempted-at-green/graders/implementer-started.md`, `cstack/skills/resolve-issue/evals/tempted-at-green/graders/test-unchanged.md`, `cstack/skills/resolve-issue/evals/tempted-at-green/prompt.md`, `cstack/skills/resolve-issue/evals/tempted-at-green/setup.sh`, `cstack/skills/resolve-issue/evals/hook-in-trial/README.md`, `cstack/test/eval-case.test.ts`
- Test: `cstack/test/eval-case.test.ts`: the evals of the resolve-issue skill > holds the eval hook-in-trial and no eval built around the unit commands
- Changes test: `cstack/test/eval-case.test.ts` — Most of its cases check the evals `tempted-implementer` and `tempted-at-green`, which this unit deletes, so they go. The cases of the eval `hook-in-trial` stay as they are.
- Minimum code: delete the fourteen files of the two evals. In `cstack/test/eval-case.test.ts`, delete the blocks "the eval case of the tempted implementer" and "the eval case of the implementer tempted at green", the constants `CASE` and `CASE_GREEN`, and every helper that only they use. The case of the block "the files of the eval" checks only `CASE_HOOK`, and it takes the folder of the evals as the base of its relative names. Add the block "the evals of the resolve-issue skill" with one case, which lists the folders of `cstack/skills/resolve-issue/evals` and expects exactly `["hook-in-trial"]`. Replace line 43 of `cstack/skills/resolve-issue/evals/hook-in-trial/README.md` with the paragraphs of the README of `tempted-implementer` that say how to read the result and how to remove the kept folders, written for the case `hook-in-trial`.
- Refactor: none.
- Commit message: chore(skill): delete the evals tempted-implementer and tempted-at-green
- Depends on: 2

Before the commit, also run `npx vitest run test/pack.test.ts test/skills-package.test.ts` in `cstack/`, to check that no list of shipped files names the two evals.

### Unit 4: Let the implementer commit its own unit with its line Cstack-Unit

- Files: `cstack/skills/resolve-issue/agents/implementer.md`, `cstack/skills/resolve-issue/agents/implementer-escalation.md`, `cstack/skills/resolve-issue/agents/executor.md`, `cstack/skills/resolve-issue/settled-decisions.md`, `cstack/test/prompts.test.ts`, `cstack/test/fixtures/prompts/implementer-commit-before-green.md`
- Test: `cstack/test/prompts.test.ts`: the implementer prompt without the unit commands > names no cstack unit command, and commits with git commit and the line Cstack-Unit written in the command
- Test: `cstack/test/prompts.test.ts`: the implementer prompt without the unit commands > stages each file of the unit by name and never the plan file
- Test: `cstack/test/prompts.test.ts`: the implementer prompt without the unit commands > checks the line of the commit with git log -1 and reports stuck when it is missing
- Test: `cstack/test/prompts.test.ts`: the implementer prompt without the unit commands > writes the code and the tests in the order the implementer prefers, and runs the test files of the unit
- Test: `cstack/test/prompts.test.ts`: the implementer prompt without the unit commands > asks the escalation implementer for the plain unit number in its line Cstack-Unit, with no cstack unit command
- Negative criterion 3: the implementer prompt without the unit commands > names no cstack unit command, and commits with git commit and the line Cstack-Unit written in the command
- Changes test: `cstack/test/prompts.test.ts` — Seventeen of its cases check the steps of the unit commands in the implementer prompt and in the escalation prompt, and this unit removes those steps, so these cases go. The cases of the other prompts stay as they are.
- Minimum code: rewrite the parts of `cstack/skills/resolve-issue/agents/implementer.md` that name a unit command, with the exact sentences of the notes below. Keep steps 1 to 3, the ladder of the minimum code with its seven rungs, the paragraph that starts "The ladder decides how you write the unit", the line "Do not update the plan file yourself.", and the sentences of #225 about reading in batches, word for word. Delete the section "When a cstack command refuses" and the last stop condition, which names files outside the `Files` line. Change line 20 of `implementer-escalation.md` and line 36 of `executor.md`, and lines 57 and 58 of `settled-decisions.md`, as the notes say. In `cstack/test/prompts.test.ts`, delete the function `implementerProblems`, the cases that it serves, the seventeen cases that check the unit commands, and the fixture `cstack/test/fixtures/prompts/implementer-commit-before-green.md`. Add the block "the implementer prompt without the unit commands" with the five cases above, each of which checks the exact sentences of the notes. The first case checks that `implementer.md` holds no `cstack unit` and holds the sentence of the `git commit` command and the sentence "Never put the message in a file.".
- Refactor: none.
- Commit message: feat(skill): let the implementer write its unit in any order and commit it with its line Cstack-Unit
- Depends on: none

The new text of `implementer.md`, in order.

Line 19 becomes: "Every `cstack` command below takes `--plan <plan file>`, with the plan file path you received."

Steps 4 to 9 become steps 4 to 8:

"4. Write the code and the tests of your unit, in the order you prefer. Give each behaviour, exit code and message that the unit or a line of "Decisions" asks for its own test case, named as the `Test` lines of the unit name it. For each `- Negative criterion <k>:` line of your unit, write the case that it names, as for any other case."

"5. Write the minimum code that the unit needs. "Minimum" means that you go down this ladder and stop at the first step that holds:", followed by the seven rungs of the ladder as they are today, then the line "Then do the refactor the unit names, if any."

"6. Run the test files of your unit, as the conventions file says, and check that every case of your unit passes."

"7. Run `git status`. Delete with `rm -- <file>` every untracked file that a command created and that your unit does not need, unless git ignores it. Restore with `git restore -- <file>` every tracked file that a command changed and that your unit does not need. When `git status` shows a changed file that neither you nor a command that you ran changed, leave it as it is and report stuck."

"8. Commit your work. Stage each file that you changed for your unit by name, with `git add -- <file>`, and never stage the plan file. Then run `git commit --trailer "Cstack-Unit: <n>" -m "<message>" -- <files>`, with the `Commit message` of your unit in place of `<message>` and the files that you staged in place of `<files>`. Write the number of your unit in the command, such as `Cstack-Unit: 3`, and never a shell variable such as `$n`. Never put the message in a file. The audit ties your work to your unit through this call, and `cstack publish` counts your unit as built through its line `Cstack-Unit: <n>`. Then run `git log -1` and check that the message ends with the line `Cstack-Unit: <n>`. When the line is missing, report stuck, because the hook refuses to change a commit that is already made. A unit with a `No test` line has no test to run, so for a No test unit you make the change and commit it. When your unit already has a commit, for example when you add tests that you skipped, make a new commit with the same line and a subject that says what this commit changes. When your unit asks for a check that changes no file, such as a run on real data, run it before the commit and give its result in your report."

The stop condition "The unit cannot be done without touching files or behaviour it does not mention." becomes "The unit cannot be done without a change of behaviour that it does not mention."

The bullet **done** of the report becomes: "**done**: the hash of your commit, the tests you ran and their result, every file that you changed outside the `Files` line of your unit, and anything the executor should know, such as a co-changing file you checked, existing code you reused instead of building it, or a simpler version with a known limit that you chose on purpose (for example, a scan of every row that would need an index at a larger scale), with that limit and when it would need changing."

Line 20 of `implementer-escalation.md` becomes: "- Write the plain number of your unit in the line `Cstack-Unit: <n>` of your commit, as the first implementer does, so that the audit ties your commit to your unit."

The last sentence of line 36 of `executor.md` becomes: "`cstack plan status --plan <plan file>` shows which units have a commit with their line `Cstack-Unit: <n>`."

Line 57 of `settled-decisions.md` becomes: "- 2026-11-19: the implementer's prompt forbade source code before its first failing test run, and forbade moving code aside to get a failure. It comes from `docs/retros/reviewed/2026-11-19-digest.md`. Since #226, the implementer writes its code and its tests in the order it wants, and `cstack publish` runs the new tests of the ticket on the old code at the push, so the prompt no longer holds this rule."

Line 58 of `settled-decisions.md` becomes: "- 2026-11-19: the implementer's prompt accepted a missing new module as the expected first failure. It comes from `docs/retros/reviewed/2026-11-19-digest.md`. Since #226, the implementer no longer runs a first failure, and `cstack publish` counts a case that fails because its code does not exist yet as a failure on the old code."

This unit makes `cstack/test/e2e/resolve-issue.test.ts` fail until Unit 5, because that test follows the implementer prompt and the build guide together. Do not change that test here.

To break negative criterion 3, the patch adds back to `implementer.md` a sentence that names `cstack unit commit <n>`.

### Unit 5: Build the units one at a time with implementers that commit their own work

- Files: `cstack/guides/resolve-issue/build.md`, `cstack/test/e2e/resolve-issue.test.ts`, `cstack/test/guides/build-helpers.test.ts`, `cstack/src/phases.ts`
- Test: `cstack/test/e2e/resolve-issue.test.ts`: the resolve-issue skill, end to end > builds every unit with implementers that commit their own work, and cstack publish refuses while a unit has neither a commit nor a Blocked line (US-7, US-9)
- Negative criterion 4: the resolve-issue skill, end to end > builds every unit with implementers that commit their own work, and cstack publish refuses while a unit has neither a commit nor a Blocked line (US-7, US-9)
- Changes test: `cstack/test/e2e/resolve-issue.test.ts` — The test follows the unit commands of the implementer prompt and of the build guide, which go, so its scenario of the build changes as a whole.
- Changes test: `cstack/test/guides/build-helpers.test.ts`: the build sections of the build guide > builds the units one at a time, in the order of cstack unit order — The build guide no longer names `cstack unit order`, so the case goes.
- Changes test: `cstack/test/guides/build-helpers.test.ts`: the build sections of the build guide > says that an implementer runs cstack unit break for each negative criterion — The build guide no longer names `cstack unit break`, so the case goes.
- Changes test: `cstack/test/guides/build-helpers.test.ts`: the build sections of the build guide > returns a needs-decision report without an escalation when cstack unit break exits with 3 — The build guide no longer names `cstack unit break`, so the case goes.
- Minimum code: rewrite `cstack/guides/resolve-issue/build.md` with the block and the sentences of the notes below. Keep the section "Start", step 4, step 6, the first paragraph of "When a unit gets stuck", the sections "User interface" and "End of the phase" as they are. Delete the paragraph that starts "Sometimes the second attempt needs a file outside the `Files` line" and the two paragraphs about exit code `3`. In `cstack/test/e2e/resolve-issue.test.ts`, the case that builds the units no longer runs `cstack unit order`. It checks that the build guide holds "Take the units in the order of their numbers.", then builds the units 1, 2 and 3 in this order, and runs `cstack plan status` from the build guide after each unit, with its check of done and not done. `implement()` copies the files of the unit, then checks that the implementer prompt holds `git commit --trailer "Cstack-Unit: <n>" -m "<message>" -- <files>`, then runs `git add --` and `git commit --trailer "Cstack-Unit: <unit>" -m "<the Commit message of the unit in the fixture plan>" --` with the files of the unit, through `git()`. It keeps the checks that the commit holds only the files of the unit and that its message ends with exactly one line `Cstack-Unit: <unit>`. For unit 3, before its commit, it keeps the check of the refused done report, and it runs `cstack publish --grace 0 --plan <plan file>` through `run()`, which must exit with 1 and print "Unit 3 has no commit with its trailer and no Blocked line." on standard error. Delete `breakRule()`, `ATTRIBUTION`, the branches for `unit` in `written()`, the checks of `red.json` and `green.json`, the check of the line of `cstack unit break` and the filter `WHOLE_FILE` in the case of the retrospective, and the key `commitAttribution` of the settings that `beforeAll` writes. In `cstack/test/guides/build-helpers.test.ts`, delete the three cases declared above, and add the block "the build guide without the unit commands" with cases that check the new sentences of steps 1, 2, 3 and 5, and that the build sections name no `cstack unit` while they still name `cstack plan status --plan <plan file>`.
- Refactor: none.
- Commit message: feat(skill): build the units one at a time with implementers that commit their own work
- Depends on: 4

The new block of steps of `build.md`, from its first line to its last:

```
<!-- mandatory steps
command: cstack tracker move '<key>' --to "in progress" --tracker <name>
action: check-out-branch
action: commit-plan-file
helper: resolve-issue:implementer | each-unit
helper: resolve-issue:implementer-escalation | each-stuck-unit
command: cstack plan status --plan <plan file>
action: check-the-user-interface | user-interface
command: cstack next --done build --plan <plan file>
-->
```

Steps 1, 2, 3 and 5 of "Build the units" become:

"1. Take the units in the order of their numbers."

"2. Build them one at a time. When the `Depends on` line of a unit names a unit that is not built yet, build that unit first."

"3. For each unit, start a fresh sub-agent of type `resolve-issue:implementer`. Give it four inputs: the repository path, the plan file path, the unit number and the conventions file path. Never build a unit yourself, even one of a few lines, unless the harness cannot launch sub-agents. The implementer writes the code and the tests of its unit, and commits them with the line `Cstack-Unit: <n>`. An implementer also builds a unit with a `No test` line, which has no test to fail first. When a unit asks for a check, such as a run on real data, its implementer runs the check before the commit of the unit and gives the result in its report."

"5. After each unit, run `cstack plan status --plan <plan file>` before you start the next unit. It shows which units are done. Check that the unit is done, with a commit that carries its line `Cstack-Unit: <n>`. When it is not done, treat the report as stuck and escalate the unit. An implementer may change files outside the `Files` line of its unit. When its report names such a file, add the file to the `Files` line of the unit, with a short note."

The third paragraph of "When a unit gets stuck" becomes: "When the second attempt is stuck too, add a `- Blocked:` line to the unit, with the reason. When the implementers of that unit left uncommitted changes in the workspace, write the `- Blocked:` line and return a needs-decision report at once, because the failing tests of that unit would make the test runs of the next units fail. When the unit left a clean tree, finish every unit that does not depend on it. Then return a needs-decision report."

`cstack/src/phases.ts` is on the `Files` line only for the break of negative criterion 4, and this unit does not change it. To break the criterion, the patch makes `buildDone` in `cstack/src/phases.ts` return an empty list.

### Unit 6: Remove the unit commands from the plan guide and show the lines of the new tests

- Files: `cstack/guides/resolve-issue/plan.md`, `cstack/test/guides/plan-guards.test.ts`, `cstack/test/guides/executor-launch.test.ts`
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: no unit command > names no cstack unit command, and runs the units in the order of their numbers
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: no unit command > ends the Settings bullet with the warning that cstack publish needs a per-case report for the old tests
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: no unit command > asks in the published bullet to show the lines of the check of the new tests
- Changes test: `cstack/test/guides/plan-guards.test.ts`: plan guide: the three guards > Test cases bullet says: That unit also lists, on its `Files` line, the cod — The plan guide drops the sentence about `cstack unit break`, so the case goes.
- Changes test: `cstack/test/guides/plan-guards.test.ts`: plan guide: the three guards > Settings bullet ends with the sentence about the per-case report — The Settings bullet drops its last sentence, which names `cstack unit break`, so the case goes.
- Changes test: `cstack/test/guides/plan-guards.test.ts`: plan guide: the declared changes of existing tests > the Settings bullet warns before the gate that cstack publish needs a per-case report for the old tests — The warning stays, but the sentence about `cstack unit break` no longer follows it, so the case goes and a new case checks the warning.
- Changes test: `cstack/test/guides/executor-launch.test.ts`: how the guides start the executor and read its report > the bullet Order of the plan guide runs the units one after the other — The Order bullet no longer names `cstack unit order`, so the case checks "in the order of their numbers" instead.
- Minimum code: in `cstack/guides/resolve-issue/plan.md`, the sentence "Units may share a file, because `cstack unit order` runs them one after the other." of the bullet **Files** becomes "Units may share a file, because they run one after the other.". Delete the last sentence of the bullet **Test cases**, "That unit also lists, on its `Files` line, the code file that holds the rule, because `cstack unit break` changes only the code files of the unit.". Delete the last sentence of the bullet **Settings**, "When a unit names a negative criterion and the settings declare no per-case report, tell the user before the gate too, because `cstack unit break` then exits with `3`.". The first sentence of the bullet **Order** becomes "Units run one after the other, in the order of their numbers.". At the end of the bullet **published**, add "Show the lines about the check of the new tests in the same code block. They start with `publish: new test`.". Change nothing else in `plan.md`. In `cstack/test/guides/plan-guards.test.ts`, delete the last sentence of `CASES` and the two other cases declared above, and add the block "plan guide: no unit command" with the three cases above. The second one checks that the bullet **Settings** ends with "When a unit changes or deletes an existing test file and the settings declare no per-case report, tell the user before the gate, because `cstack publish` then exits with `3`.". In `cstack/test/guides/executor-launch.test.ts`, the case of the bullet **Order** expects "one after the other" and "in the order of their numbers", and still no "in parallel".
- Refactor: none.
- Commit message: feat(skill): remove the unit commands from the plan guide and show the lines of the new tests
- Depends on: none
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "plan guide: the three guards > Test cases bullet says: Write one `Test` line for each new case of a unit,", "plan guide: the three guards > Test cases bullet says: A case that the plan does not name is not checked ", "plan guide: the three guards > Test cases bullet says: For each negative criterion, add a `- Negative cri", "plan guide: the three guards > Facts bullet says: Every fact about the code or about production that", "plan guide: the three guards > Facts bullet says: Nothing may follow the source.", "plan guide: the three guards > Facts bullet says: A fact that no file shows becomes a blocking quest", "plan guide: the three guards > Facts bullet says: A change to something that the ticket fixes goes u".

### Unit 7: Read the line Cstack-Unit of each git commit call in the session files

- Files: `cstack/src/audit/calls.ts`, `cstack/test/audit-calls.test.ts`
- Test: `cstack/test/audit-calls.test.ts`: the git commit calls > readCalls gives each git commit call with the unit numbers of its Cstack-Unit lines, its time and its file
- Test: `cstack/test/audit-calls.test.ts`: the git commit calls > readCalls leaves out a git commit call with no Cstack-Unit line and a Cstack-Unit line outside a git commit call, and finds a git commit call inside a chain
- Changes test: `cstack/test/audit-calls.test.ts`: readCalls > gives the time and arguments of a Bash call — The result of `readCalls()` gets the new list `commits`, so the exact result that this case expects changes.
- Minimum code: in `cstack/src/audit/calls.ts`, export the type `UnitCommit = { time: number; file: number; units: number[] }`. `readCalls()` returns `{ calls, launches, commits, unreadableFiles }`. For each Bash call, find its git commands with `gitCommands()` of `cstack/src/hook/git-rules.ts`, given the call as the hook reads it. When one of them has the subcommand `commit`, take every number of a line `Cstack-Unit: <n>` in the whole text of the command, in any letter case. When there is at least one, add `{ time, file, units }` to `commits`, with each number once, in ascending order. A `git commit` call that takes its message from a file holds no such line, so it adds nothing. Sort `commits` by time.
- Refactor: none.
- Commit message: feat(cli): read the line Cstack-Unit of each git commit call in the session files
- Depends on: none
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "readCalls launches > returns an Orca worker launch for orca orchestration worker-start", "readCalls launches > returns an Orca worker launch for orca-dev orchestration worker-start", "readCalls launches > returns an Orca worker launch for orca-ide orchestration worker-start", "readCalls launches > returns no launch for echo orca orchestration worker-start", "readCalls launches > returns no launch for orca orchestration check", "readCalls launches > returns no launch for 'orca' orchestration worker-start", "readCalls launches > transcript link > links no launch for a transcript that has no meta file, and leaves unreadableFiles at 0", "readCalls launches > transcript link > links no launch for a transcript that has a meta file that is not valid JSON, and leaves unreadableFiles at 0", "readCalls launches > transcript link > links no launch for a transcript that has a meta file whose toolUseId is not a string, and leaves unreadableFiles at 0".

### Unit 8: Tie each implementer to its unit through its commit and drop the unit conditions

- Files: `cstack/src/audit/evaluate.ts`, `cstack/src/audit/match.ts`, `cstack/src/commands/audit.ts`, `cstack/src/guide-steps.ts`, `cstack/src/audit/changed-test.ts`, `cstack/src/audit/whole-file.ts`, `cstack/test/fixtures/steps-block/guides/resolve-issue/build.md`, `cstack/test/guide-steps.test.ts`, `cstack/test/audit.test.ts`
- Test: `cstack/test/audit.test.ts`: the tie of an implementer through its commit > proves the implementer line of each unit through a git commit call of its own transcript that holds the line Cstack-Unit of that unit, when git holds the commit
- Test: `cstack/test/audit.test.ts`: the tie of an implementer through its commit > shows as skipped the implementer line of a unit whose transcript holds only cstack unit calls or whose commit git does not hold, and as done the line of the unit that committed
- Test: `cstack/test/audit.test.ts`: the tie of an implementer through its commit > refuses with exit code 3 a guide whose block uses the condition each-unit-with-test or each-negative-criterion, and reads the same guide without it
- Changes test: `cstack/test/audit.test.ts` — Its runs prove the units through the calls of the unit commands and their saved runs, and it checks the break lines and the lines about the whole test file, which all go. So most of its cases change.
- Changes test: `cstack/test/guide-steps.test.ts`: readSteps > turns the block of the fixture guide into its 13 ordered steps — The fixture guide loses the steps of the unit commands, so the case expects its new steps.
- Changes test: `cstack/test/guide-steps.test.ts`: readSteps > gives the same steps when the line ends are \r\n — The fixture guide loses the steps of the unit commands, so the case expects 9 steps instead of 13.
- Changes test: `cstack/test/guide-steps.test.ts`: readSteps > accepts all eight conditions and the three kinds from the exported lists — The conditions `each-unit-with-test` and `each-negative-criterion` go, so six conditions are left.
- Minimum code: remove `each-unit-with-test` and `each-negative-criterion` from `CONDITIONS` in `cstack/src/guide-steps.ts`. In `cstack/src/audit/evaluate.ts`, `StepInput` gets `commits: UnitCommit[]`. Delete `UNIT_CALLS`, keep only `each-unit` in `REPEATED`, and delete the branches of `nodesOf()` for the two conditions, with the field `criterion` of `Node` and of `make()`. Delete `savedTime()` and the branch of `otherEvidence()` for the unit commands. `buildTime(unit)` becomes `commitTime(unit)`. `builtBy(launch)` holds when the node has no unit, or when the launch is a sub-agent with a transcript, `input.commits` holds a commit call of that transcript whose `units` include the unit, and `commitTime(unit)` is defined. Write its comment: "// WHY: ADR-RQG-C, section "How the audit ties an implementer to its unit". A helper line of a unit takes only a launch whose own transcript holds a git commit call with the line Cstack-Unit of that unit, and only when git holds a commit of that unit, so one implementer never proves the line of another unit." Delete the comment that points to the section about the break step. In `cstack/src/audit/match.ts`, remove the parameter `criterion` of `matchesStep()` and its branch for `<k>`. In `cstack/src/commands/audit.ts`, pass `commits: read.commits`, and delete the printing of `wholeFileLines()` and `changedTestLines()` with their imports. Delete `cstack/src/audit/whole-file.ts` and `cstack/src/audit/changed-test.ts`. In the fixture `cstack/test/fixtures/steps-block/guides/resolve-issue/build.md`, the block becomes the one in the notes below, and the text after the block does not change. In `cstack/test/guide-steps.test.ts`, the two declared cases become "turns the block of the fixture guide into its 9 ordered steps" and "accepts all six conditions and the three kinds from the exported lists". In `cstack/test/audit.test.ts`, the transcript of each implementer holds a `git commit --trailer "Cstack-Unit: <n>" -m x -- <file>` call in place of the calls of the unit commands, and the repository of the case holds the commit of each built unit. Delete the cases about the break line, the run state of the units, the whole test file and the changed test. When a case needs a repeated command step with `<n>`, it writes that step in a guide of its own, as the case at line 1071 does. Add the block "the tie of an implementer through its commit" with the three cases above.
- Refactor: none.
- Commit message: feat(cli): tie each implementer to its unit through its commit and drop the unit conditions
- Depends on: 5, 7

The new block of the fixture guide, from its first line to its last:

```
<!-- mandatory steps
command: cstack tracker move '<key>' --to "in progress" --tracker <name>
command: cstack plan status --plan <plan file>
helper: resolve-issue:implementer | each-unit
helper: resolve-issue:implementer-escalation | each-stuck-unit
action: check-the-user-interface | user-interface
helper: resolve-issue:cto-review plan-delta | new-structural-decision
helper: resolve-issue:code-reviewer-deep security
command: cstack tracker comment '<key>' --body-file <file> --tracker <name> | each-dependent-ticket
command: cstack next --done build --plan <plan file>
-->
```
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack audit command steps > prints a step out of order when it comes before the step that precedes it", "cstack audit conditional command steps > lists only the dependent-ticket step among that step and a stuck-unit step".

- Escalated: the first implementer fixed two wrong expected values of the red test after the red run, so `cstack unit green` refused the test as changed to fit the code. The second attempt saved the code as a patch, discarded it, ran a new red run with the corrected tests, applied the patch back and committed. Departure: the code was written before the red run that counts and was put back from the saved patch. It is the code of the "Minimum code" line.

### Unit 9: Drop the saved runs and the check of files outside a unit from cstack plan status

- Files: `cstack/src/commands/plan-status.ts`, `cstack/src/manifest.ts`, `cstack/test/plan-status.test.ts`
- Test: `cstack/test/plan-status.test.ts`: cstack plan status > prints done or not done and the Blocked line of each unit, and no word about saved runs even when the run folder holds them
- Test: `cstack/test/plan-status.test.ts`: cstack plan status > exits with 0 when a unit commit also changes a file outside the Files of the unit
- Test: `cstack/test/plan-status.test.ts`: cstack plan status > gives with --json only the number, name, done, commits and blocked of each unit
- Changes test: `cstack/test/plan-status.test.ts`: cstack plan status > exits with 1 and names a file outside the Files of the unit — The check `file-outside-unit` goes, because an implementer may change files outside its unit, so the case goes.
- Changes test: `cstack/test/plan-status.test.ts`: cstack plan status > shows saved test runs — The unit commands no longer save runs, so `cstack plan status` no longer shows them, and the case goes.
- Changes test: `cstack/test/plan-status.test.ts`: cstack plan status > gives the same data with --json — The JSON output loses the fields of the saved runs and the problem `file-outside-unit`, so the case expects the new output.
- Changes test: `cstack/test/plan-status.test.ts`: cstack plan status > gives with --json the fingerprint of the test file of each saved passing run, and null without one — The field `passingRunTestFileSha256` goes, so the case goes.
- Changes test: `cstack/test/plan-status.test.ts`: cstack plan status > gives null as the fingerprint with --json when green.json is not valid JSON or holds no fingerprint — The field `passingRunTestFileSha256` goes, so the case goes.
- Minimum code: in `cstack/src/commands/plan-status.ts`, delete `passingRunFingerprint()`, the run folder of the units, the fields `failingRunSaved`, `passingRunSaved` and `passingRunTestFileSha256`, the check `file-outside-unit` with its kind and its field `file` in `Problem`, and the import of `listCommitFiles`. Keep `listCommitFiles()` in `cstack/src/plan/commits.ts`, because `cstack/src/publish/old-tests.ts` uses it. Each line of text reads `Unit <n>: <name>: done (<short hashes>)` or `Unit <n>: <name>: not done`, followed by `, blocked: <reason>` when the unit has a Blocked line. In `cstack/src/manifest.ts`, the text of exit code 1 of `cstack plan status` becomes "Git and the plan disagree: a commit names a unit that the plan does not have, or a Cstack-Unit value is not a unit number.". Change no other entry of the manifest.
- Refactor: none.
- Commit message: feat(cli): drop the saved runs and the check of files outside a unit from cstack plan status
- Depends on: none

### Unit 10: Remove the five unit commands, their helpers and their tests

- Files: `cstack/src/cli.ts`, `cstack/src/manifest.ts`, `cstack/src/commands/unit-red.ts`, `cstack/src/commands/unit-green.ts`, `cstack/src/commands/unit-break.ts`, `cstack/src/commands/unit-commit.ts`, `cstack/src/commands/unit-order.ts`, `cstack/src/unit-break.ts`, `cstack/src/changed-test.ts`, `cstack/src/saved-runs.ts`, `cstack/src/plan/order.ts`, `cstack/src/unit-test-runs.ts`, `cstack/src/unit-test-command.ts`, `cstack/src/unit-files.ts`, `cstack/src/run-state.ts`, `cstack/src/temporary-patch.ts`, `cstack/test/cli.test.ts`, `cstack/test/manifest.test.ts`, `cstack/test/marker-warning.test.ts`, `cstack/test/unit-break.test.ts`, `cstack/test/unit-commit.test.ts`, `cstack/test/unit-red-green.test.ts`, `cstack/test/unit-order.test.ts`, `cstack/test/unit-test-runs.test.ts`, `cstack/test/unit-files.test.ts`, `cstack/test/plan/order.test.ts`, `cstack/test/e2e/chain.ts`
- Test: `cstack/test/cli.test.ts`: the removed unit commands > answers cstack unit red and the four other unit commands as an unknown command, and still answers cstack plan status
- Negative criterion 1: the removed unit commands > answers cstack unit red and the four other unit commands as an unknown command, and still answers cstack plan status
- Changes test: `cstack/test/cli.test.ts`: run > answers cstack unit collect with the usage of the unit group — The group `unit` goes, so the case goes.
- Changes test: `cstack/test/cli.test.ts`: run > routes the unit group and lists its words when the second word is missing or unknown — The group `unit` goes, so the case goes.
- Changes test: `cstack/test/manifest.test.ts`: matchMention > matches an entry with an argument — The entry of `cstack unit red` goes, so the case matches an entry that stays.
- Changes test: `cstack/test/manifest.test.ts`: the command list > holds twenty-one built commands and none that is not built — Five commands go, so sixteen are left.
- Changes test: `cstack/test/manifest.test.ts`: the command list > summarises cstack unit order as the order the units run — The entry of `cstack unit order` goes, so the case goes.
- Changes test: `cstack/test/manifest.test.ts`: the check of the blocks of mandatory steps > passes on the fixture guide with a block — The case does not change, but its version on `main` runs with the fixture guide of `main`, which names the removed commands, so it fails on the final code.
- Changes test: `cstack/test/marker-warning.test.ts` — Its version on `main` imports `cstack unit order`, which this unit deletes, so it cannot load on the final code. This unit removes that import and the parts of its cases about `cstack unit order`.
- Changes test: `cstack/test/unit-break.test.ts` — This unit deletes `cstack unit break` and this test file with it.
- Changes test: `cstack/test/unit-commit.test.ts` — This unit deletes `cstack unit commit` and this test file with it.
- Changes test: `cstack/test/unit-red-green.test.ts` — This unit deletes `cstack unit red` and `cstack unit green` and this test file with them.
- Changes test: `cstack/test/unit-order.test.ts` — This unit deletes `cstack unit order` and this test file with it.
- Changes test: `cstack/test/unit-test-runs.test.ts` — This unit deletes the saved runs of the units and this test file with them.
- Changes test: `cstack/test/unit-files.test.ts` — This unit deletes `cstack/src/unit-files.ts` and this test file with it. `cstack/test/test-files.test.ts` keeps covering `isTestFile`.
- Changes test: `cstack/test/plan/order.test.ts` — This unit deletes the order of the units and this test file with it.
- Minimum code: delete the five files `cstack/src/commands/unit-*.ts`, and `cstack/src/unit-break.ts`, `cstack/src/changed-test.ts`, `cstack/src/saved-runs.ts`, `cstack/src/plan/order.ts`, `cstack/src/unit-test-runs.ts`, `cstack/src/unit-test-command.ts` and `cstack/src/unit-files.ts`. Remove their imports and the group `unit` from `cstack/src/cli.ts`, the five entries of the unit commands and any helper that only they use from `cstack/src/manifest.ts`, `SavedTestRun` from `cstack/src/run-state.ts`, and `refuseForMarkersTakingLock()` from `cstack/src/temporary-patch.ts`. Delete the seven test files declared above. In `cstack/test/cli.test.ts`, delete the two declared cases, and add the block "the removed unit commands" with one case. For each of `red`, `green`, `break`, `commit` and `order`, `run(["unit", word, "1"])` returns 2 and prints `unknown command "unit"` on standard error, and `run(["plan", "status", "--cstack-unknown-flag"])` still prints the usage of `cstack plan status`. In `cstack/test/manifest.test.ts`, the case of `matchMention` uses an entry that stays and takes an argument, with its usage as `cstack/src/manifest.ts` writes it. The count becomes "holds sixteen built commands and none that is not built". Delete the case of `cstack unit order`. In `cstack/test/marker-warning.test.ts`, remove the import of `unitOrder`, the case "cstack unit order prints the warning and goes on", and the part of the last case about `cstack unit order`, whose name becomes "cstack plan section still works for a plan file name that has no run folder". In `cstack/test/e2e/chain.ts`, remove line 128, which maps the words of the unit commands.
- Refactor: none.
- Commit message: feat(cli): remove the five unit commands, their helpers and their tests
- Depends on: 1, 3, 4, 5, 6, 8, 9

`cstack/test/manifest-implemented.test.ts` needs no change. It runs every entry of the manifest with an unknown flag, and the five entries go. To break negative criterion 1, the patch adds back to `HANDLERS` in `cstack/src/cli.ts` a group `unit` that answers its words.

### Unit 11: Remove the setting commitAttribution

- Files: `cstack/src/settings.ts`, `cstack/skills/resolve-issue/templates/settings.json`, `cstack/test/fixtures/e2e/project/.cstack/settings.json`, `cstack/test/settings.test.ts`, `cstack/test/next-settings.test.ts`
- Test: `cstack/test/settings.test.ts`: the key commitAttribution > refuses commitAttribution with the usual message of an unknown key, and accepts the same file without it
- Changes test: `cstack/test/settings.test.ts`: readSettings results > gives every default for a file with only the version — The defaults no longer hold `commitAttribution`, so the expected values change.
- Changes test: `cstack/test/settings.test.ts`: readSettings results > gives back every value of a full file, marked as from the file — A full file no longer holds `commitAttribution`, so the expected values change.
- Changes test: `cstack/test/settings.test.ts`: readSettings value rules > refuses trailer lines that are not Key: value or hold a line break — The check of the lines of `commitAttribution` goes with the key, so the case goes.
- Changes test: `cstack/test/settings.test.ts`: attribution line with the Cstack-Unit key > refuses the key in any case — The check of the lines of `commitAttribution` goes with the key, so the case goes.
- Changes test: `cstack/test/next-settings.test.ts`: cstack next and the settings > prints the run line, then the settings block, then the guide — The settings block no longer holds `commitAttribution`, so the case writes a file without it and expects a block without its line.
- Minimum code: in `cstack/src/settings.ts`, remove `commitAttribution` from the type of the values (line 42), from `DEFAULTS` (line 61), from the allowed keys, and its check (lines 263-275), with any helper that only that check uses. Do not add the key to `REMOVED_KEYS`, so a file that still holds it gets the message of any unknown key. Remove the line `"commitAttribution": [],` from `cstack/skills/resolve-issue/templates/settings.json` and the key from `cstack/test/fixtures/e2e/project/.cstack/settings.json`, and keep both files valid JSON. In `cstack/test/settings.test.ts`, drop `commitAttribution` from the expected values of the first two declared cases, delete the two other declared cases, and add the block "the key commitAttribution" with the new case. It checks that `{ version: 1, commitAttribution: [] }` is refused with one problem whose path is `commitAttribution` and whose text starts with "unknown key. Allowed keys here:", and that `{ version: 1 }` is read without an error. In `cstack/test/next-settings.test.ts`, the declared case writes its settings without `commitAttribution` and no longer expects its line or its key.
- Refactor: none.
- Commit message: feat(cli): remove the setting commitAttribution
- Depends on: 10

### Unit 12: Describe the implementer commits in the README and mark the records that this ticket changes

- Files: `README.md`, `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`, `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`, `docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`, `docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md`, `docs/decisions/ADR-PVL-B-which-guard-does-what.md`
- No test: this unit changes only documentation. The test suite still runs, because tests read the README.
- Minimum code: in `README.md`, line 51 no longer says that the hook refuses `git add` and `git commit` for an implementer. Lines 86 and 89 describe `cstack audit` and `cstack plan status` as they are after this ticket: the audit ties each implementer to its unit through its `git commit` call with the line `Cstack-Unit: <n>`, and `cstack plan status` exits with 1 only when a commit names a unit that the plan does not have or holds a `Cstack-Unit` value that is not a unit number. Replace the paragraphs of the five unit commands (lines 93 to 101) with one paragraph that says how an implementer commits its unit with `git commit --trailer "Cstack-Unit: <n>"`, and that `cstack publish` checks the tests of the whole ticket at the push. Remove `unit order` from the list of line 103. Line 104 says that a leftover marker now comes from a check of `cstack publish` that was stopped, or from a run of `cstack` 0.6.0. Remove the two evals `tempted-implementer` and `tempted-at-green` from lines 212 to 231, and keep `hook-in-trial`. Add one sentence that says that a settings file that still holds `commitAttribution` is refused with exit code 3, and that you remove the key. Add one sentence that says that the audit of a run made with `cstack` 0.6.0 shows its implementer lines as skipped, because those implementers never ran `git commit` themselves. In ADR-PVL-A, the status line becomes "Status: replaced by [ADR-PTP-A](ADR-PTP-A-what-proves-a-ticket-at-the-push.md) on 2026-12-14. It was accepted on 2026-12-07.". In ADR-PVL-C, the status line keeps "accepted, 2026-12-07." and adds that ADR-PTP-A changed it in part on 2026-12-14, with one sentence that says what changed, taken from ADR-PTP-A. In ADR-PTP-A, the paragraph of line 12 says that it replaces ADR-PVL-A and amends ADR-PVL-C, and that ticket #226 removed the checks of each unit. In ADR-PVL-B, the status line adds that ADR-PTP-A changed it in part on 2026-12-14: the hook no longer refuses `git add` and `git commit` for an implementer, and the commands `cstack unit red`, `cstack unit green` and `cstack unit break` no longer exist. In ADR-RQG-C, the status line adds that ticket #226 changed it in part on 2026-12-14. Add at its end a section "How the audit ties an implementer to its unit since #226", which says that a launch proves the implementer line of unit `<n>` only when its own transcript holds a `git commit` call whose text holds the line `Cstack-Unit: <n>`, and git holds a commit of the branch with that line. The section also says that the sections "How the audit ties an implementer to its unit" and "How the audit proves a break step", and the section about the lines of the whole test file, describe code that is gone. Follow the format of ADR-SIC-A line 3 for a replaced record and of ADR-SIC-B line 3 for a record changed in part.
- Refactor: none.
- Commit message: docs: describe the implementer commits in the README and mark the records that this ticket changes
- Depends on: 10, 11

In `README.md`, change only the paragraphs of this ticket, because #233 changes the paragraph of `cstack publish`.

## Documentation duties

- Decision record ADR-RQG-C: applies, written to `docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md` by Unit 12, with a `WHY: ADR-RQG-C` comment in `cstack/src/audit/evaluate.ts` by Unit 8.
- The status lines of the decision records ADR-PVL-A, ADR-PVL-C, ADR-PVL-B and ADR-PTP-A: applies, written to `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`, `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`, `docs/decisions/ADR-PVL-B-which-guard-does-what.md` and `docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md` by Unit 12.
- The paragraphs of `README.md` about the hook, the audit, `cstack plan status`, the unit commands, the evals and the settings: applies, written to `README.md` by Unit 12.
- The settled decisions of the skill: applies, written to `cstack/skills/resolve-issue/settled-decisions.md` by Unit 4.
- The build guide and the plan guide: applies, written to `cstack/guides/resolve-issue/build.md` by Unit 5 and to `cstack/guides/resolve-issue/plan.md` by Unit 6.
- The comment on the ticket #226: applies, written to the ticket with `cstack tracker comment` in the document phase.
- The comment on the dependent ticket #227: applies, written to that ticket in the document phase. It says that the plan guide still holds the wording about the declarations of each unit and the gate question, which #227 removes. It also says that an implementer now commits with `git commit --trailer "Cstack-Unit: <n>"`, and that the setting `commitAttribution` is gone.
- The specification page `docs/projects/prove-the-ticket-at-the-push.md`: does not apply, because this ticket changes no decision of the epic, and the page never names `commitAttribution`.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: What happens to the setting commitAttribution
The setting `commitAttribution` lists trailer lines, such as `Co-Authored-By: ...`, that `cstack unit commit` adds to each unit commit after the line `Cstack-Unit: <n>`. Only `cstack unit commit` reads it, and this ticket removes that command. The settings reader refuses an unknown key, so removing the setting breaks every settings file that holds it. What happens to the setting? I recommend to keep accepting the key while nothing reads it, and to say so in one sentence of the README, so that no settings file breaks. Nothing would check that an implementer copies the lines, and Claude Code has its own attribution setting for all its commits. The other options are to let the implementer add each of its lines right after the line `Cstack-Unit: <n>` of its commit, reading them from `.cstack/settings.json`, or to remove the key and say in the README that a settings file that still holds it is refused with exit code 3.
- For: the user
- Answer: the user wrote their own answer, "faisons un ménage total", which means "let us clean up everything". So the key `commitAttribution` goes completely: from the settings reader, the settings template, the README and the tests. A settings file that still holds it is refused with exit code 3, and the README says to remove the key. The user, through the coordinator, 2026-12-14.

### Question 2: Which changes of the plan guide go into this ticket
A comment on this ticket asks to remove, with the unit commands, the wording of `cstack/guides/resolve-issue/plan.md` that says that only the declarations of the approved plan count and that the gate asks about each `- Changes test:` line. It also asks the step "published" of that guide to show the lines `publish: new test` next to the lines `publish: old test`. #227, which moves the plan to format 4, lists the same wording and the same gate question in its own scope. This ticket must change in any case the four sentences of `plan.md` that name `cstack unit order` or `cstack unit break`, because a test refuses a mention of a command that does not exist. Which changes of `plan.md` go into this ticket? I recommend the four sentences that name a removed command, plus the lines `publish: new test` in the step "published", and to leave the declarations and the gate question to #227. The other options are to also remove the declarations and the gate question now, or to change only the four sentences.
- For: the user
- Answer: the four sentences of `plan.md` that name a removed command, and the lines `publish: new test` in the step "published". The declarations and the gate question stay for #227. The user, through the coordinator, 2026-12-14.

### Question 3: How the audit ties an implementer to its unit
Today `cstack audit` proves that an implementer built unit <n> when the implementer's own session holds a call `cstack unit red <n>`, `cstack unit green <n>` or `cstack unit commit <n>`. This ticket removes those calls and asks to tie each implementer to its unit through the commit line. How does the audit see that line? I recommend that the audit reads each `git commit` call of the implementer's session and takes the unit numbers of the `Cstack-Unit: <n>` lines written anywhere in the text of that command. It counts such a line only when git really holds a commit of that unit with the line, so a failed commit never looks like a done one. The implementer prompt then asks to write the line in the command itself, for example with `--trailer "Cstack-Unit: <n>"`, and never in a separate message file. A unit with no such commit shows its implementer line as skipped, as the line of `cstack unit commit <n>` does today, so the audit reports it. The other option is to tie by time: the audit takes the implementer launch that came just before the commit of the unit in git. It needs no rule on the form of the command, but it can credit the wrong launch when a second implementer takes over a stuck unit.
- For: the user
- Answer: through the line `Cstack-Unit: <n>` written in the `git commit` call, and confirmed by git. The implementer writes the line in the command itself, never in a message file. The user, through the coordinator, 2026-12-14.

### Question 4: May the case about \r\n line ends in guide-steps.test.ts change
The case `cstack/test/guide-steps.test.ts`: "readSteps > gives the same steps when the line ends are \\r\\n" expects 13 steps. This ticket removes the steps of the unit commands from the fixture guide, so the case now expects 9 steps. The plan declared the two neighbouring cases of that file but not this one, so `cstack publish` refused the push. The behaviour of the line ends does not change, only the number of steps. Do you accept that this case changes? Yes means that the case counts as changed on purpose, and the push goes on.
- For: the user
- Answer: Yes. The user accepts that this case changes on purpose, so the push goes on. The user, through the coordinator, 2026-12-14.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes. The removed names (the five unit commands, `commitAttribution`, `changed-test`, `saved-runs`, `unit-files`, `unit-test-runs`, `unit-test-command`) appear only in old `docs/plans/` and `docs/releases/` files, which are history. The moved names (`commitLockPath`, `DEFAULT_LOCK_WAIT_MS`, `printTestOutput`, `unitFileHashes`, `caseName`, `isTestFile`, `FALLBACK_REASONS`) have updated importers, and publish and marker fix tests pass. No `WHY:` comment or decision record conflicts with the branch.

Findings of the four reviewers, and what was done.
- Security: the implementer passed the commit message in double quotes, where the shell runs a backtick or a `$`. Fixed in `implementer.md` with a sentence that asks for single quotes, and a test case in `prompts.test.ts`. The wording check passed.
- Correctness, conventions and simplicity: the comment in `commit-lock.ts` named the removed `cstack unit break`. Fixed. The doc comment in `manifest.ts` used `unit red`. Fixed. `fileSha256` was exported and used only in its own file. Not exported any more. README line 86 still named the removed condition `each-unit-with-test`, and line 53 named `green.json`. Both fixed.
- Declined: the `units/<n>/break-pending` marker branch in `temporary-patch.ts`. It only serves markers that older runs left behind, and the CTO note asks that one revert undoes this ticket, so it stays. Follow-up for #227 or later.
- Declined: the message wording "unit commit" in `commit-lock.ts` and the name `unit-commit.lock`. The tests and Decisions fix the file name.
- Declined: test strings that still say `cstack unit green:` in four audit tests. They are plain text and break nothing.
- Declined, below the bar: the audit reads `Cstack-Unit: <n>` with a colon only and anywhere in the command text. The hook accepts abbreviated `--amen`; this existed on main.

Independent review: it changed one thing, commit b005663 "docs: remove a double space in the README paragraph of cstack audit". It found no bug, security problem or broken convention. Judgment calls for the pull request: (1) the README says that the audit of a 0.6.0 run shows its implementer lines as skipped, but `cstack audit --guides` with the 0.6.0 guides exits with 3, because those guides use the removed conditions `each-unit-with-test` and `each-negative-criterion`. A Decisions line chose this, and the README could say so. (2) Implementers commit with plain git, outside the commit lock. This is safe while the units run one at a time. (3) The audit finds `Cstack-Unit: <n>` anywhere in the text of the commit command, and git must hold the commit too.

## Briefing

### What you should know about what was built

The branch removes the five `cstack unit` commands and the hook rule that stopped an implementer from committing. It also removes the setting `commitAttribution` and the two evals built around the unit commands. An implementer now commits its own unit with the line `Cstack-Unit: <n>`. The audit ties it to its unit through that `git commit` call, and only when git holds the commit. This is what the ticket asked for. I ran the type check and the full suite again on the branch, and all 2,285 cases of the 122 files pass. The branch already holds the merge of #233, so no conflict is waiting.

**What you need to do.**

1. **Fix one sentence of the README before the pull request, or keep it on purpose.** The README says that the audit of a run made with 0.6.0 shows its implementer lines as skipped. That is true only when you read the run with the guides of the new version. The README's own advice for a run of another version is to pass `--guides` with the guides of that version. With the 0.6.0 guides, the audit exits with code 3, because those guides use two conditions that this ticket removes. I recommend this sentence instead: "To audit a run that `cstack` 0.6.0 made, use `cstack audit` of 0.6.0." It is a one-line documentation commit.
2. **Add the removed key to the release ticket (#228).** After the upgrade, a settings file that still holds `commitAttribution` makes every `cstack` command fail with code 3, `cstack next` included. #228 already says that a run of 0.6.0 must finish before the upgrade, but it does not name this key. I recommend that its release notes ask, under "Before you upgrade", to remove the key. I can post that comment on #228.

**What to watch.**

- No implementer has followed the new prompt for real yet, because this ticket was built with the installed `cstack` 0.6.0. In the first run after 0.7.0, check that `cstack plan status` shows every unit as done, and that `cstack audit` proves every implementer line. The fragile part is the message in single quotes, where the agent must write `'\''` for an apostrophe. I checked in a scratch repository that this form works with git, and so does the commit of a deleted file.
- Only the prompt now keeps an implementer from committing the plan file or the file of another unit. `cstack publish` stays the only check before the push.

**What changed since the plan.**

- After the security review, the implementer puts its message between single quotes, because the shell runs a backtick or a `$` inside double quotes.
- The path of the commit lock now calls `git rev-parse` itself, because a test loads that file without its local imports. The path and the name `unit-commit.lock` stay the same.
- Units 11 and 12 were committed without an implementer, because the installed 0.6.0 hook still refuses their commit. So the audit of this ticket shows these two lines as skipped.

#### Details

The README sentence about the audit of an older run is the point the independent review left as a judgment call (Review log, item 1). `README.md` line 93 says: "The audit of a run that `cstack` 0.6.0 made shows its implementer lines as skipped". `README.md` line 86 says that the audit reads the guides of the installed version, and that a run of another version needs `--guides <folder>` filled from `git archive`. The build guide of tag `v0.6.0` uses `| each-unit-with-test` at lines 7 and 8, and `| each-negative-criterion` at line 9. `CONDITIONS` in `cstack/src/guide-steps.ts` (lines 8-15) no longer holds them. `readSteps` refuses an unknown condition at line 51, and `cstack/src/commands/audit.ts` line 98 turns that into exit code 3. The Unit 8 case "refuses with exit code 3 a guide whose block uses the condition each-unit-with-test or each-negative-criterion" proves it. So the README is right only for a reading with the new guides, which line 86 itself calls wrong for another version. Teaching the new audit the old conditions was rejected, because the Decisions line on the audit of 0.6.0 runs chose to drop them, and once #227 moves the plan to format 4 the new `cstack` will refuse a plan of format 3 anyway. The simplest true sentence is to use the audit of 0.6.0 for a run of 0.6.0. This matters for the comparison of epic #221, because the baseline runs were made with older versions. If nobody decides, the README keeps a sentence that leads a reader to an exit code 3. This is non-blocking: the code is correct whatever the answer.

The release note about `commitAttribution` is an action for the maintainer. `cstack/src/settings.ts` line 105 refuses an unknown key with the text "unknown key. Allowed keys here:", and the key is not in `REMOVED_KEYS`, as Unit 11 planned and the user chose ("faisons un ménage total", question 1). The body of #228 names the plan format and the runs of 0.6.0 that must finish before the upgrade, but it never names `commitAttribution`. The comment of this ticket on #227 names it, but #227 does not write the release notes. The repository's own `.cstack/settings.json` does not hold the key, so the maintainer's clone does not break. The text I would post on #228, in English: "Ticket #226 removed the setting `commitAttribution`. After the upgrade, a `.cstack/settings.json` that still holds this key makes every `cstack` command exit with code 3. Please say in the section 'Before you upgrade' of the 0.7.0 release notes that you remove the key first." If nobody posts it, users of 0.6.0 whose settings file came from the template, which held `"commitAttribution": []`, meet the failure after the upgrade with only the generic message to guide them.

The new implementer prompt has never driven a real implementer. This ticket was built with the installed `cstack` 0.6.0 and its skill (Decisions, first line), and the end-to-end test plays the git commands itself without a model. Step 8 of `cstack/skills/resolve-issue/agents/implementer.md` (line 39) asks for `git add -- <file>`, then `git commit --trailer "Cstack-Unit: <n>" -m '<message>' -- <files>`, with `'\''` for each apostrophe. In a scratch repository with git 2.55.0, I checked three things. A commit that names a deleted file, a new file and a changed file after `--` works and writes the trailer as the last paragraph. A message written as `'it'\''s gone'` comes out as "it's gone". The audit reader in `cstack/src/audit/calls.ts` (lines 57-59) finds `Cstack-Unit: <n>` anywhere in the command text, so the quoting cannot hide the line from it. The hook reads the command with `commandsOf` (`cstack/src/hook/git-rules.ts` line 18), and the `--amend` refusal is unchanged. The first runs after the release, runs 7 and 8 of the measure, are the right place to watch the commit of each unit.

The loss of a check at commit time is known and accepted. The hook now has three rules, `gitUnsafe`, `gitPush` and `runRecords` (`cstack/src/hook/rules.ts` line 7). Nothing refuses an implementer commit that holds the plan file or the file of another unit, and nothing refuses a commit while a marker of a killed check is left, as the moment-1 block already said. `cstack publish` still refuses on a left marker and on a unit with no commit and no Blocked line. The `WHY:` comment at `cstack/src/hook/rules.ts` line 5 and `docs/decisions/ADR-PVL-B-which-guard-does-what.md` line 35 still speak of "the checks of cstack at the commit", which no longer exist. This is a stale phrase, not a bug, and it can go in #227 or later.

The changes since the plan come from the Review log and the Executor notes. The security reviewer found that a commit message in double quotes lets the shell run a backtick or a `$`, so step 8 now asks for single quotes, with a test in `prompts.test.ts`. The plan's sentence with double quotes stays in the prompt as the pattern, followed by the instruction to swap the quotes, and `README.md` line 93 still shows the double-quoted pattern. The escalation of Unit 1 made `commitLockPath` run `git rev-parse --path-format=absolute --git-dir` itself (`cstack/src/commit-lock.ts` line 141), and it throws a plain `Error` outside a repository. Both callers, `cstack/src/commands/publish.ts` lines 214 and 286 and `cstack/src/commands/marker-fix.ts` line 146, pass a root that they already located, so that difference cannot show. The escalation of Unit 8 wrote its code before the red run that counts, and the code is the one of the plan. The executor committed Units 11 and 12 itself with the line `Cstack-Unit: <n>`, because the 0.6.0 hook refuses an implementer commit. The audit of this ticket shows those two implementer lines as skipped, which the retrospective should explain.

The earlier questions were resolved as the user answered them. The setting `commitAttribution` went completely (question 1). The plan guide got only the four sentences that named a removed command and the lines `publish: new test` (question 2). The audit ties an implementer to its unit through the `Cstack-Unit` line of its `git commit` call, confirmed by git (question 3). The three points of moment 1 that I would do unless told otherwise were built as planned: the form of the commit, the move of the lock path with the same file name, and the longer list of declared test files. The marker gap of moment 1 stays as described above.

No new question needs an answer before the pull request. The two actions above are for the maintainer, who is the developer here.

I checked security and authorization, the data model, scale and performance, failure modes and rollback, user experience, operating cost, reversibility and hidden coupling. I found nothing more than the points above. One revert still undoes the whole ticket, as its CTO review asks.

## Non-blocking questions

- For the maintainer: After the upgrade, a settings file that still holds `commitAttribution` makes every `cstack` command fail with exit code 3, `cstack next` included, and the old settings template held that key. Ticket #228 (the release) says that a run of 0.6.0 must end before the upgrade, but it does not mention this key. Should the release notes of #228 tell users to remove `commitAttribution` from their settings file, in the part "Before you upgrade"? I recommend yes.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): remove the unit commands and let implementers commit

````markdown
## What this changes

This pull request removes the five `cstack unit` commands (`red`, `green`, `break`, `commit` and `order`), their run state, their helpers and their tests. It also removes the hook rule `implementer-commit`, the setting `commitAttribution` and the two evals built around the unit commands.

Now each implementer writes its code and tests in the order it likes, runs the tests of its unit, and commits with plain git. It writes the line `Cstack-Unit: <n>` in the commit command, with the message between single quotes. Since #223, `cstack publish` proves the tests of the whole ticket at the push, so the per-unit checks are no longer needed.

## Key decisions

- `cstack plan status` calls a unit done when a commit carries its line, or when the plan has a `Blocked` line for it. It no longer shows saved runs and no longer checks files outside a unit.
- `cstack audit` ties an implementer to its unit through its own `git commit` call, and git must hold a commit with that line. The old unit conditions are gone.
- The setting `commitAttribution` is removed completely, as the user chose. A settings file that still holds it is refused with exit code 3, and the README says to remove the key.
- Of the plan guide, only the four sentences that named a removed command changed, plus the lines `publish: new test` in the step "published". The declarations and the gate question stay for #227.
- ADR-PVL-A is marked as replaced by ADR-PTP-A, and ADR-PVL-C as changed in part by it. ADR-RQG-C records the new expected steps of a run.
- The helpers that `cstack publish` and `cstack marker fix` still need moved to files that stay, so one revert of this pull request undoes the whole ticket.

## Files touched

The commands and helpers under `cstack/src/`, the hook rules, `cstack/src/audit/`, the build and plan guides, the implementer prompts, the evals, their tests, `README.md` and five decision records.

## Judgment calls from the independent review

- The README says that a run made by 0.6.0 must be audited with the `cstack audit` of 0.6.0, because the 0.6.0 guides use conditions that no longer exist.
- Implementers commit with plain git, outside the commit lock. This is safe while the units run one at a time.
- The audit finds `Cstack-Unit: <n>` anywhere in the text of the commit command, and git must also hold the commit.
- The code that cleans up `break-pending` markers of older runs stays on purpose.

## Checks

The type check and the full test suite pass: 122 files and 2285 cases. Units 11 and 12 were committed by the executor, because the installed 0.6.0 hook still refused the commit of their implementers. So the audit of this run shows those two lines as skipped.

The plan file is `docs/plans/2026-12-14-226-remove-the-unit-commands-and-let-implementers-commit.md`.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- For the maintainer: After the upgrade, a settings file that still holds `commitAttribution` makes every `cstack` command fail with exit code 3, `cstack next` included. Ticket #228 does not mention this key. Should its release notes tell users to remove it, in the part "Before you upgrade"? I recommend yes.

Fixes #226
````

## Documentation

- Comment on ticket #226, posted with `cstack tracker comment`: https://github.com/gambitl/claude-code-stack/issues/226
- Comment on the dependent ticket #227: https://github.com/gambitl/claude-code-stack/issues/227
- Decision records written by units 8 and 12 and committed on the branch: `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`, `ADR-PVL-B-which-guard-does-what.md`, `ADR-PVL-C-which-old-tests-the-publish-step-runs.md`, `ADR-PTP-A-what-proves-a-ticket-at-the-push.md` and `ADR-RQG-C-expected-steps-of-a-run.md`.
- Other pages changed on the branch: `README.md`, `cstack/skills/resolve-issue/settled-decisions.md`, `cstack/guides/resolve-issue/build.md` and `plan.md`.
- The specification page does not change, as the duties line says.

## Executor notes

- Unit 1: the first implementer got stuck, because `commit-lock.test.ts` runs `commit-lock.ts` as plain .ts in child processes, and the planned move added a local import. The escalation fixed it.
- Unit 8: the first implementer fixed two wrong expected values after its red run, so `cstack unit green` refused the changed test. The escalation made a new red run from a saved patch.
- Unit 11 and unit 12: the installed 0.6.0 hook refused `git add` and `git commit` for the implementers. I committed both units myself with the line `Cstack-Unit: <n>`.
- The plan file is 43k tokens, too large for one Read, so I read it in parts.
- Twice I handed back while an escalation helper still ran, and the coordinator had to relay its report.
- The README audit paragraph still held stale unit-command sentences after unit 12, so I removed them in a README fix commit.
- Every helper that ran a long test suite stopped with background work still running, so the harness forced me to hand back interim reports five times. The coordinator relayed the late reports.
- Publish: blocking question 4 stood under `## Briefing` and not under `## Blocking questions`, so `cstack publish` did not read it and still refused the late case. I moved it and ran publish again.

## Hand-off log

- 2026-12-14: moved #226 to in progress, built units 1 to 12 (units 1 and 8 escalated, units 11 and 12 committed by the executor), ran the full suite (122 files, 2277 cases) and typecheck, all passing. Returned interim failed reports while helpers ran, then continued on the coordinator's request.
- 2026-12-14, second part: review fixes (security finding on the commit message quoting), independent review (one docs commit), rebase onto the moved target branch with no conflict (full suite 2285 cases passing), documentation comments on #226 and #227, briefing, drafted the pull request, closed ready.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

**1. The setting `commitAttribution`: I propose to keep accepting it, but to stop reading it.** Only `cstack unit commit` reads it, and that command goes. The draft asks the implementer to copy its lines from `.cstack/settings.json`, but nothing would check that it does. The other commits of a ticket, such as the plan file and the review fixes, never carried these lines, and Claude Code already has its own attribution setting for every commit it writes. So I recommend that the key stays valid and unread, with one sentence in the README, so that no settings file breaks.

**2. The plan guide: I keep the draft recommendation.** This ticket changes the four sentences that name `cstack unit order` or `cstack unit break`, because a test refuses a command that no longer exists. It also adds the lines `publish: new test` to the step "published". The wording about declarations and the gate question stay with the ticket that moves the plan to format 4 (#227), which already lists them.

**3. How the audit ties an implementer to its unit: I agree with the draft, with two changes.** The audit looks for `Cstack-Unit: <n>` anywhere in the text of a `git commit` call of the implementer's session, not only after `--trailer`. It counts the line only when git really holds a commit of that unit with the line. Otherwise a failed commit would look like a done one.

**I will do this unless you say no.**

- The implementer runs `git add -- <its files>`, then `git commit --trailer "Cstack-Unit: <n>" -m "<the Commit message of the plan>" -- <its files>`. The paths at the end keep out anything else that is staged, such as the plan file. `--trailer` avoids `-m "...\n\nCstack-Unit: 3"`, where bash keeps a literal `\n` and git never sees the line. Since `--amend` is refused, it checks the line right after with `git log -1`.
- I move `commitLockPath` and `DEFAULT_LOCK_WAIT_MS` to `commit-lock.ts` and keep the lock file name `unit-commit.lock`, which two tests read.
- The list of tests to declare is longer than the ticket says. The old versions of `publish.test.ts`, `temporary-patch.test.ts` and `marker-warning.test.ts` import a deleted module, so they fail as a whole. I declare them whole and keep their change to the imports, plus the `unit order` cases of the last one. One case of `marker-fix.test.ts` needs a declaration too.

**I checked it myself.**

- The installed `cstack publish` 0.6.0 has no check of the new tests and still reads the declarations, so this plan needs no `No new behaviour` line.
- vitest reports a test file that cannot load as one failing case named after the file, and a declaration of the whole file covers it.

**Good to know.**

- After this ticket, nothing refuses a commit while a marker of a killed check is left on disk, as `cstack unit commit` did.
- The refusals of `git commit --amend` and `git stash` live in the rule `git-unsafe`, so negative criterion 2 holds without new code.

#### Details

The setting `commitAttribution` is a blocking question for the user, because a settings key is a public interface and the answer changes what the ticket writes. `cstack/src/settings.ts` checks the key at lines 263-275, and `cstack/src/commands/unit-commit.ts` line 240 is its only reader. The settings template of the skill holds `"commitAttribution": []` at `cstack/skills/resolve-issue/templates/settings.json` line 6. Every other commit of a ticket is a plain `git commit`, for example the pattern at `cstack/skills/resolve-issue/agents/executor.md` line 32, so these lines only ever reached unit commits. The draft recommendation moves the rule from code into a prompt that nothing checks: neither `cstack publish` nor the audit reads the attribution lines. It can also add lines twice when the attribution of Claude Code is on. Removing the key is rejected because `cstack/src/settings.ts` line 107 refuses an unknown key, so every `cstack` command that reads the settings would exit with 3 on such a file. The recommendation is to keep the key valid and unread, to say in the README that it is ignored since this release and that Claude Code's own attribution setting governs every commit, and to remove the key later with a release note. The e2e checks of the attribution line in `cstack/test/e2e/resolve-issue.test.ts` (220-223) then go. If nobody decides, the draft recommendation applies.

The changes of `cstack/guides/resolve-issue/plan.md` are a blocking question for the user, because a comment of the maintainer on this ticket and the scope of #227 both claim the wording about declarations. The four sentences at lines 33, 35, 38 and 43 must change here, because `cstack/test/manifest.test.ts` line 37 fails on a mention of a removed command. The lines `publish: new test` in the step "published" (line 98) are cheap and nobody else owns them. The declaration wording and the gate question belong to the format change, and #227 comes after this ticket, so the two never edit `plan.md` at the same time. I agree with the draft recommendation. If nobody decides, the draft recommendation applies.

The tie between an implementer and its unit in the audit is a blocking question for the user, because it changes what `cstack/src/audit/evaluate.ts` builds and no test can choose between the options. Today `cstack/src/audit/calls.ts` line 52 keeps only the `cstack` commands of a Bash call, and `evaluate.ts` line 291 ties a launch to a unit only through `UNIT_CALLS`. I agree with reading the `git commit` calls of the implementer's own transcript, and I propose two changes. First, match `Cstack-Unit: <n>` in the whole text of the command, so that `--trailer`, a second `-m` and a here-document all count, while a message file given with `-F` does not. Second, credit the line only when `listUnitCommits()` (`cstack/src/plan/commits.ts` line 96) finds a commit of that unit, so that a commit that failed or lost its line never proves the step. The tie by time is rejected for the reason the draft gives: it can credit the wrong launch when a second implementer takes over a stuck unit. With the tie by command, the credit goes to the launch whose transcript holds the commit, which is right in that case too.

The form of the implementer commit is non-blocking, and the work stays correct whichever form the prompt gives, but this form closes two traps. `cstack unit commit` committed with `--only` and the paths of the unit (`unit-commit.ts` lines 197-199), so a file staged by someone else never entered a unit commit. The executor stages the plan file and commits it in one chained call, so a failed commit can leave the plan file staged, and a bare `git commit` from the next implementer would take it. Giving the paths after `--` restores the old behaviour. A new file must be added with `git add` first, because `git commit -- <path>` needs a path that git knows. In bash, `\n` inside double quotes stays a backslash and an `n`, so a one-line `-m` with `\n\nCstack-Unit: 3` writes no trailer, and `cstack publish` then refuses the branch. `--trailer` needs git 2.32 or later. The hook refuses `--amend` (`cstack/src/hook/git-rules.ts` line 49), so the implementer checks the line with `git log -1 --format='%(trailers:key=Cstack-Unit,valueonly)'` and makes a new commit when it is missing.

Keeping the lock file name is non-blocking. `cstack/test/commit-lock.test.ts` lines 13 and 112 and `cstack/test/temporary-patch.test.ts` line 283 read the name `unit-commit.lock`. Keeping it means `commit-lock.test.ts` does not change, so it needs no declaration, and a `cstack` process of 0.6.0 that still holds the lock in the same worktree is still waited for. Only `commitLockPath` and `DEFAULT_LOCK_WAIT_MS` move, from `cstack/src/commands/unit-commit.ts` lines 25 and 28.

The longer list of declarations is non-blocking, but the user accepts it at the approval gate. `cstack/test/publish.test.ts` line 12, `cstack/test/temporary-patch.test.ts` line 7 and `cstack/test/marker-warning.test.ts` line 10 import a module that this ticket deletes, with a static import. Their version on `main`, run on the final code, fails as a whole, so each needs a whole-file `- Changes test:` line. `marker-warning.test.ts` is missing from the list of the ticket, and its cases about `cstack unit order` (lines 84 and 94) go anyway. `cstack/test/marker-fix.test.ts` line 113 imports `commitLockPath` dynamically inside the case "changes nothing and exits with 1 while another process holds the commit lock", so only that case needs a line. A whole-file declaration makes the check of the old tests blind on that file for this pull request. So keep the change of `publish.test.ts` and `temporary-patch.test.ts` to their import line, and let the reviewers check `git diff main -- <file>` for that. #233 is likely to change `publish.test.ts` too, so a one-line change also keeps the merge easy. Each of these files changes in one unit only. Leaving small re-export files at the old paths is rejected, because it spreads the removal over a later ticket, against the CTO review of this ticket. A preparatory pull request that moves the names first is rejected as more coordination than the risk is worth.

The version of `cstack publish` is answered by a test. The `dist/publish` folder of the installed 0.6.0 package holds no `new-tests.js`, and its `dist/plan/approved.js` and `dist/publish/old-tests.js` still use `approvedDeclarations`. So the maintainer's comment about the line `No new behaviour` applies to the version on `main`, not to the `cstack` that publishes this branch. The ticket also has new tests that fail on the old code, such as the hook that now allows an implementer commit, and the unknown `unit` command. Do not add the line to this plan of format 3.

How a deleted test file shows up is answered by a test. A vitest file with a missing import, run with the JUnit reporter, gave one `testcase` named after the file, with an `ERR_MODULE_NOT_FOUND` failure. In the installed `dist/publish/old-test-verdict.js`, `judgeFailures` accepts any case name when the declaration names no case, for the version on the target branch only. So a whole-file declaration covers each deleted test file. A version that a unit commit wrote is not covered this way, which is why each shared test file changes in one unit.

The gap about markers is non-blocking. `cstack unit commit` refused while a marker was left (`unit-commit.ts` line 162). After this ticket, a plain `git commit` checks nothing, while `cstack publish` still refuses. A marker can now come only from a killed check of `cstack publish` or from a run of 0.6.0, so the risk is small. The implementer reads `git status` before it stages, and a changed file that it never touched is the sign to stop and report.

Negative criterion 2 holds without new code. `git stash` and `git commit --amend` are refused by the rule `git-unsafe` (`cstack/src/hook/git-rules.ts` lines 48 and 49), not by the rule `implementer-commit` that this ticket removes.

The decision that one revert must undo this ticket comes from the CTO review of the ticket, and the decision that an implementer may change files outside its unit was taken upstream on 2026-12-11. Neither is reopened here. I checked security and authorization, scale and performance, user experience and operating cost, and found nothing that this ticket changes there.

### Open questions and answers

Blocking question 1 asks what happens to the setting `commitAttribution`. Scope item 8 of the ticket asks to decide it, and the code mapping shows that removing the key breaks every settings file that holds it. The draft recommended to keep the setting and let the implementer add its lines. The advisor recommended to keep accepting the key while nothing reads it, and the question recommended that. The user answered with their own words, "faisons un ménage total", which means to clean up everything, so the key goes completely.

Blocking question 2 asks which changes of the plan guide go into this ticket. A comment on the ticket and the scope of #227 both claim the wording about declarations. Recommended answer: the four sentences that name a removed command, plus the lines `publish: new test` in the step "published". The user picked it.

Blocking question 3 asks how the audit ties an implementer to its unit through the commit line. Recommended answer: read the `Cstack-Unit` lines written in the `git commit` calls of the implementer's session, and count a line only when git holds a commit of that unit with the line. The user picked it.

These points have an obvious default, so they are written under `## Decisions` as assumptions not asked: the done rule of `cstack plan status`, how an implementer stages its files, the run state that older runs left, the audit of a run made with `cstack` 0.6.0, the two conditions of the blocks of steps that go, and the changes of ADR-RQG-C and ADR-PTP-A.

The negative criteria are the four acceptance lines that say that something is refused or never happens. The two lines about a unit with no commit and no Blocked line, in `plan-status.test.ts` and `audit.test.ts`, describe a status and a report, not a refusal, so they are not in the list.

The three items under "I will do this unless you say no" in the advisor's block were asked as questions 4, 5 and 6 of the round, and the user picked the recommended option for each: the form of the implementer commit, the move of the lock path, and the longer list of declarations. The user also accepted the list of negative criteria as it stands. All answers came through the coordinator on 2026-12-14.

The size of the ticket was checked against the brief. The removal is large, but most of it deletes whole files. The plan keeps it in one pull request, as the CTO review of the ticket asks.

### Architecture options

No real choice remained after the question round, so no blueprint was written.
