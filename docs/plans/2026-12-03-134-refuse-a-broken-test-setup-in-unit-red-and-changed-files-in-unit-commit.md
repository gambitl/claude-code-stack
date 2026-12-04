# Plan: #134 — R3-11: Refuse a broken test setup in unit red, and changed files in unit commit

Format: cstack-plan/1
Written by: cstack 0.3.2
Date: 2026-12-03
Ticket: https://github.com/gambitl/claude-code-stack/issues/134
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/refocus-and-quality-guards.md`), ADRs in `docs/decisions/`
Branch: gambitl/unit-files-check
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-04T07:37:29+01:00
Ready for review at: 2026-12-04T08:03:46+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Make `cstack unit red` refuse a named test case whose setup broke, and make `cstack unit commit` refuse a unit whose files changed after its passing run.

- **What the title means**: A unit of the plan names its new test cases. `cstack unit red` runs them before the code exists, and each one must fail first. A test report gives the result of each case. pytest writes the result `error`, not `failed`, when the setup of a test breaks, for example a fixture. Then the test never reached its own check. "Changed files" are files of the unit that someone edited after `cstack unit green` saw them pass.
- **Why we are doing it**: Since #100, `cstack unit red` counts `error` as a failure. So a case whose fixture is broken "fails first" for the wrong reason, and the guard passes although the test proved nothing. Runs 5 and 6 of milestone R4 use a Python repository with pytest, so this case will happen there. There is a second gap after the passing run. Today `cstack unit commit` does not look at the files of the unit at all. So a test or a piece of code that someone edits after its passing run is committed, and nothing shows it.
- **For the user**: A new test case counts as failing first only when its own check failed. The files that a unit commits are the exact files that passed.

**Goal.** This ticket makes the red run accept only the result `failed` for a named case. It makes the commit refuse a unit whose files are not the ones that the green run tested.

### Where things are today (read first)

* **The check of the named cases**: `cstack/src/unit-test-command.ts` → `checkNamedCases()`. For the red run, `want === "fail"` accepts `failed` and `error` (the line `c.outcome === "failed" || c.outcome === "error"`).
* **The outcomes**: `cstack/src/junit-report.ts` → `CaseOutcome` is `passed`, `failed`, `error` or `skipped`. A JUnit `<error>` element gives `error`.
* **The red command**: `cstack/src/commands/unit-red.ts` calls `checkNamedCases(unit.test!.cases, report.cases, "fail")`.
* **The test file check of the green run**: `cstack/src/commands/unit-green.ts` compares the `testFileSha256` that the red run saved with the test file before the run. When they differ, it prints "Warning: the test file … changed since the failing run" and saves the passing run anyway. This ticket keeps that warning, as the CTO review below explains.
* **The hashes of the green run**: #101, on the branch `gambitl/unit-break`, makes `cstack unit green` save a hash of each file of the unit in `green.json`, in the field `unitFiles`. The function is `unitFileHashes()` in `cstack/src/unit-test-runs.ts`.
* **The commit check**: `cstack/src/commands/unit-commit.ts` → `checkUnit()` requires a passing run that is newer than the failing run. It does not compare the files of the unit with the passing run.
* **The tests**: `cstack/test/unit-red-green.test.ts` and `cstack/test/unit-commit.test.ts`.
* **What #100 left open**: the open questions of pull request #133, and the comment from #99 on #100 about pytest fixtures.

### Scope

1. In the red run, a named case with the result `error` is refused. The message names the case, says that its setup broke before its own check ran, and asks the implementer to fix the setup so that the check itself fails.
2. The green run does not change: a named case must still pass, and a test file that changed since the red run still gives a warning.
3. A case that the plan does not name keeps today's behaviour.
4. In `cstack unit commit`, refuse a unit with a `Test` line when a file of its `Files` line differs from the hash that its passing run saved in `unitFiles`. The message names each file and says to run `cstack unit green` again. A passing run without `unitFiles`, saved by an older version, is refused with the same advice.
5. The paragraphs of `cstack unit red` and `cstack unit commit` in `README.md`, and their exit codes in `cstack/src/manifest.ts`, say all of this.

### Acceptance (TDD)

* `cstack/test/unit-red-green.test.ts`: write first a case where a named case has the result `error` in the report. See `cstack unit red` accept it today, then refuse it with the new message.
* The same file: a named case with the result `failed` is still accepted.
* `cstack/test/unit-commit.test.ts`: a unit whose test file changed after its passing run is refused, and the message names the file. The same for a code file of the unit. A unit whose files match its passing run is committed. A passing run without `unitFiles` is refused.
* Negative: break each new refusal on purpose, and see its first test fail.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: #100, #101 · Feeds: #104, #141

---

### CTO review — the committed files are the files that passed (2026-12-03)

1. A test that changed after its failing run keeps today's warning in the green run. The user chose a warning over a refusal on 2026-11-19, in the plans of #17 and #63. A refusal would block an honest fix of a test, because `cstack unit red` cannot run again once the code of the unit exists. The user confirmed that choice for this ticket on 2026-12-03. Epic #137, "Protect the verification loop", replaces the warning. There, cstack checks a changed test itself, by running it once without the code of the unit.
2. The commit check compares hashes, never modification times, so `git checkout`, `cp` or `git stash pop` cannot hide a change. The time check that the green run already makes stays as it is.
3. Only the files of the unit are checked here. Epic #137 also checks the existing tests that a unit or a review fix changes.

### Decisions already taken upstream

This is the decisions block of epic #84, "Refocus and quality guards" (https://github.com/gambitl/claude-code-stack/issues/84). Its specification is `docs/projects/refocus-and-quality-guards.md`.

**Decisions taken during the design.** An architecture decision record (ADR) explains one technical choice and its reasons. These ADRs are still to create, in `docs/decisions/`.

- ADR-RQG-A, how helpers and units run inside a ticket, is to create. The design chose sub-agents that the ticket's session starts one after the other. It replaces ADR-SIC-A. The ticket of US-3 writes it.
- ADR-RQG-B, version 2 of the plan format, is to create. The design chose a fixed "Facts" list that `cstack` checks, and named test cases in each unit. The ticket of US-8 writes it.
- ADR-RQG-C, how the audit knows the expected steps, is to create. The design chose a block of mandatory steps at the top of each phase guide. The ticket of US-1 writes it.

**Rules for every ticket of this epic.** Orchestration stays with Orca, so no ticket adds a `cstack` command that starts an agent, waits for it or sends it a message. Inside a ticket, the helpers are Claude Code sub-agents. The only exception is a review agent other than Claude, which runs as an Orca worker. Every `cstack` command works without Orca. `cstack` never stores a credential. This repository is public, so no text names an employer or a client, quotes a ticket key from work, or gives a count from work retrospectives. The token and time results of the comparison are the only figures from work that are published.

**Acceptance criteria of US-6 that this ticket carries further.** The specification lists them in section 4, under "US-6: Each new test case fails first". #100 built them. This ticket makes AC3 stricter for the red run, because a named case whose setup broke never reached its own check.

- AC3: `cstack unit red` requires each named case to fail. `cstack unit green` requires each named case to pass.
- AC (negative): A unit whose named case passes before the code exists is refused, even when another case of the same file fails. This is the second cause in ADR-SIC-G.

The ADRs that this block names:

- [ADR-RQG-A: How helpers and units run inside a ticket](../decisions/ADR-RQG-A-helpers-and-units-inside-a-ticket.md). #93 wrote it, so it is no longer "to create".
- [ADR-RQG-B: Version 2 of the plan format](../decisions/ADR-RQG-B-plan-format-version-2.md). #98 wrote it, so it is no longer "to create".
- [ADR-RQG-C: How the audit knows the expected steps](../decisions/ADR-RQG-C-expected-steps-of-a-run.md). #86 wrote it, so it is no longer "to create".
- [ADR-SIC-A: How the helpers run](../decisions/ADR-SIC-A-helpers.md), which ADR-RQG-A replaces.
- [ADR-SIC-G: Continue or stop](../decisions/ADR-SIC-G-continue-or-stop.md), which decided this epic and its three guards.

## Dependencies

clear. #100 and #101 are closed as completed, and their code is on `main`. The merge of #101 is commit f3dc26f, which this branch contains.

## Code mapping

**The red run and its check of the named cases.** `unitRed()` in `cstack/src/commands/unit-red.ts` (lines 8 to 101) prepares the unit with `prepareUnitTest("red", …)`, refuses a changed code file of the unit (lines 20 to 28), runs the test and reads the per-case report. When the report has cases, it calls `checkNamedCases(unit.test!.cases, report.cases, "fail")` (line 53). When that returns problems, it prints one block on standard error and returns 1 with nothing saved (lines 54 to 62). The block is a heading line, `These cases that unit <n> names do not fail before the code exists:`, then one line per problem built from `caseName(p.name)` and `caseProblemText("red")[p.kind]`, then one advice line that ends with `Nothing is saved.` (lines 57 to 59). The check of the whole test file comes after it: a run that exits with 0 is refused (lines 64 to 69). The failing run is saved last (lines 70 to 79).

**`checkNamedCases()`.** It lives in `cstack/src/unit-test-command.ts` (lines 153 to 163). It is a pure function. For each named case, in plan order, it takes every report case with exactly that name. With want `"fail"`, a match is good when its outcome is `failed` or `error` (line 157). It reports `missing` when no case matches, `wrong` when a match that is not skipped is not good, and `skipped` otherwise when a match was skipped. `CaseProblem.kind` is `"wrong" | "missing" | "skipped"` (lines 142 to 146). The texts of these kinds come from `caseProblemText()` in `cstack/src/unit-test-runs.ts` (lines 155 to 161), whose return type is `Record<"wrong" | "missing" | "skipped", string>`. It has three callers. `cstack/src/commands/unit-red.ts` line 53 checks the new report with `"fail"`. `cstack/src/commands/unit-green.ts` line 73 checks the cases of the saved failing run with `"fail"`, and uses only the names of the problems. `cstack/src/commands/unit-green.ts` line 122 checks the new report with `"pass"`, and prints `text[p.kind]` (line 132). So a new value of `CaseProblem.kind` would not compile in `unit-green.ts` without a change to `caseProblemText()` in `cstack/src/unit-test-runs.ts`. Neither file is in the list of files of this ticket.

**The outcomes of a report.** `CaseOutcome` is `"passed" | "failed" | "error" | "skipped"` (`cstack/src/junit-report.ts`, line 7). A `<testcase>` with an `<error>` element gives `error`, even when it also has a `<failure>` element, because `error` wins (line 101). pytest writes a broken fixture as `<error message="failed on setup with …">`. When a test fails in its body and its teardown then breaks, pytest writes a second `<testcase>` with the same name and an `<error>`. So that named case has two matches, `failed` and `error`.

**The commit and its checks.** `checkUnit()` in `cstack/src/commands/unit-commit.ts` (lines 59 to 147) collects every problem before anything is staged. The order today is: a blocked unit (line 72), the saved runs of a unit with a `Test` line (lines 74 to 81), the negative criteria without an accepted break (lines 83 to 89), the marker of an unfinished break (lines 90 to 92), an earlier commit of the unit and its subject (lines 94 to 107), the units it depends on (lines 109 to 111), a staged file of another unit (lines 113 to 116), a file shared with another unit that has started (lines 118 to 124), a file under a symbolic link or ignored by git (lines 126 to 136), and a unit with no changed file (line 145). `commitUnit()` returns exit code 1 with every problem, one per line, after the prefix `cstack unit commit: ` (lines 152 and 235). `readSavedRun()` (`cstack/src/saved-runs.ts`, lines 31 to 33) returns a `SavedTestRun`, which has no `unitFiles` field. `cstack/src/commands/unit-break.ts` reads the passing run as `SavedUnitRun` with a cast (line 81).

**The hashes of the passing run.** `SavedUnitRun.unitFiles` is a record from each path of the `Files` line to its SHA-256, or `null` for a path that is not a regular file. Older files lack it (`cstack/src/unit-test-runs.ts`, lines 29 and 30). `unitFileHashes(root, files)` computes it (lines 42 to 44). `cstack unit green` computes it just before the test runs (`cstack/src/commands/unit-green.ts`, line 94) and saves it in `green.json` (line 148). `differingFiles(root, files, saved)` in `cstack/src/unit-break.ts` (lines 82 to 85) returns the files of the unit whose hash differs from the saved record. A path that the record does not hold counts as different. `fileList(files)` in the same file (line 34) writes each path on its own line, with two spaces before it. `cstack/src/commands/unit-commit.ts` already imports `hasMarker` and `markerFolder` from `cstack/src/unit-break.ts` (line 13). `cstack unit break` refuses a passing run without `unitFiles` with the words `The saved passing run of unit <n> holds no hash of the files of the unit, because an older cstack saved it. Run \`cstack unit green <n>\` again.` (`cstack/src/commands/unit-break.ts`, lines 90 to 94).

