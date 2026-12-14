# Plan: #223 — P1-1: Prove the new tests on the old code at the push

Format: cstack-plan/3
Written by: cstack 0.6.0
Date: 2026-12-14
Ticket: https://github.com/gambitl/claude-code-stack/issues/223
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/prove-the-ticket-at-the-push.md`), ADRs in `docs/decisions/`
Branch: gambitl/prove-tests-at-push
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-14T10:08:33+01:00
Ready for review at: 2026-12-14T14:01:15+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** When the agent pushes its branch, `cstack` checks that the new tests would have failed before the change, and it reports the old tests that changed instead of asking about them.

- **What the title means**: The new tests are the test files that the branch adds or changes. The old code is the code at the merge base, which is the last commit that the branch and its target branch share. A new test that fails on the old code proves that the branch changed something. The push is the moment when `cstack publish` sends the branch to the forge. The forge is the service that hosts the repository and its pull requests, such as GitHub or GitLab.
- **Why we are doing it**: Today `cstack` proves the tests of each unit with four commands, and the approval gate asks the maintainer about each changed test. The maintainer does not read these questions. In run 6 of the baseline, three units got stuck because their implementer could not fix its own test. One check at the push replaces these rituals, and it asks nothing.
- **For the user**: The maintainer gets no question about tests. The pull request says which new tests prove a change, which ones only check an existing behaviour, and which old tests changed.

**Goal.** At every push, `cstack publish` runs the new and changed tests on the old code, and it refuses the push when none of their cases fails. It reports each old test that fails on the new code as an information line. It updates the pull request at every push, and it can run these checks without pushing.

### Where things are today (read first)

* **The publish steps**: `cstack/src/commands/publish.ts` → `publish()` (line 175). It checks the markers and `brokenRules` (204-218), then detects the forge (220-224). It updates the branch and runs the full suite only before the first push, or while the `publish-tests.json` marker exists (231-247). Then it runs `noGoneCommit` (252-256) and `checkOldTests` (257-274). It pushes at 276-283, and it finds or creates the pull request at 284-294.
* **The old tests**: `cstack/src/publish/old-tests.ts` → `listOldTests()` (88-124) takes the merge-base version of each test file that the branch changed or deleted (98-102). `checkOldTests()` (155-260) runs each file twice through `runTemporaryPatch`, under the marker `publish-pending` (180).
* **The verdict**: `cstack/src/publish/old-test-verdict.ts` → `judgeFailures()` (75-112) blocks each failing case that no `- Changes test:` line approved at the gate declares. A late declaration needs a blocking question answered "Yes" (105-108). `pullRequestSection()` (136-155) writes the section "## Old tests run before the push".
* **The pull request**: `publish.ts` line 291 adds that section only when it creates the pull request. Nothing edits the body of an existing pull request. `cstack/src/publish/forge.ts` can only find and create a GitHub pull request (101, 118) or a GitLab merge request (164, 173).
* **Errors and assertion failures**: `cstack/src/junit-report.ts` gives each case the outcome "passed", "failed", "error" or "skipped" (7, 101). `setupErrorCases()` in `cstack/src/unit-test-command.ts` (179-184) picks the cases that end with an error. #226 later removes the unit parts of that file, so move what you reuse.
* **Temporary patches**: `runTemporaryPatch()` in `cstack/src/temporary-patch.ts` (277) applies a patch, runs the tests and puts the code back. `cstack marker fix` (`cstack/src/commands/marker-fix.ts`, 129-159) repairs a stop in the middle.
* **The plan**: `readPlan()` in `cstack/src/plan/read.ts` (810-923) reads the ticket-level sections at 907-913, so a new ticket-level line fits there.
* **The record**: `writePublishRecord()` in `cstack/src/publish/record.ts` (31) writes `publish.json`. Its field `oldTests` has the type `OldTestsRecord` (`cstack/src/run-state.ts`, 68-78). `oldTestLines()` in `cstack/src/audit/old-tests.ts` (7-31) prints the lines that start with "publish: old test".
* **The guide**: `cstack/guides/resolve-issue/publish.md` line 27 copies the "publish: old test" lines into the report. Lines 45 and 47 tell the agent to add late `- Changes test:` lines and a blocking question.
* **Tests**: `cstack/test/publish.test.ts` (old tests from line 1145), `old-tests.test.ts`, `old-test-verdict.test.ts`, `publish-record.test.ts`, `junit-report.test.ts` and `test/guides/publish-guards.test.ts` (30-46).
* **Specification**: US-1 of `docs/projects/prove-the-ticket-at-the-push.md`.

### Scope

1. List the new and changed test files of the branch since the merge base. Run each of them on the old code through `runTemporaryPatch`, under the same marker as the old tests.
2. Refuse the push with exit code 1 when no case of these files fails. A case that ends with an error counts as a failure, but list it apart from the cases that fail on an assertion. Also list the cases that pass on the old code.
3. Let the plan hold one ticket-level line saying that the ticket adds no new behaviour, with its reason. When the line is there, skip the check of step 2, and give the reason in the summary and in the pull request.
4. Turn each failure of the old tests into an information line. `judgeFailures` stops reading the declarations of the plan, and nothing asks the maintainer about a failure.
5. Run both checks at every push. Write one section of the pull request with the results of both checks. Update the body of an existing GitHub pull request or GitLab merge request at every push.
6. Add an option to `cstack publish` that runs the checks and stops before it looks for the forge. Add it to `cstack/src/manifest.ts` with its usage line.
7. Update `publish.md`: drop the late declarations and the blocking question, and copy the new lines into the report.
8. Write ADR-PTP-A, "What proves a ticket at the push", in `docs/decisions/`. Say that it will replace ADR-PVL-A and amend ADR-PVL-C once #226 removes the checks of each unit.

### Acceptance (TDD)

* `cstack/test/publish.test.ts`: a branch whose new and changed tests all pass on the old code is refused with exit code 1, and the output lists the cases. A branch with one new case that fails on the old code is pushed.
* A case that fails because its module does not exist on the old code counts as a failure, and the output lists it apart from the assertion failures.
* A plan with the "no new behaviour" line skips the check, and the summary and the pull request give the reason.
* An old test that fails on the new code gives an information line and does not block the push, with or without a declaration in the plan.
* A second push updates the section of an existing pull request, on GitHub and on GitLab.
* The new option runs the checks and stops. It does not call the forge, and it does not push.
* A stop in the middle of the new check leaves a marker that `cstack marker fix` repairs.
* `cstack/test/cli.test.ts` and `manifest-implemented.test.ts` pass with the new option.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: a branch whose new and changed tests all pass on the old code, with no "no new behaviour" line, is never pushed.

**Size: L** · Blocked by: none · Feeds: #226

---

### CTO review — this ticket owns the section of the pull request (2026-12-14)

1. #224 runs in parallel and also changes `cstack publish`. This ticket decides the shape of the section of the pull request and of the summary lines of the checks. #224 adds one line to it. The ticket that merges second takes the other one's change into account.
2. The ticket could be split in two, with the old tests in a second ticket. The maintainer kept it whole on 2026-12-14, because both parts write the same section of the pull request.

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

- ADR-PVL-A, "How cstack checks a changed test": https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md. ADR-PTP-A will replace it once #226 removes the checks of each unit.
- ADR-PVL-C, "Which old tests the publish step runs": https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md. ADR-PTP-A will amend it once #226 removes the checks of each unit.
- ADR-RLC-A, "Version 3 of the plan format": https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-RLC-A-plan-format-version-3.md. ADR-PTP-B replaces it in milestone P2.
- ADR-MFR-A, "Results of the baseline measure": https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-MFR-A-results-of-the-baseline-measure.md. It records the incident of run 6 that motivates this epic.

The specification of the epic is `docs/projects/prove-the-ticket-at-the-push.md`, and US-1 is the user story of this ticket.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. Negative: a branch whose new and changed tests all pass on the old code, with no "no new behaviour" line, is never pushed.

## Dependencies

clear

## Code mapping

The line numbers of the ticket still match `main` at 276a25b.

**Entry point.** `publish()` in `cstack/src/commands/publish.ts` runs these steps in order. It reads the plan and the settings, reviews the markers under the commit lock, and collects `brokenRules()`. Then it calls `detectForge()` (line 220), which exits with 4 when no forge client is logged in. Before the first push, or while `publish-tests.json` exists, it updates the branch and runs `testCommands.all`. Then it runs `noGoneCommit` and `checkOldTests()`, writes the record, prints `oldTestLines()`, pushes, and finds or creates the pull request. The body gets the section of the old tests only when the pull request is created (line 291). Then it waits for the checks and posts the waiting comments.

**The pattern to reuse.** `checkOldTests()` in `cstack/src/publish/old-tests.ts` is the model for the new check. It lists files with `git diff-tree` against the merge base, builds one patch per group with `git diff-tree -p --binary`, and runs each file through `runTemporaryPatch()` with the marker `<run folder>/publish-pending`. It reads the per-case report, and it stops with exit code 3 when the settings have no per-case report. It stops with exit code 5 when a run gives no report or the files are not back, and with 1 when `HEAD` moves. Each stop returns `{ exitCode, record, section }`. The words of a stop by a signal and of files that are not back come from the caller, through `words`.

**The temporary patch.** `runTemporaryPatch()` in `cstack/src/temporary-patch.ts` takes the commit lock, refuses while another marker is left, checks the patch with `git apply --check`, writes the marker with copies and fingerprints, applies the patch, runs the tests, and takes the patch off with `git apply -R`. A signal handler puts the files back. `cstack marker fix` (`cstack/src/commands/marker-fix.ts`) repairs any `*-pending` folder of the run, so a new check under the same marker needs no change there.

**The verdict and the section.** `judgeFailures()` in `cstack/src/publish/old-test-verdict.ts` reads the approved declarations through `approvedDeclarations()` of `cstack/src/plan/approved.ts`, and nothing else calls that function. `refusalText()` writes the refusal and `pullRequestSection()` writes "## Old tests run before the push". `compareRuns()` splits the cases of two runs into "failed twice" and "unstable".

**The report.** `readJUnitReport()` in `cstack/src/junit-report.ts` gives each case the outcome `passed`, `failed`, `error` or `skipped`. It does not read the `type` attribute of `<failure>`. A test in the scratchpad showed that vitest never writes `<error>`. It writes `<failure type="AssertionError">` for a failed `expect`, and `<failure type="Error">` or `type="TypeError"` for a thrown error. A test file whose static import fails gives one case, named after the file, with `<failure type="Error">` and the message "Cannot find module".

**The forge.** `cstack/src/publish/forge.ts` can find and create a GitHub pull request (`gh pr list`, `gh pr create --body-file`) and a GitLab merge request (`glab mr list`, `glab mr create --description-file`). It has no edit. The documentation of `gh pr edit` gives `--body-file <file>`, and the documentation of `glab mr update` gives `--description-file <file>`. `createRequest()` already writes a body into a fresh temporary folder, so an edit can reuse it.

**The plan.** `readPlan()` in `cstack/src/plan/read.ts` reads the ticket-level sections at lines 907-913. The section `## Implementation units` reads only its `### Unit <n>:` headings, so a line above the first unit is ignored today by `cstack` 0.6.0. `readDecisions()` reads every line of `## Decisions` and needs one of the two endings.

**The record and the audit.** `PublishRecord` and `OldTestsRecord` live in `cstack/src/run-state.ts` (lines 68-89). `writePublishRecord()` in `cstack/src/publish/record.ts` writes `publish.json`. `oldTestLines()` in `cstack/src/audit/old-tests.ts` prints the "publish: old test" lines for both `cstack publish` and `cstack audit`, and the audit paragraph of `README.md` describes the "declared case(s)" count.

**Helpers that #226 will delete.** The new code needs `isTestFile()` from `cstack/src/unit-files.ts` and `caseName()` from `cstack/src/unit-test-command.ts`. `commitLockPath()` comes from `cstack/src/commands/unit-commit.ts`, which `publish.ts` already imports. `setupErrorCases()` works on the cases that a unit names, so the new check does not need it. Existing shared code already imports from these files: `temporary-patch.ts` imports `printTestOutput()` and `unitFileHashes()`, and `old-tests.ts` imports `isTestFile()`.

**Tests and fakes.** `cstack/test/helpers/publish-env.ts` builds a repository with a bare remote, fake `gh`, `glab` and `ssh`, and a fake test runner. The runner reads lines such as `case <name>: <path> holds <text>` and writes a JUnit report with `<failure/>`. Its default branch commits only `src/a1.ts` and `docs/x.md`, with the plan fixture `cstack/test/fixtures/plans/ready-for-review.md`. So almost every case of `cstack/test/publish.test.ts` and `cstack/test/publish-gone-commits.test.ts` that pushes has no new test file. The old tests start at line 1145 of `cstack/test/publish.test.ts`. `cstack/test/guides/publish-guards.test.ts` fixes the words of the part "Exit code 1" of `publish.md` (lines 18-46). `cstack/test/e2e/resolve-issue.test.ts` also publishes a branch with new tests, through the node test runner, and expects exit code 0 (line 549), so it meets the new check too.

