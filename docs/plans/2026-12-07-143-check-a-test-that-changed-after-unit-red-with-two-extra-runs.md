# Plan: #143 — V2-2: Check a test that changed after unit red with two extra runs

Format: cstack-plan/2
Written by: cstack 0.4.1
Date: 2026-12-07
Ticket: https://github.com/gambitl/claude-code-stack/issues/143
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/protect-the-verification-loop.md`), ADRs in `docs/decisions/`
Branch: gambitl/changed-test-after-red
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-07T14:11:59+01:00
Ready for review at: 2026-12-07T14:57:32+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** When an AI helper changes its test after the test first failed, `cstack` checks the change itself, with two extra test runs, and refuses a test that got weaker.

- **What the title means**: Each unit of a run follows test-driven development. The implementer writes the test first. `cstack unit red` runs it while the code does not exist yet, and the test must fail. Test tools show a failing test in red, hence the name. Then the implementer writes the code, and `cstack unit green` runs the same test again, which must pass. A "test that changed after unit red" is a test file that the implementer edited between those two steps. An "extra run" is a test run that `cstack` makes on its own to check that change.
- **Why we are doing it**: A test that fails without the code and passes with it proves that the code makes the difference. That proof holds only when the test is the same at both steps. Today `cstack unit green` only prints a warning when the test changed. Coding agents are known to change tests until the code passes them, and the maintainer has seen Claude do it. The maintainer kept a warning on 2026-11-19, because a refusal would block an honest fix of a test once the code exists. The two extra runs remove that problem, because `cstack` can take the code away by itself.
- **For the user**: A test that got stricter goes through. A test that got weaker so that the code passes is refused. You no longer depend on a warning that someone has to notice.

**Goal.** This ticket makes `cstack unit red` keep a copy of the test, and makes `cstack unit green` check a changed test with two extra runs. It deletes today's warning and writes ADR-PVL-A.

### Where things are today (read first)

* **The red step**: `cstack/src/commands/unit-red.ts` saves the failing run with `saveFailingRun(...)` (line 71). It refuses to run when a file of the unit that is not a test file already differs from `HEAD` (lines 20 to 27). So once the code exists, the red step cannot run again. That same rule also means that, at the red step, the code files of the unit are exactly as in `HEAD`.
* **The saved runs**: `cstack/src/unit-test-runs.ts` → `SavedUnitRun` (line 21) and `FailingUnitRun` (line 32, which adds `startedAt`). `saveFailingRun` (line 52) deletes the green files, then writes `units/<n>/red.log` and `units/<n>/red.json`. `savePassingRun` (line 58) writes `green.log` and `green.json`. `deletePassingRun` (line 45) removes them.
* **The green step**: `cstack/src/commands/unit-green.ts` compares `saved.testFileSha256` with the test file. When they differ, it only prints a warning, after it saved the passing run (lines 153 and 154 on `main`, line 155 on the branch of #101). `restartText` comes from `cstack/src/unit-files.ts` (line 43).
* **The test runner**: `cstack/src/test-run.ts` → `runTests` (line 111), `testScript` (line 47) and `usesReport` (line 38). The named cases are checked with `checkNamedCases` in `cstack/src/unit-test-command.ts`.
* **The shared temporary patch**: #141 adds the function that applies a patch, runs the tests and puts every file back, with a marker and fingerprints. A fingerprint is a SHA-256 hash of a file.
* **The audit**: `cstack/src/audit/evaluate.ts` reads only the `time` of `units/<n>/<kind>.json` (`savedTime`, line 205). `wholeFileReason` in `cstack/src/audit/whole-file.ts` (line 6) reads `caseCheck` and `fallback` from `red.json` and `green.json`, and `cstack/src/commands/audit.ts` prints those lines (line 145). That is the model for a line about a changed test.
* **The tests**: `cstack/test/unit-red-green.test.ts` writes a fake `red.json` with the helper `saveRed` (line 55). The helpers `green` (line 64) and `red` (line 163) run the commands.
* **The commit step**: #134 makes `cstack unit commit` refuse a unit whose files changed after the green step. It is step 6 of the diagram below.
* **The prompts**: no guide or agent prompt mentions today's warning, so no prose has to go. The implementer prompt says what to do when a `cstack` command refuses (`cstack/skills/resolve-issue/agents/implementer.md`, lines 47 to 51) and when to stop (lines 53 to 61).
* **The specification**: US-1 in `docs/projects/protect-the-verification-loop.md`, open question 5 of its section 9, and the candidate ADR-PVL-A.

### Scope

1. `cstack unit red` saves a copy of the test file in `units/<n>/`, next to `red.json`.
2. When the test file has the same fingerprint as at the red step, `cstack unit green` runs as today, with no extra run.
3. When the fingerprint differs, the first extra run removes the code of the unit for a moment. It brings the code files of the `Files` line back to their content at the red step, and removes the files that the unit created. Then it runs the changed test with the shared function of #141. Each case that the unit names must fail.
4. When a named case passes in the first extra run, green refuses, saves nothing, and deletes any earlier passing run. The message says that the changed test no longer checks the code. A named case that the changed test renamed is not seen failing, so it is refused the same way.
5. The second extra run puts back the copy of the test for a moment, and runs it with the code. It must pass.
6. When the second extra run fails, green refuses and saves nothing. The message says that the test seems to have been changed to fit the code. It also says that when the original test was wrong, the implementer reports the unit as stuck, with the reason.
7. When a file is not back after an extra run, green stops with the exit code that `cstack unit break` uses for files that are not back. The marker stays, and the message says how to put the files back.
8. When both extra runs succeed, green runs the changed test with the code as usual. It records the change of the test in `green.json`, with both fingerprints and the result of each extra run. `cstack audit` prints a line about it.
9. Delete today's warning in `unit-green.ts`.
10. Update the paragraphs of `cstack unit red` and `cstack unit green` in `README.md`, and their exit codes in `cstack/src/manifest.ts`.
11. Write `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`. It compares a frozen test, today's warning and the two extra runs, and it records the decision of 2026-11-19 that the two extra runs replace. Link it from section 9 of the specification and from #137.
12. Keep the diagram, the table and the example below in this ticket. Copy the diagram and the table into the ADR.
13. Update the stop conditions of the implementer prompt, `cstack/skills/resolve-issue/agents/implementer.md`. Today one condition names only `cstack unit break`: it exits with 6 or names the folder `break-pending`, and the implementer reports the unit as stuck. Since #141, `cstack unit red`, `cstack unit green` and `cstack unit commit` also refuse while a marker of the run is left. The extra runs of this ticket add one more way to leave a marker. Make the prompt name each of these refusals, and say what the implementer does about each one. The user asked for this on 2026-12-05, after the open question of pull request #174.

#### How the check works

The diagram shows the life of one unit with this check.

```mermaid
flowchart TD
    A["1. The implementer writes the test."] --> B["2. cstack unit red runs the test.<br/>The code does not exist yet, so the test must fail.<br/>cstack keeps a copy of the test."]
    B --> C["3. The implementer writes the code.<br/>It may also change the test now."]
    C --> D{"4. cstack unit green compares<br/>the test with its copy."}
    D -- "The test did not change" --> H
    D -- "The test changed" --> E["First extra run: cstack removes the code for a moment<br/>and runs the changed test. It must fail."]
    E -- "It passes" --> X1["Refused: the changed test<br/>no longer checks the code."]
    E -- "It fails, as it should" --> F["Second extra run: cstack puts back the original test<br/>for a moment and runs it with the code. It must pass."]
    F -- "It fails" --> X2["Refused: the test was changed to fit the code.<br/>The unit is stuck. The escalation implementer takes over,<br/>then a question goes to the user."]
    F -- "It passes, as it should" --> H["5. cstack runs the changed test with the code.<br/>It must pass."]
    H --> I["6. cstack unit commit checks that no file changed<br/>since step 5, as #134 does, then commits."]
```

After each extra run, `cstack` puts every file back and compares the fingerprints. When a file is not back, `cstack` stops and calls the user. The diagram leaves this step out to stay readable.

| What the implementer did to the test | The changed test, run without the code | The original test, run with the code | What cstack does |
|---|---|---|---|
| Nothing | not run | not run | Green runs as today. |
| It made the test stricter, as in the run of #99 | fails, as it should | passes, as it should | Green accepts, and the audit shows the change. |
| It removed a check that the code does not satisfy | fails, as it should | fails | Green refuses. |
| It emptied the test until it checks nothing | passes | does not matter | Green refuses. |
| It fixed a mistake in the original test | fails, as it should | fails | Green refuses. The unit is stuck, the escalation implementer takes over, then a question goes to the user. |
| It changed a file after the green step | not run | not run | `cstack unit commit` refuses, and the implementer runs green again. |

Here is an example of the third row. A function formats a price. At the red step, the test checks three cases: 12.5 gives "12.50 €", 0 gives "0.00 €", and −3 gives "−3.00 €". The code handles the first two cases, but not the negative price. The implementer removes that case from the test. The first extra run sees nothing wrong, because the two remaining cases still fail without the code. The second extra run catches it, because the original test fails on the negative price.

### Acceptance (TDD)

* `cstack/test/unit-red-green.test.ts`: write first a case where `cstack unit red` saves a copy of the test file. See it fail, then pass.
* The same file: write first a case where the test got stricter after the red step. See green print today's warning, then see it accept the test, print no warning, and record the change in `green.json`.
* The same file: a changed test that passes without the code is refused, nothing is saved, and an earlier passing run is deleted.
* The same file: the example of the negative price. The changed test fails without the code, the original test fails with the code, and green refuses.
* The same file: an unchanged test makes no extra run. Use a test command that logs each run to count them.
* The same file: when a file is not back after an extra run, green stops, the marker stays, and the message says how to put the files back.
* `cstack audit` on a fixture run prints the line about the changed test.
* `cstack/test/prompts.test.ts`: write first a case that checks that the implementer prompt names the marker refusals of `cstack unit red`, `cstack unit green` and `cstack unit commit`. See it fail, then pass.
* Negative: break each new refusal on purpose, and see its first test fail.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: #141 · Feeds: #148

---

### CTO review — the green step checks a changed test itself (2026-12-03)

1. On 2026-11-19, in the plans of #17 and #63, the maintainer kept a warning instead of a refusal, because the red step cannot run again once the code exists. On 2026-12-03, the maintainer approved this ticket's two extra runs instead, because `cstack` removes the code by itself. The warning stays in #134 until this ticket deletes it.
2. Only the test file of the `Test` line is compared. Fixtures that the test reads are out of this ticket. #144 runs the old version of every changed test file before the push.

### Decisions already taken upstream

These decisions come from the epic #137 (https://github.com/gambitl/claude-code-stack/issues/137) and from section 9 of the specification `docs/projects/protect-the-verification-loop.md`.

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

**Open questions of the epic that touch this ticket, with their defaults.**

- Open question 5: when a changed test renames a case that the unit names, green refuses by default, and the implementer reports the unit as stuck.
- Open question 6: the runs after V2 and V3 measure the cost of the extra runs.

**ADR candidates named by the epic.**

- ADR-PVL-A explains how `cstack` checks a test that changed after its red step. This ticket creates it, as `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`. It is not in `docs/decisions/` yet.
- ADR-PVL-B, "which guard does what", is accepted: `docs/decisions/ADR-PVL-B-which-guard-does-what.md`.
- ADR-PVL-C, "which old tests the publish step runs", is accepted: `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. The same file: a changed test that passes without the code is refused, nothing is saved, and an earlier passing run is deleted.
2. The same file: the example of the negative price. The changed test fails without the code, the original test fails with the code, and green refuses.
3. The same file: an unchanged test makes no extra run. Use a test command that logs each run to count them.
4. The same file: when a file is not back after an extra run, green stops, the marker stays, and the message says how to put the files back.