**How a review fix is committed.** The review guide says that the fixes are ordinary commits without the `Cstack-Unit` trailer (`cstack/guides/resolve-issue/review.md`, line 39). So the new check of `cstack unit commit` only meets the commits of the implementers. The implementer prompt runs `cstack unit green` again after its refactor, and then `cstack unit commit` (`cstack/skills/resolve-issue/agents/implementer.md`, lines 37 and 39).

**The exit codes and the README.** The manifest entry of `cstack unit red` describes exit code 1 as "The test passes, a case that the unit names does not fail, the unit has no test, its test file cannot be used, or a file of the unit that is not a test changed before the run." (`cstack/src/manifest.ts`, line 158). The entry of `cstack unit commit` uses the shared text `REFUSED` for exit code 1 (lines 36 and 202). `README.md` line 73 describes `cstack unit red`, and says "A named case counts as failing when its outcome is failed or error." `README.md` line 76 describes `cstack unit commit`, and its last two sentences name the refusals of #101.

**Tests.** `cstack/test/unit-red-green.test.ts` fakes a per-case report in the block "cstack unit red with a per-case report" (lines 630 to 733). Its `reportRepo(names, cases, exit)` writes a plan whose unit names the cases, a report built by `reportXml()`, and a fake test file that copies that report to `"$1"`. Two of its cases rely on the old rule. "accepts a unit when both named cases fail, and saves each case of the report in red.json" (line 669) names a case with the outcome `error`. "counts a named case with the outcome error as a failure" (line 700) expects exit code 0 for an `error`. `cstack/test/unit-commit.test.ts` (508 lines) builds plans with `planText()` and `setup()` (lines 34 to 65). Its `saveRun()` (lines 69 to 74) writes `red.json` or `green.json` by hand, without `unitFiles`. Six calls save a passing run (lines 97, 121, 132, 143, 350 and 352), and some of them expect a commit. `cstack/test/unit-break.test.ts` writes `unitFiles` with `unitFileHashes(dir, FILES)` (lines 76 and 218). The end-to-end test `cstack/test/e2e/resolve-issue.test.ts` runs the real `cstack unit red`, `cstack unit green` and `cstack unit commit` for units 1 and 2 (lines 177 to 191), with no change between the passing run and the commit. That folder belongs to #103 in this wave.

**Governing decisions.** The CTO review block of the ticket keeps the warning of the green run for a changed test file, compares hashes and never modification times, and checks only the files of the unit. The `WHY:` comments of `cstack/src/commands/unit-commit.ts` explain the lock in the worktree git folder (lines 18 to 22), the paths that go to `git add` (lines 161 to 163) and `--only` (lines 183 and 184). The `WHY:` comment of `cstack/src/commands/unit-green.ts` (lines 38 and 39) says that its time check is a safety net and not a proof. The open question of pull request #133 and the comment of the run of #99 on #100 are the source of item 1 of the scope.

**Risks.**
- `cstack/src/commands/unit-commit.ts` changed nine times, and two fixes were about the paths that git stages (`git log`). The new refusal must only add a problem to the list of `checkUnit()`, and change nothing in the staging.
- The commit refusal would give harmful advice when a break did not finish. With the patch still on disk, `cstack unit green` would fail on the negative test and delete the passing run. Then the implementer cannot run `cstack unit red` again, because the code of the unit exists.
- Every existing case of `cstack/test/unit-commit.test.ts` that commits a unit with a `Test` line saves a passing run without `unitFiles`. Each of them would be refused after this ticket, so its helper must write `unitFiles`.
- A change of `checkNamedCases()` would also change the comparison of `cstack unit green` with the saved failing run (`cstack/src/commands/unit-green.ts`, line 73). The ticket says that the green run does not change, and #143 changes that file next.
- `cstack/src/unit-break.ts` is the source of `differingFiles()` and `fileList()`, and #141 moves its patch mechanism into a shared module. An import from it may need a new path after #141.
- This repository's `.cstack/settings.json` declares no per-case report, so `cstack unit red` checks the whole test file in this run. Each implementer checks by hand that each new case fails first.

## Decisions