**Risks.** `cstack/src/commands/publish.ts` changed in 20 of its last 30 commits, always with `cstack/test/publish.test.ts`, and #224 changes both files in parallel. Every case that pushes will meet the new check, so the fixture or the helper needs the line for a ticket with no new behaviour. Then the installed `cstack` 0.6.0 runs the old version of the changed test files on the new code at the push of this run, so this plan must declare the changed cases with `- Changes test:` lines. The new check puts back the old version of every file that is not a test file, including guides, the plan file and `package.json`. A change of `vitest.config.ts` or of a dependency can therefore change what runs on the old code.

**Governing decisions.** ADR-PVL-C decides which old tests run, one file at a time, under one marker, with `CI=true` when an old snapshot comes back. ADR-PVL-A decides how a unit proves a changed test. The decisions of 2026-12-11 and 2026-12-13 in epic #221 decide what counts as a failure, the line for a ticket with no new behaviour, and the update at every push. The comment `WHY: ADR-SIC-B` in `cstack/src/publish/record.ts` keeps the reading and writing of `publish.json` in that file.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `cstack publish` looks for the forge before it updates the branch and before it runs any check. Source: `cstack/src/commands/publish.ts`, line 220: "const forge = detectForge(located.root, deps.env);"
- When the settings have no `testCommands`, the full suite of `cstack publish` does not run, and the push goes on after one line. Source: `cstack/src/commands/publish.ts`, line 234: "io.stdout("The tests did not run because .cstack/settings.json has no testCommands.\n");"
- The check of the old tests writes its marker in the folder `publish-pending` of the run folder. Source: `cstack/src/publish/old-tests.ts`, line 180: "const marker = join(o.runDir, "publish-pending");"
- The check of the old tests reads the approved declarations only when a case failed twice. Source: `cstack/src/publish/old-tests.ts`, line 249: "failures.some((f) => f.failedTwice.length > 0) ? approvedDeclarations(root, o.planFile) : { approved: false },"
- `judgeFailures()` reads the `- Changes test:` lines of the plan as it is now. Source: `cstack/src/publish/old-test-verdict.ts`, line 81: "const current = plan.units.flatMap((u) => u.changesTests ?? []);"
- A file of the old tests runs a second time only when its first run has a failing case. Source: `cstack/src/publish/old-tests.ts`, line 229: "if (!reports[0].some(isFailure)) break;"
- The JUnit reader gives a case the outcome `error` only for an `<error>` element, and it does not keep the type of a `<failure>`. Source: `cstack/src/junit-report.ts`, line 101: "const c: TestCase = { name: t.name, outcome: t.error ? "error" : t.failure ? "failed" : t.skipped ? "skipped" : "passed" };"
- `cstack publish` creates a GitHub pull request with its body in a file. Source: `cstack/src/publish/forge.ts`, line 126: ""--body-file", bodyFile],"
- `cstack publish` creates a GitLab merge request with its description in a file. Source: `cstack/src/publish/forge.ts`, line 184: ""--description-file", bodyFile, "--yes","
- `readPlan()` reads the units of the plan from the section `## Implementation units`. Source: `cstack/src/plan/read.ts`, line 911: "const units = readUnits(region, section("Implementation units"), negativeCriteria.length);"
- The default branch of the publish tests commits files that are not test files, so it adds no new test. Source: `cstack/test/helpers/publish-env.ts`, line 170: "commitFiles(repo, ["src/a1.ts"], 1);"
- The fake test runner of the publish tests writes a failing case as a bare `<failure/>`, with no type. Source: `cstack/test/helpers/publish-env.ts`, line 83: "(ok ? "" : "<failure/>")"
- The end-to-end test runs its test files with the node test runner and its JUnit reporter. Source: `cstack/test/e2e/resolve-issue.test.ts`, line 269: "--test-reporter=junit --test-reporter-destination={report} {file}"
- The end-to-end test publishes the branch and expects exit code 0. Source: `cstack/test/e2e/resolve-issue.test.ts`, line 549: "expect(published.code, published.stderr).toBe(0);"
- `approvedDeclarations()` reads the plan as it was in its first commit whose `Approved at` holds a time. Source: `cstack/src/plan/approved.ts`, line 21: "Reads the `- Changes test:` declarations of the plan as they were in the first"
- `unnamedPassingCases()` compares the title of a passing case, the part after the last " > ", with the text of a test file. Source: `cstack/src/unit-test-command.ts`, line 216: "c.name.lastIndexOf(" > ") + 3"
- vitest never writes `<error>` in its JUnit report: a failed `expect` gives `<failure type="AssertionError">`, a thrown error gives `<failure type="Error">` or `type="TypeError"`, and a test file whose import of a missing module fails gives one case named after the file with `type="Error"`. Source: the user, on 2026-12-14
- pytest writes `<failure>` with no type, and the node test runner writes `type="testCodeFailure"` for every failure. Source: the user, on 2026-12-14
- `gh pr edit` takes `--body-file <file>`, and `glab mr update` takes `--description-file <file>`, `--yes` and `-R <repo>`. Source: the user, on 2026-12-14
- `gh pr view <link> --repo <repo> --json body` gives the body of a pull request in the field `body`, and `glab mr view <number> -R <repo> --output json` gives the description of a merge request in the field `description`. Source: the user, on 2026-12-14
- vitest writes an empty report with no case for a file that holds no test. Source: the user, on 2026-12-14
- The test of the publish guide reads step 4 of the part "Exit code 0", which copies the lines of the check into the report. Source: `cstack/test/guides/publish-guards.test.ts`, line 49: ".find((line) => line.startsWith("4. Submit the report"));"
- The audit line of the old tests no longer prints a count of declared cases. Source: `cstack/src/audit/old-tests.ts`, line 24: "`publish: old tests: ${check.result} on commit ${commit}, ${runs.length} file run(s), ${unstable} unstable case(s)${because}`,"
- A new pull request gets the line of the integration and end-to-end tests after the section of the checks, outside its markers. Source: `cstack/src/commands/publish.ts`, line 332: "{ branch: plan.header.Branch, target: plan.header["Target branch"], title: plan.pullRequest!.title, body: [plan.pullRequest!.body, section, endToEnd.pullRequestLine].filter((part) => part !== "").join("\n\n") },"
- An existing pull request gets only the section of the checks rewritten at a later push. Source: `cstack/src/commands/publish.ts`, line 338: "if (github) editGithubBody(forge, found, withSection(readGithubBody(forge, found, options), section), options);"

## Decisions