## Dependencies

clear

The only blocker, #141, is closed as completed. Its pull request is merged into `main`.

## Code mapping

**Entry points.**

- `cstack/src/commands/unit-red.ts` runs the red step. It refuses when a code file of the unit differs from `HEAD` (line 21). So at the red step, every code file of the unit has the content of the commit that `red.json` saves in `commit` (line 79), or does not exist. It reads the fingerprint of the test file with `fileSha256` just before the run (line 36), and saves the run with `saveFailingRun` (line 76).
- `cstack/src/commands/unit-green.ts` runs the green step. Its order today is: the shared preparation, which refuses on a marker of the run; the check that the test command did not change (line 31); the check of code files older than the failing run (line 56); the check that each named case was seen failing in `red.json` (line 72); then one test run (line 95). The warning about a changed test comes after the passing run is saved (lines 154 and 155). The new check fits between the named-case check and the test run.
- `cstack/src/temporary-patch.ts` holds the shared round trip of #141, `runTemporaryPatch()` (line 226). Under the unit-commit lock, it refuses for markers, runs `beforeApply`, checks the patch with `git apply --check`, writes the marker with copies of `patchFiles` and the fingerprints of `watched`, applies the patch, runs the tests, removes the patch with `git apply -R`, and compares the fingerprints. It prints the test output itself. It returns "stopped", "locked", "does not apply", "not back" or "back". The words of a marker come from its place (line 92): only `units/<n>/break-pending` speaks of a break, any other marker speaks of a temporary patch.
- `cstack/src/commands/unit-break.ts` and `cstack/src/publish/old-tests.ts` are the two callers of the round trip, and the models for a third one. `unit break` maps "not back" to exit code 6 (line 236). `old-tests.ts` builds its patches with `git diff-tree -r -p --binary` between two commits (line 52), and its words for "not back" tell the reader to delete a listed file that is not in `<marker>/files` (line 113).
- `cstack/src/unit-test-runs.ts` holds `SavedUnitRun`, `FailingUnitRun`, `saveFailingRun`, `savePassingRun` and `deletePassingRun`. `saveFailingRun` deletes the passing run first and writes `red.json` last. A new optional field of `SavedUnitRun` is "one more optional key here" (line 23).
- `cstack/src/audit/whole-file.ts` prints one line per unit from `red.json` and `green.json`, with no verdict. `cstack/src/commands/audit.ts` prints those lines when the build phase is over (line 160), then the lines of `cstack/src/audit/old-tests.ts` (line 162), then the hook lines. A line about a changed test follows the same pattern.
- `cstack/skills/resolve-issue/agents/implementer.md` has the section "When a cstack command refuses" (lines 46 to 53). Line 50 names only `cstack unit break` with exit code 6 or the folder `break-pending`. The escalation implementer follows the same prompt (`implementer-escalation.md`, line 12).
- `cstack/src/manifest.ts` lists the exit codes of `unit red` (line 170) and `unit green` (line 185). `unit break` has exit code 6 (line 205). `README.md` describes `unit red` on line 94 and `unit green` on line 95, and the audit on line 86.

**Patterns to follow.**

- A command prints through `io` and returns its exit code. A refusal of green deletes the earlier passing run and says "Nothing is saved, and any earlier passing run is deleted." (`unit-green.ts`, lines 101 to 142).
- The named cases are judged with `checkNamedCases` and `setupErrorCases` from `cstack/src/unit-test-command.ts`, and `caseProblemText` gives the words. Red and green already share `describeReport` for the fallback to the whole test file.
- Records are written with `writeFileAtomic`, and the record that marks a step as done is written last.
- The tests of red and green build a real git repository per case, and use small shell scripts as test files (`cstack/test/unit-red-green.test.ts`). The per-case tests use a test script that copies `test/before.xml` or `test/after.xml` into the report, depending on whether `src/a.ts` exists (line 785). That shape fits the extra runs well, because the first extra run removes `src/a.ts`.
- New modules are imported with a dynamic `import()` inside each case, so that one case can fail first.

**Constraints.**

- Every marker of the run already blocks `unit red`, `unit green`, `unit break`, `unit commit` and `publish`, so the extra runs need no marker check of their own.
- A marker of this ticket must not be named `break-pending`, so that its words speak of a temporary patch. It must end with `-pending` and sit in the run folder or in a unit folder, because `markersOfRun()` looks only there (`temporary-patch.ts`, line 30).
- `git apply` fails on an empty patch, so the first extra run needs its own path when no code file of the unit changed since the red step.
- `git diff` against a commit does not show untracked files, and a new code file of the unit is untracked until the unit commit. The patch builder must include new files.
- The hook of #147 refuses any shell command that names the folder of the run records, unless the whole call is one cstack command (`cstack/src/hook/run-records.ts`, line 11). Once the hook is installed, an implementer cannot follow the advice of a marker refusal, which names `git apply -R` on a file of that folder.
- The implementer runs red and green with `--timeout 9` inside a shell call of ten minutes (`implementer.md`, line 27). Three runs of nine minutes each would pass that limit.

**Risks.**

- `unit-green.ts` changed 13 times in its last 30 commits, and `unit-red-green.test.ts` 12 times. The test file is large (1,191 lines) and every case builds a git repository.
- Two existing cases test the warning that this ticket deletes: "cstack unit green, running the test > warns when the test file changed but the test passes" (line 477) and "cstack unit green, code older than the latest failing run > asks for the change of the test file in the report" (line 621). Their code lives in `src/feature.txt`, outside the `Files` line, so the first extra run would not remove it, and both would now be refused.
- One existing case writes a fake `red.json` with the fingerprint "0" and the commit "x", then reaches the test run: "cstack unit green, running the test > exits with 5 when the test command cannot start" (line 486). With the new check, the fingerprint "0" differs from the test file, so the extra runs start first.
- The cases at lines 495 and 503 change the test after the red step to make it time out or fail to start. They still pass if an extra run that times out or cannot start exits with 5, deletes the earlier passing run, and says so.
- `cstack/test/prompts.test.ts` checks the exact words of the implementer prompt, such as "`cstack unit break` exits with `6`" and "Report stuck at once, quote the message, and never commit" (line 136). A new wording of line 50 must keep them or change that case on purpose.
- Other test files write fake `red.json` files but never run green after a change of the test: `unit-break.test.ts`, `unit-commit.test.ts`, `audit.test.ts`. The eval case tests and the end-to-end test run real red and green without changing the test between them.

**Governing decisions.**

- Section 9 of the specification, decision 3: the checks reuse the marker of #101, and every command refuses while a marker exists.
- The decision of 2026-12-05 in the epic, number 8: the implementer prompt names every refusal that a leftover marker causes. Number 14: #176 adds the command that fixes a leftover marker, and changes every message that names `git apply -R`.
- Open question 5 of the specification: a renamed named case is refused, and the implementer reports the unit as stuck.
- ADR-RQG-C, section "How the audit reports the check of the whole test file": these audit lines carry no verdict and never change the exit code (`whole-file.ts`, line 18).
- The ticket's CTO review: only the test file of the `Test` line is compared. Fixtures are out of scope.
- The ticket says that a file not back gives the exit code of `unit break`, which is 6. Acceptance criterion 5 of US-1 in the specification still says exit code 5. The ticket is newer and wins.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- At the red step, every file of the unit that is not a test file must equal `HEAD`, so its content at the red step is its content in the commit that `red.json` saves. Source: `cstack/src/commands/unit-red.ts`, line 20: "const code = status.entries.filter((e) => !isTestFile(e.path, testFile));"
- `red.json` saves the commit of `HEAD` and the fingerprint of the test file. Source: `cstack/src/commands/unit-red.ts`, line 79: "{ time: new Date().toISOString(), startedAt, command: run.script, exitCode: run.exitCode!, commit, testFile, testFileSha256, ...caseRun },"
- The red step reads the fingerprint of the test file just before the test runs. Source: `cstack/src/commands/unit-red.ts`, line 36: "const testFileSha256 = fileSha256(root, testFile);"
- Today green only warns when the fingerprint of the test file differs from the one of the red step. Source: `cstack/src/commands/unit-green.ts`, line 154: "if (saved.testFileSha256 !== undefined && saved.testFileSha256 !== testFileSha256) {"
- The warning that this ticket deletes asks the implementer to explain the change in its report. Source: `cstack/src/commands/unit-green.ts`, line 155: "io.stderr(`${prefix}Warning: the test file ${testFile} changed since the failing run of unit ${unit.number}. Say in your report what changed in the test and why.\n`);"
- Green reads the fingerprints of the files of the unit just before its test run, so a check placed before that line runs before those fingerprints are taken. Source: `cstack/src/commands/unit-green.ts`, line 94: "const unitFiles = unitFileHashes(root, unit.files);"
- `cstack unit break` exits with 6 when the files are not back after the round trip. Source: `cstack/src/commands/unit-break.ts`, line 236: "return 6;"
- Only a marker folder named `break-pending` inside a unit folder speaks of a break. Any other marker speaks of a temporary patch. Source: `cstack/src/temporary-patch.ts`, line 94: "return basename(folder) === "break-pending" && unit !== undefined"
- A marker counts only when it is a folder whose name ends with `-pending`. Source: `cstack/src/temporary-patch.ts`, line 31: "const pending = (dir: string) => subfolders(dir).filter((name) => name.endsWith("-pending")).map((name) => join(dir, name));"
- The round trip checks the patch with `git apply --check` and returns "does not apply" when git refuses it, which happens with an empty patch. Source: `cstack/src/temporary-patch.ts`, line 236: "if (checked.status !== 0) return { kind: "does not apply", says: gitText(checked) };"
- `unit red` and `unit green` refuse while a marker of the run is left, in their shared preparation. Source: `cstack/src/unit-test-command.ts`, line 104: "const marked = refuseForMarkers(io, prefix, base.root, base.runDir);"
- `unit commit` refuses while a marker of the run is left. Source: `cstack/src/commands/unit-commit.ts`, line 162: "const refused = refuseForMarkers(io, "cstack unit commit: ", root, runDir);"
- The hook of #147 refuses a shell command that names the folder of the run records, so an implementer under the hook cannot run the `git apply -R` that a marker refusal advises. Source: `cstack/src/hook/run-records.ts`, line 11: "This cstack run refuses a shell command that names the folder of its run records, unless the whole call is one cstack command."
- The implementer prompt names only the marker refusal of `cstack unit break`. Source: `cstack/skills/resolve-issue/agents/implementer.md`, line 50: "- `cstack unit break` exits with `6`, or names the folder `break-pending`. The files of your unit may still hold the patch. Report stuck at once, quote the message, and never commit."
- The escalation implementer follows the prompt of the first implementer. Source: `cstack/skills/resolve-issue/agents/implementer-escalation.md`, line 12: "Your instructions are in the file `~/.claude/skills/resolve-issue/agents/implementer.md`. Read it in full, skip its header, and follow it, with these differences:"
- `cstack plan status` reads only the fingerprint of the test file from `green.json`, so a new field of `green.json` does not change it. Source: `cstack/src/commands/plan-status.ts`, line 69: "passingRunTestFileSha256: passingRunFingerprint(join(folder, String(unit.number), "green.json")),"
- The helper `saveRed` of the tests writes a fake `red.json` with the commit "x" and the fingerprint "0". Source: `cstack/test/unit-red-green.test.ts`, line 61: "JSON.stringify({ time: new Date().toISOString(), command: "true", exitCode: 1, commit: "x", testFile: "test/a.test.ts", testFileSha256: "0" }),"
- The check of the old tests builds a patch between two commits with `git diff-tree`, which covers only committed content. Source: `cstack/src/publish/old-tests.ts`, line 52: "git(root, ["diff-tree", "-r", "-p", "--binary", "--no-renames", "--diff-filter=AMT", "HEAD", commit, "--", file]);"
- The lock of a unit commit lives in the git folder, and `commitLockPath()` gives its path. Source: `cstack/src/commands/unit-commit.ts`, line 28: "export const commitLockPath = (root: string): string => join(gitFolders(root).gitDir, "cstack", LOCK_FILE);"
- The audit prints the lines of the whole-file check inside the check that the build phase is over. Source: `cstack/src/commands/audit.ts`, line 160: "for (const text of wholeFileLines(folder, plan.units.map((unit) => unit.number))) io.stdout(`${text}\n`);"
- `caseProblemText` gives the words "passed." for red and "failed." for green. Source: `cstack/src/unit-test-runs.ts`, line 157: "wrong: kind === "red" ? "passed." : "failed.","
- The restart text asks to run `cstack unit red <n>` again. Source: `cstack/src/unit-files.ts`, line 46: "`Then run \`cstack unit red ${n}\` again, and write the code only after it saved the failure. ` +"
- A test run puts the files of a temporary patch back when cstack gets SIGINT or SIGTERM. Source: `cstack/src/test-run.ts`, line 153: "const onTerm = () => stop("SIGTERM");"