- The implementer prompt `cstack/skills/resolve-issue/agents/implementer.md` does not get a line about the new refusal of `cstack unit commit` in this wave. #103 does not add it either. After #134 and #103 merge, the coordinator proposes a small follow-up ticket that adds it. (2026-12-04, from the coordinator)
- `checkNamedCases()` in `cstack/src/unit-test-command.ts` (lines 153 to 163) does not change, and neither do `CaseProblem` (lines 142 to 146), `caseProblemText()` in `cstack/src/unit-test-runs.ts` (line 155) or `cstack/src/commands/unit-green.ts`. A new kind in `CaseProblem` would not compile in `cstack/src/commands/unit-green.ts` (line 132) without a change to two files that this ticket does not own. So the comparison of `cstack unit green` with the saved failing run (`cstack/src/commands/unit-green.ts`, line 73) keeps counting `error` as seen failing. Only a failing run saved by an unreleased build can hold a named case with `error`, because no release tag contains #100. (2026-12-03, the user's answer)
- Unit 1 adds a pure exported function `setupErrorCases(named: string[], cases: TestCase[]): string[]` to `cstack/src/unit-test-command.ts`, next to `checkNamedCases()`. It returns, in plan order and each once, the named cases that `checkNamedCases(named, cases, "fail")` does not report and that have at least one report case with exactly their name and the outcome `error`. It reads no file and runs no command. Only `cstack/src/commands/unit-red.ts` calls it. (2026-12-03, the user's answer)
- In `cstack unit red`, unit 1 refuses a named case as soon as any report case with its name has the outcome `error`, even when another report case with the same name has `failed`. pytest writes that pair when the body of a test fails and its teardown then breaks, and it writes one `<testcase>` with `<error>` when the body passes and the teardown breaks (`src/_pytest/junitxml.py` of pytest, `pytest_runtest_logreport()`). (2026-12-03, the user's answer)
- A named case that `checkNamedCases()` already reports, because a report case with its name passed, is missing, or was skipped, keeps that line only. It never gets the line of the error too. (2026-12-03, the user's answer)
- A case that the plan does not name keeps today's behaviour in `cstack unit red`: its outcome `error` is never refused and never printed. (2026-12-03, from the ticket, item 3 of its scope)
- When `cstack unit red` refuses named cases, unit 1 prints one block on standard error and returns 1, with nothing saved. The block is, in this order: the heading line of today, `cstack unit red: These cases that unit <n> names do not fail before the code exists:`; the lines of the problems of `checkNamedCases()`, as today; one line per name of `setupErrorCases()`; when that list is not empty, the fix line given below; and the advice line of today, which ends with `Nothing is saved.`. The lines of today keep their exact words. (2026-12-03, the user's answer)
- The line of a named case that ended with an error is, exactly: two spaces, `caseName(<name>)`, then ` ended with an error, so its setup broke before its own check ran.` For example: `  "case one" ended with an error, so its setup broke before its own check ran.` (2026-12-03, from the ticket and the user's answer)
- The fix line, printed once after the lines of the cases, is exactly: `Fix the setup of each case that ended with an error, such as a fixture or a hook, so that the check of the case itself fails. When the setup calls the code of the unit, move that call into the test itself.` (2026-12-03, from the ticket and the user's answer)
- Unit 1 changes the text of exit code 1 of `cstack unit red` in `cstack/src/manifest.ts` (line 158) to exactly: `The test passes, a case that the unit names does not fail or ends with an error, the unit has no test, its test file cannot be used, or a file of the unit that is not a test changed before the run.` No new exit code is added. (2026-12-03, the user's answer)
- Unit 2 adds the check of the files to `checkUnit()` in `cstack/src/commands/unit-commit.ts`, inside the block `if (unit.test)` (lines 74 to 81), after the two problems of today about the saved runs. The order of every check of today stays the same, because the new check only adds a problem in the middle of that list. Nothing changes in the staging or in `commitUnit()`. (2026-12-03, the user's answer and the brief of the run)
- The check of the files runs only when the passing run exists and is newer than the failing run, or when no failing run is saved. When the passing run is missing or is not newer than the failing run, only the problems of today are printed. (2026-12-03, the user's answer)
- The check of the files does not run while the break marker of the unit exists (`hasMarker(runDir, n)`, `cstack/src/unit-break.ts`). Then only the problem of today about the marker speaks, because `cstack unit break` names the files to put back. Unit 2 writes this comment above that condition, exactly: `// WHY: while a break marker exists, the patch may still be on disk. Advice to run \`cstack unit green\` would then fail the negative test and delete the passing run, so only the marker problem speaks.` (2026-12-03, the user's answer)
- The check of the files reads the passing run with `readSavedRun(runDir, n, "green")` and a cast to `SavedUnitRun`, as `cstack/src/commands/unit-break.ts` does (line 81). It imports `differingFiles()` and `fileList()` from `cstack/src/unit-break.ts` (lines 82 and 34) and compares hashes only, never modification times. `cstack/src/unit-break.ts` itself does not change. A path of the `Files` line that `unitFiles` does not hold counts as changed, because `differingFiles()` compares it with `undefined`. (2026-12-03, the user's answer and the CTO review block of the ticket)
- The advice sentence of the two new commit problems depends on the unit. When the unit names no negative criterion, it is exactly: ``Run `cstack unit green <n>` again.`` When the unit names at least one negative criterion, it is exactly: ``Run `cstack unit green <n>` again, and then `cstack unit break <n>` again for each negative criterion of the unit.`` (2026-12-03, the user's answer)
- When the passing run has no `unitFiles`, the problem of `cstack unit commit` is exactly: ``The saved passing run of unit <n> holds no hash of the files of the unit, because an older cstack saved it. `` followed by the advice sentence. Its first sentence has the same words as the refusal of `cstack unit break` (`cstack/src/commands/unit-break.ts`, line 92). (2026-12-03, from the ticket and the user's answer)
- When files of the unit differ from `unitFiles`, the problem of `cstack unit commit` is exactly: `These files of unit <n> differ from its saved passing run:`, a line break, the files in the order of the `Files` line as `fileList()` writes them (two spaces, the path, a line break), then ``The commit must hold the files that `cstack unit green <n>` saw pass. `` followed by the advice sentence. A file that has not changed is not listed. (2026-12-03, from the ticket and the user's answer)
- The two new problems of `cstack unit commit` exit with 1 like every other problem of `checkUnit()`. Unit 2 changes the text of exit code 1 of `cstack unit commit` in `cstack/src/manifest.ts` (line 202) to `` `${REFUSED} For example, a file of the unit differs from its saved passing run.` ``. (2026-12-03, the user's answer)
- The test helper `saveRun()` of `cstack/test/unit-commit.test.ts` (lines 69 to 74) writes `unitFiles` in a passing run with `unitFileHashes()` of the files of the unit at the moment it saves, so that every case of today keeps its meaning. A case of today that writes a file of the unit after it saves the passing run moves that write before the save. (2026-12-03, an assumption not asked)
- Unit 3 changes only the paragraphs of `cstack unit red` and `cstack unit commit` in `README.md` (lines 73 and 76). The paragraph of `cstack unit red` says that a named case counts as failing only when the report says `failed`. It says that `error` is refused because the setup of the case, such as a pytest fixture, broke before its own check ran. It says that runners such as JUnit for Java write `error` for any exception that is not an assertion, so with them a named case must fail on an assertion. The paragraph of `cstack unit commit` says that it refuses a unit whose files differ from the hashes of its saved passing run, or whose passing run holds no hash. It says that the message names each file and asks for `cstack unit green <n>` again, that it compares content and never modification times, and that it leaves this check to the marker refusal while a break did not finish. (2026-12-03, from the ticket and the user's answer)
- On vitest, a broken `beforeEach` writes `<failure>`, not `<error>`, so the new refusal of the red run only changes runs whose report writes `<error>`, such as pytest. That is a known limit of this ticket, not a part of its scope. (2026-12-03, a tested answer: vitest 5.1.0 from `cstack/node_modules` with `--reporter=junit`)
- A git hook that rewrites files during `git commit` runs after the check of the files, so it can still commit bytes that no test saw pass. This ticket does not try to catch it. (2026-12-03, the user's answer)
- The scope of #134 changed on 2026-12-03. Trust the current body of the ticket over older notes. `cstack unit green` keeps its warning when the test file changed since the red run (`cstack/src/commands/unit-green.ts`, line 155). Ticket #143 of the new epic #137 replaces that warning later, with two extra runs. So do not change what `cstack unit green` does with the test file. (2026-12-03, from the brief of the run)
- This ticket builds on #101, which is merged. `unitFileHashes()` in `cstack/src/unit-test-runs.ts` (line 42) computes the hashes. `cstack unit green` saves them in `green.json`, in the field `unitFiles` (`cstack/src/commands/unit-green.ts`, lines 94 and 148). Reuse that function. (2026-12-03, from the brief of the run)
- `cstack unit commit` already refuses a unit while a break marker exists, and a unit with a negative criterion and no accepted break (`cstack/src/commands/unit-commit.ts`, lines 84 to 92). Keep those refusals, and keep their order of checks unless this plan says why. (2026-12-03, from the brief of the run)
- #141 moves the patch mechanism of `cstack/src/unit-break.ts` into a shared module, and #143 changes `cstack unit green`. Do not change `cstack/src/unit-break.ts`. Keep `checkNamedCases()` (`cstack/src/unit-test-command.ts`, line 153) a pure function, as #100 built it. (2026-12-03, from the brief of the run)
- pytest is the reason for item 1 of the scope. Runs 5 and 6 use a Python repository, and pytest gives the result `error`, not `failed`, when a fixture breaks. The tests of this ticket use written JUnit reports, and they never start a real pytest. (2026-12-03, from the brief of the run)
- Two tickets of epic #84 start now, each in its own worktree and with its own pull request. They are the last tickets of milestone R3 before the release of #104. #134 works in `cstack/src/unit-test-command.ts`, `cstack/src/commands/unit-red.ts`, `cstack/src/commands/unit-commit.ts`, their tests, the paragraphs of `cstack unit red` and `cstack unit commit` in `README.md`, and their exit codes in `cstack/src/manifest.ts`. #103 works in `cstack/guides/resolve-issue/`, in `cstack/skills/resolve-issue/`, in `cstack/src/audit/` and `cstack/src/guide-steps.ts`, in `cstack/test/e2e/`, in the tests of the guides and the prompts, and in ADR-RQG-C. (2026-12-03, from the brief of the run)
- Change only the files of this ticket. In `cstack/src/manifest.ts` and `README.md`, change only the entries and the paragraphs of this ticket. When this ticket needs a file of #103, the main conversation asks the coordinator before anyone changes it. (2026-12-03, from the brief of the run)
- Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. #104 makes the release after this wave. (2026-12-03, from the brief of the run)
- Do not change the plan format. #98 defined version 2 in ADR-RQG-B. When this ticket needs a new line or a new section in the plan, put it to the user as a blocking question, and ask the coordinator before you plan it. (2026-12-03, from the brief of the run)
- This plan file stays in format `cstack-plan/1`, because the installed `cstack` 0.3.2 writes and reads it. Any plan fixture that this branch adds is in version 2. (2026-12-03, from the brief of the run)
- Read every comment on the ticket before planning. On 2026-12-03, #134 has no comment. (2026-12-03, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` reads every guide, skill and agent prompt. It refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Text that describes an Orca worker without telling Claude to start one passes. Never add a step that makes a ticket start an Orca worker: the coordinator starts the tickets, and each ticket runs its own helpers as sub-agents. (2026-12-03, from the brief of the run, confirmed by the user on 2026-12-03)
- `cstack/guides/resolve-issue/ticket.md` and `cstack/skills/resolve-issue/SKILL.md` have almost no margin left, because `cstack/test/skill-size.test.ts` counts them together. If you add a sentence to either file, remove words elsewhere in the same file or in the other one. (2026-12-03, from the brief of the run)
- Start every helper with `CSTACK_ORCA_WORKERS=off` in front of the command, for example `CSTACK_ORCA_WORKERS=off cstack helper start executor --plan <plan file>`. The README of the installed 0.3.2 describes this switch. With it, `cstack helper start` never asks Orca. It exits with 6 and names the sub-agent to start, with its inputs, as step 3 of the build guide says. (2026-12-03, from the brief of the run)
- Never add `--child-worktree`. Run the units one at a time, in the order that `cstack unit order` prints: start one implementer, wait for it with `cstack helper wait`, then start the next one. (2026-12-03, from the brief of the run)
- Never pipe `cstack helper start` or `cstack helper wait` into another command, such as `grep`. Read their whole output instead. (2026-12-03, from the brief of the run)
- The executor starts the implementers, so it follows the same three rules above about `CSTACK_ORCA_WORKERS=off`, `--child-worktree` and pipes. The main conversation puts those three rules, word for word, in the prompt of the executor. (2026-12-03, from the brief of the run)
- Nobody runs `orca orchestration`, `orca worktree create` or `orca worktree rm` during this run, except the main conversation, which uses `orca orchestration` only to ask the coordinator about coordination and to send the final `worker_done`. (2026-12-03, from the brief of the run)
- Each new test case fails first. After `cstack unit red` saves a failing run, the implementer reads its output and checks that every new test case of the unit is among the failures. When a new test case already passes before the code exists, the implementer changes the test so that it fails first, for example by checking the exact message or exit code. Then it runs `cstack unit red` again. A test file that fails as a whole is not enough. (2026-11-24, from the coordinator of the wave)
- A negative test proves its rule by breaking it. For each refusal that the unit adds, the implementer breaks that rule in the code on purpose, for example by commenting out the check. A refusal is any new error message or exit code, not only a check of user input. The implementer breaks one refusal at a time, runs the test with a time limit, and sees it fail. Then it restores the code exactly, and `git diff` shows nothing left from the break. It writes in its report which rule it broke and which test failed. When no test fails, it adds a test that does, and breaks the rule again. It never commits the break, and it never uses `git stash`. (2026-11-24, from the coordinator of the wave)
- A fact in the plan names its source. A line of `## Decisions` that states a fact about the code names the file and the line that show it. A change to something that the ticket fixes, such as a function signature or a message, is a blocking question for the user, never an assumption accepted by default. (2026-11-24, from the coordinator of the wave)
- The main conversation puts the text of the three guards above, word for word, in the prompt of the executor. In the same prompt, it tells the executor to paste those three guards, word for word, into the prompt of every implementer that it starts. They come after the inputs that `cstack helper start` prints. They add to those inputs and do not replace them. (2026-12-03, from the brief of the run)
- The executor writes in "Executor notes", for each unit, which refusals the implementer broke and which test failed for each. A unit with no refusal says so in one line. (2026-12-03, from the brief of the run)
- The executor stops before the review phase and returns a needs-decision report when an implementer did not break a refusal of its unit. The user decides in the chat. (2026-12-03, from the brief of the run)
- A line of `## Decisions` that says what a function must not do needs a test case of its own. Otherwise nothing fails when a later unit breaks it. (2026-12-03, from the retrospective of #86, `docs/retros/2026-11-23-86.md`)
- When the `Test` line of a unit lists several refusals, each refusal needs its own test case. The implementer checks this before it runs `cstack unit red`. (2026-12-03, from the retrospective of #86)
- Never use `git commit -a` for a fix. Commit the code and the documentation separately, because `cstack plan status` refuses a commit that mixes them under one `Cstack-Unit` trailer. (2026-12-03, from the retrospective of #86)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-03, from the retrospective of #86)
- An implementer saves the failing run with `cstack unit red` before it writes any source file of the unit. (2026-12-03, from the retrospective of #89, `docs/retros/2026-11-23-89.md`)
- `cstack helper wait` takes no `--plan`. Run it only after the sub-agent has returned. The executor waits for the notification that the sub-agent finished, and only then runs `cstack helper wait`. (2026-12-03, from the retrospectives of #89, #95, #96 and #102)
- A rule that depends on the order of the calls in a run must be checked against the real order of one run in the same mode, before the approval gate. (2026-12-03, from the retrospective of #89)
- A decision about a placeholder, such as `<n>`, needs a test case for each place where the placeholder can stand. (2026-12-03, from the retrospective of #89)
- Before `cstack publish`, run `cstack plan status`, and check that every unit is done or has a `- Blocked:` line. #114 added this check to `cstack publish` on `main`, but the installed 0.3.2 does not have it. (2026-12-03, from the retrospective of #89)
- Run each deliberate break of the code with a time limit, for example `perl -e 'alarm 300; exec @ARGV' npx vitest run <test file>`, because a break can make a test loop forever. If a vitest process of this worktree still runs after that, stop it. Never stop a process of another worktree. (2026-12-03, from the runs of #91, #99 and #114)
- When the plan asks a test to check a message, the plan gives the exact words of that message. Otherwise the implementer chooses its own words. (2026-12-03, from the runs of #91, #99 and #114)
- A question for the user reaches a ticket only after the user saw it, word for word, in the chat. (2026-12-03, from the runs of #91, #99 and #114)
- If a result of a sub-agent reaches the main conversation instead of the executor that started it, the main conversation sends it to the executor in a message. (2026-12-03, from the runs of #91, #99 and #114)
- Several runs share this machine. If the full `npm test` fails on a 5-second timeout, run the failing test file alone before you conclude that the code is wrong. (2026-12-03, from the runs of #91, #99 and #114)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-03, from the runs of #91, #99 and #114)
- A line of `## Decisions` that says how a function behaves needs a test case of its own too, not only a line that says what it must not do. (2026-12-03, from the runs of #98 and #118)
- When a unit has several refusals, the implementer breaks each refusal on its own, one at a time, and sees its own test fail. (2026-12-03, from the runs of #98 and #118)
- A fix commit after a review keeps the scope of the commit messages, such as `fix(cli):` or `fix(skill):`. (2026-12-03, from the runs of #98 and #118)
- Before an implementer commits, it reads every line of `## Decisions` that names one of its files, and it checks that the code follows each one. (2026-12-03, from the runs of #95, #96 and #102)
- When `## Decisions` fixes the text of a comment for another ticket, the document phase posts that text word for word. (2026-12-03, from the runs of #95, #96 and #102)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-03, from the runs of #95, #96 and #102)
- `## Decisions` gives the exact text of every new message, so that each refusal test can check its own words. (2026-12-03, from the runs of #101 and #108)
- A unit that adds a refusal writes its exact text at once, never a placeholder that a later unit replaces. (2026-12-03, from the runs of #101 and #108)
- When a line of `## Decisions` describes a behaviour that a later unit builds, the line names that unit. Otherwise an earlier unit may build it, and the later unit can never fail first. (2026-12-03, from the runs of #101 and #108)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-03, from the runs of #101 and #108)
- The lines of a unit in the plan have a fixed order. A `- Blocked:` line comes after the `Depends on` line, or `cstack helper start` exits with 3. (2026-12-03, from the runs of #101 and #108)
- Only one agent changes a file at a time, and no agent writes a temporary copy of a file inside the worktree. (2026-12-03, from the runs of #101 and #108)
- Every stop of the skill goes to the user in the chat. These stops are a blocked ticket, the question round, the approval gate and the questions after the build. Nobody answers them on the user's behalf, and they never go to the coordinator. A French "oui", "ok" or "go" counts as approval at the gate. (2026-12-03, from the brief of the run)
- The conversation with the user is in French. Everything written in the repository and on GitHub is in English. (2026-12-03, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-03, from the brief of the run)
- A helper that may read session files, such as the CTO advisor or a reviewer, gets this line in its prompt: it may read only the session files of this run. Never read the private work data of the comparison runs or their session files. (2026-12-03, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-03, from the brief of the run)
- Never run `cstack wave` or `cstack wave --watch` for real. Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-03, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install`, and never change the installed skills. To try the code, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. The changes of this branch do not change the guides that this run reads, because they come from the installed 0.3.2. (2026-12-03, from the brief of the run)
- Never change `.cstack/settings.json` in this branch, because the independent review refuses a branch that changes it. (2026-12-03, from the brief of the run)
- When the skill or the installed `cstack` 0.3.2 does something wrong during this run, do not patch it in place. Work around it, tell the user, and write it in the retrospective with the tag `[skill]`. (2026-12-03, from the brief of the run)
- This repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives or a path from this machine. This covers files, commits, the pull request, ticket comments, this plan file and the retrospective. A test fails on a home folder path in `docs/plans/` or `docs/retros/`. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-03, from the conventions file and the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. It never prints a name, and nobody prints the private list. (2026-12-03, from the brief of the run)
- Before the pull request opens, the update-branch phase rebases this branch on `main`, as the settings say. After the pull request is open, wait until the coordinator asks for an update. Then merge `origin/main` into this branch with a merge commit, keep every change of both sides, and push with a plain `git push`, without force. (2026-12-03, from the brief of the run)
- Before you commit a rebase or a merge, search every file that had a conflict for a leftover conflict marker. Keep the author dates of the commits, so never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-03, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Skill files go under `cstack/skills/` and `cstack/guides/`. Never push a tag that starts with `v`. (2026-12-03, from the brief of the run)
- If the `cstack` check on GitHub is cancelled with "The job was not acquired by Runner", it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-03, from the brief of the run)

## Architecture

The approach is locked by the question round, and the change is small: a second pure function for the red run, and one more problem in `checkUnit()` of the commit.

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

### Unit 1: Refuse a named case whose setup broke in cstack unit red
- Files: `cstack/src/unit-test-command.ts`, `cstack/src/commands/unit-red.ts`, `cstack/src/manifest.ts`, `cstack/test/unit-red-green.test.ts`
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit red with a per-case report > refuses a named case that ended with an error, says that its setup broke, and accepts it once it fails
- Minimum code: Add `setupErrorCases()` to `cstack/src/unit-test-command.ts`, next to `checkNamedCases()`, as the decisions give it. In `cstack/src/commands/unit-red.ts` (lines 52 to 63), call it after `checkNamedCases()`, refuse when either list is not empty, and print the block with the exact lines that the decisions give. Change the text of exit code 1 of `cstack unit red` in `cstack/src/manifest.ts` (line 158) to the words of the decisions.
- Refactor: None.
- Commit message: `feat(cli): refuse a named case whose setup broke in cstack unit red`
- Depends on: none

All the new and changed cases sit in `describe("cstack unit red with a per-case report")` (lines 630 to 733), and use its `reportRepo()` and `reportXml()`. Write them, and run `cstack unit red 1`, before any change to a file of `cstack/src/`.

- New case "refuses a named case that ended with an error, says that its setup broke, and accepts it once it fails". The unit names "case one" and "case two". The report holds "case one" with `error`, "case two" with `failed`, and "old case" with `error`. Check exit code 1, the heading line, the line `  "case one" ended with an error, so its setup broke before its own check ran.`, the fix line, and the advice line of today, each with its exact words. Check that standard error does not hold `"case two"` or `"old case"`, and that nothing is saved. Then write a report where "case one" has `failed` and "old case" still has `error`, run `cstack unit red` again, and check exit code 0 and the saved cases. This case replaces "counts a named case with the outcome error as a failure" (line 700), which you delete.
- New case "refuses a named case when one report case with its name failed and another ended with an error". The report holds "case one" twice, first `failed`, then `error`. Check exit code 1 and the error line of "case one".
- New case "prints only the passed line for a named case that passed in one report case and ended with an error in another". The unit names "case one" and "case two". The report holds "case one" with `error` and then `passed`, and "case two" with `error`. Check the line `  "case one" passed.`, the error line of "case two", and that the error line of "case one" is absent.
- Changed case "accepts a unit when both named cases fail, and saves each case of the report in red.json" (line 669): "case two" gets the outcome `failed` instead of `error`, in the report and in the expected saved cases.

### Unit 2: Refuse a unit commit whose files changed after the passing run
- Files: `cstack/src/commands/unit-commit.ts`, `cstack/src/manifest.ts`, `cstack/test/unit-commit.test.ts`
- Test: `cstack/test/unit-commit.test.ts`: cstack unit commit > refuses a unit whose test file changed after its passing run, names the file, and commits it after a new passing run
- Minimum code: In `checkUnit()` of `cstack/src/commands/unit-commit.ts`, add the check of the files with the conditions, the comment and the exact problems that the decisions give. Import `differingFiles` and `fileList` from `../unit-break.js` and the type `SavedUnitRun` from `../unit-test-runs.js`. Change the text of exit code 1 of `cstack unit commit` in `cstack/src/manifest.ts` (line 202) to the words of the decisions.
- Refactor: None.
- Commit message: `feat(cli): refuse a unit commit whose files changed after the passing run`
- Depends on: 1

First change the helper `saveRun()` of `cstack/test/unit-commit.test.ts` (lines 69 to 74) so that a passing run holds `unitFiles`, as the decisions say. Then write the new cases, and run `cstack unit red 2`, before any change to a file of `cstack/src/`. Each new case checks the exact text of its problem.

- "refuses a unit whose test file changed after its passing run, names the file, and commits it after a new passing run". The unit has a test file and a code file. Save the runs, then change the test file. Check exit code 1, the problem with the test file listed and the code file not listed, and that nothing is committed. Save a new passing run, and check that the commit then succeeds.
- "refuses a unit whose code file changed after its passing run and names only that file". Use unit 2 of a plan with two units, so that a wrong unit number in any part of the message shows.
- "refuses a passing run without the hashes of the files, saved by an older cstack". Check the exact problem.
- "counts a file of the unit that the passing run does not hash as changed". The saved `unitFiles` lacks one path of the `Files` line. Check that the problem lists that path.
- "asks for cstack unit break again when the unit names a negative criterion". Check the longer advice sentence, with a passing run whose files changed.
- "leaves the files to the marker refusal while an earlier break did not finish". With a changed file and no marker, check the problem about the files. Then create the marker as the existing cases of the marker do, and check that the marker problem is there and the problem about the files is absent.
- "checks the files only against a passing run newer than the failing run". With a changed file and a passing run older than the failing run, check the problem of today and the absence of the problem about the files. Then save a newer passing run whose hashes do not match, and check the problem about the files.

### Unit 3: Describe the new refusals of unit red and unit commit in the README
- Files: `README.md`
- No test: prose only, in the two paragraphs of `README.md` that the decisions name.
- Minimum code: Rewrite the sentence "A named case counts as failing when its outcome is failed or error." of line 73 and the sentence after it, and add the new refusal to the end of line 76, with the content that the decisions give. Follow the documentation writing rules: one idea per sentence, sentences under about 25 words, every sentence with a subject and a verb.
- Refactor: None.
- Commit message: `docs: describe the new refusals of cstack unit red and cstack unit commit`
- Depends on: 1, 2

## Documentation duties

- The paragraphs of `cstack unit red` and `cstack unit commit` in `README.md`: applies, written by unit 3.
- The exit codes of `cstack unit red` and `cstack unit commit` in `cstack/src/manifest.ts`: applies, written by units 1 and 2.
- A comment on the ticket (#134) that says what was built and what is left: applies, written to the ticket by the document phase.
- A comment on the ticket that moves the patch mechanism into a shared module (#141): applies. It says that `cstack/src/commands/unit-commit.ts` now also imports `differingFiles()` and `fileList()` from `cstack/src/unit-break.ts`, so the move must update that import too.
- A comment on the release ticket (#104): applies. It says that `cstack unit red` now refuses a named case with the outcome `error`, and that `cstack unit commit` refuses a unit whose files changed after its passing run, including a passing run saved by an older cstack.
- An ADR: does not apply. The ticket and its CTO review block decide the rules, and no structural choice was made.
- The specification page `docs/projects/refocus-and-quality-guards.md`: does not apply. US-6 already says that a named case must fail in the red run, and this ticket makes that rule stricter without changing the story.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

none

## Review log

Impact notes (2026-12-04):
- `setupErrorCases()` is new and only `cstack/src/commands/unit-red.ts` calls it. `checkNamedCases()` is unchanged, and `cstack/src/commands/unit-green.ts` still calls it, so green keeps its behaviour.
- `checkUnit()` in `cstack/src/commands/unit-commit.ts` has no other caller. Its tests are in `cstack/test/unit-commit.test.ts`, and the helper `saveRun()` now writes `unitFiles`, so old cases keep their meaning.
- The two exit code texts in `cstack/src/manifest.ts` are read by the manifest tests. The full `npm test` passed on unit 3 (108 files, 1936 tests).
- Usual companions of the changed files are the ones already in the diff: the two test files, `cstack/src/manifest.ts` and `README.md`. No other file is needed.
- No `DECISION:` comment applies. The new `WHY:` comment above the marker condition is the text that the plan fixes.

Reviewer findings (2026-12-04):
- Correctness: no findings. Security: no findings. Conventions: no findings.
- Simplicity: one optional note. The sentence "holds no hash of the files of the unit, because an older cstack saved it" is written in `cstack/src/commands/unit-commit.ts` and in `cstack/src/commands/unit-break.ts`. A shared helper would save about two lines, but the plan forbids changing `cstack/src/unit-break.ts`, and it asks for the same words. Recorded as a follow-up, no change made.
- No fix commit was needed.

Independent review (2026-12-04): no changes, no bug, no missing criterion. The reviewer ran typecheck and the full `npm test` (1936 tests passed) and broke each new refusal once: the error refusal of `cstack unit red` failed 3 cases, the "files differ" refusal failed 6, and the "no hash" refusal failed 1. Judgment calls for the pull request:
1. The README paragraph of `cstack unit green` still says the hashes in `green.json` serve `cstack unit break`, but `cstack unit commit` reads them too. The plan limits this ticket to the paragraphs of `cstack unit red` and `cstack unit commit`, so it is left as a follow-up of one sentence.
2. The implementer prompt `cstack/skills/resolve-issue/agents/implementer.md` lists the refusals of `cstack unit commit` but not the new "files differ" refusal. Ticket #103 owns that folder, so this belongs to #103 or a follow-up.
3. `cstack unit green` still accepts an older saved failing run where a named case ended with an error. The plan records this as deliberate, because no release saved such a run.

## Briefing

### What you should know about what was built

The build does what the ticket asked. `cstack unit red` now refuses a named case that ended with an error, and its message says that the setup broke and how to fix it. `cstack unit commit` now refuses a unit whose files differ from what `cstack unit green` saw pass, or whose passing run holds no hash. I ran the two changed test files again, and all 134 cases pass. The independent review also broke each new refusal and saw its tests fail.

**What you need to do**

Decide where the three follow-ups live. Today they exist only in the comment on this ticket (#134), so nobody will pick them up. I recommend one small ticket, opened after the ticket that updates the guides and prompts (#103) merges. It would add one sentence to the README paragraph of `cstack unit green`, and one line about the new commit refusal to the implementer prompt.

**What to watch**

- No release contains the ticket that added the hashes (#101). So after the next release (#104), every passing run saved by 0.3.2 has no hash. A ticket that upgrades cstack in the middle of its build gets the "older cstack" refusal on each unit it has not committed yet. One more `cstack unit green` per unit fixes it, but it is simpler to upgrade between tickets.
- `cstack unit green` takes the hashes just before the test runs. If the test command writes a file of the unit, such as a new snapshot, the first commit is refused, and a second green run fixes it. If such a file changes on every run, the commit can never pass, and the unit will come back stuck.
- This repository declares no per-case report, so the new red refusal has only run in tests so far. Its first real use will be the pytest runs of milestone R4. Check there that a broken fixture gives the new message.

#### Details

The build matches the ticket and the plan, and I found no gap against the acceptance criteria. Unit 1 (82b8936) adds `setupErrorCases()` to `cstack/src/unit-test-command.ts`, next to an unchanged `checkNamedCases()`, and calls it only from `cstack/src/commands/unit-red.ts`. The printed block, the error line and the fix line have the exact words of `## Decisions`. Unit 2 (9e9ff89) adds the check of the files inside the `if (unit.test)` block of `checkUnit()` in `cstack/src/commands/unit-commit.ts`, after the two problems of today about the saved runs, with the fixed `WHY:` comment, the marker condition and the run-order condition. Nothing changed in the staging or in `commitUnit()`. Both manifest texts in `cstack/src/manifest.ts` and both README paragraphs follow the decisions. On 2026-12-04 I ran `cstack/test/unit-red-green.test.ts` and `cstack/test/unit-commit.test.ts` alone, and 134 of 134 cases passed. The review log records the full `npm test` (1936 tests) and the typecheck as passing, and the executor notes and the independent review record a deliberate break of each refusal.

Every question of the round before the plan is resolved as answered. The red run checks for `error` in a second pure function, so `cstack unit green` and `caseProblemText()` did not change. A named case is refused as soon as one of its report cases has `error`, and a case already reported by `checkNamedCases()` keeps its single line, which the third new case of unit 1 checks. The commit check stays silent while a break marker exists, and it runs only against a passing run newer than the failing run. Both refusals exit with 1. The three points I added were built too. The fix line tells you to move a call to the new code out of the setup. The commit advice names `cstack unit break` again when the unit has a negative criterion. The README says that only `failed` counts, and it warns about runners such as JUnit for Java. Two known limits stay as the plan recorded them. vitest writes `failure` for a broken `beforeEach`, and a git hook that rewrites files runs after the check. The question about this repository's `.cstack/settings.json` stays open and non-blocking, and it is already in "Non-blocking questions". The locked decisions of the ticket's CTO review block were followed and not reopened.

The three follow-ups are recorded only in the last comment on #134, and no issue tracks them. The first is the README paragraph of `cstack unit green`, which still says the hashes in `green.json` serve `cstack unit break` only. The second is the implementer prompt `cstack/skills/resolve-issue/agents/implementer.md`, whose step 8 and stop conditions do not mention the new refusal. The third is the git hook limit. The implementer prompt belongs to #103, which is still open in the same wave, so this ticket could not change it. The harm of waiting is small, because the refusal message itself says to run `cstack unit green <n>` again, and an implementer will most likely follow it. If nobody decides, the README sentence and the prompt line are forgotten, and the README keeps a sentence that is now incomplete. I recommend one follow-up issue after #103 merges, so that it does not touch a folder that #103 is changing.

That leads to one new question, for the coordinator of the wave, non-blocking. The work of this ticket is complete and correct whatever the answer. Word for word: "Ticket #134 adds a refusal to `cstack unit commit`: a unit whose files differ from its saved passing run, or whose passing run holds no hash, is refused with exit code 1, and the message asks to run `cstack unit green <n>` again. The implementer prompt `cstack/skills/resolve-issue/agents/implementer.md` belongs to #103. Can #103 add one line about this refusal to step 8 or to the stop conditions of that prompt? If not, a small follow-up ticket will do it after #103 merges."

The upgrade from 0.3.2 will meet the "older cstack" refusal. `git tag --contains f3dc26f`, the merge of #101, returns no tag, and the latest tag is `v0.3.2`. So no released `cstack unit green` writes `unitFiles`, and `SavedUnitRun.unitFiles` is optional (`cstack/src/unit-test-runs.ts`, line 30). After the release that #104 makes, a run that saved its passing runs with 0.3.2 and commits with the new version gets the problem "The saved passing run of unit <n> holds no hash of the files of the unit, because an older cstack saved it." for each unit not yet committed. The advice is correct and costs one green run per unit, plus one break run per negative criterion. The comment already posted on #104 mentions this case, so the release notes can carry it. Nothing needs to change in the code. By default, the runs of milestone R4 should start on the new version rather than switch in the middle.

A test command that writes a file of the unit makes the first commit fail. `cstack/src/commands/unit-green.ts` computes `unitFiles` at line 94, and the test runs at line 95. `differingFiles()` in `cstack/src/unit-break.ts` (lines 82 to 85) compares the files after the run with those hashes. A path that did not exist before the run is saved as `null`, so a snapshot file or a generated file listed on the `Files` line and created during the green run differs at commit time. A second green run sees the file already there and saves a matching hash, so the case heals itself with one more round. A file whose content changes on every run, such as a generated file with a timestamp, never heals, and the implementer will report the unit as stuck. I did not see such a file in this repository's plans. I recommend no change now: hashing before the run is what proves that the tested bytes are the committed bytes. If it happens in the pytest runs, the fix belongs in epic #137, not here.

The red refusal has not met a real report yet. This repository's `.cstack/settings.json` declares no per-case report, so its own tickets check the whole test file, and the new tests use written JUnit reports. The first real use will be the pytest runs 5 and 6 of milestone R4. The reading of pytest's JUnit writer in the round before the plan says that a broken fixture gives `<error message="failed on setup with ...">`, which `cstack/src/junit-report.ts` reads as `error` (line 101). A check in the first of those runs that a deliberately broken fixture prints the new error line and fix line would confirm the whole path.

I checked security and authorization, data model lock-in, scale and performance, operations and cost, and reversibility, and found nothing in them for this ticket. The `unitFiles` field already existed since #101, so no stored format changed, and the hashing reads only the files of one unit.

## Non-blocking questions

- Should this repository's `.cstack/settings.json` declare the JUnit per-case report for vitest, so that `cstack unit red` and `cstack unit green` check each named case on this repository's own tickets? For: the maintainer of `cstack`.
- "Ticket #134 adds a refusal to `cstack unit commit`: a unit whose files differ from its saved passing run, or whose passing run holds no hash, is refused with exit code 1, and the message asks to run `cstack unit green <n>` again. The implementer prompt `cstack/skills/resolve-issue/agents/implementer.md` belongs to #103. Can #103 add one line about this refusal to step 8 or to the stop conditions of that prompt? If not, a small follow-up ticket will do it after #103 merges." For: the coordinator of the wave. Answer of the coordinator, on 2026-12-04: not in #103. After both pull requests merge, the coordinator will propose a small follow-up ticket that adds the line to the implementer prompt.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): refuse a broken test setup in unit red and changed files in unit commit

````markdown
This pull request makes two commands stricter. `cstack unit red` now refuses a named case whose setup broke, and `cstack unit commit` now refuses a unit whose files changed after its passing run.

For the red run, a named case counts as failing only when the report says it failed. A named case with the outcome `error` is refused. The message says that its setup broke before its own check ran, and it asks you to fix the setup, such as a fixture or a hook. A case that the plan does not name behaves as before. The check is a new pure function, `setupErrorCases()`, next to `checkNamedCases()`. `cstack unit green` is unchanged.

For the commit, `cstack unit commit` compares the files of the unit with the hashes that `cstack unit green` saved. It lists each file that differs and asks you to run `cstack unit green` again. It does the same when the passing run holds no hash, which means an older cstack saved it. It compares content, never modification times. While a break marker exists, only the marker refusal speaks, because the patch may still be on disk. Both new refusals exit with 1.

The files touched are `cstack/src/unit-test-command.ts`, `cstack/src/commands/unit-red.ts`, `cstack/src/commands/unit-commit.ts`, `cstack/src/manifest.ts`, the two test files `cstack/test/unit-red-green.test.ts` and `cstack/test/unit-commit.test.ts`, and two paragraphs of `README.md`. The plan is `docs/plans/2026-12-03-134-refuse-a-broken-test-setup-in-unit-red-and-changed-files-in-unit-commit.md`.

Known limits. vitest writes `failure`, not `error`, for a broken `beforeEach`, so the new red refusal changes only reporters such as pytest. A git hook that rewrites files during `git commit` still runs after the check. `cstack unit green` still accepts an old saved failing run with an `error` case, because no release ever saved one.

Judgment calls from the independent review, which found no bug:

- The README paragraph of `cstack unit green` still says the saved hashes serve `cstack unit break`, but `cstack unit commit` reads them too. The plan limits this ticket to two paragraphs, so this is a follow-up of one sentence.
- The implementer prompt `cstack/skills/resolve-issue/agents/implementer.md` does not list the new commit refusal. That folder belongs to #103, so a small follow-up ticket adds that line after both pull requests merge.
- The sentence "holds no hash of the files of the unit, because an older cstack saved it" now appears in `unit-commit.ts` and `unit-break.ts`. A shared helper would save two lines, but the plan keeps `unit-break.ts` unchanged.

Because no release has the hashes yet, a unit whose passing run was saved by 0.3.2 gets the "older cstack" refusal after the next release. One more `cstack unit green` per unit fixes it.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- "Should this repository's `.cstack/settings.json` declare the JUnit per-case report for vitest, so that `cstack unit red` and `cstack unit green` check each named case on this repository's own tickets?" For: the maintainer of `cstack`.
- "Ticket #134 adds a refusal to `cstack unit commit`: a unit whose files differ from its saved passing run, or whose passing run holds no hash, is refused with exit code 1, and the message asks to run `cstack unit green <n>` again. The implementer prompt `cstack/skills/resolve-issue/agents/implementer.md` belongs to #103. Can #103 add one line about this refusal to step 8 or to the stop conditions of that prompt? If not, a small follow-up ticket will do it after #103 merges." For: the coordinator of the wave. Answer of the coordinator, on 2026-12-04: not in #103. After both pull requests merge, the coordinator will propose a small follow-up ticket that adds the line to the implementer prompt.

Fixes #134
````

## Documentation

- Comment on ticket #134 (what was built, what differs, three follow-ups): https://github.com/gambitl/claude-code-stack/issues/134
- Comment on ticket #141 (the import of `differingFiles()` and `fileList()` in `unit-commit.ts`): https://github.com/gambitl/claude-code-stack/issues/141
- Comment on ticket #104 (release notes: the two new refusals): https://github.com/gambitl/claude-code-stack/issues/104
- `README.md` paragraphs of `cstack unit red` and `cstack unit commit`, and the exit codes in `cstack/src/manifest.ts`: written by units 1 to 3.
- No ADR and no change to the specification page, as the documentation duties say.

## Executor notes

- Nothing stumbled on the executor side this time: every helper started with exit 6 and every wait exited 0.
- Unit 1 breaks: removing the setup-error part of the refusal condition failed two cases (refuse-then-accept, failed-plus-error). Making the fix line condition false failed the refuse-then-accept case.
- Unit 2 breaks: the changed-files problem off failed six cases. The missing-hash problem off failed the "older cstack" case. The marker condition removed failed the marker case. The run-order condition removed failed the newer-passing-run case. The short advice forced failed the negative-criterion case.
- Unit 3 adds no refusal: it is prose only, so nothing was broken.

## Hand-off log

- 2026-12-04, executor run 1: moved the ticket to "in progress" with `cstack tracker move`; committed the plan file; started the build.
- 2026-12-04, executor run 1, build: units 1, 2 and 3 done one at a time (82b8936, 9e9ff89, cf92e12).
- 2026-12-04, executor run 1, end: review, independent review, documentation (comments on #134, #141, #104), briefing and pull request draft done. Returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

Nothing here needs your answer before I plan. The ticket and its CTO review already decide what each command refuses.

**I will do this unless you say no** (accepted by default: the user replied "ok, vas-y" on 2026-12-03)

- I keep the six draft answers. A separate pure function looks for `error` in the red run only, so `cstack unit green` does not change. A named case is refused as soon as one of its report cases has `error`. The new commit check stays silent while a break marker exists, and it runs only when the passing run is newer than the failing run. Both refusals exit with 1.
- The red refusal will not only say that the setup broke. With pytest, the usual cause in a red run is a fixture that calls code that does not exist yet. So the message will also say to move any call to the new code out of the fixture and into the test itself.
- When the unit has a negative criterion, the commit refusal will say to run `cstack unit green` and then `cstack unit break` again. Otherwise the implementer hits a second refusal right after the first, because a break must be newer than the passing run.
- The README will say that `error` is refused whatever the test runner. JUnit for Java and the XML runner of Python's unittest write `error` for any exception that is not an assertion. So with them, a named case must fail on an assertion.

**I checked it myself**

- I ran vitest 5.1.0 with a broken `beforeEach`: its report says `failure`, not `error`. So on vitest a broken setup still counts as failing first, and this ticket closes the gap for pytest only.
- No release tag contains the ticket that added the per-case check (#100). So no user holds a saved failing run with named cases that the new rule would change.

**A question that can wait**

For the maintainer, in a later ticket: "Should this repository's `.cstack/settings.json` declare the JUnit per-case report for vitest, so that `cstack unit red` and `cstack unit green` check each named case on this repository's own tickets?"

**Good to know**

A git hook that rewrites files, such as a formatter, runs after the new check, so it can still commit bytes that did not pass. The pre-commit framework stops the commit instead, and the next `cstack unit commit` then asks for `cstack unit green` again, which is the right outcome.

#### Details

The six draft answers hold, and I checked their evidence. For the first one, `caseProblemText()` in `cstack/src/unit-test-runs.ts` (line 155) returns a `Record<"wrong" | "missing" | "skipped", string>`, and `cstack/src/commands/unit-green.ts` indexes it with `p.kind` (line 132). So a fourth kind in `CaseProblem` would not compile without a change to two files that this ticket does not own. A second pure function in `cstack/src/unit-test-command.ts`, called only from `cstack/src/commands/unit-red.ts`, avoids that and keeps `checkNamedCases()` as #100 built it, which the decisions require. The claim that #100 is not released is true: `git tag --contains` on the merge of pull request #133 returns no tag, and the latest tag is `v0.3.2`. So the comparison in `cstack/src/commands/unit-green.ts` (line 73), which still accepts `error` in a saved failing run, only meets one in a run saved by an unreleased build. That is acceptable, and nothing needs migrating. All six are non-blocking. Default if nobody decides: the plan follows them as written.

The red refusal needs wording that fits the most common cause of `error` in a red run with pytest. pytest reports any exception raised while a fixture sets up as `error`, with a message that starts with "failed on setup with". In test-driven work, a fixture that builds an object of the new class, or imports the new function, raises before the code exists. That is not a broken fixture in the usual sense: the test is shaped so that the new code is touched outside its own check. The ticket's scope says the message "says that its setup broke before its own check ran, and asks the implementer to fix the setup so that the check itself fails". My recommendation extends that sentence without changing it: the advice line also says to move any call to the code of the unit out of the setup and into the test itself. This is non-blocking, because the scope already allows it. The plan must still give the exact words in `## Decisions`, as the run rules require. If nobody decides, the message only says "fix the setup", and an implementer on a Python repository may try to repair a fixture that is not broken.

The commit refusal should name the whole way back when the unit has a negative criterion. `checkUnit()` in `cstack/src/commands/unit-commit.ts` (lines 83 to 89) requires an accepted break newer than the passing run. So after the implementer follows the advice and runs `cstack unit green` again, the next `cstack unit commit` refuses again, this time for the break. Adding "then run `cstack unit break <n> --criterion <k> --patch <file>` again for each negative criterion" when `unit.negativeCriteria` is not empty saves one round. This is non-blocking. The default, a two-step discovery, does no harm.

The meaning of a JUnit `<error>` differs between runners. pytest uses it for an exception outside the test body, in setup or teardown. Maven Surefire and Gradle, for Java and Kotlin, and the `unittest-xml-reporting` runner for Python's unittest use it for any exception in the test body that is not an assertion failure, such as a null pointer or a "not implemented" exception from a stub. With the new rule, such a red case is refused even though its own body ran. `README.md` (lines 84 to 105) documents the per-case report with vitest and pytest examples only, so no documented setup is affected. I rejected two other options. One reads the `message` attribute and refuses only pytest's "failed on setup" and "failed on teardown". `cstack/src/junit-report.ts` does not keep the message (lines 89 and 101), and the rule would tie cstack to one runner's wording. The other accepts `error` for some runners, but cstack does not know which runner wrote a report. So keep the ticket's rule and state it plainly in the README paragraph of `cstack unit red`: a named case counts as failing only when the report says `failed`. With a runner that writes `error` for an unexpected exception, the case must fail on an assertion. This is non-blocking, because it changes only the README text inside this ticket's paragraph.

I checked vitest's behaviour by running it. vitest 5.1.0, from `cstack/node_modules`, ran one named case under a `beforeEach` that throws, with `--reporter=junit`. The report held `<failure message="setup broke" type="Error">` and `errors="0"`. The source agrees: the JUnit reporter writes `failure` for every error of a failed task, and `error` only under its "vitest unhandled errors" suite, whose case names never match a named case. So on vitest a broken `beforeEach` still counts as failing first, and the new refusal only changes pytest runs. A broken `beforeAll` gives `skipped`, which #100 already refuses. This is a tested answer, non-blocking. It belongs in the retrospective as a known limit, not in this ticket's scope.

The question that #133 left open stays open and non-blocking. The work is complete whatever the answer, and the run rules forbid changing `.cstack/settings.json` in this branch. The words for the pull request body are: "Should this repository's `.cstack/settings.json` declare the JUnit per-case report for vitest, so that `cstack unit red` and `cstack unit green` check each named case on this repository's own tickets?" It is for the maintainer.

A git hook can still break the promise that the committed files are the files that passed. `checkUnit()` runs before `git commit` (line 183 of `cstack/src/commands/unit-commit.ts`), and git runs the `pre-commit` hook inside that call. A hook in the style of lint-staged reformats files and stages them again, so the commit holds bytes that no test ran. The pre-commit framework instead fails the commit when a hook modifies files. Then the next `cstack unit commit` sees changed files and asks for `cstack unit green` again, which is correct. This is non-blocking, and nothing in this ticket should try to catch it. Epic #137, which protects the verification loop, is the place if it matters.

Two small points need no decision. The new check can reuse `differingFiles()` and `fileList()` by importing them from `cstack/src/unit-break.ts`, without changing that file. `cstack/src/commands/unit-commit.ts` already imports `hasMarker` and `markerFolder` from there (line 13), so the move that #141 makes will update these imports in one place anyway. A file added to the unit's `Files` line after the passing run is missing from `unitFiles`, so `differingFiles()` counts it as changed, and the refusal asks for a new passing run. That outcome is correct.

The locked decisions of the ticket's CTO review block are cited and not reopened. The green run keeps its warning for a changed test file. The commit check compares hashes, never modification times. Only the files of the unit are checked. I checked security and authorization, data model lock-in, scale and performance, operations and cost, and reversibility, and found nothing in them for this ticket.

### Open questions and answers

The round has no blocking question. The ticket and its CTO review block decide what each command refuses. What stays open is how the refusals are built, and four edge cases. Each one has a recommended answer that follows the ticket.

1. **Where does the red run check for `error`?** Non-blocking. `checkNamedCases()` has three callers, and one of them is the comparison of `cstack unit green` with the saved failing run (`cstack/src/commands/unit-green.ts`, line 73). A new kind of problem in `checkNamedCases()` would not compile in `unit-green.ts` without a change there and in `caseProblemText()` (`cstack/src/unit-test-runs.ts`, line 155). Neither file belongs to this ticket, and the ticket says that the green run does not change. Recommended answer: keep `checkNamedCases()` exactly as it is. Add a second pure function in `cstack/src/unit-test-command.ts` that returns the named cases with an `error` outcome, and call it only from `cstack/src/commands/unit-red.ts`. The new red run never saves a named case with `error`, so the comparison of the green run meets one only in a failing run saved before this ticket. No release has saved the cases of a run yet, because #100 is not released.

   Answer: accepted by the user, who replied "ok, vas-y" to the round on 2026-12-03.

2. **A named case with two results, `failed` and `error`.** Non-blocking. I read the JUnit writer of pytest (`src/_pytest/junitxml.py` on the `main` branch of pytest-dev/pytest, `pytest_runtest_logreport()` and `append_error()`). When the body of a test fails and its teardown then breaks, pytest closes the first `<testcase>` and writes a second one with the same name and an `<error>`. When the body passes and the teardown breaks, pytest keeps one `<testcase>` with an `<error>`, and cstack reads it as `error` (`cstack/src/junit-report.ts`, line 101). Today the red run accepts both. Recommended answer: refuse a named case when any of its report cases has `error`, as the ticket says. The second shape is the worse one, because the check itself passed. A case that the plan does not name keeps today's behaviour.

   Answer: accepted by the user, who replied "ok, vas-y" to the round on 2026-12-03.

3. **The commit check while a break did not finish.** Non-blocking. When `cstack unit break` stopped before it put the files back, the patch may still be on disk. Then the files of the unit differ from the passing run. Advice to run `cstack unit green` again would be harmful: under the patch the negative test fails, so the green run deletes the passing run. The implementer then cannot run `cstack unit red` again, because the code of the unit exists. Recommended answer: when the break marker of the unit exists, `cstack unit commit` does not add the new problem about changed files. The marker problem already tells the implementer to run `cstack unit break` again, and that command names the files to put back.

   Answer: accepted by the user, who replied "ok, vas-y" to the round on 2026-12-03.

4. **When the commit compares the files.** Non-blocking. Recommended answer: compare only when a passing run exists and is newer than the failing run. Otherwise the problems of today already say to run the test again, and a third line about the files would add nothing.

   Answer: accepted by the user, who replied "ok, vas-y" to the round on 2026-12-03.

5. **The exit code of the new refusals.** Non-blocking. Recommended answer: both refusals exit with 1, like the other refusals of the two commands. The manifest text of exit code 1 of `cstack unit red` names the new case. The text of exit code 1 of `cstack unit commit` stays the shared `REFUSED` text, followed by one sentence that names the changed files as an example.

   Answer: accepted by the user, who replied "ok, vas-y" to the round on 2026-12-03.

6. **The question that #133 left open about this repository's own settings.** Non-blocking, open, not needed for this ticket. `.cstack/settings.json` of this repository declares no per-case report, so the new refusal of the red run never runs on this repository's own tickets. The ticket does not ask to change it, and the brief forbids changing `.cstack/settings.json` in this branch.

   Answer: open, not needed for this ticket. It goes into the pull request body as an open question for the maintainer.

7. **The points that the advisor added under "I will do this unless you say no".** The red refusal also says to move a call to the new code out of the setup and into the test itself. The commit refusal names `cstack unit break` again when the unit has a negative criterion. The README says that a named case counts as failing only when the report says `failed`, whatever the test runner. Answer: accepted by default, because the user replied "ok, vas-y" without objecting, on 2026-12-03.

### Architecture options

No real choice remained after the question round, so no blueprint was drawn. No new decision since the question round.