- This run uses the installed `cstack publish` 0.6.0, not the one that this branch changes. At the end of the run, `cstack` 0.6.0 runs its own check of the old tests, and that check still reads the `- Changes test:` lines of this plan. So declare each intended change of an existing test with a `- Changes test:` line, as the installed guides say, even though this ticket removes that need for later runs. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The option of `cstack publish` that runs the checks without pushing is for runs 7 and 8 of the comparison. They run in a sandbox that has no forge, as #229 says. The option stops before it looks for the forge, and it never pushes. AC8 of US-1 in the specification describes it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The maintainer kept this ticket whole on 2026-12-14. It is size L, because both checks write the same section of the pull request. Do not split it into two pull requests. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The decisions of the maintainer are in the block "Open questions and decisions" of epic #221, copied under "Decisions already taken upstream". They say what counts as a failure, how the line for a ticket with no new behaviour works, and why both checks run at every push. This ticket writes ADR-PTP-A, which records them. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Three tickets of epic #221 start at the same time, in milestone P1 "Checks at the push": #223, #224 and #225. Each one runs in its own worktree and gets its own pull request. #224 adds a field to the settings for the command of the integration and end-to-end tests, and `cstack publish` runs that command before each push. #224 works in `cstack/src/settings.ts`, `cstack/src/commands/publish.ts`, the settings template, the section about `testCommands` in `README.md`, and their tests. #225 changes two implementer prompts, the guide `code-map.md` and `cstack/test/prompts.test.ts`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- #223 and #224 both change `cstack/src/commands/publish.ts` and `cstack/test/publish.test.ts`. This ticket owns the section of the pull request and the summary lines of the checks, and #224 adds one line to them. Keep the change of `publish()` to the steps of this ticket, so that the change of #224 merges cleanly. When #224 merges first, the `update-branch` phase brings its change into this branch, and then this branch wires the two together. Before changing a part that #224 owns, ask the coordinator. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Change only the files of this ticket. In `cstack/src/manifest.ts` and `README.md`, change only the entry and the paragraph of `cstack publish`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Do not change the version in `cstack/package.json` or `cstack/package-lock.json`. Add no runtime dependency. Never change `.cstack/settings.json` in this branch. #228 makes the release after milestone P2. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Do not remove the commands of each unit or their checks, because #226 removes them in milestone P2. Until then, new code must not depend on a part that #226 will delete. When this branch reuses a helper from a file of the unit commands, such as `setupErrorCases()` in `cstack/src/unit-test-command.ts`, move it to a shared file. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Do not change the plan format. It stays `cstack-plan/3`, and #227 moves it to version 4 in milestone P2. The line for a ticket with no new behaviour is optional, so version 3 can take it. If this ticket seems to need a change of the format, put it to the user as a blocking question. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The run uses the installed `cstack` 0.6.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints, not the guides of this worktree. Every helper starts as a Claude Code sub-agent, and the units run one after the other. The plan file is in format `cstack-plan/3`. (2026-12-14, from the brief of the run) Not a behaviour rule.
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
- If the run stops on a usage limit, the user will ask to resume it. Resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says: the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop. Never answer a question yourself. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Long plans tire the user. Keep the context of each stop to about one screen, and start with what needs the user's judgment. Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Orca may send an automatic message that says the coordinator stopped without answering. That message is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. When this plan says to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value that Orca's preamble gives. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never merge the pull request. The user merges it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never read, run or change the private folders of the comparison and of the review candidates in the home folder, which hold private work data. Never read the session folders of the comparison runs. When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. If `cstack/node_modules` is missing or empty, run `npm ci` in `cstack/` before the first test. (2026-12-14, from the brief of the run) Not a behaviour rule.
- This branch changes the source of the `cstack` that the run uses. Never run `npm install -g`, `npm link` or `cstack skills install`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, this plan or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before `cstack publish`, run two checks, and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the `cstack` check of the pull request is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When the run ends, whatever the ending, report with `worker_done`, as the plan guide says. Say the outcome in one sentence, with the link of the pull request and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do. Stay available after, because the coordinator may ask to update the branch after another pull request merges. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The user accepted at the approval gate the five declared changes of existing tests: the whole files `cstack/test/publish.test.ts`, `cstack/test/old-test-verdict.test.ts` and `cstack/test/plan/approved.test.ts`, and the two cases of `cstack/test/guides/publish-guards.test.ts` about a late declaration and an undeclared case. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The user approved the plan with its 13 units on 2026-12-14. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- `cstack publish` gets the option `--checks-only`. With it, `cstack publish` reviews the markers and checks the broken rules as usual, then runs the check of the new tests and the check of the old tests, prints their lines, writes their results into `publish.json`, and stops. It never looks for the forge, never updates the branch, never runs the full suite, never pushes and never reads or changes a pull request. It exits with 0 when both checks would let the push go, and with the exit code of the refusal or the stop otherwise. (2026-12-14, an assumption not asked) Built by Unit 11: cstack publish --checks-only > runs both checks, prints their lines and stops, without a forge call and without a push
- When `cstack publish` creates the pull request, its body is the body under `## Pull request` in the plan, a blank line, then the section of the checks between two hidden HTML comments that mark its start and its end. When the pull request already exists, `cstack publish` reads its body, replaces only the text between the two markers, or adds the marked section at the end when the markers are missing, and writes the body back. It writes with `gh pr edit <link> --repo <repo> --body-file <file>` on GitHub, or `glab mr update <number> -R <repo> --description-file <file> --yes` on GitLab. The rest of the body stays as it is on the forge. (2026-12-14, the user, through the coordinator) Built by Unit 10: cstack publish updates the section of the checks at every push > replaces the section of an existing pull request on GitHub at the next push and keeps the rest of its body
- When the edit of the body of an existing pull request fails after the push, the push stays. `cstack publish` exits with 5 and says that the section of the checks in the pull request is out of date, and the next push tries again. (2026-12-14, the user, through the coordinator) Built by Unit 10: cstack publish updates the section of the checks at every push > keeps the push and exits with 5 when the edit of the body fails, and says that the section is out of date
- The check of the new tests counts a case as a failure with an error only when its report holds `<error>`, or a `<failure>` whose type is a name that ends with "Error" and does not contain "Assertion". Every other failing case is an assertion failure. `readJUnitReport()` keeps the type of a `<failure>` in a new optional field of the case. (2026-12-14, the user, through the coordinator) Built by Unit 2: failsWithError > counts a case with an error element, or a failure whose type ends with Error and names no assertion, as a failure with an error
- The summary and the pull request list every passing case of a new test file. For a changed test file, they list only the passing cases whose title, the part after the last " > ", is not in the merge-base version of the file, and they give one count for the other passing cases. The rule of the titles moves from `unnamedPassingCases()` in `cstack/src/unit-test-command.ts` to the shared file `cstack/src/test-files.ts`. (2026-12-14, the user, through the coordinator) Built by Unit 6: judgeNewTests > lists every passing case of a new file, and in a changed file only the passing cases whose title is not in its old version, with a count of the others
- When the settings have no `testCommands` at all, the check of the new tests does not run. `cstack publish` prints one line that says so, puts the same sentence into the section of the pull request, and goes on, as the full suite already does. When the settings have `testCommands` but no per-case report and a new or changed test file must run, the check stops with exit code 3, as the check of the old tests does. (2026-12-14, an assumption not asked) Built by Unit 7: cstack publish runs the new tests on the old code before the push > does not run the check when the settings have no testCommands, says so, and pushes
- When the branch adds or changes no test file, and the plan has no line for a ticket with no new behaviour, `cstack publish` refuses the push with exit code 1. The refusal says that the branch adds or changes no test file, and it names the two ways out: a test that fails on the old code, or the line for a ticket with no new behaviour. (2026-12-14, an assumption not asked) Built by Unit 7: cstack publish runs the new tests on the old code before the push > refuses a branch that adds or changes no test file and names the two ways out
- The check of the new tests lists the test files, as `isTestFile()` decides, that the branch added or changed since the merge base and that `HEAD` holds. It builds one patch that puts back the merge-base version of every other file that the branch added, changed or deleted. It runs each listed test file once through `runTemporaryPatch()`, with the marker `publish-pending`, the variable `CI` set to `true`, and no second run. (2026-12-14, an assumption not asked) Built by Unit 6: listNewTests > gives a patch that puts back the merge-base version of every code file of the branch and comes off again
- The words of a stop of the check of the new tests name the files of the old code that cstack put back, not test files. When the files are not back, the message names `cstack marker fix` and the marker folder, as the check of the old tests does. (2026-12-14, an assumption not asked) Built by Unit 7: cstack publish runs the new tests on the old code before the push > leaves a marker that cstack marker fix repairs when the files are not back after the check
- Both checks run at every push, the check of the new tests first. When the check of the new tests finds no failing case, the check of the old tests still runs before the refusal, so the summary shows both results. A stop of either check, such as exit code 3, exit code 5 or a move of `HEAD`, ends the command at once. (2026-12-14, an assumption not asked) Built by Unit 7: cstack publish runs the new tests on the old code before the push > runs the old tests too when the new tests prove nothing, and prints both results before the refusal
- In the check of the old tests, every case that fails in both runs becomes an information line in the summary and in the pull request, and it never blocks the push. `judgeFailures()` no longer reads the plan. The second run of a failing file stays, so an unstable case is still told apart. The result in `publish.json` is `failed` when a case fails in both runs, and `passed` otherwise. Its list `declared` stays empty until #226 removes it. (2026-12-14, an assumption not asked) Built by Unit 4: cstack publish runs the old tests before the push > pushes a branch whose old test case fails on the new code, and prints an information line for the case
- `cstack audit` does not change. Its line about the old tests keeps the words "declared case(s)", which stays at 0. The comment on #226 says that #226 updates those words when it removes the declarations. (2026-12-14, an assumption not asked) Not a behaviour rule. Superseded on 2026-12-14 by the next two rules, after the answer to blocking question 4.
- The line for a ticket with no new behaviour lets the push go wherever and whenever the plan holds it, so the check of the new tests on the old code does not run. The summary and the section of the pull request always give its reason. When the plan as it was in its first commit whose `Approved at` holds a time did not hold the line, they also say that the line was added after the approval of the plan. A small reader of that approved version stays in `cstack/src/plan/approved.ts`, and the reader of the `- Changes test:` declarations goes. (2026-12-14, the user, through the coordinator) Built by Unit 8: cstack publish runs the new tests on the old code before the push > says that the line was added after the approval of the plan when the approved plan did not hold it
- The line for a ticket with no new behaviour is `No new behaviour: <the reason>`, alone on its line, in the section `## Implementation units`, above the first unit. `cstack` 0.6.0 ignores a line there, so a plan of format `cstack-plan/3` can hold it. (2026-12-14, an assumption not asked) Built by Unit 3: the line for a ticket with no new behaviour > reads the line No new behaviour above the first unit, with its reason
- This ticket changes neither the plan template nor the plan guide. The refusal of the push and the guide `publish.md` say how to write the line for a ticket with no new behaviour. The ticket of plan format 4 (#227) can add it to the template. (2026-12-14, an assumption not asked, from the rule of the brief that a ticket changes only its own files) Not a behaviour rule.
- The new code needs `isTestFile()`, `caseName()` and the rule of the titles of `unnamedPassingCases()`. They move to a new shared file, `cstack/src/test-files.ts`. `cstack/src/unit-files.ts` and `cstack/src/unit-test-command.ts` re-export them, so the files of the unit commands keep their imports and #226 can delete them later. (2026-12-14, an assumption not asked, from the rule of the brief about helpers of the unit commands) Built by Unit 1: shared test helpers > isTestFile tells a test file from a code file
- The usage line of `cstack publish` in `cstack/src/manifest.ts` gains `[--checks-only]`, and its texts for the exit codes 1 and 3 name the check of the new tests instead of the declarations. (2026-12-14, an assumption not asked) Built by Unit 11: cstack publish --checks-only > prints the usage line of the manifest for an unknown flag
- The audit line of the old tests no longer counts declared cases, and the `declared` field and the `blocked` result are gone from the record of the old tests. This replaces the rule that `cstack audit` does not change. Unit 4 declares the two cases of `cstack/test/audit.test.ts` that change with it. (2026-12-14, answer of the user to blocking question 4) Not a behaviour rule.
- The line of the integration and end-to-end tests of #224 goes inside the section of the checks, between its two markers, so that every push rewrites it with the section. `checksSection()` takes that line as a parameter, and the README text of #224 says that the body gives the result at every push. (2026-12-14, answer of the user to blocking question 5) Built by Unit 14: checksSection > writes the line of the integration tests inside the markers

## Architecture

The approach is locked by the ticket, the decisions of the epic and the answers of the question round, so no architecture blueprint was needed. The check of the new tests lives in a new file, `cstack/src/publish/new-tests.ts`, built like `checkOldTests()`: it lists files against the merge base, builds one patch, and runs each test file through `runTemporaryPatch()` under the marker `publish-pending`. The section of the pull request lives in a new file, `cstack/src/publish/section.ts`, and is built from the two records of `publish.json`. `publish()` keeps its order, and only adds the check of the new tests after `noGoneCommit`, the update of the body of an existing pull request, and the option `--checks-only`, so the change of #224 merges cleanly. No new decision since the question round.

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

### Unit 1: Move the test file and case name helpers to a shared file

- Files: `cstack/src/test-files.ts`, `cstack/src/unit-files.ts`, `cstack/src/unit-test-command.ts`, `cstack/test/test-files.test.ts`
- Test: `cstack/test/test-files.test.ts`: shared test helpers > isTestFile tells a test file from a code file
- Test: `cstack/test/test-files.test.ts`: shared test helpers > caseName writes a case name as JSON and escapes C1 control characters
- Test: `cstack/test/test-files.test.ts`: shared test helpers > caseTitle gives the part of a case name after its last separator
- Minimum code: create `cstack/src/test-files.ts` with `isTestFile()` and its two constants, moved from `cstack/src/unit-files.ts`, and `caseName()`, moved from `cstack/src/unit-test-command.ts`. Add `caseTitle(name: string): string`, which gives the part of a case name after the last " > ", or the whole name when it has none. `cstack/src/unit-files.ts` and `cstack/src/unit-test-command.ts` re-export `isTestFile` and `caseName` from the new file, so no other import changes. `unnamedPassingCases()` uses `caseTitle()`. The test file imports the new module with a dynamic `import()` inside each case.
- Refactor: none.
- Commit message: refactor(cli): move the test file and case name helpers to a shared file
- Depends on: none

### Unit 2: Keep the type of a failure in the JUnit reader

- Files: `cstack/src/junit-report.ts`, `cstack/test/junit-report.test.ts`
- Test: `cstack/test/junit-report.test.ts`: readJUnitReport > keeps the type of a failure on its case
- Test: `cstack/test/junit-report.test.ts`: failsWithError > counts a case with an error element, or a failure whose type ends with Error and names no assertion, as a failure with an error
- Test: `cstack/test/junit-report.test.ts`: failsWithError > counts a failure with no type, an AssertionError or a runner label such as testCodeFailure as an assertion failure
- Minimum code: `TestCase` gets an optional field `failureType?: string`, set only when a `<failure>` element has a `type` attribute. A case without that attribute keeps exactly the fields it has today. Export `failsWithError(c: TestCase): boolean`. It is true when the outcome is `error`, or when the outcome is `failed` and `failureType` matches `/Error$/` and does not match `/assert/i`. It is false for every other case. The cases of the tests use the reports that vitest, pytest and the node test runner write: `<failure type="AssertionError">`, `<failure type="Error">`, `<failure type="TypeError">`, `<failure>` with no type, and `<failure type="testCodeFailure">`.
- Refactor: none.
- Commit message: feat(cli): keep the type of a failure in the JUnit reader and tell an error from an assertion
- Depends on: none

### Unit 3: Read the line for a ticket with no new behaviour

- Files: `cstack/src/plan/read.ts`, `cstack/test/plan/read.test.ts`
- Test: `cstack/test/plan/read.test.ts`: the line for a ticket with no new behaviour > reads the line No new behaviour above the first unit, with its reason
- Test: `cstack/test/plan/read.test.ts`: the line for a ticket with no new behaviour > gives no line when the units section has none, and still reads the units
- Test: `cstack/test/plan/read.test.ts`: the line for a ticket with no new behaviour > refuses a second line No new behaviour and a line with no reason
- Minimum code: `PlanRead` gets an optional field `noNewBehaviour?: { line: number; reason: string }`. Read it from the content lines of `## Implementation units` that come before the first `### ` heading of that section. A line that starts with `No new behaviour:` counts. Its reason is the trimmed rest of the line. Set the field only when the line is there, so an object without it stays equal to today's. A second such line adds the problem "The line `No new behaviour:` comes once in the plan." A line with an empty reason adds the problem "The line `No new behaviour:` needs a reason after the colon." The problems use the line number of the offending line, like the other problems of `readPlan()`.
- Refactor: none.
- Commit message: feat(cli): read the line of a plan that says the ticket adds no new behaviour
- Depends on: none
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "the sections of version 2 > refuses a version 2 plan that has no section Negative criteria", "the sections of version 2 > refuses a version 2 plan that has no section Facts", "the sections of version 2 > refuses a version 2 plan that has no section Changes to what the ticket fixes", "the units, the questions and the pull request > flags unit-no-test at line 47", "the units, the questions and the pull request > flags unit-test-not-in-files at line 47", "the units, the questions and the pull request > flags path-dotdot at line 46", "the units, the questions and the pull request > flags path-dotgit at line 46", "the units, the questions and the pull request > flags path-absolute at line 46", "the units, the questions and the pull request > flags path-dash at line 46", "the units, the questions and the pull request > flags path-semicolon at line 46", and 23 more.

### Unit 4: Turn each failure of the old tests into an information line

- Files: `cstack/src/publish/old-test-verdict.ts`, `cstack/src/publish/old-tests.ts`, `cstack/src/run-state.ts`, `cstack/src/commands/publish.ts`, `cstack/test/old-test-verdict.test.ts`, `cstack/test/publish.test.ts`, `cstack/test/audit.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > pushes a branch whose old test case fails on the new code, and prints an information line for the case
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > pushes the same way when the plan declares the failing case
- Changes test: `cstack/test/publish.test.ts` — Several units of this plan change many cases of this file, and the cases cannot be named one by one before the build. Unit 4 changes the cases that expect a refusal for an old test case or that test a declaration, because an old test case no longer blocks. Unit 7 and Unit 8 change the cases that push a branch whose test files now meet the check of the new tests. Unit 10 changes the cases that read the body of the pull request, because the body now always ends with the section of the checks.
- Changes test: `cstack/test/old-test-verdict.test.ts` — `judgeFailures()` no longer reads the plan or the approved declarations, `refusalText()` goes, and the section lists failing cases as information. Only the cases of `compareRuns()` stay as they are.
- Changes test: `cstack/test/audit.test.ts`: cstack audit: the check of the old tests > prints the result and the file runs of the check from publish.json — the audit line of the old tests no longer counts declared cases, because nothing fills that count any more.
- Changes test: `cstack/test/audit.test.ts`: cstack audit: the check of the old tests > prints the nothing-to-check line and the stopped reason — the audit line of the old tests no longer counts declared cases, because nothing fills that count any more.
- Minimum code: `judgeFailures(runs: FileRun[])` takes no plan and no approval. It returns `{ failing, unstable }`, where `failing` holds one entry `{ file, case, version, snapshot? }` for each case that failed twice. Remove `BlockKind`, `BlockingCase`, `DeclaredCase`, `ENDINGS` and `refusalText()`. `checkOldTests()` no longer takes `plan` and `planFile`, and it no longer calls `approvedDeclarations()`. It never returns exit code 1 for a failing case. Its record has the result `failed` when a case failed twice and `passed` otherwise, and its list `declared` stays empty. Add `failed` to the type of `result` in `OldTestsRecord` of `cstack/src/run-state.ts`, and keep `blocked` there for the records of older runs. Export `oldFailureLines(record: OldTestsRecord): string[]` from `cstack/src/publish/old-tests.ts`. It gives one line for each case that failed twice, in this form: `publish: old test "<file>": "<case>" fails on the new code, in <version>`, with the file and the case written by `caseName()` from `cstack/src/test-files.ts`. For a run with a snapshot, the line reads `publish: old test "<file>" with its snapshot "<snapshot>": "<case>" fails on the new code, in <version>`. `publish()` prints these lines on standard output right after the lines of `oldTestLines()`. `pullRequestSection()` lists the failing cases under the sentence "These old cases fail on the new code. They report a change of behaviour, and they do not block the push:", one line each, as `- <caseWords(file, case)>, in <version>.` with the snapshot words of `inVersion()`. The paragraph about unstable cases stays. Update the existing cases of both test files to the new behaviour, and delete the cases about declarations, late declarations and blocking questions.
- Refactor: remove the parameters of `checkOldTests()` that nothing reads any more.
- Commit message: feat(cli): turn each failure of the old tests into an information line in cstack publish
- Depends on: 1
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".
- Escalated: the first implementer was stuck, because a wrong expectation in the helper `checkTwo` was saved at red. The escalation implementer saved a fresh red outside the worktree and fixed `checkTwo` so that each case passes its own owner words. It also made `old-test-verdict.ts` import `caseName` from `cstack/src/test-files.ts`, to avoid a dependency on files that #226 removes.

### Unit 5: Read only the line No new behaviour from the approved plan

- Files: `cstack/src/plan/approved.ts`, `cstack/test/plan/approved.test.ts`
- Test: `cstack/test/plan/approved.test.ts`: lineInApprovedPlan > says yes when the first commit whose Approved at holds a time has the line No new behaviour
- Test: `cstack/test/plan/approved.test.ts`: lineInApprovedPlan > says no when only a commit after the approved one adds the line, while HEAD holds it
- Test: `cstack/test/plan/approved.test.ts`: lineInApprovedPlan > says no when no commit of the plan holds a time in Approved at, even when HEAD holds the line
- Changes test: `cstack/test/plan/approved.test.ts` — The unit replaces `approvedDeclarations()` with a reader of the line No new behaviour, so it rewrites the whole file.
- Minimum code: replace `approvedDeclarations()` and its types with `lineInApprovedPlan(root: string, planFile: string): boolean`. It finds the first commit of the plan file whose `Approved at` holds a time, as the code does today, reads that version with `readPlan()`, and says whether its field `noNewBehaviour` is set. It returns false when no such commit exists. It keeps the two errors of today: a `PlanFormatError` when git cannot list the commits, and a `PlanFormatError` when the approved version cannot be read.
- Refactor: none.
- Commit message: feat(cli): read whether the approved plan holds the line No new behaviour
- Depends on: 3, 4

### Unit 6: List and judge the new and changed tests

- Files: `cstack/src/publish/new-tests.ts`, `cstack/src/run-state.ts`, `cstack/test/new-tests.test.ts`
- Test: `cstack/test/new-tests.test.ts`: listNewTests > lists the test files that the branch added or changed and that HEAD holds, and leaves out deleted test files and code files
- Test: `cstack/test/new-tests.test.ts`: listNewTests > gives a patch that puts back the merge-base version of every code file of the branch and comes off again
- Test: `cstack/test/new-tests.test.ts`: judgeNewTests > splits the cases into assertion failures, failures with an error and passing cases
- Test: `cstack/test/new-tests.test.ts`: judgeNewTests > lists every passing case of a new file, and in a changed file only the passing cases whose title is not in its old version, with a count of the others
- Test: `cstack/test/new-tests.test.ts`: newTestLines > prints the summary line and one line for each case
- Minimum code: create `cstack/src/publish/new-tests.ts`. Put this comment above its main function: `// WHY: ADR-PTP-A. A new or changed test proves the ticket only when one of its cases fails on the old code, so the check puts back the merge-base version of every file that is not a test file.` `listNewTests(root, targetBranch)` takes the merge base of `HEAD` and the target branch, as `listOldTests()` does. It lists the files that `git diff-tree -r -z --name-only --no-renames <base> HEAD` gives. The test files, as `isTestFile(file, "")` decides, that HEAD holds become the files to run, each with `changed: true` when the merge base holds it and with the text of its merge-base version. Every other file of that list goes into one patch, built with `git diff-tree -r -p --binary --no-renames HEAD <base> -- <files>`, which turns HEAD into the old code for those files. It returns the base, the files to run, the patch, `patchFiles` (the code files that HEAD holds) and `watched` (all the code files). `judgeNewTests(files with their reports)` sorts the cases of each file with `failsWithError()`: an assertion failure, a failure with an error, or a passing case. A skipped case is left out. For a new file, every passing case is listed. For a changed file, a passing case is listed only when `caseTitle()` of its name is not in the merge-base text, and the other passing cases give a count. Add to `cstack/src/run-state.ts` the type `NewTestsRecord`: `time`, `commit`, `result` (one of `proved`, `nothing fails`, `no test file`, `no new behaviour`, `not run`, `stopped`), an optional `reason`, an optional `late`, and `runs`, with one entry per file: `file`, `changed`, `assertion`, `error`, `passing` (lists of case names) and `otherPassing` (a count). `PublishRecord` gets an optional field `newTests`. `newTestLines(record)` gives the summary lines. The first line reads `publish: new tests: <result> on commit <short commit>, <n> file run(s), <a> case(s) fail on an assertion, <e> case(s) fail with an error, <p> case(s) pass on the old code` for the results `proved` and `nothing fails`, where `<p>` counts the listed passing cases and the counts. For `no test file` it reads `publish: new tests: no test file on commit <short commit>`. For `no new behaviour` it reads `publish: new tests: no new behaviour on commit <short commit>: <reason>`, followed by the line `publish: new tests: the line No new behaviour was added after the approval of the plan` when `late` is true. For `not run` it reads `publish: new tests: not run on commit <short commit>, because .cstack/settings.json has no testCommands`. For `stopped` it reads `publish: new tests: stopped on commit <short commit>, because <reason>`. Then one line for each listed case: `publish: new test "<file>": "<case>" fails on an assertion`, `publish: new test "<file>": "<case>" fails with an error`, or `publish: new test "<file>": "<case>" passes on the old code`, and `publish: new test "<file>": <k> other case(s) pass on the old code` for the count of a changed file. The file and the case are written by `caseName()`. The test file imports the new module with a dynamic `import()` inside each case.
- Refactor: none.
- Commit message: feat(cli): list and judge the new and changed tests of a branch on the old code
- Depends on: 1, 2

### Unit 7: Run the new tests on the old code before the push

- Files: `cstack/src/publish/new-tests.ts`, `cstack/src/commands/publish.ts`, `cstack/test/helpers/publish-env.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish runs the new tests on the old code before the push > refuses a branch whose new and changed tests all pass on the old code, lists the cases and pushes nothing
- Test: `cstack/test/publish.test.ts`: cstack publish runs the new tests on the old code before the push > pushes a branch with one new case that fails on the old code
- Test: `cstack/test/publish.test.ts`: cstack publish runs the new tests on the old code before the push > counts a case that fails because its module does not exist on the old code, and lists it apart from the assertion failures
- Test: `cstack/test/publish.test.ts`: cstack publish runs the new tests on the old code before the push > refuses a branch that adds or changes no test file and names the two ways out
- Test: `cstack/test/publish.test.ts`: cstack publish runs the new tests on the old code before the push > runs the old tests too when the new tests prove nothing, and prints both results before the refusal
- Test: `cstack/test/publish.test.ts`: cstack publish runs the new tests on the old code before the push > leaves a marker that cstack marker fix repairs when the files are not back after the check
- Test: `cstack/test/publish.test.ts`: cstack publish runs the new tests on the old code before the push > does not run the check when the settings have no testCommands, says so, and pushes
- Negative criterion 1: cstack publish runs the new tests on the old code before the push > refuses a branch whose new and changed tests all pass on the old code, lists the cases and pushes nothing
- Minimum code: add `checkNewTests(options)` to `cstack/src/publish/new-tests.ts`, built like `checkOldTests()`. It takes the root, the run folder, the target branch, the test commands, the plan, the path of the plan file, the io, the home folder, the lock and the clock. When the settings have no `testCommands`, the result is `not run`, no test runs, and the push goes on. When the settings have `testCommands` and `listNewTests()` gives no file to run, the result is `no test file` and the check refuses. When a file must run and `usesReport()` is false, it stops with exit code 3 and this text: "cstack publish: a new or changed test needs checking on the old code, but the settings declare no per-case report, so cstack cannot see which case fails. Add {report} to testCommands.file and \"report\": \"junit\" to testCommands in .cstack/settings.json. Nothing was pushed." It runs each file once through `runTemporaryPatch()`, with the marker `<run folder>/publish-pending`, the patch of `listNewTests()`, `CI=true` in the environment of the test, and a per-case report. The words of a stop are `stoppedBack`: "cstack was stopped, and the files of the branch are back. Nothing was pushed." and `notBack`: "These files do not match the branch after cstack put back the old code:\n<the file list>Put them back before anything else. Run `cstack marker fix`, which puts the files back and removes the marker <marker>. Until then, `cstack publish` refuses to run. Nothing was pushed.\n". The other stops follow `checkOldTests()`: "git cannot put back the old code: <what git says>" with exit code 1, a file that writes no report with exit code 5 and the text "cstack publish: the test file <file> could not run on the old code, because <problem>. Every file is back. Nothing was pushed.", and a move of `HEAD` with exit code 1 and the text "cstack publish: HEAD moved from <old> to <new> while the new tests ran on the old code, so the check does not cover the commit to push. Run cstack publish again. Nothing was pushed.". When at least one case fails, the result is `proved`. When none fails, the result is `nothing fails` and the check refuses. The function returns `{ exitCode, record, refusal }`, where `refusal` holds the text of a refusal and stays empty for a stop. A refusal for `nothing fails` starts with "cstack publish: nothing was pushed, because no case of the new and changed tests fails on the old code, so they prove no change." A refusal for `no test file` starts with "cstack publish: nothing was pushed, because this branch adds or changes no test file, so no test proves its change." Both refusals end with "Write or fix a test that fails without the code of this branch. When the ticket adds no new behaviour, such as a refactoring or a change of documentation, add the line `No new behaviour: <the reason>` to `## Implementation units` in the plan, above the first unit." In `publish()`, run `checkNewTests()` right after `noGoneCommit`, before `checkOldTests()`. A stop writes the record and returns its exit code at once. Then run `checkOldTests()` as today, write both records into `publish.json`, and print the lines of `newTestLines()`, then the lines of `oldTestLines()` and `oldFailureLines()`. When the check of the new tests refused, print its refusal and the summary on standard error and return 1. The fake test runner of `cstack/test/helpers/publish-env.ts` learns one more kind of line, `needs <name>: <path>`. The case passes when the file at `<path>` exists, and fails with `<failure type="Error" message="Cannot find module"/>` otherwise. This unit also changes existing cases of `cstack/test/publish.test.ts`, which the whole-file declaration of Unit 4 covers.
- Refactor: share the code that reads the result of one run of `runTemporaryPatch()` between the two checks only if it stays smaller than two copies.
- Commit message: feat(cli): refuse the push when no new or changed test fails on the old code
- Depends on: 4, 6
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".
- Escalated: the first implementer was stuck, because a wrong expectation was saved at red. The escalation implementer saved a fresh red and committed the unit. It departed from the unit as written in four places. First, `checkNewTests()` takes no plan or plan file yet, and Unit 8 adds them for the line "No new behaviour". Second, the optional refactor that shares the reading of one `runTemporaryPatch()` result between the two checks was not done, because it would edit `cstack/src/publish/old-tests.ts`, which is not on the Files line. Third, existing cases of `cstack/test/publish.test.ts` changed so that a push still goes through: each adds `test/proves.test.ts`, which fails on the old code through the new `needs` line of the fake runner, and the helpers `ran()` and `except()` changed. Fourth, the case "runs the old tests too when the new tests prove nothing" expects the runner log `[NEW, OLD, OLD, OLD]`.

### Unit 8: Skip the check of the new tests for a ticket with no new behaviour

- Files: `cstack/src/publish/new-tests.ts`, `cstack/src/commands/publish.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish runs the new tests on the old code before the push > skips the check when the plan has the line No new behaviour, and gives its reason in the summary
- Test: `cstack/test/publish.test.ts`: cstack publish runs the new tests on the old code before the push > says that the line was added after the approval of the plan when the approved plan did not hold it
- Minimum code: in `checkNewTests()`, before anything else, a plan whose field `noNewBehaviour` is set gives the result `no new behaviour` with its reason, and runs no test. Its field `late` is true when `lineInApprovedPlan()` says no. The lines of `newTestLines()` say it, with the words of Unit 6. This unit also changes existing cases of `cstack/test/publish.test.ts`, which the whole-file declaration of Unit 4 covers.
- Refactor: none.
- Commit message: feat(cli): skip the check of the new tests for a ticket with no new behaviour
- Depends on: 3, 5, 7
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 9: Write the section of the checks for the pull request

- Files: `cstack/src/publish/section.ts`, `cstack/test/checks-section.test.ts`
- Test: `cstack/test/checks-section.test.ts`: checksSection > writes the section between its two markers, with the part of the new tests and the part of the old tests
- Test: `cstack/test/checks-section.test.ts`: checksSection > gives the reason of the line No new behaviour, and says when the line was added after the approval of the plan
- Test: `cstack/test/checks-section.test.ts`: checksSection > says that the new tests did not run when the settings have no testCommands
- Test: `cstack/test/checks-section.test.ts`: withSection > replaces only the text between the two markers and keeps the rest of the body
- Test: `cstack/test/checks-section.test.ts`: withSection > adds the section at the end of a body that has no markers
- Minimum code: create `cstack/src/publish/section.ts`. Export `SECTION_START = "<!-- cstack: checks at the push -->"` and `SECTION_END = "<!-- cstack: end of the checks at the push -->"`. `checksSection(newTests: NewTestsRecord, oldTests: OldTestsRecord): string` gives, line by line: `SECTION_START`, `## Checks at the push`, a blank line, "Before the push, `cstack publish` ran two checks on commit <short commit>.", a blank line, `### New and changed tests on the old code`, a blank line, the part of the new tests, a blank line, `### Old tests on the new code`, a blank line, the part of the old tests, and `SECTION_END`. The part of the new tests holds, for the result `proved`, up to three lists, each after its sentence and only when it is not empty. The first sentence is "These cases fail on the old code on an assertion, so they prove the change:". The second is "These cases fail on the old code with an error, for example because the code they need does not exist yet:". The third is "These new or changed cases pass on the old code, so they prove no change:". Each listed case is a line `- <caseWords(file, case)>.`, and the count of a changed file is a line ``- `<file>`: <k> other cases of this changed file.``. For `no new behaviour`, the part reads "This check did not run, because the plan says that this ticket adds no new behaviour: <reason>". When `late` is true, a second paragraph reads "The line `No new behaviour:` was added after the approval of the plan.". For `not run`, the part reads "This check did not run, because `.cstack/settings.json` has no `testCommands`.". The part of the old tests reads "No old test changed, so there was nothing to check." for `nothing to check`, and "The old version of each test that this branch changed or deleted ran on the final code, and no case fails." for `passed` with no unstable case. For failing cases it gives the sentence and the lines of Unit 4. It ends with the paragraph about unstable cases when there are any: "These cases failed once and then passed, so they look unstable:" and one line per case. `withSection(body: string, section: string): string` replaces the text from `SECTION_START` to `SECTION_END`, both included, when the body holds both in this order. Otherwise it returns the body without its trailing blank lines, a blank line, and the section. The test file imports the new module with a dynamic `import()` inside each case.
- Refactor: none.
- Commit message: feat(cli): write the section of the checks at the push for the pull request
- Depends on: 4, 6
- Escalated: the first implementer was stuck, because the test saved at red had wrong expectations about the lines of `caseWords()`. The escalation implementer saved a fresh red outside the worktree and committed the unit with no departure. `section.ts` also words the results `no test file` and `stopped`, which the unit does not word.

### Unit 10: Write the section into a new or existing pull request at every push

- Files: `cstack/src/publish/forge.ts`, `cstack/src/commands/publish.ts`, `cstack/src/publish/old-test-verdict.ts`, `cstack/src/publish/old-tests.ts`, `cstack/test/old-test-verdict.test.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish updates the section of the checks at every push > adds the section of the checks to the body of a new pull request
- Test: `cstack/test/publish.test.ts`: cstack publish updates the section of the checks at every push > replaces the section of an existing pull request on GitHub at the next push and keeps the rest of its body
- Test: `cstack/test/publish.test.ts`: cstack publish updates the section of the checks at every push > replaces the section of an existing merge request on GitLab at the next push and keeps the rest of its description
- Test: `cstack/test/publish.test.ts`: cstack publish updates the section of the checks at every push > keeps the push and exits with 5 when the edit of the body fails, and says that the section is out of date
- Minimum code: add to `cstack/src/publish/forge.ts` four functions. `readGithubBody()` runs `gh pr view <link> --repo <repo> --json body` and reads the field `body`. `editGithubBody()` runs `gh pr edit <link> --repo <repo> --body-file <file>`. `readGitlabBody()` runs `glab mr view <number> -R <repo> --output json` and reads the field `description`. `editGitlabBody()` runs `glab mr update <number> -R <repo> --description-file <file> --yes`. The body file goes into a fresh temporary folder, as `createRequest()` does, so move that part into a shared helper. A failure throws a `PublishFailure` with exit code 5 that names the client and its command, such as "gh pr edit failed: <stderr>". In `publish()`, build the section with `checksSection()` from both records. A new pull request gets the body of the plan, a blank line and the section. For an existing pull request, read its body, apply `withSection()`, and write it back. When reading or writing the body fails, print "cstack publish: the section of the checks in the pull request is out of date, because <the reason>. The next cstack publish updates it." on standard error at once, and go on. At the end, return 5 instead of 0 when the edit failed. Remove `pullRequestSection()` and the field `section` of the result of `checkOldTests()`, with their cases in `cstack/test/old-test-verdict.test.ts`, which the whole-file declaration of Unit 4 covers. This unit also changes existing cases of `cstack/test/publish.test.ts` that read the body of the pull request, which the whole-file declaration of Unit 4 covers.
- Refactor: none.
- Commit message: feat(cli): write the section of the checks into the pull request at every push
- Depends on: 8, 9
- Escalated: the first implementer was stuck, because five existing cases of `cstack/test/publish.test.ts` that read the body of a pull request held wrong expectations at red. The escalation implementer saved a fresh red outside the worktree and committed the unit with no departure in behaviour or files. It only fixed one missing space in the return type of `checkOldTests()`.

### Unit 11: Add the option that runs the checks without pushing

- Files: `cstack/src/commands/publish.ts`, `cstack/src/manifest.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish --checks-only > runs both checks, prints their lines and stops, without a forge call and without a push
- Test: `cstack/test/publish.test.ts`: cstack publish --checks-only > refuses with exit code 1, without a forge call, when the new tests prove nothing
- Test: `cstack/test/publish.test.ts`: cstack publish --checks-only > runs the checks when no forge client is logged in
- Test: `cstack/test/publish.test.ts`: cstack publish --checks-only > prints the usage line of the manifest for an unknown flag
- Minimum code: `publish()` accepts the boolean flag `--checks-only`. With it, `publish()` checks the markers and the broken rules as usual. It skips `detectForge()`, the update of the branch and the full suite. It runs `noGoneCommit`, both checks, writes their records into `publish.json`, and prints their lines. It returns the exit code of a stop or of a refusal. Otherwise it prints "cstack publish: the checks are done. Nothing was pushed, because of --checks-only." on standard output and returns 0. It never pushes and never calls `gh` or `glab`. `PUBLISH_USAGE` becomes "Usage: cstack publish [--timeout <minutes>] [--poll <seconds>] [--grace <seconds>] [--checks-only] [--plan <file>]". In `cstack/src/manifest.ts`, the usage of `cstack publish` becomes "cstack publish [--timeout <minutes>] [--poll <seconds>] [--grace <seconds>] [--checks-only]", its flags get `--checks-only`, and three exit codes get new texts. Exit code 1 reads "Refused before any push. For example, a rule is broken, or no new or changed test fails on the old code and the plan has no `No new behaviour:` line." Exit code 3 reads "Invalid input: the plan file, the settings file or the run state cannot be used, or a test needs checking and the settings declare no per-case report." Exit code 5 reads "A tool that cstack ran failed, such as a push or a forge call, or a test file could not run in a check. When the files are not back after a check, the marker stays, and you put the files back with `cstack marker fix` before anything else. After a push, it can also mean that the section of the checks in the pull request could not be updated." `cstack/test/cli.test.ts` and `cstack/test/manifest-implemented.test.ts` must pass without a change.
- Refactor: none.
- Commit message: feat(cli): add cstack publish --checks-only to run the checks at the push without pushing
- Depends on: 10
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".
- Escalated: the first implementer was stuck, because its saved red test expected the old tests result "passed" where the real value is "nothing to check". The escalation implementer put back two existing cases that the first implementer had changed by accident, saved a fresh red outside the worktree and committed the unit. It also removed a cast in `publish.ts` with no change in behaviour. Nothing departs from the unit as written.

### Unit 12: Update the publish guide

- Files: `cstack/guides/resolve-issue/publish.md`, `cstack/test/guides/publish-guards.test.ts`
- Test: `cstack/test/guides/publish-guards.test.ts`: publish guide: the new tests > the part Exit code 1 says what to do when the new and changed tests prove no change
- Test: `cstack/test/guides/publish-guards.test.ts`: publish guide: the new tests > the part Exit code 1 no longer asks for a late Changes test line or a blocking question about an old test, and still sends a refused commit subject to a needs-decision report
- Test: `cstack/test/guides/publish-guards.test.ts`: publish guide: the new tests > step 4 of Exit code 0 also asks to copy the lines of the check of the new tests
- Test: `cstack/test/guides/publish-guards.test.ts`: publish guide: the new tests > the part on exit codes 4 and 5 says what to do when the section of the checks is out of date
- Changes test: `cstack/test/guides/publish-guards.test.ts`: publish guide: the old tests > the part Exit code 1 says how to turn a case declared after the approval into a blocking question — An old test case no longer blocks the push, so the guide drops the late declaration and its blocking question, and the case goes.
- Changes test: `cstack/test/guides/publish-guards.test.ts`: publish guide: the old tests > the part Exit code 1 says what to do with a failing case that the plan does not declare — An old test case no longer blocks the push, so the guide drops what to do with an undeclared case, and the case goes.
- Minimum code: in the part "Exit code 1" of `cstack/guides/resolve-issue/publish.md`, replace the two paragraphs that start "A reason can say that an old test case fails on the new code." and "When the plan does not declare the case at all" with this paragraph: "A reason can say that the new and changed tests prove no change, because none of their cases fails on the old code or because the branch adds or changes no test file. Write or fix a test that fails without the code of the branch, in a fix commit, and run `cstack publish --plan <plan file>` again. When the ticket adds no new behaviour, such as a refactoring or a change of documentation, add the line `No new behaviour: <the reason>` to `## Implementation units` instead, above the first unit, in a fix commit. The summary and the pull request show this line and its reason, and they say when the approved plan did not hold it." In step 4 of the part "Exit code 0", after "These lines start with `publish: old test`.", add "It also gives the lines about the check of the new tests in the same code block. These lines start with `publish: new test`." In the part "Exit codes 4 and 5", after its first paragraph, add "When the reason says that the section of the checks in the pull request is out of date, the push is done and the pull request is open. Run `cstack publish --plan <plan file>` once more. When it fails again, submit the `published` report, and say that the section is out of date." Remove the constants `LATE_CASE` and `UNDECLARED_CASE` with their two cases. The new cases check the exact sentences above, and the absence case also checks that the sentence about commit subjects is still there.
- Refactor: none.
- Commit message: feat(skill): tell the publish phase what to do when the new tests prove no change
- Depends on: 11

### Unit 13: Describe the checks at the push in the README and in ADR-PTP-A

- Files: `README.md`, `docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`
- No test: this unit changes only documentation. The test suite still runs, because tests read the README.
- Minimum code: rewrite the part of the `cstack publish` paragraph of `README.md` that describes the old tests, and add the check of the new tests, the line `No new behaviour:`, the section of the pull request at every push and the option `--checks-only`. Change no other paragraph. Write ADR-PTP-A, "What proves a ticket at the push", in the form of the other records of `docs/decisions/`, with the status accepted on 2026-12-14 and the link of #223. It records what counts as a failure and how an error is told from an assertion, the line for a ticket with no new behaviour and its note when it came after the approval, the refusal of a branch with no test file, the skip without `testCommands`, why both checks run at every push, why an old test case is only information, the section between two markers, and the option `--checks-only` for the runs that have no forge. It says that it will replace ADR-PVL-A and amend ADR-PVL-C once #226 removes the checks of each unit. Its consequences say that a ticket that only removes something needs the line or a test that proves the removal, that a change of `vitest.config.ts` or of a dependency changes what runs on the old code, that a helper file of the tests runs but gives no case, and that each push takes longer when a branch has many test files. Follow the documentation writing rules of the conventions file, and write the README sentences in the style of the paragraph around them. Before the commit, write the new README sentences into a draft file outside the worktree and run `node cstack/scripts/check-wording.ts <draft file> README.md` from the repository root.
- Refactor: none.
- Commit message: docs: describe the checks at the push in the README and record ADR-PTP-A
- Depends on: 11, 12

### Unit 14: Write the line of the integration tests inside the section of the checks

- Files: `cstack/src/publish/section.ts`, `cstack/src/commands/publish.ts`, `cstack/test/checks-section.test.ts`, `cstack/test/publish.test.ts`, `README.md`
- Test: `cstack/test/checks-section.test.ts`: checksSection > writes the line of the integration tests inside the markers
- Test: `cstack/test/checks-section.test.ts`: checksSection > puts the line of the integration tests after the old tests and before the closing marker
- Changes test: `cstack/test/publish.test.ts` — the cases that read the end of the body of a new pull request expect the line of the integration tests inside the section, before its closing marker, and no more after it. The unit also adds the case that a second push rewrites that line with the section.
- Minimum code: `checksSection()` takes the line of the integration and end-to-end tests, `endToEnd.pullRequestLine`, as an optional third parameter. When it is not empty, the section holds it after the part of the old tests and before `SECTION_END`, after a blank line. In `publish()`, pass the line to `checksSection()` and stop adding it after the section to the body of a new pull request. Every push, new or not, then rewrites the line with the section. In `README.md`, change the sentence of the paragraph of #224 that says the body gives the result of the integration and end-to-end tests when `cstack publish` creates the pull request, so that it says the section of the body gives the result at every push. Change no other sentence.
- Refactor: none.
- Commit message: feat(cli): write the line of the integration tests inside the section of the checks
- Depends on: 13

## Documentation duties

- Decision record ADR-PTP-A: applies, written to `docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md` by Unit 13, with a `WHY: ADR-PTP-A` comment in `cstack/src/publish/new-tests.ts` by Unit 6.
- The paragraph of `cstack publish` in `README.md`: applies, written to `README.md` by Unit 13.
- The publish guide: applies, written to `cstack/guides/resolve-issue/publish.md` by Unit 12.
- The comment on the ticket #223: applies, written to the ticket with `cstack tracker comment` in the document phase.
- The comment on the dependent ticket #226: applies, written to that ticket in the document phase. It says that the audit line still counts "declared case(s)", that `lineInApprovedPlan()` in `cstack/src/plan/approved.ts` stays for the note about a late line, that `cstack/src/unit-files.ts` and `cstack/src/unit-test-command.ts` re-export the helpers of `cstack/src/test-files.ts`, and that a ticket that only removes something needs the line `No new behaviour:` or a test that proves the removal.
- The specification page `docs/projects/prove-the-ticket-at-the-push.md`: does not apply, because this ticket changes no decision of the epic.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: When the line for a ticket with no new behaviour counts
The plan can hold one line that says the ticket adds no new behaviour, with a reason. Then the check of the new tests on the old code does not run. I recommend that the line counts wherever the plan holds it, even when someone added it after the approval. The summary and the pull request always show its reason. When the approved plan did not hold the line, they also say that it was added after the approval of the plan, so a small reader of the approved plan stays in `cstack/src/plan/approved.ts`. The other choice counts the line only when the approved plan holds it. That stops an agent from adding it to get past a refused push, but then a refused run has no way out without asking the user. Which rule do you choose?
- For: the user
- Answer: the line counts wherever the plan holds it, and the summary and the pull request say that it was added after the approval of the plan when the approved plan did not hold it. A small part of `cstack/src/plan/approved.ts` stays to read the approved plan. The user picked « Compte partout, avec mention (recommandé) », through the coordinator, on 2026-12-14.

### Question 2: How vitest and the forge clients behave
I checked three things that the plan relies on. First, vitest never writes `<error>` in its JUnit report. It writes `<failure type="AssertionError">` for a failed `expect`, and `<failure type="Error">` or `type="TypeError"` for a thrown error. A test file whose import of a missing module fails gives one case, named after the file, with `type="Error"`. pytest writes `<failure>` with no type, the node test runner writes `type="testCodeFailure"` for every failure, and the fake runner of the tests writes a bare `<failure/>`. So the check counts a case as an error only when its report holds `<error>`, or a `<failure>` whose type is a name that ends with "Error" and does not contain "Assertion". Every other failing case counts as an assertion failure. Second, `gh pr edit` takes `--body-file <file>`. Third, `glab mr update` takes `--description-file <file>`. Are these findings and their use correct?
- For: the user
- Answer: tested on 2026-12-14. A vitest run in a scratch folder with a static import of a missing module, a dynamic import of a missing module, a failed `expect`, a thrown `TypeError` and a passing case gave the report described above. The pages https://cli.github.com/manual/gh_pr_edit and https://docs.gitlab.com/cli/mr/update/ list the two flags. A run of the node test runner with Node v26 in the scratchpad gave `type="testCodeFailure"`, and `_add_simple()` and `append_failure()` in the `junitxml.py` of pytest write no type. The user confirmed the rule with « Oui, garder cette règle (recommandé) » and the findings with « Ils me conviennent », through the coordinator, on 2026-12-14.



### Question 3: How cstack reads the body of an existing pull request
To replace only the section of the checks, `cstack publish` must read the body of an existing pull request first. I plan to read it with `gh pr view <link> --repo <repo> --json body` on GitHub, from the field `body`, and with `glab mr view <number> -R <repo> --output json` on GitLab, from the field `description`. vitest also writes an empty report, with no case, for a helper file that holds no test, so such a file adds no case to either check. Are these findings correct?
- For: the user
- Answer: tested on 2026-12-14, and the user confirmed it with « Elles me conviennent », through the coordinator, on 2026-12-14. The page https://cli.github.com/manual/gh_pr_view lists `body` among the JSON fields. The page https://docs.gitlab.com/cli/mr/view/ gives `-F, --output` with the value `json`, and the merge request API at https://docs.gitlab.com/api/merge_requests/ names the field `description`. A vitest run on a file with no test in the scratchpad wrote `<testsuites tests="0">`.

### Question 4: Two audit cases that change after the review
The installed `cstack publish` 0.6.0 runs the old version of each test file that this branch changed, on the new code. Two old cases fail there, because the review removed the count of declared cases from the audit line of the old tests. Nothing fills that count any more, and it was always 0. The approved plan said that `cstack audit` does not change and that the `declared` field stays empty until #226, so removing it departs from that decision. The two cases are `cstack/test/audit.test.ts`: "cstack audit: the check of the old tests > prints the result and the file runs of the check from publish.json" and `cstack/test/audit.test.ts`: "cstack audit: the check of the old tests > prints the nothing-to-check line and the stopped reason". Do you accept that these two cases change? Answer "Yes" to keep the removal and let the push go. Answer "No" to put the field and the count back in the audit line until #226 removes them, as the plan said. In that case the comment already posted on #226 needs a correction.
- For: the user
- Answer: Yes. The user picked « Yes, garder la suppression et déclarer les deux cas dans le plan (recommandé). », through the coordinator, on 2026-12-14. The removal stays, and Unit 4 declares the two cases of `cstack/test/audit.test.ts`.

### Question 5: Where the line of the integration tests goes in the pull request body
Ticket #224 adds one line to the body of the pull request. It says that the integration and end-to-end tests passed on a commit. This branch writes that line after the section of the checks, outside its two markers, in `cstack/src/commands/publish.ts` at line 332. At a later push, only the text between the markers is rewritten, so the line keeps naming the older commit while the section names the new one. The CTO review of this ticket said that the line belongs to the section. I recommend that `checksSection()` takes the line and writes it inside the markers. That costs one parameter and one test in each of `cstack/test/checks-section.test.ts` and `cstack/test/publish.test.ts`. It also changes one sentence of the README text of #224, which says that the body gives the result only when the pull request is created. The other choice leaves the line outside the section, and it stays stale after every push but the first. Do you want the line inside the section?
- For: the user
- Answer: Yes, the line goes inside the section. The user picked « Oui, la mettre dans la section, qui la met à jour à chaque push (recommandé). », through the coordinator, on 2026-12-14.

### Question 6: An old case of judgeFailures in the version of unit 10
The installed `cstack publish` 0.6.0 also runs the version of each changed test file from every unit commit of the branch, on the final code. The version of `cstack/test/old-test-verdict.test.ts` in unit 10 (commit 37cc8bb) still has a case of `judgeFailures()`, and the simplicity review removed that function in e20341b, so the case fails on the final code. The case is `cstack/test/old-test-verdict.test.ts`: "judgeFailures > lists every case that failed twice as failing, and every case that passed the second run as unstable, whatever the plan says". The approved plan declares the whole file as changed on purpose, but 0.6.0 counts that declaration only for the version on the target branch, so a case of a unit version needs its own answer. Do you accept that this case changes? Answer "Yes" to keep the removal of `judgeFailures()` and let the push go. Answer "No" to put `judgeFailures()` back until the old case passes.
- For: the user
- Answer: Yes. The user picked « Yes, garder la suppression de `judgeFailures()` et laisser passer le push (recommandé). », through the coordinator, on 2026-12-14.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

### Impact notes (phase review)

- Removed or changed symbols: `approvedDeclarations`, `refusalText`, `BlockingCase`, `DeclaredCase`, `pullRequestSection` and the field `section` of the `checkOldTests()` result. A search of `cstack/`, `README.md` and `docs/` found them only in older plans, which are history. No source or test file still uses them.
- Usual companions of `cstack/src/commands/publish.ts`: `cstack/test/publish.test.ts`, `cstack/test/helpers/publish-env.ts`, `cstack/src/publish/forge.ts`, `cstack/src/publish/old-tests.ts`, `cstack/src/run-state.ts`. All of them are in the diff. `cstack/src/audit/old-tests.ts` prints only the lines "publish: old test", so the new "publish: new test" lines reach the report through the guide, not through the audit.
- The ADRs ADR-PVL-A and ADR-PVL-C still describe the declarations. ADR-PTP-A says that it replaces and amends them once #226 lands, as the ticket asks.
- Tests to run first: `cstack/test/publish.test.ts`, `new-tests.test.ts`, `checks-section.test.ts`, `old-test-verdict.test.ts`, `test/plan/*.test.ts`, `junit-report.test.ts`, `cli.test.ts`, `manifest-implemented.test.ts`, `test/guides/publish-guards.test.ts`, `skill-size.test.ts`.

### Reviewer findings

Correctness reviewer: one important bug and one minor point, both fixed. The check of the new tests deleted the plan file while it ran, because the plan is not a test file, so `cstack marker fix` could not repair a stop (fix 6b6af03, with a test that runs `markerFix`, and a case for an empty patch). A stop of that check also left the old-tests result of an earlier push in `publish.json` (fix 479f5bc).

Security reviewer: one important finding, fixed. Case names went into the pull request body as plain Markdown, so a name could ping a user or link an issue. They now sit in code spans (fix 5de3bf5). The reason after `No new behaviour:` still goes in as plain text. It comes from the plan, so it was left as it is.

Conventions reviewer: nothing at confidence 80 or more.

Simplicity reviewer: six suggestions. Fixed: removal of `judgeFailures` and its types (e20341b), and of the `blocked` result and the `declared` field (131d17e, with README fix a2898d3). Declined as not worth the churn: the two re-exports in `unit-files.ts` and `unit-test-command.ts` (they keep old imports working until #226 removes those files), the `lineInApproved` callback, the one-line wrappers in `forge.ts`, and the `refusal` string of `checkNewTests`.

Review after the answers to questions 4 and 5 (Unit 14, commit 6602b8a): a correctness reviewer found nothing at confidence 80 or more. Its notes: no test updates an existing GitLab merge request that holds the line of the integration tests, and the code is shared with GitHub. A body from an unreleased build of main with the line after the closing marker keeps that stale line, but no release produces that shape. Tests after unit 14: `npm run typecheck && npm test` in `cstack/` passed with 129 files and 2569 tests.

Follow-up for #226: the audit line no longer prints declared cases, so the paragraph of this plan that says it keeps them is out of date.

Tests: after the fixes, `npm run typecheck && npm test` in `cstack/` passed with 128 files and 2540 tests.

Independent review: one change, commit 9a58535. The reviewer added checks on the pull request body to the two `cstack publish` cases of the line `No new behaviour:`, because only a unit test of `checksSection()` checked that the pull request gives the reason. It found no bug, no security problem and no broken convention, and each acceptance criterion has a test. Judgment calls for the pull request:
1. A changed snapshot does not prove a change on its own. The check of the new tests runs the `.snap` file, which gives zero cases, so a branch whose only proof is an updated snapshot is refused. The agent must add a test or the `No new behaviour:` line.
2. `cstack/guides/resolve-issue/plan.md` still shows the user only the `publish: old test` lines in its "published" step, and the `worker_done` message carries only the first old-tests line. The new-tests lines reach the report, but not these two places.
3. `plan.md` still says that only the declarations of the approved plan count, and the approval gate still asks about each `- Changes test:` line. The publish check no longer reads them, so #226 should remove this wording together with the unit commands.
4. With `--checks-only` the full test suite does not run, as decided, so runs 7 and 8 do not prove the full suite.

<phase review findings and fixes; phase independent-review: fixes and judgment calls>

## Briefing

### What you should know about what was built

The branch does what the ticket asks. At the push, `cstack publish` runs the new and changed tests on the old code, and it refuses the push when none of their cases fails. A failing old test becomes an information line. The section of the pull request is rewritten at every push, and `--checks-only` runs the checks without pushing. I ran the type check and the full suite on the last commit of the branch, and all 2569 tests pass.

**What you need to do**

Nothing is open. You answered both questions after the build. The two audit cases are declared in the plan, and the line of the integration tests now sits inside the section of the pull request, so every push rewrites it. Unit 14 built that change, and I ran the type check and the full suite after it: all 2569 tests pass.

**What to watch**

- Each push takes longer. Every new or changed test file runs once on the old code, including the helpers and fixtures under `test/`, which give no case. Runs 7 and 8 should measure it.
- An updated snapshot proves nothing on its own. The `.snap` file runs and gives no case, so the agent needs a test or the line `No new behaviour:`.
- A new test that fails on the old code for another reason, such as an unstable test, counts as proof, because it runs only once. The reviewers stay the only safety net there.

**What changed since the plan**

- The plan kept the `declared` field and the "declared case(s)" count until #226. The review removed them, and you accepted that, so the plan now declares the two audit cases that change.
- The check of the new tests now leaves the plan file on the disk. Before that fix, `cstack marker fix` could not repair a stop in the middle.
- Case names sit in code spans in the pull request, so a name cannot mention anyone.

#### Details

The two audit cases are a new blocking question, and only the user can answer it. Commit 131d17e, from the simplicity review, removed the `declared` field and the "declared case(s)" count from the audit line (`cstack/src/audit/old-tests.ts`, line 24). It also changed `cstack/test/audit.test.ts`. That file is not declared in the approved plan. The decision of this plan that starts "`cstack audit` does not change" had said the opposite. The installed `cstack publish` 0.6.0 runs the merge-base version of every changed test file on the new code. I reproduced that in a clone of the branch at a5c1b3f in the scratchpad: I put back the main version of the four undeclared changed test files (`audit.test.ts`, `guides/publish-guards.test.ts`, `junit-report.test.ts`, `plan/read.test.ts`) and ran them with `CI=true`. Four cases failed. The two cases of `publish-guards.test.ts` are already declared and accepted. The two cases of `audit.test.ts` are not, because their old version expects "1 declared case(s)" and "0 declared case(s)" (lines 1795 and 1833 of that file on main). In 0.6.0, `judgeFailures()` blocks an undeclared case. A case declared after the approval counts only when a blocking question holds the words of the case and its answer starts with "Yes". The words are `caseWords(file, name)`, which is the file in backticks, a colon, and the case as JSON. So the run can add the declarations and the question now, before the push, instead of waiting for the refusal. Add two `- Changes test:` lines to Unit 4, after its existing ones, and add `cstack/test/audit.test.ts` to its Files line. If the user answers no, put the count back in the audit line, with the `declared` field, until #226 removes it. If nobody decides, the push is refused with exit code 1 and the pull request does not open. Here is the question, word for word, for the user:

> The installed `cstack publish` 0.6.0 runs the old version of each test file that this branch changed, on the new code. Two old cases fail there, because the review removed the count of declared cases from the audit line of the old tests. Nothing fills that count any more, and it was always 0. The two cases are `cstack/test/audit.test.ts`: "cstack audit: the check of the old tests > prints the result and the file runs of the check from publish.json" and `cstack/test/audit.test.ts`: "cstack audit: the check of the old tests > prints the nothing-to-check line and the stopped reason". Do you accept that these two cases change? Answer "Yes" to let the push go. Answer "No" to put the count back in the audit line until #226 removes it.

The line of the integration and end-to-end tests is a gap against a locked decision. The CTO review block of this ticket says that this ticket owns the section of the pull request and that #224 adds one line to it. #224 merged first (PR #232, merge commit 80e1e19), and this branch was rebased on it. A new pull request gets the body of the plan, then the section, then `endToEnd.pullRequestLine` (`cstack/src/commands/publish.ts`, line 332). So the line sits after `SECTION_END`. At a later push, only the text between the markers is rewritten (line 338 for GitHub, line 341 for GitLab). The line then still says that the tests "passed on commit <older commit>", while the section names the new commit. The decision of 2026-12-13 that both checks run and the section is updated at every push points the same way. I recommend that `checksSection()` takes the line of the integration tests and writes it inside the markers, with one case in `cstack/test/checks-section.test.ts` and one in `cstack/test/publish.test.ts`. This question is blocking, because it changes what the ticket builds. Reading the code answered it, so no person needs to be asked unless the user disagrees. The README paragraph of #224 says that the body gives the result "when `cstack publish` creates the pull request", so the sentence there needs a small update too. By default, the line stays stale after every push after the first one. The harm is limited, because a push needs those tests to pass, but a reviewer reads two different commits in one body.

The time of a push grows with the number of changed test files. `listNewTests()` lists every file that `isTestFile()` accepts, so it includes helpers and fixtures under `test/` (`cstack/src/publish/new-tests.ts`, line 54). Each one runs through `runTemporaryPatch()` with its own apply and revert. I ran the file command of `.cstack/settings.json` on `cstack/test/helpers/publish-env.ts` and on `cstack/test/fixtures/plans/ready-for-review.md`. vitest exits with 1 and writes a report with `tests="0"`, so the check reads zero cases and goes on. That costs a vitest start per file, but it does not stop the push. In this repository the changed `cstack/test/publish.test.ts` alone is heavy. The specification already lists the time of a push as an open question for runs 7 and 8.

A changed snapshot is listed as a test file too, because `__snapshots__` is a test folder. It runs alone, gives zero cases, and cannot prove anything. The check of the old tests maps a changed snapshot to the test file that owns it (commit c379dd0 on main), but the check of the new tests does not. The independent review raised it as a judgment call. A branch whose only proof is a snapshot is refused. That is acceptable, because the refusal names both ways out, but a later ticket could run the owner test file instead.

The check of the new tests runs each file once, with no second run. A case that fails on the old code for an unrelated reason, such as an unstable test or a missing tool, counts as proof. Decision 3 of 2026-12-11 already makes the reviewers the only safety net for what a test guards, so this is a known limit and not a new decision.

The earlier questions were resolved as follows. Blocking question 1 is built as answered: the line `No new behaviour:` counts wherever the plan holds it, and `lineInApprovedPlan()` in `cstack/src/plan/approved.ts` adds the note when the approved plan did not hold it. The independent review added checks on the pull request body for that note (9a58535). Blocking question 2 is built as answered: `failsWithError()` in `cstack/src/junit-report.ts` counts an error only for `<error>` or a type that ends with "Error" and names no assertion. I had also suggested "Exception", and the user kept "Error" only, which is fine for vitest, pytest and the node test runner. Blocking question 3 is built as answered, with `readGithubBody()` and `readGitlabBody()` in `cstack/src/publish/forge.ts`. The list of passing cases follows the title rule, now in `cstack/src/test-files.ts`. The section sits between two hidden markers, and a failed edit keeps the push and exits with 5. The option `--checks-only` and the skip without `testCommands` are built as the assumptions say.

Some things departed from the plan. The simplicity review removed `judgeFailures()`, the `blocked` result and the `declared` field, where the plan had kept them until #226. The comment on #226 already says so. The correctness review found that the check of the new tests deleted the plan file while it ran, so `cstack marker fix` could not repair a stop (fixed in 6b6af03). The security review put case names in code spans (5de3bf5). The reason after `No new behaviour:` still goes in as plain text, because it comes from the plan. Unit 7 skipped its optional refactor, so the two checks keep separate code to read a run. The guide `plan.md` still shows only the `publish: old test` lines in its "published" step. The comment on #226 hands that to #226, because this ticket changes only `publish.md`.

I checked security and authorization, data model lock-in, failure modes and rollback, operations and cost, and reversibility, and found nothing more to add.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): prove the new tests on the old code at the push

````markdown
## What this does

At every push, `cstack publish` now runs the new and changed test files of the branch on the old code, which is the code at the merge base. It refuses the push with exit code 1 when none of their cases fails there, because then the tests prove no change. A case that fails because its module does not exist yet counts as a failure, and the output lists it apart from the cases that fail on an assertion.

A plan can hold the line `No new behaviour: <reason>` above its first unit. Then the check does not run, and the summary and the pull request give the reason.

An old test that fails on the new code is now an information line. It never blocks the push, and nothing asks the maintainer about it. Both checks run at every push, and one section of the pull request holds their results. The line of the integration and end-to-end tests of #224 sits inside that section. A later push rewrites the section in an existing GitHub pull request or GitLab merge request. The new option `cstack publish --checks-only` runs both checks and stops before it looks for the forge.

## Key decisions

The decisions are in ADR-PTP-A (`docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`). It will replace ADR-PVL-A and amend ADR-PVL-C once #226 removes the checks of each unit. The `declared` field and the "declared case(s)" count of the audit line are already gone, because nothing fills them. The line `No new behaviour:` counts wherever the plan holds it, and the summary says when it was added after the approval.

## What changed

The new check is in `cstack/src/publish/new-tests.ts`, and the section of the pull request is in `cstack/src/publish/section.ts`. The rest is in `cstack/src/commands/publish.ts`, `cstack/src/publish/forge.ts`, `cstack/src/publish/old-tests.ts`, `cstack/src/publish/old-test-verdict.ts`, `cstack/src/junit-report.ts`, `cstack/src/plan/read.ts`, `cstack/src/plan/approved.ts`, `cstack/src/manifest.ts` and the shared helpers in `cstack/src/test-files.ts`. The publish guide and the README paragraph of `cstack publish` are updated. The full plan is `docs/plans/2026-12-14-223-prove-the-new-tests-on-the-old-code-at-the-push.md`.

## Tests

`npm run typecheck` and `npm test` pass in `cstack/`, with 129 files and 2569 tests. The reviews found three real problems, which are fixed. The check deleted the plan file while it ran. A case name could ping a user in the pull request body. A stopped check left a stale old-tests result in `publish.json`.

## Judgment calls from the independent review

1. A changed snapshot does not prove a change on its own. The check of the new tests runs the `.snap` file, which gives no case. A branch whose only proof is a snapshot is refused, and the agent must add a test or the `No new behaviour:` line.
2. `cstack/guides/resolve-issue/plan.md` still shows only the `publish: old test` lines in its "published" step, and still talks about declarations of changed tests. This pull request changes only `publish.md`, so #226 should fix it with the unit commands.
3. With `--checks-only`, the full test suite does not run. So runs 7 and 8 do not prove the full suite.

## Follow-ups

The two re-exports in `cstack/src/unit-files.ts` and `cstack/src/unit-test-command.ts` stay until #226 deletes those files. Each push takes longer now, because each new or changed test file runs once on the old code. Runs 7 and 8 should measure it. A new test that fails on the old code for an unrelated reason, such as an unstable test, counts as proof, so the reviewers stay the safety net there.

Fixes #223
````

## Documentation

- Comment on the ticket #223: https://github.com/gambitl/claude-code-stack/issues/223
- Comment on the dependent ticket #226: https://github.com/gambitl/claude-code-stack/issues/226
- Decision record ADR-PTP-A: `docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`, with a `WHY: ADR-PTP-A` comment in `cstack/src/publish/new-tests.ts`.
- README paragraph of `cstack publish`: `README.md`.
- Publish guide: `cstack/guides/resolve-issue/publish.md`.

## Executor notes

- `cstack unit green` refused units 4, 7, 9, 10 and 11 because a wrong expectation was saved at red and fixed afterwards. Each needed an escalation that saved a fresh red with the source set aside outside the worktree.
- No guide says how to correct a wrong test after red. The way out (set the code aside, run red again) came from the escalation agents.
- `cstack unit red` rewrites the plan file with a note, so the plan showed as modified after each unit, and once it added a duplicate note under unit 10.
- The first implementer of unit 11 changed two unrelated existing cases by accident, and the escalation put them back.
- After the answers to questions 4 and 5, unit 14 was added to the plan late, and Unit 4 gained two `- Changes test:` lines. The first test run after its commit was slow (several minutes), so I ran it in the background.
- The rebase onto origin/main had conflicts around the end-to-end tests of #224. A replacement turned `\n` into a real newline in `publish.ts`, which broke commit 37cc8bb until the fix commit 87362c6.
- Implementers and escalation agents reported "waiting on its own background work" before their real report. The harness forced me to hand back interim reports four times, while a helper still ran.

## Hand-off log

- 2026-12-14: executor run started the build. Moved #223 to "in progress" with cstack tracker move.
- 2026-12-14: the build resumed after four interim hand-backs. Units 1 to 13 are built and committed. Units 4, 7, 9, 10 and 11 were escalated. Next phase after build is the one `cstack next` prints.
- 2026-12-14: review, independent review, update of the branch (rebased onto origin/main), documentation and briefing are done. Returned a needs-decision report with blocking questions 4 and 5.
- 2026-12-14: after the answers to questions 4 and 5, built unit 14 (the line of the integration tests inside the section), reviewed it, drafted the pull request and closed the phase ready. Returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

**Should a "no new behaviour" line that was added after the approval still let the push go?** This line is the only way past the new refusal, so it decides whether the negative criterion of the ticket really holds. If a late line counts silently, an agent whose push was refused can add one sentence and push. If only the approved plan counts, a refused run stays stuck until you step in. I recommend that the line counts wherever it is, and that the summary and the pull request say "added after the plan was approved" when the approved plan did not hold it. That needs the reader of the approved plan, so I would keep a small version of `cstack/src/plan/approved.ts` instead of deleting it.

**I will do this unless you say no.**

- A case counts as an error, and not as an assertion failure, only when the report has `<error>`, or a `<failure>` whose type names an error class other than an assertion. A `<failure>` with no type, or with a label of the runner, counts as an assertion failure. The rule in the plan would list every pytest and node:test failure as an error, and every failure of our fake test runner too.
- Which passing cases to list does not need your answer, because every option lists them and the work is correct either way. I will take the recommendation of the plan, and I will reuse the title rule that `cstack unit red` already uses for its warning.
- On an existing pull request, I will replace only the section of the checks, between two hidden markers, and keep the rest of the body as it is on the forge. Replacing the whole body would erase, at every push, what you or a bot wrote there.
- When the edit of the body fails after the push, the push stays. The command exits with 5 and says that the section is out of date, and the next push tries again.

**I checked it myself.**

- `glab mr update` takes `--description-file`, `--yes` and `-R`, as the GitLab documentation shows.

**Good to know.**

- A ticket that only removes behaviour, such as the one that removes the unit commands (#226), will be refused unless it has the line or a test that proves the removed thing is gone.
- `cstack/test/e2e/resolve-issue.test.ts` also publishes a branch with new tests, through node:test, so it will meet the new check too.

#### Details

The question about the "no new behaviour" line is blocking, and no test can answer it. It decides whether negative criterion 1 still means something once an agent can write the line itself. The plan recommends that the line counts wherever it is (blocking question 1). I keep that direction, because the decisions of 2026-12-11 remove every question about tests, and a stuck run is the incident this epic exists to remove (ADR-MFR-A). I add one change. The summary and the pull request say that the line was added after the approval when the first approved version of the plan did not hold it. `approvedDeclarations()` already finds that version: it walks `git log --reverse` of the plan file and takes the first commit whose `Approved at` holds a time (`cstack/src/plan/approved.ts`, lines 21-38). The assumption at line 225 of this plan deletes that file and its test. With my recommendation, the file stays in a reduced form that reads the line of the approved version, and `approvedDeclarations()` itself can go. If the user prefers that only the approved plan counts, the same reader is needed. The deletion is right only if a late line counts with no mark. By default, if nobody decides, the plan would delete the reader and a late line would count with no mark, which leaves the reviewers to notice it from the reason alone. Blocking question 1 should carry this amended recommendation when it is asked.

The rule that tells an error from an assertion failure is non-blocking for the verdict, because both count as a failure (decision 1 of 2026-12-13), but it fixes how the acceptance case "listed apart from the assertion failures" is built. The tested answer of blocking question 3 is right about vitest, but its rule "a `<failure>` whose type does not contain Assertion" fails on two other runners that cstack documents or tests. pytest writes `<failure message=...>` with no type attribute: `_add_simple()` in `src/_pytest/junitxml.py` of pytest builds the element with `message=` only, and `append_failure()` calls it, while collection and setup problems use `<error>`. The README documents pytest as a per-case runner (`README.md`, line 126). The node test runner writes `type="testCodeFailure"` for every failure: a run in a scratch folder with Node v26 gave that type for a failed `assert.strictEqual`, for a thrown `TypeError` and for a file whose `require` of a missing module fails, which gives one case named after the file. `cstack/test/e2e/resolve-issue.test.ts` uses that runner with a JUnit report (line 269). The fake runner of the publish tests writes `<failure/>` with no type (`cstack/test/helpers/publish-env.ts`, line 83), so under the planned rule every fake failure would print as an error, and the existing expectations would change. The rule I recommend is this one. A case is an error when the report has `<error>`, or when its `<failure>` has a type that ends with "Error" or "Exception" and does not contain "Assertion". Every other failure is an assertion failure. Java's `AssertionFailedError` and `AssertionError` stay assertion failures. With node:test, a missing module is then listed as an assertion failure, which is wrong but harmless, because the verdict does not change. `readJUnitReport()` must keep the type of `<failure>` to do this, because today it keeps only a boolean (`cstack/src/junit-report.ts`, line 101), and the fake runner needs a way to write a typed failure for the acceptance case.

Blocking question 2, which passing cases to list, is relabelled non-blocking. The acceptance criteria only say that "the output lists the cases", and every option of the question does that, so the work stays complete and correct whatever the answer. The recommendation of the plan, a full list for new files and only the cases whose title is absent from the old version for changed files, is the same rule as the warning of `cstack unit red`. `unnamedPassingCases()` in `cstack/src/unit-test-command.ts` (lines 213-218) already compares the part after the last " > " with the text of the file. That file goes away with #226, so the helper moves to the new shared file `cstack/src/test-files.ts`, as the assumption at line 229 does for `caseName()`. The old text comes from `git show <merge base>:<file>`. A case name with a template literal or `test.each` can be miscounted as new, which only lengthens the list.

The assumption at line 218 replaces the whole body of an existing pull request at every push. A second push happens when the coordinator asks to update the branch after another pull request merges, and by then the user, a reviewer or a bot may have edited the body on the forge. Replacing the whole body erases those edits with no warning. I recommend writing the section of the checks between two HTML comment markers, reading the current body (`gh pr view <link> --json body`, `glab mr view <number> -R <repo> -F json`), replacing only what lies between the markers, and appending the section when the markers are missing. This is non-blocking: the ticket only says that the section is updated at every push. It costs one more read call on each forge and one more answer in the fake `gh` and `glab`. The one line that #224 adds belongs inside the markers. If the user prefers the plan as it is, the assumption at line 218 stays.

When the edit fails after the push, nothing in the plan says what happens. Today the creation of the pull request comes after the push (`cstack/src/commands/publish.ts`, lines 276-294), and the failure of a waiting comment exits with 5 and lets the next `cstack publish` retry (README, the paragraph of `cstack publish`). I recommend the same for the edit: keep the push, wait for the checks and post the comments as usual, then exit with 5 with a sentence that the section of the pull request is out of date. A stale section is misleading, because a reviewer would read the results of an older commit. This is non-blocking.

I checked the GitLab flags on https://docs.gitlab.com/cli/mr/update/ on 2026-12-14. `glab mr update` lists `--description-file string`, "Read the merge request description from a file", `-y, --yes`, "Skip confirmation prompt", and `-R, --repo` inherited from `glab mr`. These are the flags of the latest documentation. An older installed `glab` may lack `--description-file`, and the failure of the edit then falls under the previous paragraph.

A ticket that only removes behaviour, or a changed test file that only loses cases, has no case that fails on the old code. Such a ticket is refused unless the plan has the line or a new case that checks the absence, such as a test that a removed command is now unknown. #226 removes the unit commands and is fed by this ticket, so the comment for #226 should say it.

`cstack/test/e2e/resolve-issue.test.ts` publishes a branch whose units add `src/math.js` with `test/multiply.test.js` and `test/divide.test.js` (lines 166-170), and it expects exit code 0 at line 549. The code mapping does not list it. On the old code `src/math.js` does not exist, so the new tests should fail and the push should go on, but this test must be run with the change and kept in mind when the wording of the summary changes.

I checked security and authorization, data model lock-in, scale and performance, operations and cost, and reversibility, and found nothing to add beyond what the code mapping and section 9 of the specification already say. The time of a push stays an open question of the specification, to measure in runs 7 and 8.

### Open questions and answers

1. Blocking question 1. Recommended answer, amended after the advice: the line counts wherever the plan holds it, its reason always shows, and a note says when the approved plan did not hold it. The user picked the recommended answer on 2026-12-14, through the coordinator.
2. Non-blocking, because every choice lists the cases that the acceptance criteria ask for: which passing cases the summary and the pull request list. Recommended answer: list every passing case of a new test file, and in a changed test file only the passing cases whose title is not in its old version, with a count of the others. Written as an assumption under `## Decisions`. The user picked the recommended answer, « Règle des titres (recommandé) », on 2026-12-14, through the coordinator.
3. Blocking question 2. Tested answer on 2026-12-14, given under the question. Recommended answer: count a case as an error only for `<error>`, or for a `<failure>` whose type ends with "Error" and does not contain "Assertion", and edit the body with `gh pr edit --body-file` and `glab mr update --description-file`. The user confirmed it on 2026-12-14, through the coordinator.
4. Non-blocking: the name of the option that runs the checks without pushing. Recommended answer: `--checks-only`, written as an assumption under `## Decisions`.
5. Non-blocking: what the option skips. Recommended answer: it skips the forge, the update of the branch, the full suite, the push and the pull request, and it keeps the markers and the broken rules. Written as an assumption under `## Decisions`.
6. Non-blocking: whether a body edited by hand on the forge survives a push. Recommended answer, changed after the advice: yes, `cstack publish` replaces only the section of the checks, between two hidden markers. Written as an assumption under `## Decisions`. The user picked the recommended answer, « Seulement la section (recommandé) », on 2026-12-14, through the coordinator.
9. Non-blocking, from the advice: what happens when the edit of the body fails after the push. Recommended answer: the push stays, the command exits with 5 and says that the section is out of date, and the next push tries again. Written as an assumption under `## Decisions`. The user picked the recommended answer, « Oui, code 5 et réessai (recommandé) », on 2026-12-14, through the coordinator.
7. Non-blocking: what the check of the new tests does without `testCommands`. Recommended answer: it does not run, says so, and the push goes on, as the full suite does. Written as an assumption under `## Decisions`.
10. The negative criterion of the ticket: the user said « Ils me conviennent » on 2026-12-14, through the coordinator.
11. Blocking question 3, raised while writing the plan. Tested answer on 2026-12-14, given under the question, asked at the approval gate.
8. Not asked, from the negative criterion of the ticket: a branch that adds or changes no test file, with no line for a ticket with no new behaviour, is refused.


### Architecture options

No real choice remained after the question round, so no blueprint was written.