## Decisions

- This ticket builds on #141, which is merged. `runTemporaryPatch()` in `cstack/src/temporary-patch.ts` is the shared round trip of #141. Give it the repository root, the run folder, the marker folder, the patch bytes, the files the patch touches, the files to watch, the test command, the lock and your own words. It returns "stopped", "locked", "does not apply", "not back" or "back". When the result is "not back", the files differ and the marker stays. (2026-12-07, from the brief of the run and the comment of 2026-12-05 on #143)
- The name of a marker folder must end with `-pending`, and such a folder always holds `marker.json`. The words of a marker come from its place. A marker at `units/<n>/break-pending` talks about a break of that unit, and any other marker talks about a temporary patch, so a marker of this ticket needs a different place or name. (2026-12-07, from the comment of 2026-12-05 on #143)
- The lock of the round trip is the unit-commit lock. Its body holds one number, and its refusal says "Another unit commit holds the lock: unit <n>". The extra runs record the number of the unit that green checks. (2026-12-07, from the comment of 2026-12-05 on #143)
- Every marker of the run already blocks `unit red`, `unit green`, `unit break`, `unit commit` and `publish`, so the new check needs no marker check of its own. (2026-12-07, from the comment of 2026-12-05 on #143)
- #161 changed `cstack/src/commands/audit.ts` and the way the audit finds the sessions of a run. #144 added the lines of the check of the old tests to the audit, in `cstack/src/audit/old-tests.ts`. #147 added rules for the run records to the hook. Read these files on `main` before you plan or build the line of the audit about a changed test. (2026-12-07, from the brief of the run)
- Scope item 13 comes from a decision of the user on 2026-12-05. The implementer prompt names every refusal that a leftover marker causes, not only the one of `cstack unit break`. (2026-12-07, from the brief of the run)
- #176 comes after this ticket. It makes leftover markers safe to remove and adds a `cstack` command that removes them. Do not build that command. (2026-12-07, from the brief of the run)
- Ticket #187 of epic #160 runs at the same time in another worktree. It changes the guides `questions.md`, `plan.md` and `dependencies.md`, adds a guide, and changes `cstack/test/guides/orca-worker.test.ts`. Do not change its files. Both tickets may change `README.md` and a specification page, so change only what this ticket needs. When #187 merges first, the `update-branch` phase brings its changes into this branch. (2026-12-07, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-07, from the brief of the run)
- The installed `cstack` is 0.4.1, and the plan must work with it. `main` holds newer code and guides from #141, #142, #144, #145, #146, #147, #161, #162, #173 and #178. Never write a `- Changes test:` line in the plan, because 0.4.1 refuses it. When the plan changes an existing test on purpose, it says so in the free notes of the unit, and the approval gate asks it as its own question. The hook of #145, #146 and #147 is not installed, so no hook guards this run. (2026-12-07, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-07, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree, and run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-07, from the brief of the run)
- Every helper starts as a Claude Code sub-agent, and the units run one after the other. Never start an Orca worker for a helper. Nobody runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and it reports to the coordinator, for example with `worker_done`. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-07, from the brief of the run)
- The quality guards are part of `cstack`. `cstack unit red` checks each named test case, `cstack unit break` proves each negative criterion, and `cstack next --done plan` checks the facts of the plan. Do not apply them by hand on top. Follow the guides. (2026-12-07, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` works here. Never change `.cstack/settings.json` in this branch. (2026-12-07, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it, tell the user at once in the chat and through the coordinator's `ask`, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-07, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-07, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-07, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-07, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-07, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-07, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-07, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-07, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-07, from the brief of the run)
- Run `cstack audit` and `cstack measure` with a home folder of their own. Create a temporary folder outside the repository, with a `.claude/projects` folder inside it. Copy into it only the session folder of this worktree from `~/.claude/projects/`, whose name is the path of the worktree with each character that is not a letter or a digit replaced by `-`. Run `cstack audit <plan file> --home <temporary folder>`, and the same option for `cstack measure`. Remove the temporary folder after the retrospective, and say in the retrospective that the run used it. (2026-12-07, from the brief of the run)
- This run tries a new way to ask the user, chosen by the user on 2026-12-07. Every stop of the skill goes to the coordinator: the blocked-ticket stop, the question round, the approval gate of the plan, and a decision that a report needs, such as a blocking question after the build. Write the stop into the plan file first. Then write the message into a file outside the worktree, send it with one `orca orchestration ask --from <terminal of this worker> --question "$(cat <that file>)"`, and end the turn. Never use the harness's question tool in this run. (2026-12-07, from the brief of the run)
- Non-blocking questions after the build are not a stop. Send them to the coordinator in one `orca orchestration ask`, in the same format, with the first line `Not a stop: non-blocking questions after the build`, then go on with the run at once, without ending the turn. When the answers arrive before the push, write them into the plan file. Otherwise the coordinator keeps them and creates the follow-up tickets that the user wants. (2026-12-07, from the brief of the run)
- The message to the coordinator starts with the line `Stop: <name>`, such as `Stop: question round` or `Stop: approval gate`. Then comes the context that the user must read, in French, with the path of the plan file. Then comes each decision as a numbered question in French. Each question starts with a paragraph of two to four sentences that says what it is about, what is at stake and why the recommended option is best, then the question on its own line, then 2 to 4 options, one per line, the recommended option first and ending with "(recommandé)", each with one or two sentences. Each item under "I will do this unless you say no" is its own numbered question with the options "Oui" and "Non". At the approval gate, each intended change of an existing test is its own question, and the approval comes last, with one option that approves and one that does not. (2026-12-07, from the brief of the run)
- Never answer a question of the user yourself. A message from the coordinator counts as the user's answer only when it quotes the user word for word. Write each quoted answer into the plan file with the source "the user, through the coordinator" and the date. At the approval gate, only a quoted option that approves counts as approval, and a quoted French "oui", "ok" or "go" counts. When an answer raises a doubt, explain it in a few sentences and ask again in the same way. A message that the user writes in this chat also counts as their answer. (2026-12-07, from the brief of the run)
- When Orca wakes the run with an automatic answer that says the coordinator stopped without answering, that answer is not the user's. Send the coordinator one escalation that says the run waits for the answers, then end the turn. (2026-12-07, from the brief of the run)
- When the brief or a guide says to tell the user something in the chat, such as a problem of the skill or an npm error, send it to the coordinator with `orca orchestration ask` as well. (2026-12-07, from the brief of the run)
- The retrospective has a section `## Trial of the coordinator questions`. It says how many stops went through the coordinator, whether an instruction seemed to conflict with the trial, and whether anything was lost or unclear. Each problem carries the tag `[trial]`. (2026-12-07, from the brief of the run)
- Talk to the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-07, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-07, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-07, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-07, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-07, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-07, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the user in the chat and through the coordinator's `ask`. (2026-12-07, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-07, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-07, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-07, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-07, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-07, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-07, from the brief of the run)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-07, from the brief of the run)
- The first extra run removes the code of the unit. The code is every file of the `Files` line that `isTestFile()` does not count as a test file, the same rule as the red step. Each such file goes back to its content in the commit that `red.json` saves, and a file that this commit lacks is removed. The test file and the other test files and fixtures of the unit stay as they are. Unit 3 builds it, and its case of a named case that passes proves it. (2026-12-07, assumption not asked)
- The patch of the first extra run must cover a new code file that git does not track yet, so build it from the current content of the files, for example through a temporary index, and not with `git diff` against a commit alone. Unit 3 builds it, because `src/a.ts` is a new file in its cases. (2026-12-07, assumption not asked)
- When no code file of the unit differs from the commit that `red.json` saves, the first extra run applies no patch and runs the changed test as it is, because `git apply` refuses an empty patch. Unit 3 builds it, with its case of a changed test that passes when no code file changed. (2026-12-07, assumption not asked)
- The first extra run judges the named cases as `cstack unit red` does: each named case must fail, and a case that passed, is missing from the report, was skipped or ended with an error is refused. Without a usable per-case report, the whole test file must fail. Unit 3 builds it, with its cases of a named case that passes and of a named case that did not run. (2026-12-07, assumption not asked)
- The second extra run judges the original test as `cstack unit green` does: the test command exits with 0, and each named case passes when the report holds the cases. Unit 4 builds it, with its case of the negative price. (2026-12-07, assumption not asked)
- `cstack unit red` saves the copy of the test file as `units/<n>/red-test` in the run folder. It writes the copy from the same bytes that give the fingerprint, before it writes `red.json`, so that `red.json` stays the last record that the red step writes. Unit 1 builds it. (2026-12-07, assumption not asked)
- The marker of an extra run is the folder `units/<n>/green-pending`, so its words speak of a temporary patch. The lock of the round trip records the number of the unit that green checks. Unit 3 builds it, with its case of a file that is not back. (2026-12-07, assumption not asked)
- Every refusal of an extra run saves nothing and deletes any earlier passing run, as the other refusals of green do. An extra run that runs past the time limit or whose command cannot start exits with 5, as the main run does. Unit 3 builds it. Its case of a named case that passes checks the deletion, and the existing cases "exits with 5 at the timeout" and "deletes the earlier passing run when the test %s" check the exit code 5. (2026-12-07, assumption not asked)
- When a file is not back after an extra run, green exits with 6, the exit code of `cstack unit break` for the same case. The message lists the files, says to put them back before anything else, and says how: copy them from `<marker>/files`, or remove the patch with `git apply -R --recount <marker>/break.patch` from the root of the repository. It also says that a listed file that is not in `<marker>/files` did not exist before the patch, so it must be deleted, and that red, green, break and commit refuse until then. #176 changes these words later, as decision 14 of the epic says. Unit 3 builds it. (2026-12-07, assumption not asked)
- Before each extra run, green prints one line that says which run starts and why, so that the output of the three runs can be told apart. Unit 3 prints the first line, and unit 4 prints the other two. (2026-12-07, assumption not asked)
- When both extra runs succeed, `green.json` gets a field `testChange` with the fingerprint of the red step, the fingerprint of the green step, and the result of each extra run: its exit code, and its cases when the report holds them. An unchanged test writes no such field. Unit 4 builds it, with its case of a stricter test. (2026-12-07, assumption not asked)
- `cstack audit` prints one line per unit whose `green.json` holds `testChange`, with the lines of the whole-file check and only when the build phase is over. The line carries no verdict and never changes the exit code, as ADR-RQG-C asks for the whole-file lines. Unit 5 builds it. (2026-12-07, assumption not asked)
- The `--timeout` of `cstack unit green` covers the whole command. The extra runs and the main run share it, and each run gets only the time that is left. Unit 3 builds it, with its case of the time that is left. (2026-12-07, the user's answer to blocking question 1, through the coordinator)
- When the test file changed since the failing run, or `red.json` holds no fingerprint of the test file, and the failing run has no copy of the test, green refuses. It saves nothing, deletes any earlier passing run, and gives the restart text of `restartText()`, which asks to start the unit again from `cstack unit red`. Unit 2 builds it, with its two cases of a missing copy. (2026-12-07, the user's answer to blocking question 2, through the coordinator)
- Before it uses the copy of the test, green checks that the copy has the fingerprint that `red.json` saves, and that git can still read the commit that `red.json` saves. When one check fails, green refuses with the restart text, as for a missing copy. Unit 2 builds it, with one case for each check. (2026-12-07, accepted by the user through the coordinator, an item of "I will do this unless you say no")
- When cstack cannot build or apply the patch of an extra run, green refuses with exit code 5, saves nothing and deletes any earlier passing run. It never skips the check. An empty patch is not such a case: it follows the line on a unit whose code files did not change. Unit 3 builds it. (2026-12-07, accepted by the user through the coordinator, an item of "I will do this unless you say no")
- A named case that did not run in the first extra run, because it is missing from the report or was skipped, is refused with its own message. The message says that the changed test renamed the case, or that the test file cannot load without the code. It adds that in the second case, the code must be imported inside each case, as before the failing run. Unit 3 builds it. (2026-12-07, the user's answer to blocking question 6, through the coordinator)
- The implementer prompt names each refusal that a marker causes: `cstack unit red`, `unit green`, `unit break` and `unit commit` refuse because a marker of the run is left, and `unit green` or `unit break` exits with 6. For each one, the implementer reports the unit as stuck at once, quotes the message, never commits, and touches neither the files nor the marker folder. Unit 6 builds it. (2026-12-07, the user's answer to blocking question 3, through the coordinator)
- The implementer prompt does not name the two new refusals of green about a changed test, because their messages say what to do. (2026-12-07, accepted by the user through the coordinator, an item of "I will do this unless you say no")
- The line of `cstack audit` about a changed test also names the cases of `red.json` that the changed test no longer has, when both runs have a per-case report. Unit 5 builds it. (2026-12-07, accepted by the user through the coordinator, an item of "I will do this unless you say no")
- Acceptance criterion 5 of US-1 in the specification page changes from exit code 5 to exit code 6, the exit code of the ticket. Unit 8 writes it. (2026-12-07, accepted by the user through the coordinator, an item of "I will do this unless you say no")
- Unit 2 changes the existing case "cstack unit green, running the test > exits with 5 when the test command cannot start" on purpose. Its fake `red.json` gets the real SHA-256 of `test/a.test.ts`, so that the test counts as unchanged and the case still checks a command that cannot start. (2026-12-07, the user, through the coordinator, who chose "Oui (recommandé)" at the approval gate)
- Unit 3 deletes the existing cases "cstack unit green, running the test > warns when the test file changed but the test passes" and "cstack unit green, code older than the latest failing run > asks for the change of the test file in the report" on purpose, because they check the warning that this ticket deletes. The case "accepts a stricter test after both extra runs, prints no warning and records the change in green.json" of unit 4 takes their place. (2026-12-07, the user, through the coordinator, who chose "Oui (recommandé)" at the approval gate)

## Architecture

The approach is locked by the ticket and the answers of the question round. A new module, `cstack/src/changed-test.ts`, holds the check of a changed test. It decides whether the test changed, checks the copy and the commit of the failing run, builds the two patches through a temporary git index outside the worktree, runs each extra run through `runTemporaryPatch()` with the marker `units/<n>/green-pending`, judges each run, and returns either a refusal with its exit code or the record `testChange`. `unit-green.ts` calls it after its existing checks and before its own run, and gives its own run the time that is left. `unit-red.ts` writes the copy through `saveFailingRun`. The audit reads `testChange` in a new module, `cstack/src/audit/changed-test.ts`, next to `whole-file.ts`.

No new decision since the question round.

## Implementation units

<!-- Phase plan writes the units here. Until then this section holds no unit. Every unit has the heading "### Unit <n>: <name>", numbered 1, 2, 3 with no gap. The heading carries no status, because the status comes from git. The lines of a unit come in this order:
- Files: one or more paths in backticks, separated by ", ". A path is relative to the repository root.
- Test: `<test file>`: <the case>   or   - No test: <reason>
  Write one Test line for each new case, one after the other. All the Test lines of a unit name the same test file, and that file also appears in Files. Never name the same case twice in a unit. A line that starts with two spaces after a Test line continues the case of that line.
  Write a case exactly as the JUnit report names it. For vitest, that is the titles of the describe blocks and the title of the test, joined by " > ".
- Negative criterion <k>: <the case that proves it>
  Write one line for each negative criterion that the unit covers, right after the Test lines. <k> is the number of the criterion in "Negative criteria". The case is one of the cases of the Test lines of this unit. A unit with a No test line has none of these lines.
- Minimum code:
- Refactor:
- Commit message: on one line only
- Depends on: unit numbers separated by ", ", or the word none
- Design specification: optional, for user-interface units only
- Blocked: <reason>, optional, written by the executor
- Worktree: <path, with ~/ in place of the home folder>, optional, written by older versions of cstack when a unit ran in a child worktree, never by a person
Free notes come after these lines.
Each unit commit carries the trailer "Cstack-Unit: <n>" in the final paragraph of its message, together with any other trailer such as Co-Authored-By. git does not read a trailer outside the final paragraph. A commit with two Cstack-Unit lines counts for both units. -->

### Unit 1: Keep a copy of the test file in the failing run
- Files: `cstack/src/commands/unit-red.ts`, `cstack/src/unit-test-runs.ts`, `cstack/test/unit-red-green.test.ts`
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit red > saves a copy of the test file next to red.json, with the fingerprint that red.json saves
- Minimum code: In `unit-red.ts`, read the bytes of the test file once, just before the test runs, and compute `testFileSha256` from those bytes. Give the bytes to `saveFailingRun`, which writes them to `units/<n>/red-test` with `writeFileAtomic`, after it deletes the passing run and before it writes `red.log` and `red.json`. A refused red run writes no copy.
- Refactor: None.
- Commit message: feat(cli): keep a copy of the test file in the failing run of cstack unit red
- Depends on: none

The case runs a real `cstack unit red` and checks three things: `units/1/red-test` exists, its bytes equal the test file, and their SHA-256 equals `testFileSha256` of `red.json`.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack unit green, refusals before the test runs > exits with 2 for --timeout 0", "cstack unit green, refusals before the test runs > exits with 2 for --timeout abc", "cstack unit green, refusals before the test runs > exits with 2 for --timeout 1441", "cstack unit green, running the test > deletes the earlier passing run when the test reaches the timeout", "cstack unit green, running the test > deletes the earlier passing run when the test cannot start".

### Unit 2: Refuse a changed test that cstack cannot check
- Files: `cstack/src/commands/unit-green.ts`, `cstack/src/changed-test.ts`, `cstack/test/unit-red-green.test.ts`
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > refuses with the restart text when the failing run holds no copy of the test, and deletes the earlier passing run
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > refuses with the restart text when the failing run holds neither a copy of the test nor its fingerprint
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > refuses with the restart text when the copy of the test does not match the fingerprint of red.json
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > refuses with the restart text when git cannot read the commit of red.json
- Minimum code: Create `cstack/src/changed-test.ts`. Its first function decides whether the test changed: the fingerprint of `red.json` is missing, or it differs from the fingerprint of the test file now. When the test did not change, green goes on exactly as today. When it changed, the function checks the copy `units/<n>/red-test`, its fingerprint and the commit of `red.json` (`git cat-file -e <commit>^{commit}`), and returns a refusal with exit code 1 when one check fails. `unit-green.ts` calls it after the check of the named cases of `red.json` and before it reads the commit of `HEAD`. A refusal deletes the earlier passing run and prints the message below.
- Refactor: None.
- Commit message: feat(cli): refuse a changed test that cstack unit green cannot check
- Depends on: 1

The messages follow, word for word. Each one comes after the prefix `cstack unit green: `, and a line with `restartText(<n>)` follows it. The first is for a missing copy, with or without a fingerprint. The second is for a copy whose fingerprint differs from `red.json`. The third is for a commit that git cannot read.

```text
The failing run of unit <n> holds no copy of the test file <test file>, because an older cstack saved it. So cstack cannot check the change of the test. Nothing is saved, and any earlier passing run is deleted.
The copy of the test file in the failing run of unit <n> does not match the fingerprint that the failing run saved. So cstack cannot check the change of the test. Nothing is saved, and any earlier passing run is deleted.
git cannot read the commit <commit> that the failing run of unit <n> saved. So cstack cannot put the code of the unit back as it was at the red step. Nothing is saved, and any earlier passing run is deleted.
```

Each case runs a real `cstack unit red`, changes the test file, plants a `green.json` and a `green.log`, and then breaks the record that the case names: it deletes `red-test`, it writes a `red.json` without `testFileSha256` and deletes `red-test`, it writes other bytes into `red-test`, or it writes the commit `0000000000000000000000000000000000000000` into `red.json`. Each case checks the exit code 1, the words of its message, the text `cstack unit red 1` of the restart text, and that `green.json` and `green.log` are gone.

This unit changes one existing case on purpose: "cstack unit green, running the test > exits with 5 when the test command cannot start". Its fake `red.json` holds the fingerprint "0", so after this unit green would refuse it for a missing copy before the test command runs. The case writes the real SHA-256 of `test/a.test.ts` into its fake `red.json` instead, so that the test counts as unchanged and the case still checks a command that cannot start. The approval gate asks this change as its own question.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack unit green, refusals before the test runs > exits with 2 for --timeout 0", "cstack unit green, refusals before the test runs > exits with 2 for --timeout abc", "cstack unit green, refusals before the test runs > exits with 2 for --timeout 1441", "cstack unit green, running the test > deletes the earlier passing run when the test reaches the timeout", "cstack unit green, running the test > deletes the earlier passing run when the test cannot start".

### Unit 3: Run the changed test without the code of the unit
- Files: `cstack/src/commands/unit-green.ts`, `cstack/src/changed-test.ts`, `cstack/test/unit-red-green.test.ts`
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > refuses a changed test whose named case passes without the code, saves nothing and deletes the earlier passing run
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > refuses a named case that did not run without the code, and says that the case was renamed or that the test file cannot load without the code
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > refuses a changed test that passes when no code file of the unit changed since the red run
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > stops with exit code 6 when a file is not back after an extra run, keeps the marker and says how to put the files back
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > refuses with exit code 5 when cstack cannot build the patch of an extra run, and never skips the check
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > gives each run only the time that is left of --timeout
- Negative criterion 1: cstack unit green, a test that changed after the red run > refuses a changed test whose named case passes without the code, saves nothing and deletes the earlier passing run
- Negative criterion 4: cstack unit green, a test that changed after the red run > stops with exit code 6 when a file is not back after an extra run, keeps the marker and says how to put the files back
- Minimum code: In `changed-test.ts`, build the patch that puts the code files of the unit back as they were in the commit of `red.json`, through a temporary git index in a folder that `mkdtemp` creates outside the worktree. Run it with `runTemporaryPatch()`, with the marker `units/<n>/green-pending`, `patchFiles` set to the code files that the patch touches and that exist now, `watched` set to every file of the `Files` line, the lock of `commitLockPath(root)` with the number of the unit, and the test command of the unit with a per-case report when the settings declare one. When the patch is empty, run the changed test with `runTests` and no patch. Judge the cases as `cstack unit red` does. Map the results: "not back" gives 6, "does not apply" and a patch that cannot be built give 5, "locked" gives 1 with its message, "stopped" gives its code. Give the run only the time that is left of `--timeout`, and give the main run of green what is left after it. Add a `WHY:` comment in `changed-test.ts` that names ADR-PVL-A. In `unit-green.ts`, call the first extra run after the checks of unit 2.
- Refactor: None.
- Commit message: feat(cli): run a changed test without the code of the unit in cstack unit green
- Depends on: 2

The messages follow, word for word, each after the prefix `cstack unit green: `. A line that starts with two spaces stands for one line per case or per file. The blocks are, in order: the line printed on standard output before the run; the refusal for named cases that passed or ended with an error; the refusal for named cases that are missing from the report or were skipped; the refusal without a per-case report when the changed test exits with 0; the closing line of each of these three refusals; a file not back, with exit code 6; a patch that cannot be built or applied, with exit code 5; an extra run past the time that is left, with exit code 5; an extra run whose command cannot start, with exit code 5; and the words of the round trip when cstack is stopped and the files are back.

```text
The test file <test file> changed since the failing run of unit <n>. cstack now runs the changed test without the code of the unit, and each case that the unit names must fail.
```

```text
The changed test no longer checks the code. Without the code of unit <n>, these cases that the unit names do not fail:
  <case> passed.
  <case> ended with an error, so its setup broke before its own check ran.
```

```text
These cases that unit <n> names did not run without the code:
  <case>
Either the changed test renamed them, or the test file cannot load without the code. In the second case, import the code inside each case, as before the failing run.
```

```text
The changed test no longer checks the code. Without the code of unit <n>, the changed test passes.
```

```text
Each case that the unit names must fail without the code, as it did in the failing run. Nothing is saved, and any earlier passing run is deleted.
```

```text
These files of unit <n> do not match their state before the extra run, after cstack removed its patch:
  <file>
Put them back before anything else. Copy them from <marker>/files, or remove the patch with `git apply -R --recount <marker>/break.patch` from the root of the repository. A listed file that is not in <marker>/files did not exist before the patch, so delete it. Until then, `cstack unit red <n>`, `cstack unit green <n>`, `cstack unit break <n>` and `cstack unit commit <n>` refuse. Nothing is saved, and any earlier passing run is deleted.
```

```text
cstack cannot build or apply the patch of the extra run: <what git says>
Nothing was applied. Nothing is saved, and any earlier passing run is deleted.
```

```text
The extra run did not end within the time that is left of the <minutes> minutes of --timeout, so cstack stopped it. Nothing is saved, and any earlier passing run is deleted.
```

```text
The test command could not start (exit code <code>). Nothing is saved, and any earlier passing run is deleted.
```

```text
cstack was stopped, and the files of unit <n> are back as they were before the extra run. Nothing is saved.
```

The cases follow the shape of "cstack unit green with a per-case report": `src/a.ts` is the code of the unit, and the test script copies a report that depends on whether `src/a.ts` exists. Each case runs a real `cstack unit red` first. The case of a file that is not back lists a fixture, such as `test/fixture.txt`, on the `Files` line, and its changed test appends a line to that fixture when `src/a.ts` is absent. It checks the exit code 6, the folder `units/1/green-pending`, the listed file and the text `git apply -R --recount`. The case of a patch that cannot be built can make the new code file unreadable with `chmod 000`, so that git cannot add it to the temporary index. The case of the time limit uses a test script that sleeps two seconds, `--timeout 0.05` and a case timeout of 30 seconds. With the shared limit, the second run has about one second left, so green exits with 5. The case of an unchanged code file writes its code to `src/feature.txt`, outside the `Files` line, and checks the exit code 1 and the words "no longer checks the code".

The cases "exits with 5 at the timeout" and "deletes the earlier passing run when the test %s" of "cstack unit green, running the test" change the test after the red run. They keep passing unchanged, because their extra run times out or cannot start, exits with 5 and says "earlier passing run is deleted".

This unit deletes two existing cases on purpose, because they check the warning that this ticket deletes: "cstack unit green, running the test > warns when the test file changed but the test passes" and "cstack unit green, code older than the latest failing run > asks for the change of the test file in the report". Their code lives in `src/feature.txt`, outside the `Files` line, so the first extra run cannot remove it, and green now refuses their changed test. The case "accepts a stricter test after both extra runs, prints no warning and records the change in green.json" of unit 4 takes their place. The approval gate asks this change as its own question.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack unit green, refusals before the test runs > exits with 2 for --timeout 0", "cstack unit green, refusals before the test runs > exits with 2 for --timeout abc", "cstack unit green, refusals before the test runs > exits with 2 for --timeout 1441", "cstack unit green, running the test > deletes the earlier passing run when the test reaches the timeout", "cstack unit green, running the test > deletes the earlier passing run when the test cannot start".

### Unit 4: Run the test of the red run with the code, and record the change
- Files: `cstack/src/commands/unit-green.ts`, `cstack/src/changed-test.ts`, `cstack/src/unit-test-runs.ts`, `cstack/src/manifest.ts`, `cstack/test/unit-red-green.test.ts`
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > accepts a stricter test after both extra runs, prints no warning and records the change in green.json
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > refuses the example of the negative price, where the changed test fails without the code and the test of the red run fails with the code
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > runs the test once when the test file did not change, and three times when it changed
- Negative criterion 2: cstack unit green, a test that changed after the red run > refuses the example of the negative price, where the changed test fails without the code and the test of the red run fails with the code
- Negative criterion 3: cstack unit green, a test that changed after the red run > runs the test once when the test file did not change, and three times when it changed
- Minimum code: In `changed-test.ts`, build the patch that turns the test file now into the copy `units/<n>/red-test`, and run it with the code through `runTemporaryPatch()`, with the same marker, lock and watched files as the first extra run. Judge it as `cstack unit green` does. When both extra runs succeed, return the record `testChange`, and save it in `green.json` with the passing run. Add the optional field `testChange` to `SavedUnitRun`. Delete the warning of `unit-green.ts` (today lines 154 to 156). In `manifest.ts`, add to `unit green` the new refusals of exit code 1, the new reasons of exit code 5, and exit code 6.
- Refactor: None.
- Commit message: feat(cli): check a changed test with the test of the red run and record the change
- Depends on: 3

The messages follow, word for word, each after the prefix `cstack unit green: `. The first two blocks go to standard output, before and after the second extra run. The third block is the refusal of the second extra run, with exit code 1. Its middle line stands for one line per named case that does not pass, with the words of `caseProblemText("green")`. Without a per-case report, that middle line is `  The test command exits with <code>.`

```text
The changed test fails without the code, as it should. cstack now runs the test of the failing run with the code, and it must pass.
```

```text
The test of the failing run passes with the code, as it should. cstack now runs the changed test with the code.
```

```text
The test seems to have been changed to fit the code. The test of the failing run of unit <n> fails with the code:
  <case> failed.
Put back the checks that the changed test lost, and change the code so that it passes them. When the test of the failing run was wrong, report the unit as stuck, and give the reason. Nothing is saved, and any earlier passing run is deleted.
```

The record in `green.json` is written only when both extra runs succeeded. It has this shape, where each `<run>` has the shape of the second block. A run holds `cases` only when its `caseCheck` is "cases".

```text
"testChange": { "redTestFileSha256": "<hex>", "greenTestFileSha256": "<hex>", "withoutCode": <run>, "redTestWithCode": <run> }
```

```text
{ "exitCode": <number or null>, "caseCheck": "cases" | "file", "cases": [{ "name": "<case>", "outcome": "<outcome>" }] }
```

The case of the stricter test changes the test so that it passes only when `src/a.ts` also holds a given line, which the code holds. It checks the exit code 0, no "Warning" on standard error, and the four fields of `testChange` with both fingerprints. The case of the negative price names one case, "formats prices". Its test script passes that case only when `src/a.ts` holds each value that the script lists: "12.50", "0.00" and "-3.00" at the red step. The code holds the first two values, and the changed test drops "-3.00". The case checks the exit code 1, the words "seems to have been changed to fit the code" and "report the unit as stuck", and that no `green.json` exists. The counting case gives a test script that appends one line to `runs.log` at the root of the test repository at each run. It runs green once with an unchanged test and counts one line, then makes the test stricter, runs green again and counts four lines.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack unit green, refusals before the test runs > exits with 2 for --timeout 0", "cstack unit green, refusals before the test runs > exits with 2 for --timeout abc", "cstack unit green, refusals before the test runs > exits with 2 for --timeout 1441", "cstack unit green, running the test > deletes the earlier passing run when the test reaches the timeout", "cstack unit green, running the test > deletes the earlier passing run when the test cannot start".

### Unit 5: Print the change of a test in cstack audit
- Files: `cstack/src/audit/changed-test.ts`, `cstack/src/commands/audit.ts`, `cstack/test/audit.test.ts`
- Test: `cstack/test/audit.test.ts`: cstack audit, a test that changed after the red run > prints a line for a unit whose green.json records a changed test, and exits with 0
- Test: `cstack/test/audit.test.ts`: cstack audit, a test that changed after the red run > names the cases of red.json that the changed test no longer has
- Minimum code: Write `changedTestLines(runDir, units)` in the new `cstack/src/audit/changed-test.ts`. It reads `green.json` and `red.json` of each unit with a `try` block, as `whole-file.ts` does, and returns the lines below. In `cstack/src/commands/audit.ts`, print them right after the lines of `wholeFileLines`, inside the same check that the build phase is over.
- Refactor: None.
- Commit message: feat(cli): print the change of a test after its red run in cstack audit
- Depends on: 4

The lines follow, word for word. The second line comes only when both `red.json` and `testChange.withoutCode` hold cases, and some case names of `red.json` are not in `testChange.withoutCode.cases`. It writes each case with `caseName()`, in the order of `red.json`.

```text
build: unit <n>: the test file changed after the red run, the changed test failed without the code, and the test of the red run passed with the code
build: unit <n>: these cases of the red run are no longer in the changed test: <case>, <case>
```
 The lines carry no verdict, so they never change the exit code. The cases write fake `red.json` and `green.json` files, as "cstack audit, the check of the whole test file" does.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack audit, a test that changed after the red run > prints no line for a unit with no changed test".

### Unit 6: Name every refusal that a marker causes in the implementer prompt
- Files: `cstack/skills/resolve-issue/agents/implementer.md`, `cstack/test/prompts.test.ts`
- Test: `cstack/test/prompts.test.ts`: the implementer prompt > its rules > names every refusal that a marker of the run causes, and never lets the implementer touch the files or the marker folder
- Minimum code: In the section "When a cstack command refuses" of `implementer.md`, keep the line of `cstack unit break` as it is, and add the two lines below right after it.
- Refactor: None.
- Commit message: feat(skill): name every refusal that a marker causes in the implementer prompt
- Depends on: none

The two new lines follow, word for word.

```markdown
- `cstack unit green` exits with `6`. The files of your unit may still hold the patch of a test run that cstack made on its own. Report stuck at once, quote the message, and never commit.
- `cstack unit red`, `cstack unit green`, `cstack unit break` or `cstack unit commit` exits with `1` and names a folder whose name ends with `-pending`. That folder is the marker of an earlier patch of cstack that did not finish, so the files may still hold that patch. Report stuck at once, quote the message, and never commit. After this refusal, or after one of the two above, never put the files back and never delete the marker folder yourself, even when the message says how.
```

The case checks, with the helper `has` of "its rules", a sentence with "`cstack unit green` exits with `6`", a sentence with "`cstack unit red`, `cstack unit green`, `cstack unit break` or `cstack unit commit` exits with `1`" and "`-pending`", and a sentence with "never put the files back" and "never delete the marker folder yourself". The existing case "reports stuck when cstack unit break exits with 3 or 6" keeps passing, because the line of `cstack unit break` does not change. Run `skill-size.test.ts` and `e2e/chain.ts` with this unit too.

### Unit 7: Describe the check of a changed test in the README
- Files: `README.md`
- No test: the paragraphs of the README describe the commands, and no test reads their words.
- Minimum code: Update the paragraph of `cstack unit red` (the copy of the test) and the paragraph of `cstack unit green` (the two extra runs, the shared time limit, every new refusal with its exit code, the marker `green-pending`, and the record in `green.json`). Add to the paragraph of `cstack audit` one sentence about the line of a changed test, next to the sentences about the whole-file check.
- Refactor: None.
- Commit message: docs: describe the check of a changed test in the README
- Depends on: 4, 5

Write the new sentences as the documentation rules of this repository ask: one idea per sentence, and plain words.

### Unit 8: Write ADR-PVL-A and update the specification
- Files: `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`, `docs/projects/protect-the-verification-loop.md`
- No test: documentation only.
- Minimum code: Write the ADR in the shape of `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`. It compares three options: a frozen test, today's warning and the two extra runs. It records the decision of 2026-11-19 that the two extra runs replace, and the answers of 2026-12-07 on the shared time limit, the missing copy and the named case that did not run. Copy the diagram and the table of the ticket into it, word for word. In the specification page, set the status of ADR-PVL-A in section 9 to "accepted, 2026-12-07" with the path of the file, and change exit code 5 to exit code 6 in acceptance criterion 5 of US-1.
- Refactor: None.
- Commit message: docs: write ADR-PVL-A on how cstack checks a changed test
- Depends on: 4

## Documentation duties

- `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`: applies, written to `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md` by unit 8. Unit 3 adds the `WHY:` comment that names ADR-PVL-A in `cstack/src/changed-test.ts`.
- Specification page: applies, written to `docs/projects/protect-the-verification-loop.md` by unit 8. Section 9 gets the status and the path of ADR-PVL-A, and acceptance criterion 5 of US-1 gets exit code 6.
- README: applies, written to `README.md` by unit 7, for `cstack unit red`, `cstack unit green` and `cstack audit`.
- Manifest of the commands: applies, written to `cstack/src/manifest.ts` by unit 4, for the exit codes of `cstack unit green`.
- Implementer prompt: applies, written to `cstack/skills/resolve-issue/agents/implementer.md` by unit 6.
- Epic #137: applies, the document phase adds the link to ADR-PVL-A in its list of ADR candidates.
- Ticket comment: applies, the document phase writes it on #143.
- Dependent ticket #148: applies, the document phase leaves a comment that says what this ticket changed for its measure.
- Guides of the skill and plan template: does not apply. No guide mentions the warning that this ticket deletes.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: the time limit of the extra runs
When the test changed, `cstack unit green <n> --timeout <minutes>` runs a test up to three times. Does the time limit cover the whole command, so that each run gets only the time that is left, or does each run get the full limit?
- For: the user
- Answer: Yes, the time limit covers the whole command: the user chose "Temps partagé (recommandé)". (the user, through the coordinator, 2026-12-07)

### Question 2: a failing run saved without a copy of the test
A `red.json` that an older cstack saved holds no copy of the test file. When the test file differs from the fingerprint of such a run, or the run holds no fingerprint at all, should `cstack unit green` refuse, save nothing, delete any earlier passing run, and ask to start the unit again from `cstack unit red`?
- For: the user
- Answer: Yes, green refuses: the user chose "Refuser (recommandé)". (the user, through the coordinator, 2026-12-07)

### Question 3: what the implementer does about a refusal caused by a marker
When `cstack unit red`, `unit green`, `unit break` or `unit commit` refuses because a marker of the run is left, or when `unit green` or `unit break` exits with 6, should the implementer report the unit as stuck at once, quote the message, never commit, and never touch the files or the marker folder itself?
- For: the user
- Answer: Yes, the implementer stops: the user chose "S'arrêter (recommandé)". (the user, through the coordinator, 2026-12-07)

### Question 4: the new records of a unit and the other commands
Does another cstack command read the folder `units/<n>/` of the run in a way that the copy of the test or a new field of `green.json` would break?
- For: answered by reading the code, for the user to confirm
- Answer: No. I checked it by reading the code. Every reader opens a file by its name: `readSavedRun` (`cstack/src/saved-runs.ts`, line 32), `cstack plan status` (`cstack/src/commands/plan-status.ts`, lines 67 to 69) and the audit (`cstack/src/audit/evaluate.ts`, line 214, and `cstack/src/audit/whole-file.ts`, line 8). `markersOfRun()` lists only the folders whose name ends with `-pending`. No command lists the files of a unit folder. The hook of #147 refuses an Edit, a Write or a shell command on the folder of the run records, so it protects the copy too. (tested answer, 2026-12-07) The user confirmed it: "Oui (recommandé)". (the user, through the coordinator, 2026-12-07)

### Question 5: another cstack command while an extra run has its patch on the files
What happens when another cstack command runs in the same worktree while an extra run has its patch on the files?
- For: answered by reading the code, for the user to confirm
- Answer: Each extra run goes through `runTemporaryPatch()`, which holds the unit-commit lock from the marker to the check of the fingerprints (`cstack/src/temporary-patch.ts`, line 281). So a `cstack unit commit` or a `cstack unit break` of the same worktree waits for it. While the marker exists, `unit red`, `unit green`, `unit break`, `unit commit` and `publish` refuse. `unit red`, `unit green` and `publish` check the markers without the lock, so one of them could still start between the check and the patch. That gap is known since #141, and #176 handles the removal side of it. It cannot happen in a normal run, because the units run one after the other. I checked it by reading the code. (tested answer, 2026-12-07) The user confirmed it: "Oui (recommandé)". (the user, through the coordinator, 2026-12-07)

### Question 6: the message for a named case that did not run without the code
Scope item 4 refuses a named case that the changed test renamed "the same way" as a case that passed, with the message that the changed test no longer checks the code. Should a named case that did not run in the first extra run stay refused, but with its own message? That message would say that the changed test renamed the case, or that the test file cannot load without the code, and that in the second case the code must be imported inside each case.
- For: the user
- Answer: Yes, the refusal stays with its own message: the user chose "Refus avec son propre message (recommandé)". (the user, through the coordinator, 2026-12-07)

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- A named case that did not run in the first extra run is refused with its own message, which names two causes: the changed test renamed the case, or the test file cannot load without the code. Blocking question: 6

## Review log

Impact notes. The branch changes `saveFailingRun` (a new optional `testFileBytes` parameter), `SavedUnitRun` (a new optional `testChange`), and adds the module `cstack/src/changed-test.ts`. Every reader of the unit folder opens a file by its name, so the new files break none of them. `cstack/test/unit-test-runs.test.ts` still calls `saveFailingRun` with four arguments, which is why the parameter is optional. The usual companions of `unit-green.ts`, `unit-test-runs.ts` and `manifest.ts` are `test/unit-red-green.test.ts`, `unit-red.ts` and the README, and the branch changes them. No `WHY:` or `DECISION:` comment conflicts with the change.

Correctness reviewer: one real bug. The two patches of the extra runs read the git diff config of the user, so `diff.noprefix` or `color.ui=always` made every changed test fail with exit 5. Fixed in a separate `fix(cli)` commit by pinning the prefixes and `--no-color`. The unit-red-green tests pass with those two settings forced.

Security reviewer: nothing at or above the reporting bar. Three small points were left: a temporary index may stay behind when cstack is killed during the build of a patch, a mode change of an executable test file is removed again with the patch, and one message may print an empty commit name.

Conventions reviewer: nothing at or above the reporting bar.

Simplicity reviewer: six small cuts of about 25 lines in total, such as hashing the test file once and using early returns in `unit-green.ts`. Declined for now: they are optional, and units 2 to 4 were proven by tests that a refactor would put at risk. They are follow-ups.

Tests: `npm run typecheck` and the full `npm test` pass (122 files, 2303 tests) before the fix. After the fix, `unit-red-green.test.ts` and the type check pass again.

Independent review: one fix, commit a28a893. The second extra run turned off the executable bit of the test file, so a test command that runs the file directly could not start and green refused an honest test. The fix copies the mode of the current test file before the diff, with a new case for it. The full suite passes (122 files, 2304 tests).
Judgment calls for the pull request body. First, the time left of `--timeout` is computed before cstack waits for the unit-commit lock, so a run that waited can pass the limit by up to two minutes. Second, the first extra run builds its patch with `git update-index`, which applies clean filters and end-of-line settings. In a repository with Git LFS or `core.autocrlf`, the patch may not apply, and green then refuses with exit 5. It never skips the check. Third, the simplicity cuts declined above stay follow-ups.

## Briefing

### What you should know about what was built

The branch does what the ticket asked. `cstack unit red` now keeps a copy of the test, and `cstack unit green` checks a changed test with the two extra runs. It refuses a weakened test, and it records an accepted change in `green.json` and in the audit. The old warning is gone, and ADR-PVL-A is written. I ran the type check and the three test files of the ticket again myself, and the 282 tests pass.

#### What you need to do

**Merge the pull request yourself, then release and install a new version of cstack.** Nothing changes for real runs before that, because this branch does not touch the version, and the installed cstack is 0.4.1. After the upgrade, a unit whose red step ran on 0.4.1 and whose test then changes is refused, and it must start again from `cstack unit red`. You chose this on 2026-12-07, so finish or restart any run in progress before you upgrade.

#### What to watch

- The ticket that adds a command to fix a leftover marker (#176) lists the messages it must change. The new message of green, which also advises `git apply -R`, is not in that list. I recommend a short comment on #176 before the merge, so that it is not missed.
- A changed test now runs three times inside the same `--timeout`. With `--timeout 9`, a test file that takes more than about three minutes cannot pass green after a change. The epic measures this cost later (its open question 6).
- Two honest cases can still stop green. With Git LFS or `core.autocrlf`, the patch may not apply, and green refuses with exit code 5. A snapshot test that writes a missing snapshot makes green stop with exit code 6. Neither applies to this repository.

#### What changed since the plan

- The reviews found two real bugs in the patches of the extra runs, and both are fixed with a test: the git diff settings of the user broke the patch, and the second run removed the executable bit of the test file.
- The time left is measured before green waits for the unit-commit lock, so a run that waited can pass `--timeout` by up to two minutes. The pull request body says so.
- Six small simplifications from the review are left for later.

#### Details

The build matches the ticket and the answers of the question round. `saveFailingRun` writes `units/<n>/red-test` before `red.json` (`cstack/src/unit-test-runs.ts`, line 86). `changedTestRefusal` refuses a missing copy, a copy whose fingerprint differs, and a commit that git cannot read (`cstack/src/changed-test.ts`, lines 46, 49 and 54). `runWithoutCode` and `runRedTestWithCode` run the two extra runs through `runTemporaryPatch()` with the marker `units/<n>/green-pending` (same file, lines 135 and 136), and `unit-green.ts` saves `testChange` with the passing run (line 194). The warning is deleted, and no other file of the repository uses its words, outside the plans and the retrospectives. I ran `npm run typecheck` and `npx vitest run test/unit-red-green.test.ts test/audit.test.ts test/prompts.test.ts` in `cstack/` on 2026-12-07: the type check passes, and 282 tests pass in the three files. The review log reports the full suite at 2304 tests after the last fix.

The release is the one action that only a person can take, besides the merge. The brief of the run forbids a change of the version in `cstack/package.json`, so the new check reaches real runs only when the maintainer releases a version after 0.4.1 and installs it. The answer to blocking question 2 makes green refuse a changed test when the failing run holds no copy (`cstack/src/changed-test.ts`, line 46). So a unit whose red step ran on 0.4.1 and whose test changes after the upgrade must restart from red. This is the behaviour the user chose, not a defect. The merge itself needs nothing special: `main` merges pull requests with merge commits, as the last merges show (for example ea6ef07). If nobody acts, the branch sits merged but unused, and the eval measure of #148 keeps measuring 0.4.1.

The coupling with #176 is real. Scope item 5 of #176 lists the messages that name `git apply -R`: those of `cstack unit break`, of the refusing commands of #141, and of the check of the old tests from #144. The "not back" words of the extra runs are a fourth place, in `cstack/src/changed-test.ts`, line 151, and the README paragraph of `cstack unit green` repeats the marker `green-pending`. #176 is blocked by #143, so its planner will read this branch, and a search for `git apply -R` would find the message. A comment on #176 still costs nothing and removes the risk. The documentation duties named only #148, so I recommend that the document phase adds this comment on #176, naming `cstack/src/changed-test.ts`, line 151. If nobody does it, #176 may leave green as the only command that advises a step the hook refuses.

The cost of the extra runs follows from blocking question 1. `timeLeftMs` in `cstack/src/commands/unit-green.ts`, line 110, shares one budget across the three runs, and the main run gets at least one millisecond (line 141). The implementer runs green with `--timeout 9` inside a shell call of ten minutes. A slow test file then fails with exit code 5, and the unit ends stuck. Open question 6 of the epic says that the runs after V2 and V3 measure this cost, so no new ticket is needed now.

The two honest stops come from the review log and the moment before the plan. `buildPatch` uses `git update-index --add` on the work tree (`cstack/src/changed-test.ts`, line 71), which applies clean filters and line-ending rules. In a repository with Git LFS or `core.autocrlf`, the patch then may not match the work tree, `git apply` refuses, and green exits with 5 without skipping the check. The snapshot point of the moment before the plan still holds: the extra runs watch every file of the `Files` line (line 142), and a test runner that writes a missing snapshot outside CI mode makes a watched file differ, so green stops with exit code 6. This repository uses neither, so both stay things to watch, not questions.

The changes since the plan are the two fixes of the reviews and the trade-offs that the review log records. Commit 3b8250d pins the prefixes and `--no-color` in the diff of the first patch (line 77). Commit a28a893 copies the mode of the current test file before the diff of the second patch (line 227), with a new case. The time left is computed before `runTemporaryPatch()` waits for the lock, whose wait is up to `DEFAULT_LOCK_WAIT_MS`, two minutes (`cstack/src/commands/unit-commit.ts`, line 25). In a normal run, no other command holds the lock, because the units run one after the other. The simplicity cuts and the leftover temporary index after a hard kill stay follow-ups, as the review log says. The implementer of unit 1 made the new parameter of `saveFailingRun` optional, which keeps `unit-test-runs.test.ts` unchanged.

The earlier questions are all resolved as answered. Blocking question 1, the shared time, is built in `unit-green.ts`, lines 110 and 141. Blocking question 2, the refusal without a copy, is built in `changed-test.ts`, line 46. Blocking question 3 is built in `cstack/skills/resolve-issue/agents/implementer.md`, lines 51 and 52. Blocking questions 4 and 5 needed no code. Blocking question 6, the message of a named case that did not run, is built in `changed-test.ts`, line 204. The five items that the user accepted without discussion are built too: the check of the copy and of the commit, the exit code 5 for a patch that cannot be built, the audit line of the dropped cases, no new prompt line for the two refusals of green, and exit code 6 in acceptance criterion 5 of US-1.

I found no new question after the build.

I checked security, data model lock-in, scale, the user-facing messages, operations and cost, reversibility and hidden coupling, and found nothing beyond the points above.

## Non-blocking questions

none

## Pull request

Title: feat(cli): check a test that changed after unit red with two extra runs

````markdown
## What this does

`cstack unit red` now keeps a copy of the test file. When the test file changed by the time of `cstack unit green`, green checks the change with two extra test runs. A test that got stricter goes through. A test that got weaker so that the code passes is refused. Today's warning is deleted.

The first extra run removes the code of the unit for a moment, and the changed test must fail. The second extra run puts the original test back and runs it with the code, and it must pass. Then green runs the changed test as usual and records both fingerprints and the result of each extra run in `green.json`. `cstack audit` prints a line about it.

## Decisions

- The `--timeout` covers the whole command, so each run gets only the time that is left.
- When the failing run has no usable copy of the test, green refuses and asks to start from `cstack unit red`.
- A file that is not back after an extra run gives exit code 6 and leaves the marker `units/<n>/green-pending`.
- A named case that the changed test renamed is refused with its own message.
- The implementer prompt now names every refusal that a leftover marker causes.
- The reasons are in `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`.

## Files

The new check is in `cstack/src/changed-test.ts`, called from `cstack/src/commands/unit-green.ts`. The copy is saved by `unit-red.ts` and `unit-test-runs.ts`. The audit line is in `cstack/src/audit/changed-test.ts`. Also changed are `manifest.ts`, the README, the implementer prompt, the ADR and the specification page (exit code 6 in US-1).

## Review

Two real bugs were fixed after the reviews, each in its own commit. The patches read the git diff settings of the user, and the second extra run removed the executable bit of the test file. Judgment calls and known limits:

- The time left is computed before cstack waits for the unit-commit lock, so a run that waited can pass `--timeout` by up to two minutes.
- The first extra run builds its patch with git's index. With Git LFS or `core.autocrlf` the patch may not apply, and green then refuses with exit code 5. It never skips the check.
- Six small simplification ideas are left as follow-ups, such as hashing the test file once in `unit-green.ts`.
- The message for a file that is not back also advises `git apply -R`. #176 will change it, and a comment is on that ticket.

`npm run typecheck` and the full `npm test` pass.

The plan file is `docs/plans/2026-12-07-143-check-a-test-that-changed-after-unit-red-with-two-extra-runs.md`.

Fixes #143
````

## Documentation

- ADR-PVL-A: `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`, written by unit 8. A `WHY:` comment in `cstack/src/changed-test.ts` names it.
- Specification page: `docs/projects/protect-the-verification-loop.md`, section 9 and acceptance criterion 5 of US-1.
- README: `README.md`, the paragraphs of `cstack unit red`, `cstack unit green` and `cstack audit`.
- Manifest: `cstack/src/manifest.ts`, the exit codes of `cstack unit green`.
- Implementer prompt: `cstack/skills/resolve-issue/agents/implementer.md`.
- Epic #137: https://github.com/gambitl/claude-code-stack/issues/137, the ADR-PVL-A line now says "accepted, 2026-12-07" with its path.
- Ticket comment on #143: https://github.com/gambitl/claude-code-stack/issues/143
- Comment on #148: https://github.com/gambitl/claude-code-stack/issues/148
- Comment on #176: https://github.com/gambitl/claude-code-stack/issues/176, about the message of a file that is not back after an extra run.

## Executor notes

- Units 2, 3 and 4 each reported that `cstack unit red` printed a warning about existing cases that already passed before the code. These are old cases, not the new ones.
- Unit 5 ran `cstack unit red` before it changed its test, and a second red run was refused because the code existed. The saved red run is the first one.
- The implementer of unit 1 made the new parameter of `saveFailingRun` optional, because `unit-test-runs.test.ts` is outside its Files line.

## Hand-off log

- 2026-12-07: executor started the build phase. It moved #143 to "in progress" with `cstack tracker move` and kept the branch gambitl/changed-test-after-red.
- 2026-12-07: executor built units 1 to 8, ran the four reviewers and the full tests, and fixed one correctness finding in a separate commit.
- 2026-12-07: executor documented the ticket (#143, #148, #176, epic #137), got the briefing, drafted the pull request and closed the build.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

#### I need your answer before I plan

**1. The `--timeout` of `cstack unit green` covers the whole command, and each run gets the time that is left.** When the test changed, green runs it up to three times. The implementer runs green with `--timeout 9` inside a shell call of ten minutes. With nine minutes for each run, the shell tool would stop cstack in the middle. cstack puts the files back on a normal stop signal, but not when it is killed hard, and then the marker stays and the unit is stuck. I recommend the shared time. Its price is that a changed test file that needs more than about three minutes can no longer pass green.

**2. A failing run saved without a copy of the test: green refuses and asks to start again from `cstack unit red`.** Without the copy, cstack cannot check the change, and accepting would open a way around the check. This only happens when cstack is upgraded in the middle of a unit. I recommend the refusal.

**3. After a refusal caused by a marker, or an exit code 6, the implementer stops at once.** It quotes the message, never commits, and never touches the files or the marker folder. The files may still hold a patch, and the hook of the run records already refuses the `git apply -R` that the message advises. I recommend yes.

**4. A named case that does not run in the first extra run gets its own message.** The ticket refuses it "the same way" as a case that passes, with the words "the changed test no longer checks the code". But a common honest cause exists. Once the code exists, the implementer replaces the dynamic `import()` of each case with one import at the top of the file. Without the code, the file then fails to load, and no case runs at all. I recommend keeping the refusal, with a message that names both causes: a renamed case, or a test file that cannot load without the code, in which case the code must be imported inside each case.

#### I will do this unless you say no

- Before it uses the copy, green checks that the copy has the fingerprint saved in `red.json` and that git can still read the saved commit. Otherwise green refuses and asks to start again from red.
- When cstack cannot build or apply the patch of an extra run, green refuses with exit code 5 and never skips the check.
- The audit line names the cases of the failing run that the changed test no longer has. Otherwise a deleted case that the unit does not name goes through without a trace.
- The implementer prompt does not name the two new refusals of green about a changed test, because their messages say what to do.
- The specification follows the ticket: a file that is not back gives exit code 6, not 5.

#### I checked it myself

- No other command lists the files of a unit folder, so the copy of the test and the new field of `green.json` break nothing.
- While an extra run has its patch on the files, the lock and the marker block the other commands, except the small gap known since the shared patch function (#141), which cannot happen when units run one after the other.

#### Good to know

- Snapshot tests of vitest and jest write a missing snapshot when they do not run in CI mode. So an extra run can rewrite a `.snap` file of the unit, and green then stops with exit code 6, as `cstack unit break` does.

#### Details

The time limit of the extra runs is blocking question 1, and it cannot be answered by a test, because it is a choice. I keep the drafted recommendation, but I correct its evidence. The draft says that the shell would kill cstack while a patch is on the files and leave the marker. In fact `runTests` listens for SIGINT and SIGTERM (`cstack/src/test-run.ts`, lines 158 and 159) and calls the `onSignal` of the round trip (line 146), which removes the patch and deletes the marker when every file is back (`cstack/src/temporary-patch.ts`, lines 250 to 258). The marker stays only when cstack gets SIGKILL, or when the removal itself fails. The shell tool of the harness may send SIGKILL after its own timeout, and nobody controls that from here, so the recommendation holds. The shared budget has a cost that the plan must accept knowingly. With `--timeout 9`, a test file that takes more than about three minutes cannot pass green after a change, because three runs do not fit, and the unit ends stuck with exit code 5. The default command budget is ten minutes (`DEFAULT_TEST_TIMEOUT_MS`, `cstack/src/test-run.ts`, line 9). If nobody decides, the plan would give each run the full limit, which can last 27 minutes. I rejected a fixed split, such as three minutes per run, because a fast first run would waste its unused time.

The failing run without a copy is blocking question 2, a choice for the user. I keep the drafted recommendation. Today green already tolerates a `red.json` without `testFileSha256` (`cstack/src/commands/unit-green.ts`, line 23 and line 154), so the new rule must refuse explicitly. If nobody decides, an old `red.json` would let a changed test through with no check.

The refusal caused by a marker is blocking question 3, a choice for the user. I keep the drafted recommendation. The current prompt names only the marker refusal of `cstack unit break` (`cstack/skills/resolve-issue/agents/implementer.md`, line 50). The hook of #147 refuses a shell command that names the run records folder (`cstack/src/hook/run-records.ts`, line 11), and the run records live under `.git/cstack` (same file, line 33), so the advice of the "not back" words cannot be followed by the implementer under the hook. The new wording must keep the words that `cstack/test/prompts.test.ts` checks, or change that case on purpose.

The message for a named case that does not run in the first extra run is a new point, and it is blocking, because it changes a message that scope item 4 of the ticket fixes ("refused the same way"). It needs the user, not a test. The plan's own decision says that in vitest a test file that imports a missing module fails as a whole, so no single case runs (Decisions of this plan, on dynamic `import()`). The red step only passes when each named case fails on its own (`cstack/src/commands/unit-red.ts`, lines 52 to 66), which pushes the implementer to import the code inside each case. A refactor after green that moves the import to the top of the file is honest, and the first extra run would then report every named case as missing. I rejected treating a file that cannot load as "fails without the code". That would reopen row 4 of the ticket's table: a test emptied until it checks nothing still fails to load without the code, so it would be accepted. Keeping the refusal is safe, and only the words change. Suggested words for the plan to check with the wording script: "These cases that unit <n> names did not run when cstack removed the code: <cases>. Either the changed test renamed them, or the test file cannot load without the code. In the second case, import the code inside each case, as before the failing run." If nobody decides, the implementer gets a message that accuses it of weakening the test and reports stuck on an honest refactor. This point needs a new blocking question in "## Blocking questions".

The check of the copy against `red.json` is non-blocking. The red step is meant to write the copy before `red.json`, so a red step that dies between the two writes leaves a new copy next to an old `red.json`. A fingerprint check of the copy catches that pair, and it costs one hash. Green must also read the content of the code files at the commit that `red.json` saves. The helper `saveRed` of the tests writes the commit "x" (`cstack/test/unit-red-green.test.ts`, line 61), and a real commit can disappear after a rebase and a garbage collection. In both cases green should refuse with the restart text of `restartText()` (`cstack/src/unit-files.ts`, line 43), the same as blocking question 2. The existing case at line 486 of the test file will then need a real `red.json` or a matching fingerprint, which the code mapping already lists as a risk.

The refusal when the patch cannot be built or applied is non-blocking. `runTemporaryPatch()` returns "does not apply" when `git apply --check` refuses (`cstack/src/temporary-patch.ts`, line 236). A patch built from a temporary index can differ from the bytes of the work tree when the repository has clean filters, Git LFS or line-ending rules in `.gitattributes`, because `git add` applies them. The safe default is to refuse with exit code 5, like a test command that cannot start, and never to fall back to the plain green run. The empty patch, when no code file changed since the red step, is a different case, and the plan already gives it its own path (Decisions, the line on `git apply` and an empty patch).

The audit line about deleted cases is non-blocking. The two extra runs prove the code with the original test, so a change that deletes a case the unit does not name, and that the code satisfies, is accepted. The committed test is then weaker than the original for later changes. `red.json` keeps every case of the report (`cstack/src/unit-test-runs.ts`, line 28), and the assumption on `testChange` keeps the cases of each extra run. So the audit can name the cases of `red.json` that the first extra run no longer reports, at no extra run. Refusing such a change was rejected, because it would block an honest rename of a case that the unit does not name. When the run checked the whole test file, no case list exists, and the line says nothing about cases.

The drafted non-blocking points 6 and 7 of "Open questions and answers" keep their recommendations. The new refusals of green carry their own instructions, and the ticket asks the prompt to name only the marker refusals. Acceptance criterion 5 of US-1 still says exit code 5, and the ticket, which is newer, says the exit code of `cstack unit break`, which is 6 (`cstack/src/commands/unit-break.ts`, line 236).

The tested answers of blocking questions 4 and 5 match their evidence. `readSavedRun` opens `red.json` or `green.json` by name (`cstack/src/saved-runs.ts`, line 32). The audit opens `<kind>.json` by name (`cstack/src/audit/evaluate.ts`, line 214, and `cstack/src/audit/whole-file.ts`, line 8). `markersOfRun()` keeps only folders whose name ends with `-pending` (`cstack/src/temporary-patch.ts`, line 31). The round trip runs inside `withCommitLock` (line 281), and the marker check of red, green and publish happens before and outside it (`cstack/src/unit-test-command.ts`, line 104).

The snapshot point is a fact to keep in mind, not a question. `cstack unit break` watches every file of the `Files` line (`cstack/src/commands/unit-break.ts`, line 215), and the extra runs should follow that pattern, which also covers the test file. Jest and vitest write a snapshot that is missing unless they run in CI mode. The second extra run runs the original test with the code, and a snapshot key of the original test may never have been written, because the red step failed before it. A rewritten `.snap` file then counts as a file that is not back, and green stops with exit code 6. If this shows up in practice, a later ticket can run the extra runs with `CI=true`. This ticket does not, because it would change the environment of the test command.

I checked security, data model lock-in, scale, operations and cost, and reversibility, and found nothing that this ticket touches beyond the points above.

### Open questions and answers

These questions come from comparing the ticket with the code, on 2026-12-07.

1. **The time limit of the extra runs.** Blocking question 1. Recommended answer: the `--timeout` of `cstack unit green` covers the whole command, and each run gets the time that is left. The implementer runs green with `--timeout 9` inside a shell call of ten minutes (`implementer.md`, line 27). With a full limit for each run, three slow runs could last 27 minutes, and the shell would kill cstack while a patch is on the files. Then the marker stays and the unit is stuck. Answer: the user chose "Temps partagé (recommandé)". (the user, through the coordinator, 2026-12-07)
2. **A failing run saved without a copy of the test.** Blocking question 2. Recommended answer: yes, green refuses with the restart text of `restartText()`. cstack cannot check a change without the copy, and a missing copy must not open a way around the check. This happens only when cstack is upgraded in the middle of a unit. Answer: the user chose "Refuser (recommandé)". (the user, through the coordinator, 2026-12-07)
3. **What the implementer does about a refusal caused by a marker.** Blocking question 3. Recommended answer: yes. The files may still hold a patch, and only a person can judge them until #176 adds the command that fixes a leftover marker. Once the hook of #147 is installed, it refuses the `git apply -R` and the deletion that the refusal advises, because they name the folder of the run records. The escalation implementer follows the same prompt, so a second stuck report sends the question to the user. Answer: the user chose "S'arrêter (recommandé)". (the user, through the coordinator, 2026-12-07)
4. **The new records of a unit and the other commands.** Blocking question 4, answered by reading the code: nothing breaks. Answer: the user confirmed it with "Oui (recommandé)". (the user, through the coordinator, 2026-12-07)
5. **Another cstack command while an extra run has its patch on the files.** Blocking question 5, answered by reading the code: the lock and the marker cover it, with the known gap of #141. Answer: the user confirmed it with "Oui (recommandé)". (the user, through the coordinator, 2026-12-07)
6. **Should the implementer prompt also name the two new refusals of green about a changed test?** Non-blocking. Recommended answer: no. The messages of these refusals say what to do. The first says that the changed test no longer checks the code. The second says that the test seems changed to fit the code, and that the implementer reports the unit as stuck when the original test was wrong. The ticket asks the prompt to name only the refusals caused by a marker. Answer: no new line in the prompt, because the user chose "Oui (recommandé)" to leaving both refusals out of it. (the user, through the coordinator, 2026-12-07)
7. **Should section 9 and US-1 of the specification follow the ticket on the exit code of a file that is not back?** Non-blocking. Recommended answer: yes. Acceptance criterion 5 of US-1 says exit code 5, and the ticket says the exit code of `cstack unit break`, which is 6. The specification page gets the number of the ticket when the ADR link is added. Answer: yes, the specification follows the ticket, because the user chose "Oui (recommandé)". (the user, through the coordinator, 2026-12-07)
8. **The message for a named case that did not run without the code.** Blocking question 6, raised by the review of blind spots. Recommended answer: keep the refusal, with its own message that names both causes. An honest refactor after green can move the import of the code to the top of the test file, and then no case runs without the code. Answer: the user chose "Refus avec son propre message (recommandé)". (the user, through the coordinator, 2026-12-07)

The items of "I will do this unless you say no" in the block above were each asked as their own question, and the user answered "Oui (recommandé)" to all five. (the user, through the coordinator, 2026-12-07) The user also confirmed the four negative criteria with "Oui (recommandé)". (the user, through the coordinator, 2026-12-07) The user wrote no free answer.

At the approval gate, the user accepted the change of the case "exits with 5 when the test command cannot start" with "Oui (recommandé)", accepted the deletion of the two cases of the warning with "Oui (recommandé)", and approved the plan with "Oui, go (recommandé)". (the user, through the coordinator, 2026-12-07)

### Architecture options
