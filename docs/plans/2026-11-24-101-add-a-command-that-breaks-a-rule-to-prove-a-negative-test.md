# Plan: #101 — R3-4: Add a command that breaks a rule to prove a negative test

Format: cstack-plan/1
Written by: cstack 0.3.2
Date: 2026-11-24
Ticket: https://github.com/gambitl/claude-code-stack/issues/101
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/refocus-and-quality-guards.md`), ADRs in `docs/decisions/`
Branch: gambitl/unit-break
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-11-24T13:47:57+01:00
Ready for review at: 2026-11-24T14:41:23+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Add a command that breaks, for a moment, the rule that a negative test protects, checks that this test then fails, and puts the code back.

- **What the title means**: A negative test checks that something forbidden is refused, for example that the wrong role cannot delete a record. A patch is a file that describes a small change to other files. Here the patch breaks the rule on purpose. If the negative test still passes, it does not test that rule.
- **Why we are doing it**: In one earlier run, a negative test proved the wrong rule. One review caught it in one run, and missed it in the other. Breaking the rule on purpose catches it every time.
- **For the user**: Every negative criterion of a ticket is proven by a test that really fails when its rule is broken.

**Goal.** This ticket adds a `cstack` command that applies a breaking patch, runs the test file of the negative test, checks that this test fails, and removes the patch. `cstack unit commit` then refuses a unit while this step is missing for one of its negative criteria.

### Where things are today (read first)

* **`cstack unit commit`**: `cstack/src/commands/unit-commit.ts` → `checkUnit()` (lines 54 to 131) runs every check before a commit. For a unit with a test, a green run must exist and be newer than the red run (lines 69 to 76).
* **Running one test file**: `cstack/src/unit-test-command.ts` → `prepareUnitTest()` (lines 33 to 127) prepares the test command of a unit. `fileSha256()` (line 136) computes the hash of a file. `cstack/src/test-run.ts` → `runTests()` (lines 77 to 128) runs it.
* **The saved runs**: `cstack/src/unit-test-runs.ts` writes `units/<n>/red.json` and `green.json` in the run folder (`runFolder()`, `cstack/src/run-state.ts`, line 95).
* **The negative criteria**: #98 adds them to the plan, and lets each unit name the criteria it covers and the test case that proves each one.
* **The per-case results**: #99 makes a test run return the result of each case.
* **A new command**: `cstack/src/manifest.ts` → `COMMANDS` (lines 49 to 299), `cstack/src/cli.ts` → `HANDLERS` (line 57), and the count of built commands in `cstack/test/manifest.test.ts` (line 155).
* **Tests**: `cstack/test/unit-commit.test.ts`. Its `setup()` (line 44) and `saveRun()` (line 69) prepare a unit. `cstack/test/helpers/plan-repo.ts` builds temporary repositories.
* **The cause**: `docs/decisions/ADR-SIC-G-continue-or-stop.md`, cause 1 of the weakest branch.

### Scope

1. Add a command, for example `cstack unit break <n> --criterion <k> --patch <file>`, to the manifest, the command list and the README.
2. Start only when the files of the unit are exactly as `cstack unit green` tested them. Record a hash of each file of the unit in the green run if the run does not hold one yet.
3. Refuse a patch that changes a test file, or a file outside the files of the unit.
4. Apply the patch with `git apply`. Run only the test file of the negative test, with its per-case report.
5. Accept the step only when the test case that proves criterion `<k>` fails. Refuse it when the patch breaks no test, or when only other tests fail.
6. Remove the patch with `git apply -R`, and check that each file of the unit matches its hash again. Do this even when the test command fails to start, times out or crashes. When the files do not match, stop with a fixed exit code and name the files.
7. Save the result in the run folder, for example as `units/<n>/break-<k>.json`.
8. In `cstack unit commit`, refuse a unit while one of its negative criteria has no accepted break step that is newer than its green run.

### Acceptance (TDD)

* A new test file for the command: write first a patch that breaks the rule, so that the named negative case fails. The step is accepted, and the files are back as they were. See it fail, then pass.
* The same file, negative: a patch that breaks no test is refused. A patch under which another case fails, but not the named one, is refused. This is cause 1 of ADR-SIC-G.
* The same file: a patch that touches a test file or a file outside the unit is refused before it is applied.
* The same file: when the files differ from the green run, the command refuses to start.
* The same file: when the fake test command times out, the files are still put back, and the command says so.
* `cstack/test/unit-commit.test.ts`: a unit with a negative criterion and no accepted break step is refused. With one, it is committed.
* `cstack/test/manifest.test.ts` counts the new command.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: #98, #99 · Feeds: #103

---

### CTO review — the patch never reaches a commit (2026-11-23)

1. The step comes after `cstack unit green` and before `cstack unit commit`, so the code of the unit is not committed yet. A clean workspace therefore means "the files of the unit match the green run", not "git shows no change".
2. Never use `git stash`. The stash is shared by every worktree of the repository, so another run could pop the patch.
3. Putting the files back is part of the command, even after a failure. A file that cannot be put back stops the run, because a broken rule must never reach a commit.

### Decisions already taken upstream

This is the decisions block of epic #84, "Refocus and quality guards" (https://github.com/gambitl/claude-code-stack/issues/84). Its specification is `docs/projects/refocus-and-quality-guards.md`.

**Decisions taken during the design.** An architecture decision record (ADR) explains one technical choice and its reasons. These ADRs are still to create, in `docs/decisions/`.

- ADR-RQG-A, how helpers and units run inside a ticket, is to create. The design chose sub-agents that the ticket's session starts one after the other. It replaces ADR-SIC-A. The ticket of US-3 writes it.
- ADR-RQG-B, version 2 of the plan format, is to create. The design chose a fixed "Facts" list that `cstack` checks, and named test cases in each unit. The ticket of US-8 writes it.
- ADR-RQG-C, how the audit knows the expected steps, is to create. The design chose a block of mandatory steps at the top of each phase guide. The ticket of US-1 writes it.

**Rules for every ticket of this epic.** Orchestration stays with Orca, so no ticket adds a `cstack` command that starts an agent, waits for it or sends it a message. Inside a ticket, the helpers are Claude Code sub-agents. The only exception is a review agent other than Claude, which runs as an Orca worker. Every `cstack` command works without Orca. `cstack` never stores a credential. This repository is public, so no text names an employer or a client, quotes a ticket key from work, or gives a count from work retrospectives. The token and time results of the comparison are the only figures from work that are published.

**Acceptance criteria of US-7 that this ticket carries.** The specification lists them in section 4, under "US-7: A negative test proves its rule by breaking it".

- AC1: The plan says which negative acceptance criteria of the ticket each unit covers.
- AC2: For each of these criteria, the implementer writes a small patch that breaks the rule. A patch is a file that describes a change to other files.
- AC3: A new `cstack` command applies the patch and runs the test file of the negative test. It checks that this negative test fails, then it removes the patch.
- AC4: The step comes after `cstack unit green` and before `cstack unit commit`. `cstack unit commit` refuses the unit while this step is missing for one of its negative criteria.
- AC5: Only the test file of the negative test runs under the patch, to keep the cost low.
- AC6: The command starts only on a clean workspace. It puts the files back before it exits, even after a failure. When it cannot, it stops and names the files.
- AC (negative): When another test fails under the patch, but not the negative test of that criterion, the step is refused. When the patch breaks no test, the step is refused too. This is the first cause in ADR-SIC-G.

The ADRs that this block names:

- [ADR-RQG-A: How helpers and units run inside a ticket](../decisions/ADR-RQG-A-helpers-and-units-inside-a-ticket.md). #93 wrote it, so it is no longer "to create".
- [ADR-RQG-B: Version 2 of the plan format](../decisions/ADR-RQG-B-plan-format-version-2.md). #98 wrote it, so it is no longer "to create".
- [ADR-RQG-C: How the audit knows the expected steps](../decisions/ADR-RQG-C-expected-steps-of-a-run.md). #86 wrote it, so it is no longer "to create".
- [ADR-SIC-A: How the helpers run](../decisions/ADR-SIC-A-helpers.md), which ADR-RQG-A replaces.
- [ADR-SIC-G: Continue or stop](../decisions/ADR-SIC-G-continue-or-stop.md), which decided this epic and its three guards. Cause 1 of its weakest branch is the cause that this ticket fixes.

## Dependencies

clear. #98 and #99 are closed as completed, and their code is on `main`. #100 is merged too, so `red.json` and `green.json` already hold the result of each case.

## Code mapping

**Entry points.** `cstack unit commit` is `unitCommit()` in `cstack/src/commands/unit-commit.ts` (lines 180 to 232). It parses its arguments with `parseArgs` before it reads git (lines 186 to 197), takes the commit lock `unit-commit.lock` in the git folder of the worktree (lines 211 and 212), and runs `checkUnit()` (lines 54 to 131). `checkUnit()` collects every problem before anything is staged. For a unit with a test, it reads `red.json` and `green.json` with `readSavedRun()` and refuses when the passing run is missing or not newer than the failing run (lines 69 to 76). All problems end with exit code 1 (line 136). The new command has no file yet. `cstack/src/cli.ts` sends `cstack unit <word>` to its handler through `dispatchSubcommand()` (lines 79 to 85), and `cstack/test/cli.test.ts` (line 112) expects the exact text `cstack: usage: cstack unit <order|commit|red|green>`.

**The command list.** `COMMANDS` in `cstack/src/manifest.ts` (lines 49 to 254) holds one entry for each command. `planCommand()` (lines 43 to 47) adds `--plan` to the flags. The common exit codes are 0 to 5 (`EXIT`, lines 3 to 16). A command may use a code above 5 with a description of its own, as `cstack publish` does with 6, 7 and 8 (lines 189 to 205). `cstack/test/manifest.test.ts` (line 146) expects eighteen built commands, and `README.md` (line 61) says "`cstack` has eighteen commands". `cstack/test/manifest-implemented.test.ts` (lines 44 to 52) runs each built command with an unknown flag. The command must exit with 2, print its usage line as the manifest writes it, and never print the usage of its group.

**The unit test commands to copy from.** `prepareUnitTest()` in `cstack/src/unit-test-command.ts` (lines 36 to 130) checks the arguments, the plan, the unit, the `No test` line, the settings and the test file for `cstack unit red` and `cstack unit green`. It accepts only `--plan` and `--timeout` (line 58), and its `name` is `"red" | "green"` (line 37). The timeout is 10 minutes by default (`DEFAULT_TEST_TIMEOUT_MS`, `cstack/src/test-run.ts`, line 9) and at most 1440 minutes (`MAX_TIMEOUT_MINUTES`, `cstack/src/unit-test-command.ts`, line 28). The same file exports `fileSha256()` (line 168), `headCommit()` (line 162), `printTestOutput()` (line 173), `caseName()` (line 133) and `checkNamedCases()` (lines 149 to 159). `checkNamedCases()` with `"fail"` counts `failed` and `error` as a failure (line 153). #134 changes that file and `cstack/src/commands/unit-red.ts` next, so this ticket keeps its changes there small and does not change `checkNamedCases()`.

**Running one test file with its report.** `runTests(root, script, testFile, timeoutMs, { report })` in `cstack/src/test-run.ts` (lines 111 to 170) runs `/bin/sh -c` in its own process group and kills the group at the timeout (lines 131 to 136). `TestRun.report` is `{ cases }` or `{ problem: "missing" | "malformed" | "timed-out", message }` (lines 15 to 17). `usesReport(commands, testFile)` is true only with a test file, a `file` command and `"report": "junit"` (lines 38 to 40). `testScript()` turns `{file}` into `"$1"` and `{report}` into `"$2"` (lines 47 to 52). On SIGINT or SIGTERM, `runTests()` kills the test, removes its own listeners and sends the same signal to cstack again (lines 140 to 152). So when cstack is stopped during the test run, its process ends at once, and no `finally` block of the caller runs.

**The saved runs.** `SavedUnitRun` in `cstack/src/unit-test-runs.ts` (lines 21 to 29) holds `time`, `command`, `exitCode`, `commit`, `testFile`, `testFileSha256` and the optional fields of #100: `caseCheck`, `fallback` and `cases`. The comment at line 23 says that a later field is one more optional key. `savePassingRun()` (lines 58 to 60) writes `green.json` and `green.log` with `writeFileAtomic()`. Its only caller is `cstack/src/commands/unit-green.ts` (lines 143 to 149), which builds the saved object, with the hash of the test file taken just before the test runs (line 93). `readSavedRun()` in `cstack/src/saved-runs.ts` (lines 10 to 29) reads only `red` or `green`, and checks only that `time` is a valid date (line 25). The run folder is `<common git folder>/cstack/runs/<plan file name>` (`runFolder()`, `cstack/src/run-state.ts`, lines 93 to 95), shared by every worktree. No hash of the files of the unit is saved today.

**The negative criteria of plan version 2.** `PlanUnit.negativeCriteria` is a list of `{ criterion, case }` (`cstack/src/plan/read.ts`, line 101). The reader accepts a `- Negative criterion <k>: <case>` line only when `<k>` is in `## Negative criteria` and the case is one of the cases of the `- Test:` lines of the same unit (lines 462 to 474). `cstack next --done plan` already refuses a negative criterion that no unit names (`cstack/src/plan/approval.ts`, lines 17 to 23). Nothing reads `unit.negativeCriteria` outside the plan code today.

**What git does with a patch.** A small trial in a temporary repository showed four things. `git apply` without `--index` changes only the work tree, so it applies to the untracked files of a unit too. `git apply --numstat -z` lists the paths of a patch, but for a rename it lists only the new path. `git apply --check` refuses a path outside the repository. A hand-written patch whose `@@` counts are wrong is refused as corrupt, and `--recount` makes git count the lines itself.

**Tests.** `cstack/test/unit-commit.test.ts` (432 lines, 37 cases) builds plans from `cstack/test/fixtures/plans/approved.md`, which is in format `cstack-plan/2` and has `none` under `## Negative criteria`. Its `planText()` (lines 33 to 43) writes one `- Test:` line or a `- No test:` line, so a unit with a negative criterion needs a small extension there. Its `saveRun()` (lines 69 to 74) writes `red.json` or `green.json` by hand. `cstack/test/unit-red-green.test.ts` shows how to fake a per-case report: the settings use `"file":"sh {file} {report}"` and `"report":"junit"`, the fake test file copies an XML file to `"$1"`, and a `reportXml()` helper builds the XML (lines 630 to 653). `cstack/test/helpers/plan-repo.ts` has `git()`, `makeRepo()` and `collect()`.

**Governing decisions.** ADR-SIC-G (`docs/decisions/ADR-SIC-G-continue-or-stop.md`, line 56) gives cause 1 of the weakest branch, which this ticket fixes. ADR-RQG-B (`docs/decisions/ADR-RQG-B-plan-format-version-2.md`, line 59) fixes the form of the `- Negative criterion <k>:` line. The CTO review block of the ticket fixes three rules: the step comes after `cstack unit green` and before `cstack unit commit`, `git stash` is never used, and a file that cannot be put back stops the run. The `WHY:` comments of `cstack/src/commands/unit-commit.ts` explain the lock in the worktree git folder (lines 17 to 20), the paths that go to `git add` (lines 145 to 147) and `--only` (lines 167 and 168). The `WHY:` comments of `cstack/src/test-run.ts` explain the process group and the signals (lines 130 and 137 to 139).

**Risks.**
- A patch that stays on disk would let a broken rule reach a commit. The test run can be stopped by a timeout, by a crash of the test tool, or by a signal to cstack. The signal case is the hardest, because `runTests()` ends cstack itself after a SIGINT or a SIGTERM (`cstack/src/test-run.ts`, lines 140 to 144).
- The hash of the files of the unit must come from the moment of the passing run. Only `cstack/src/commands/unit-green.ts` builds that saved object, and that file is not in the list of files that the brief gives this ticket.
- `cstack/src/commands/unit-commit.ts` was fixed three times (`git log`), and two fixes were about which paths git stages. The new refusal must only add a problem to the list of `checkUnit()`, and change nothing in the staging.
- A unit that names a negative criterion cannot be committed until the new command accepted a break for it. In a repository whose settings declare no per-case report, the command cannot see which case failed.
- `checkNamedCases()` counts `error` as a failure, and #134 will refuse `error` in the red run because a broken fixture never reached the check. The same doubt applies to a case that fails under the patch.
- The count of commands appears in `cstack/test/manifest.test.ts` (line 146) and `README.md` (line 61), and the usage of the unit group appears in `cstack/test/cli.test.ts` (line 112).

## Decisions

- This ticket turns rule 2 of the three quality guards into a `cstack` command. This run still applies rule 2 by hand, because it uses the installed `cstack` 0.3.2. In the run of #100, two implementers skipped rule 2, and three refusals had no test that fails when the refusal is removed. (2026-11-24, from the brief of the run)
- The test run under the patch has a time limit, and the command removes the patch when that limit is reached. A test of the command makes the patched code loop forever. It checks that the command stops the test, removes the patch, and finds each file of the unit unchanged. (2026-11-24, from the comment of the run of #99 on the ticket and the note of the coordinator)
- #134 comes after this ticket. It changes how `cstack unit red` treats a named case with the result `error`, in `cstack/src/unit-test-command.ts` and `cstack/src/commands/unit-red.ts`. Keep the changes of this ticket to those two files small, and do not change `checkNamedCases()`. (2026-11-24, from the brief of the run)
- Three tickets of epic #84 start now, each in its own worktree and with its own pull request. On `main`, milestone R2 is done except #108. #108 works in the guides `build.md` and `plan.md` of `cstack/guides/resolve-issue/`, in `cstack/src/audit/`, their tests, and the `cstack audit` paragraph of `README.md`. #132 works in `cstack/src/phases.ts`, in `cstack/guides/resolve-issue/independent-review.md`, and in their tests. (2026-11-24, from the coordinator of the wave)
- This ticket works in a new command file and its module, `cstack/src/commands/unit-commit.ts`, `cstack/src/unit-test-runs.ts` for the hash of the green run, `cstack/src/saved-runs.ts`, `cstack/src/manifest.ts` and `cstack/src/cli.ts` for its own entry, their tests, and its own paragraph of `README.md`. In `cstack/src/manifest.ts` and `README.md`, change only the entries and the paragraphs of this ticket. When you need a file of another ticket of this wave, ask the coordinator before you change it. (2026-11-24, from the coordinator of the wave)
- Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. The release of this epic comes at the end of milestone R3. (2026-11-24, from the brief of the run)
- Do not change the plan format. #98 defined version 2 in ADR-RQG-B. When this ticket needs a new line or a new section in the plan, put it to the user as a blocking question, and ask the coordinator before you plan it. (2026-11-24, from the brief of the run)
- This plan file stays in format `cstack-plan/1`, because the installed `cstack` 0.3.2 writes and reads it. Any plan fixture that this branch adds is in version 2. (2026-11-24, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` reads every guide, skill and agent prompt. It refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Text that describes an Orca worker without telling Claude to start one passes. (2026-11-24, from the brief of the run)
- `cstack/guides/resolve-issue/ticket.md` and `cstack/skills/resolve-issue/SKILL.md` have almost no margin left, because `cstack/test/skill-size.test.ts` counts them together. If you add a sentence to either file, remove words elsewhere in the same file or in the other one. (2026-11-24, from the brief of the run)
- Start every helper with `CSTACK_ORCA_WORKERS=off` in front of the command, for example `CSTACK_ORCA_WORKERS=off cstack helper start executor --plan <plan file>`. The README describes this switch at line 63. With it, `cstack helper start` never asks Orca. It exits with 6 and names the sub-agent to start, with its inputs, as step 3 of the build guide says. (2026-11-24, from the brief of the run)
- Never add `--child-worktree`. Run the units one at a time, in the order that `cstack unit order` prints: start one implementer, wait for it with `cstack helper wait`, then start the next one. (2026-11-24, from the brief of the run)
- Never pipe `cstack helper start` or `cstack helper wait` into another command, such as `grep`. Read their whole output instead. (2026-11-24, from the brief of the run)
- The executor starts the implementers, so it follows the same three rules above about `CSTACK_ORCA_WORKERS=off`, `--child-worktree` and pipes. The main conversation puts those three rules, word for word, in the prompt of the executor. (2026-11-24, from the brief of the run)
- Nobody runs `orca orchestration`, `orca worktree create` or `orca worktree rm` during this run, except the main conversation, which uses `orca orchestration` only to ask the coordinator about coordination and to send the final `worker_done`. (2026-11-24, from the brief of the run)
- Each new test case fails first. After `cstack unit red` saves a failing run, the implementer reads its output and checks that every new test case of the unit is among the failures. When a new test case already passes before the code exists, the implementer changes the test so that it fails first, for example by checking the exact message or exit code. Then it runs `cstack unit red` again. A test file that fails as a whole is not enough. (2026-11-24, from the coordinator of the wave)
- A negative test proves its rule by breaking it. For each refusal that the unit adds, the implementer breaks that rule in the code on purpose, for example by commenting out the check. A refusal is any new error message or exit code, not only a check of user input. The implementer breaks one refusal at a time, runs the test with a time limit, and sees it fail. Then it restores the code exactly, and `git diff` shows nothing left from the break. It writes in its report which rule it broke and which test failed. When no test fails, it adds a test that does, and breaks the rule again. It never commits the break, and it never uses `git stash`. (2026-11-24, from the coordinator of the wave)
- A fact in the plan names its source. A line of `## Decisions` that states a fact about the code names the file and the line that show it. A change to something that the ticket fixes, such as a function signature or a message, is a blocking question for the user, never an assumption accepted by default. (2026-11-24, from the coordinator of the wave)
- The main conversation puts the text of the three guards above, word for word, in the prompt of the executor. In the same prompt, it tells the executor to paste those three guards, word for word, into the prompt of every implementer that it starts. They come after the inputs that `cstack helper start` prints. They add to those inputs and do not replace them. (2026-11-24, from the coordinator of the wave)
- The executor writes in "Executor notes", for each unit, which refusals the implementer broke and which test failed for each. A unit with no refusal says so in one line. (2026-11-24, from the coordinator of the wave)
- The executor stops before the review phase and returns a needs-decision report when an implementer did not break a refusal of its unit. The user decides in the chat. (2026-11-24, from the coordinator of the wave)
- A line of `## Decisions` that says what a function must not do needs a test case of its own. Otherwise nothing fails when a later unit breaks it. (2026-11-24, from the retrospective of #86, `docs/retros/2026-11-23-86.md`)
- When the `Test` line of a unit lists several refusals, each refusal needs its own test case. The implementer checks this before it runs `cstack unit red`. (2026-11-24, from the retrospective of #86)
- Never use `git commit -a` for a fix. Commit the code and the documentation separately, because `cstack plan status` refuses a commit that mixes them under one `Cstack-Unit` trailer. (2026-11-24, from the retrospective of #86)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-11-24, from the retrospective of #86)
- An implementer saves the failing run with `cstack unit red` before it writes any source file of the unit. (2026-11-24, from the retrospective of #89, `docs/retros/2026-11-23-89.md`)
- `cstack helper wait` takes no `--plan`. Run it only after the sub-agent has returned. The executor waits for the notification that the sub-agent finished, and only then runs `cstack helper wait`. (2026-11-24, from the retrospectives of #89, #95, #96 and #102)
- A rule that depends on the order of the calls in a run must be checked against the real order of one run in the same mode, before the approval gate. (2026-11-24, from the retrospective of #89)
- A decision about a placeholder, such as `<n>`, needs a test case for each place where the placeholder can stand. (2026-11-24, from the retrospective of #89)
- Before `cstack publish`, run `cstack plan status`, and check that every unit is done or has a `- Blocked:` line. #114 added this check to `cstack publish` on `main`, but the installed 0.3.2 does not have it. (2026-11-24, from the retrospective of #89)
- Run each deliberate break of the code with a time limit, for example `perl -e 'alarm 300; exec @ARGV' npx vitest run <test file>`, because a break can make a test loop forever. If a vitest process of this worktree still runs after that, stop it. Never stop a process of another worktree. (2026-11-24, from the runs of #91, #99 and #114)
- When the plan asks a test to check a message, the plan gives the exact words of that message. Otherwise the implementer chooses its own words. (2026-11-24, from the runs of #91, #99 and #114)
- A question for the user reaches a ticket only after the user saw it, word for word, in the chat. (2026-11-24, from the runs of #91, #99 and #114)
- If a result of a sub-agent reaches the main conversation instead of the executor that started it, the main conversation sends it to the executor in a message. (2026-11-24, from the runs of #91, #99 and #114)
- Several runs share this machine. If the full `npm test` fails on a 5-second timeout, run the failing test file alone before you conclude that the code is wrong. (2026-11-24, from the runs of #91, #99 and #114)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-11-24, from the runs of #91, #99 and #114)
- A line of `## Decisions` that says how a function behaves needs a test case of its own too, not only a line that says what it must not do. (2026-11-24, from the runs of #98 and #118)
- When a unit has several refusals, the implementer breaks each refusal on its own, one at a time, and sees its own test fail. (2026-11-24, from the runs of #98 and #118)
- A fix commit after a review keeps the scope of the commit messages, such as `fix(cli):` or `fix(skill):`. (2026-11-24, from the runs of #98 and #118)
- Before an implementer commits, it reads every line of `## Decisions` that names one of its files, and it checks that the code follows each one. (2026-11-24, from the runs of #95, #96 and #102)
- When `## Decisions` fixes the text of a comment for another ticket, the document phase posts that text word for word. (2026-11-24, from the runs of #95, #96 and #102)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-11-24, from the runs of #95, #96 and #102)
- Every stop of the skill goes to the user in the chat. These stops are a blocked ticket, the question round, the approval gate and the questions after the build. Nobody answers them on the user's behalf, and they never go to the coordinator. A French "oui", "ok" or "go" counts as approval at the gate. (2026-11-24, from the brief of the run)
- The conversation with the user is in French. Everything written in the repository and on GitHub is in English. (2026-11-24, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-11-24, from the brief of the run)
- A helper that may read session files, such as the CTO advisor or a reviewer, gets this line in its prompt: it may read only the session files of this run. Never read the private work data of the comparison runs or their session files. (2026-11-24, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-11-24, from the brief of the run)
- Never run `cstack wave` or `cstack wave --watch` for real. Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-11-24, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install`, and never change the installed skills. To try the code, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. The changes of this branch do not change the guides that this run reads, because they come from the installed 0.3.2. (2026-11-24, from the brief of the run)
- Never change `.cstack/settings.json` in this branch, because the independent review refuses a branch that changes it. (2026-11-24, from the brief of the run)
- When the skill or the installed `cstack` 0.3.2 does something wrong during this run, do not patch it in place. Work around it, tell the user, and write it in the retrospective with the tag `[skill]`. (2026-11-24, from the brief of the run)
- This repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives or a path from this machine. This covers files, commits, the pull request, ticket comments, this plan file and the retrospective. A test fails on a home folder path in `docs/plans/` or `docs/retros/`. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-11-24, from the conventions file and the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-11-24, from the brief of the run)
- Before the pull request opens, the update-branch phase rebases this branch on `main`, as the settings say. After the pull request is open, wait until the coordinator asks for an update. Then merge `origin/main` into this branch with a merge commit, keep every change of both sides, and push with a plain `git push`, without force. (2026-11-24, from the brief of the run)
- Before you commit a rebase or a merge, search every file that had a conflict for a leftover conflict marker. Keep the author dates of the commits, so never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-11-24, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Skill files go under `cstack/skills/` and `cstack/guides/`. Never push a tag that starts with `v`. (2026-11-24, from the brief of the run)
- If the `cstack` check on GitHub is cancelled with "The job was not acquired by Runner", it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-11-24, from the brief of the run)
- The command is `cstack unit break <n> --criterion <k> --patch <file> [--timeout <minutes>] [--plan <file>]`, the form that item 1 of the scope of the ticket gives as an example. It checks its arguments before it reads git or starts another tool, as `cstack/test/manifest-implemented.test.ts` requires (lines 44 to 52). (2026-11-24, an assumption not asked)
- `--timeout` takes minutes, with the default and the maximum of `cstack unit red` and `cstack unit green`: 10 minutes (`DEFAULT_TEST_TIMEOUT_MS`, `cstack/src/test-run.ts`, line 9) and 1440 minutes (`MAX_TIMEOUT_MINUTES`, `cstack/src/unit-test-command.ts`, line 28). (2026-11-24, an assumption not asked)
- The patch may only change lines of existing files of the unit, and never a test file in the sense of `isTestFile()` (`cstack/src/unit-files.ts`, lines 9 to 16). A patch that creates, deletes, renames or copies a file, or changes a mode, is refused before it is applied. The command reads the paths with `git apply --numstat -z` and these other changes with `git apply --summary`, because `--numstat` lists only the new path of a rename. Paths are compared without case, as `cstack unit commit` does (`cstack/src/commands/unit-commit.ts`, line 63). (2026-11-24, an assumption not asked)
- Every call to `git apply` adds `--recount`, so that a patch written by hand with wrong `@@` counts still applies. A trial in a temporary repository showed that git refuses such a patch as corrupt without `--recount`. (2026-11-24, an assumption not asked)
- The command starts only when `green.json` exists, is newer than `red.json`, and holds a hash of each file of the unit that matches the file on disk. A file that does not exist has no hash, and it matches only when it did not exist in the passing run either. A `green.json` without these hashes is refused, and the message asks to run `cstack unit green <n>` again. (2026-11-24, an assumption not asked)
- An accepted break is saved in the run folder as `units/<n>/break-<k>.json`, with the test output in `units/<n>/break-<k>.log` and a copy of the patch in `units/<n>/break-<k>.patch`. A refused break saves nothing, as a refused red or green run saves nothing. (2026-11-24, an assumption not asked)
- When the files of the unit do not match the passing run after the patch was removed, the command stops with exit code 6 and names each file. Exit code 6 has its own description in `cstack/src/manifest.ts`, as the codes above 5 of `cstack publish` do (lines 189 to 205). (2026-11-24, an assumption not asked)
- This ticket changes no guide. The ticket that uses the three guards in the guides and agent prompts (#103) puts the new step between `cstack unit green` and `cstack unit commit`, and the document phase leaves it a comment with the usage of the command. (2026-11-24, an assumption not asked)
- This ticket may change three places outside its first file list: `cstack/src/commands/unit-green.ts` (lines 143 to 149) to record a hash of each file of the unit in `green.json`, `cstack/src/test-run.ts` (lines 140 to 152) to let a caller put files back before `runTests()` ends cstack after a SIGINT or a SIGTERM, and `README.md` for one sentence in the `cstack unit green` paragraph, one in the `cstack unit commit` paragraph and the count of commands at line 61, from eighteen to nineteen. Keep each change to these lines, so that later merges stay simple. (2026-11-24, the answer of the coordinator of the wave)
- When the settings declare no per-case report, `cstack unit break` refuses with exit code 3. "No per-case report" means that `usesReport(commands, testFile)` is false (`cstack/src/test-run.ts`, lines 38 to 40). The message is `cstack unit break: The settings declare no per-case report, so cstack cannot see which case fails under the patch. Add {report} to testCommands.file and "report": "junit" to testCommands in .cstack/settings.json.` `cstack unit commit` keeps refusing a unit that names a negative criterion without an accepted break, in such a repository too. (2026-11-24, the user's answer in the question round)
- Under the patch, only the outcome `failed` proves a negative criterion. The command looks at every case of the report whose name is exactly the case of the `- Negative criterion <k>:` line. It accepts the break only when there is at least one such case and every one of them has the outcome `failed`. It refuses `passed`, `error`, `skipped` and a missing case, each with its own message. It does not call `checkNamedCases()`, which counts `error` as a failure (`cstack/src/unit-test-command.ts`, line 153) and which #134 changes next. (2026-11-24, the user's answer in the question round)
- `runTests()` takes a new optional option `onSignal?: () => void` in `cstack/src/test-run.ts`. Its `stop()` function (lines 140 to 144) calls it after `killGroup()` and `removeListeners()`, inside a `try` block that ignores any error, and before `process.kill(process.pid, received)`. So a caller can put files back before cstack ends, and cstack still ends with the same signal when the function throws. Nothing else in `runTests()` changes. (2026-11-24, the user's answer in the question round)
- Before it applies the patch, `cstack unit break` writes a marker folder `units/<n>/break-pending/` in the run folder. It writes first a copy of each file that the patch changes, under `files/<path>`, then a copy of the patch as `break.patch`, and last `marker.json`, which holds `time`, `criterion`, `patch` (the path as given) and `files` (the paths of the patch). The marker counts as present as soon as the folder exists. The command removes the whole folder only when every file of the unit matches the saved passing run again. (2026-11-24, the user's answer in the question round, on the recommendation of the advice before the plan)
- While the marker folder of a unit exists, `cstack unit commit` refuses the unit, and `cstack unit break` refuses it unless every file of the unit matches the saved passing run. When they all match, `cstack unit break` removes the marker, prints a line that says so, and goes on. (2026-11-24, the user's answer in the question round, on the recommendation of the advice before the plan)
- During the test run, `cstack unit break` passes `onSignal` to `runTests()`. The function runs `git apply -R --recount <patch>` with `spawnSync`, compares the files of the unit with the saved passing run, removes the marker when they match, and prints the matching message. It never throws. (2026-11-24, the user's answer in the question round)
- `cstack unit break` holds the lock `unit-commit.lock` in the git folder of the worktree, the lock of `cstack unit commit` (`cstack/src/commands/unit-commit.ts`, lines 21, 22, 211 and 212). It takes the lock before it checks the marker and the files, and it gives it back after it saved the result or refused. It waits up to 120 seconds for the lock, as `cstack unit commit` does. When the lock does not come, it prints `cstack unit break: <message of the lock>` and exits with 1. `unitBreak()` takes the wait as its fourth argument, as `unitCommit()` does (lines 180 to 185), so that the tests can shorten it. (2026-11-24, the user's answer in the question round)
- `green.json` gets a new optional field `unitFiles`. It maps each path of the `- Files:` line of the unit to the hexadecimal SHA-256 of the content of that file, or to `null` when the path is not a regular file of the work tree. `unitFileHashes(root, files)` in `cstack/src/unit-test-runs.ts` builds it with `fileSha256()` (`cstack/src/unit-test-command.ts`, line 168). `cstack/src/commands/unit-green.ts` calls it next to the hash of the test file, just before the test runs (line 93), and adds it to the saved object (line 147). (2026-11-24, decided in the plan)
- "The files of the unit match the saved passing run" means: for each path of the `- Files:` line, `unitFileHashes()` gives now the same value as `unitFiles` of `green.json`. A path that is missing from `unitFiles` does not match. The command lists the paths that do not match in the order of the `- Files:` line. (2026-11-24, decided in the plan)
- `cstack unit break` checks in this order, and stops at the first problem: the arguments; the plan, read with `readPlan()`; the unit; the criterion of the unit; the settings and their report; `green.json`, which must exist, be newer than `red.json` and hold `unitFiles`; the patch file and its paths; the lock; the marker; the files of the unit against `green.json`. Then it writes the marker and applies the patch with `git apply --recount <patch>`, which changes no file when it fails. Then it runs the test file, removes the patch with `git apply -R --recount <patch>`, compares the files with `green.json`, judges the result and saves it. git always runs from the root of the repository, without a shell, and the patch reaches it as one argument. (2026-11-24, decided in the plan)
- A usage error prints `cstack unit break: <problem>` and then the line `Usage: cstack unit break <n> --criterion <k> --patch <file> [--timeout <minutes>] [--plan <file>]`, and exits with 2. The problems are the message of `parseArgs` for an unknown flag, `give exactly one unit number`, `give --criterion <k>, the number of a negative criterion of the plan`, `--criterion takes a whole number from 1, not "<value>".`, `give --patch <file>, the patch that breaks the rule`, and `--timeout takes a number of minutes above 0 and at most 1440, not "<value>".`. A whole number from 1 matches `^[1-9][0-9]*$`. (2026-11-24, decided in the plan)
- The refusals before the patch print one of these texts after `cstack unit break: ` and exit with the code in brackets. A unit that is not in the plan: `"<n>" is not a unit of the plan. The plan has units <list>.` (2). A unit without the criterion: `Unit <n> does not name the negative criterion <k>. Name it on a \`- Negative criterion <k>:\` line of the unit, with the case that proves it.` (1). Settings without `testCommands`: `The settings have no \`testCommands.all\`. Add it to \`.cstack/settings.json\`.` (3). No passing run: `Unit <n> has no saved passing run. Run \`cstack unit green <n>\` first.` (1). A passing run that is not newer than the failing run: `Unit <n> has no saved passing run that is newer than its saved failing run. Run \`cstack unit green <n>\` again.` (1). A passing run without `unitFiles`: `The saved passing run of unit <n> holds no hash of the files of the unit, because an older cstack saved it. Run \`cstack unit green <n>\` again.` (1). A plan, a settings file or a saved run that cannot be read goes through `failWith()` (`cstack/src/commands/errors.ts`), as in `cstack unit red`. (2026-11-24, decided in the plan)
- The patch path is read relative to the folder where the command runs. The patch refusals print one of these texts after `cstack unit break: ` and exit with 1. A file that cannot be read: `The patch file <file> cannot be read.`. A patch that git cannot read with `git apply --numstat -z --recount`: `git cannot read the patch <file>: <output of git, trimmed>`. A patch with no path: `The patch <file> changes no file.`. A patch for which `git apply --summary --recount` prints anything: `The patch <file> creates, deletes, renames or copies a file, or changes a mode. A break may only change lines of existing files of unit <n>. git describes it so:`, then each line of that output, trimmed and indented by two spaces, then `Nothing was applied.`. A patch with a path outside the unit or a test path: `The patch <file> changes files that a break may not change:`, then one line for each such path in the order of the patch, `  <path> is not a file of unit <n>.` or `  <path> is a test file.`, then `A break changes only the code of unit <n>, never a test. Nothing was applied.`. A path that is not a file of the unit gets the first sentence even when it also looks like a test path. `<file>` is the path as given. (2026-11-24, decided in the plan)
- A test path is a path for which `isTestFile(path, testFile)` is true (`cstack/src/unit-files.ts`, lines 9 to 16), with the test file of the unit. A path is a file of the unit when its lower-case form equals the lower-case form of a path of the `- Files:` line, as in `cstack unit commit` (`cstack/src/commands/unit-commit.ts`, line 63). (2026-11-24, decided in the plan)
- The refusals inside the lock print one of these texts after `cstack unit break: ` and exit with 1. A marker while some files do not match: `An earlier break of unit <n> did not finish, and these files of the unit differ from its saved passing run:`, then `  <path>` for each, then `Its patch may still be on disk. Remove it with \`git apply -R --recount <marker>/break.patch\` from the root of the repository, or copy the files back from <marker>/files. Then run this command again. Nothing was applied.`. Files that do not match without a marker: `These files of unit <n> differ from its saved passing run:`, then `  <path>` for each, then `The patch must start from the code that \`cstack unit green <n>\` tested. Run \`cstack unit green <n>\` again, or put the files back. Nothing was applied.`. A patch that `git apply --recount` refuses: `The patch <file> does not apply to the files of unit <n>. git says: <output of git, trimmed>`, then `Nothing was applied.`, after the marker was removed. `<marker>` is the absolute path of the marker folder. A marker whose files all match prints on standard output `cstack unit break: An earlier break of unit <n> did not finish, but the files of the unit match its saved passing run, so cstack removed its marker.` (2026-11-24, decided in the plan)
- The test runs with `runTests(root, testScript(commands, testFile), testFile, timeoutMs, { report: true, onSignal })`, and its output is printed with `printTestOutput()` right after the run, before any verdict. Only the test file of the unit runs. (2026-11-24, decided in the plan)
- Every message after the patch was removed ends with the line `The files of unit <n> are back as its saved passing run had them. Nothing is saved.` when the files match. A timeout prints `cstack unit break: The test did not end within <minutes> minutes, so cstack stopped it.` and exits with 5. A test command that cannot start (exit code 126 or 127) prints `cstack unit break: The test command could not start (exit code <code>).` and exits with 5. A report that is missing or malformed prints `cstack unit break: The test command wrote no report that cstack can read under the patch, so cstack cannot see whether <case> failed. The reader of the report says: <message>` and exits with 1. `<case>` is written by `caseName()` (`cstack/src/unit-test-command.ts`, line 133), so it keeps its double quotes. (2026-11-24, decided in the plan)
- The judgment of the named case prints one of these texts and exits with 1, then the line about the files. No case with its name: `cstack unit break: <case> is not in the test report under the patch. Write the case name exactly as the test report names it.`. A case with its name that passed, while no case of the report has the outcome `failed` or `error`: `cstack unit break: The patch breaks no test: no case of <test file> failed under it. So <case> does not prove negative criterion <k>.`. A case with its name that passed, while other cases failed: `cstack unit break: The patch makes these cases fail, but not <case>:`, then `  <name>` for each case with the outcome `failed` or `error`, in report order, then `So <case> does not prove negative criterion <k>. It may test another rule.`. A case with its name and the outcome `error`: `cstack unit break: <case> ended with an error under the patch, so its setup broke before its own check ran. Only a failed check proves negative criterion <k>.`. A case with its name that was skipped: `cstack unit break: <case> was skipped under the patch, so it never ran. A failing beforeAll hook is a common cause.`. The checks come in this order: missing, passed, error, skipped. (2026-11-24, decided in the plan)
- When the files of the unit do not match the saved passing run after `git apply -R --recount`, the command keeps the marker and exits with 6. When `git apply -R` failed, it first prints `cstack unit break: git apply -R says: <output of git, trimmed>`. Then it prints `cstack unit break: These files of unit <n> do not match its saved passing run after cstack removed the patch:`, then `  <path>` for each, then `Put them back before anything else. Copy them from <marker>/files, or remove the patch with \`git apply -R --recount <marker>/break.patch\` from the root of the repository. Until then, \`cstack unit commit <n>\` and \`cstack unit break <n>\` refuse the unit. Nothing is saved.`. This check comes before every other verdict, a timeout included. (2026-11-24, decided in the plan)
- After a signal, the `onSignal` function prints on standard error `cstack unit break: cstack was stopped, and the files of unit <n> are back as its saved passing run had them.` when the files match. Otherwise it prints the text of exit code 6 and keeps the marker. (2026-11-24, decided in the plan)
- An accepted break prints on standard output `cstack unit break: Under the patch, <case> fails, so it proves negative criterion <k> of unit <n>.`, then `The files of unit <n> are back as its saved passing run had them. The result is saved in <run folder>/units/<n>/break-<k>.json.`. When other cases had the outcome `failed` or `error`, it then prints `These other cases failed under the patch too:` and `  <name>` for each, in report order. It exits with 0. (2026-11-24, decided in the plan)
- An accepted break writes `units/<n>/break-<k>.log` with the test output, `units/<n>/break-<k>.patch` with the patch, and last `units/<n>/break-<k>.json`, each with `writeFileAtomic()` (`cstack/src/run-state.ts`, lines 103 to 108). The JSON holds `time`, `criterion`, `case`, `command`, `exitCode`, `commit` (HEAD before the run), `testFile`, `patchSha256`, `patchFiles` and `cases`, the list of every case of the report as `{ "name", "outcome" }` without any failure message. The type is `SavedBreak` in `cstack/src/unit-break.ts`. A refused break saves nothing and keeps an earlier accepted break. (2026-11-24, decided in the plan)
- `readSavedBreak(runDir, unit, criterion)` in `cstack/src/saved-runs.ts` reads `units/<n>/break-<k>.json`. It returns undefined when the file does not exist, and it raises a `RunStateError` in the cases where `readSavedRun()` does (lines 10 to 29). (2026-11-24, decided in the plan)
- `cstack unit commit` adds two kinds of problem to the list of `checkUnit()`, after the check of the saved test runs (`cstack/src/commands/unit-commit.ts`, lines 69 to 76), and changes nothing in the staging. For each negative criterion of the unit, in plan order, without an accepted break newer than `green.json`: `Unit <n> names negative criterion <k>, but no accepted break of it is newer than its saved passing run. Run \`cstack unit break <n> --criterion <k> --patch <file>\` after \`cstack unit green <n>\`.`. A break is newer when its `time` is later than the `time` of `green.json`. Without `green.json`, no break counts. While the marker folder of the unit exists: `An earlier \`cstack unit break\` of unit <n> did not finish, so its patch may still be on disk. Run \`cstack unit break <n>\` again with a criterion and a patch: it removes the marker <marker> when the files of the unit match the saved passing run, and otherwise it names the files to put back.` (2026-11-24, decided in the plan)
- The manifest entry of the new command comes after the entry of `cstack unit green` and before the entry of `cstack unit commit` in `cstack/src/manifest.ts`. It is `planCommand({ built: true, usage: "cstack unit break <n> --criterion <k> --patch <file> [--timeout <minutes>]", summary: "Break the rule of a negative test with a patch, require that test to fail, and put the files back.", flags: ["--criterion", "--patch", "--timeout"], file: "unit-break.ts", ticket: 101, exitCodes })`. Its exit codes are 0 `OK`, 1 `The unit does not name the criterion, its passing run is missing, older than its failing run or without the hash of its files, its files differ from the passing run, an earlier break did not finish, the patch cannot be used, the lock does not come, or the named case does not fail under the patch.`, 2 `USAGE`, 3 `Invalid input: the plan file, the settings file or the run state cannot be used, or the settings declare no per-case report.`, 5 `The test command cannot start or runs past the timeout.` and 6 `The files of the unit do not match the passing run after cstack removed the patch. Put them back before anything else.` (2026-11-24, decided in the plan)
- `cstack/src/cli.ts` adds `break: (a, i) => unitBreak(a, i)` as the last handler of the `unit` group, so the group usage reads `cstack: usage: cstack unit <order|commit|red|green|break>`. (2026-11-24, decided in the plan)
- The module `cstack/src/unit-break.ts` holds the parts that the command and `cstack unit commit` share: the type `SavedBreak`, the path of the marker folder, the reading and checking of the patch paths, the comparison with the saved passing run, the writing and removal of the marker and the saving of an accepted break. The command `unitBreak(args, io, cwd, lockWaitMs)` and the usage line `UNIT_BREAK_USAGE` live in `cstack/src/commands/unit-break.ts`. (2026-11-24, decided in the plan)
- The new code holds three `WHY:` comments. One above the marker says that a killed cstack runs no `finally` block, so the marker keeps the patch visible to the next command. One above the lock says that a unit commit of the same worktree must never commit a file while the patch is on disk. One at the `onSignal` call in `cstack/src/test-run.ts` says that the caller must put files back before cstack ends itself. (2026-11-24, decided in the plan)
- The tests of the new command live in `cstack/test/unit-break.test.ts`. Each case imports `../src/commands/unit-break.js` with a dynamic `import()`, because the module does not exist before unit 3. The settings use `"file":"sh {file} {report}"` and `"report":"junit"`, and the fake test file is a shell script that writes a JUnit report to `"$1"` whose outcomes depend on the content of the code file of the unit, so that the patch changes them. The plan of a test is built from `cstack/test/fixtures/plans/approved.md`, with one line under `## Negative criteria` and a `- Negative criterion 1: <case>` line in the unit. The tests write `green.json` and `red.json` by hand, with `unitFiles` from `unitFileHashes()`. Test data uses the sample names `user`, `someone` or `runner`. (2026-11-24, decided in the plan)
- A test where the patched code loops forever uses `--timeout 0.02`, which is about one second. The fake test loops only when the code file holds the patched text. The test checks the exit code 5, the message about the timeout, the line about the files, that every file of the unit matches `green.json` again, and that the marker folder is gone. (2026-11-24, decided in the plan)
- The tests of a signal start the command in a child process, with the loader hook of `cstack/test/unit-red-green.test.ts` (lines 282 to 321). The fake test writes a file when it starts and then sleeps. The test waits for that file, sends the signal, and checks how the child ended, the files and the marker. (2026-11-24, decided in the plan)
- `cstack/src/unit-test-command.ts` and `cstack/src/commands/unit-red.ts` do not change, because #134 changes them next. The command imports `caseName()`, `fileSha256()`, `headCommit()` and `printTestOutput()` from `cstack/src/unit-test-command.ts`, and repeats the timeout check of `prepareUnitTest()` (lines 67 to 75) with the same message, because that function accepts only `--plan` and `--timeout` (line 58). (2026-11-24, decided in the plan)
- No security surface of the usual kind: no endpoint, no database and no secret. The patch and the case names are untrusted input. git runs without a shell and gets the patch path as one argument. A case name reaches a message only through `caseName()`, so it stays on one line. A patch path outside the unit is refused before git applies anything, and `git apply` itself refuses a path outside the repository. (2026-11-24, decided in the plan)
- `break-<k>.json` keeps the list of every case of the report under the patch, and the command prints the other cases that failed, so that a review can spot a patch that breaks everything. (2026-11-24, accepted by default in the question round)
- The comment that the document phase leaves on the ticket that puts the three guards in the guides and agent prompts (#103) says where the step goes, between `cstack unit green` and `cstack unit commit`, and gives the usage line. It also says that the time limit of the shell tool must be longer than `--timeout`, and that the patch file is written outside the worktree. (2026-11-24, accepted by default in the question round)
- Documentation follows these rules. One idea per sentence, and every sentence has a subject and a verb. Never follow a colon or a dash with a fragment. Explain a term with a short scenario, and never use a word that the page has not explained yet. Tell the reader directly what they have to do. Keep sentences under about 25 words. Copy the format of the text around, not its density. (2026-11-24, from the documentation rules of the session)

## Architecture

The approach is locked by the ticket, its CTO review block and the answers of the question round. A new module, `cstack/src/unit-break.ts`, holds what the command and `cstack unit commit` share, and the command lives in `cstack/src/commands/unit-break.ts`. `cstack unit green` saves a hash of each file of the unit, `runTests()` lets its caller put files back on a signal, and a marker in the run folder keeps a patch visible when cstack is killed. No new decision since the question round.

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

### Unit 1: Save a hash of each file of the unit in the passing run
- Files: `cstack/src/unit-test-runs.ts`, `cstack/src/commands/unit-green.ts`, `cstack/test/unit-red-green.test.ts`
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, the hash of each file of the unit > saves a hash of each file of the unit in green.json
- Minimum code: Add the optional field `unitFiles?: Record<string, string | null>` to `SavedUnitRun` and export `unitFileHashes(root, files)` from `cstack/src/unit-test-runs.ts`. In `cstack/src/commands/unit-green.ts`, call it next to `fileSha256(root, testFile)` (line 93) and add `unitFiles` to the saved object (line 147). Change nothing else in that file.
- Refactor: None.
- Commit message: `feat(cli): save a hash of each file of the unit in the passing run`
- Depends on: none

New test cases, in a new `describe("cstack unit green, the hash of each file of the unit")` at the end of the file: "saves a hash of each file of the unit in green.json" and "saves null for a file of the unit that does not exist". Each case runs `cstack unit green` through `unitGreen()` and reads `green.json`.

### Unit 2: Let a caller of runTests put files back before cstack ends on a signal
- Files: `cstack/src/test-run.ts`, `cstack/test/test-run.test.ts`
- Test: `cstack/test/test-run.test.ts`: runTests > when cstack is interrupted > calls onSignal before it ends with SIGTERM
- Minimum code: Add `onSignal?: () => void` to the options of `runTests()`. In `stop()`, call it after `killGroup()` and `removeListeners()`, inside a `try` block that ignores any error, and before `process.kill(process.pid, received)`. Add the `WHY:` comment that the decisions give.
- Refactor: None.
- Commit message: `feat(cli): let a caller of runTests act before cstack ends on a signal`
- Depends on: none

New test cases, inside `describe("when cstack is interrupted")`: "calls onSignal before it ends with SIGINT", "calls onSignal before it ends with SIGTERM", and "still ends with the signal when onSignal throws". The child process of the existing `interrupt()` helper (lines 141 to 158) passes an `onSignal` that writes a file synchronously, or throws. Each case checks the signal that ended the child, and that the file exists.

### Unit 3: Add cstack unit break, which accepts a patch only when the named case fails
- Files: `cstack/src/unit-break.ts`, `cstack/src/commands/unit-break.ts`, `cstack/src/manifest.ts`, `cstack/src/cli.ts`, `cstack/test/unit-break.test.ts`, `cstack/test/manifest.test.ts`, `cstack/test/cli.test.ts`
- Test: `cstack/test/unit-break.test.ts`: cstack unit break > refuses a patch under which other cases fail but not the named case, and names them
- Minimum code: Create the module and the command. The command parses its arguments with `parseArgs` in strict mode, reads the plan, finds the unit and the case of the criterion, reads the settings and `green.json`, applies the patch with `git apply --recount`, runs the test file with its report, removes the patch with `git apply -R --recount`, judges the named case for the outcomes `failed` and `passed`, and saves an accepted break. Add the manifest entry and the handler of `cstack/src/cli.ts` that the decisions give. Change the count of `cstack/test/manifest.test.ts` (line 146) to nineteen, and the expected group usage of `cstack/test/cli.test.ts` (line 112) to `cstack: usage: cstack unit <order|commit|red|green|break>`. The other refusals come in units 4 to 7, so do not add them here.
- Refactor: None.
- Commit message: `feat(cli): add cstack unit break, which accepts a patch only when the named case fails`
- Depends on: 1

New test cases: in `describe("cstack unit break")` of the new test file, "accepts a patch under which the named case fails, puts the files back and saves the result", "refuses a patch that breaks no test, and puts the files back", "refuses a patch under which other cases fail but not the named case, and names them",, "prints and saves the other cases that failed with the named case", and "keeps an earlier accepted break when a later patch is refused". In `cstack/test/manifest.test.ts`, the case "holds nineteen built commands and none that is not built" replaces the case with eighteen. In `cstack/test/cli.test.ts`, the case "answers cstack unit collect with the usage of the unit group" expects the new group usage.

### Unit 4: Judge every other result of the test run under the patch
- Files: `cstack/src/unit-break.ts`, `cstack/src/commands/unit-break.ts`, `cstack/test/unit-break.test.ts`
- Test: `cstack/test/unit-break.test.ts`: cstack unit break, results under the patch > stops a test that loops forever, puts the files back and exits with 5
- Minimum code: After the patch is removed, compare the files of the unit with `green.json` first, and stop with exit code 6 and its message when they do not match. Then handle the timeout and the exit codes 126 and 127 (exit code 5), a report that is missing or malformed, a named case that is missing, that ended with `error`, or that was skipped (exit code 1), with the exact messages of the decisions.
- Refactor: None.
- Commit message: `feat(cli): judge a timeout, an error, a skipped case and a missing report under the patch`
- Depends on: 3

New test cases, in `describe("cstack unit break, results under the patch")`: "stops a test that loops forever, puts the files back and exits with 5", "exits with 5 when the test command cannot start, and puts the files back", "refuses a named case that ended with an error", "refuses a named case that was skipped", "refuses a named case that is not in the report", "refuses a run that wrote no report", and "exits with 6 and names the files when a file of the unit does not match the passing run after the patch is removed". For the last case, the fake test changes another code file of the unit under the patch.

### Unit 5: Refuse a break before the patch when the arguments, the plan, the settings or the passing run are wrong
- Files: `cstack/src/unit-break.ts`, `cstack/src/commands/unit-break.ts`, `cstack/test/unit-break.test.ts`
- Test: `cstack/test/unit-break.test.ts`: cstack unit break, checks before the patch > refuses a unit whose files differ from its saved passing run, and applies nothing
- Minimum code: Add the usage errors, the refusal of a unit that is not in the plan or does not name the criterion, the two refusals of the settings, the three refusals of `green.json`, and the comparison of the files of the unit with `green.json` before the patch, with the exact messages and exit codes of the decisions.
- Refactor: None.
- Commit message: `feat(cli): refuse a break before the patch when the plan, the settings or the passing run say no`
- Depends on: 3

New test cases, in `describe("cstack unit break, checks before the patch")`, one for each refusal: "refuses a command line without exactly one unit number", "refuses a command line without --criterion", "refuses a --criterion that is not a whole number from 1", "refuses a command line without --patch", "refuses a --timeout that is not a number of minutes", "refuses a unit that is not in the plan", "refuses a unit that does not name the criterion", "refuses settings without testCommands", "refuses settings that declare no per-case report", "refuses a unit with no saved passing run", "refuses a passing run that is not newer than the failing run", "refuses a passing run without the hash of the files of the unit", and "refuses a unit whose files differ from its saved passing run, and applies nothing". Each case checks the exact message, the exit code, and that no file changed.

### Unit 6: Refuse a patch that a break may not apply
- Files: `cstack/src/unit-break.ts`, `cstack/src/commands/unit-break.ts`, `cstack/test/unit-break.test.ts`
- Test: `cstack/test/unit-break.test.ts`: cstack unit break, checks of the patch > refuses a patch that changes a test file, before it is applied
- Minimum code: Read the patch file, list its paths with `git apply --numstat -z --recount`, read `git apply --summary --recount`, and check each path against the files of the unit and `isTestFile()`. Refuse a patch that `git apply --recount` cannot apply. Use the exact messages of the decisions.
- Refactor: None.
- Commit message: `feat(cli): refuse a patch that changes a test, a file outside the unit or the shape of a file`
- Depends on: 3

New test cases, in `describe("cstack unit break, checks of the patch")`, one for each refusal: "refuses a patch file that cannot be read", "refuses a patch that git cannot read", "refuses a patch that changes no file", "refuses a patch that creates, deletes, renames or copies a file, or changes a mode", "refuses a patch that changes a test file, before it is applied", "refuses a patch that changes a file outside the unit, before it is applied", and "refuses a patch that does not apply to the files of the unit". Each case checks the exact message, the exit code 1, and that no file changed.

### Unit 7: Keep a marker, hold the commit lock and put the files back after a signal
- Files: `cstack/src/unit-break.ts`, `cstack/src/commands/unit-break.ts`, `cstack/test/unit-break.test.ts`
- Test: `cstack/test/unit-break.test.ts`: cstack unit break, a break that does not finish > keeps the marker when cstack is killed, and refuses the next break until the files are back
- Minimum code: Write the marker folder before the patch and remove it when the files match again. Check the marker inside the lock, before the files. Take the lock `unit-commit.lock` around the marker, the patch, the test run and the save. Pass `onSignal` to `runTests()`. Add the two `WHY:` comments that the decisions give.
- Refactor: None.
- Commit message: `feat(cli): keep a marker, hold the commit lock and put the files back after a signal`
- Depends on: 2, 3, 4

New test cases, in `describe("cstack unit break, a break that does not finish")`: "writes the marker before the patch and removes it after an accepted break", "keeps the marker when cstack is killed, and refuses the next break until the files are back", "removes the marker of an earlier break when the files match again, and goes on", "puts the files back and removes the marker when cstack gets SIGTERM during the test", "refuses a break while another process holds the commit lock", and "holds the commit lock while the test runs under the patch", and "keeps the marker when a file of the unit does not match the passing run after the patch is removed".

### Unit 8: Refuse a unit commit while a negative criterion has no accepted break
- Files: `cstack/src/saved-runs.ts`, `cstack/src/commands/unit-commit.ts`, `cstack/test/unit-commit.test.ts`
- Test: `cstack/test/unit-commit.test.ts`: cstack unit commit > refuses a unit that names a negative criterion with no accepted break
- Minimum code: Add `readSavedBreak()` to `cstack/src/saved-runs.ts`. In `checkUnit()`, add the problem of each negative criterion without an accepted break newer than `green.json`, and the problem of a marker folder, with the exact messages of the decisions. Extend `planText()` of the test file so that a unit can name a negative criterion.
- Refactor: None.
- Commit message: `feat(cli): refuse a unit commit while a negative criterion has no accepted break`
- Depends on: 3, 7

New test cases: "refuses a unit that names a negative criterion with no accepted break", "refuses a unit whose accepted break is older than its passing run", "commits a unit whose accepted break is newer than its passing run", and "refuses a unit while a break of it did not finish". The first case lists the message of the criterion with every other problem of the unit at once.

### Unit 9: Document cstack unit break in the README
- Files: `README.md`
- No test: The unit changes prose only. `npm test` still runs the README checks of the suite.
- Minimum code: Change the count of commands at line 61 from eighteen to nineteen. Add a paragraph for `cstack unit break` after the paragraph of `cstack unit green`. It says what the command does, where it goes between `cstack unit green` and `cstack unit commit`, what it refuses, the marker, the lock, the exit codes 5 and 6, and how to write a patch. Add one sentence to the paragraph of `cstack unit green` about the hash of each file in `green.json`, and one sentence to the paragraph of `cstack unit commit` about the two new refusals. Follow the documentation rules of the decisions.
- Refactor: None.
- Commit message: `docs: describe cstack unit break in the README`
- Depends on: 1, 2, 3, 4, 5, 6, 7, 8

## Documentation duties

- `README.md`: applies, written to the count of commands, a new paragraph for `cstack unit break`, and one sentence each in the paragraphs of `cstack unit green` and `cstack unit commit`, by unit 9.
- A comment on this ticket (#101): applies, written by the document phase. It says what was built and what the ticket that puts the guards in the guides (#103) builds on.
- A comment on the dependent ticket that puts the three guards in the guides and agent prompts (#103): applies, written by the document phase, with the content that `## Decisions` gives.
- An architecture decision record: does not apply. The ticket and its CTO review block fixed the rules, and the plan records the details.
- The specification page `docs/projects/refocus-and-quality-guards.md`: does not apply. US-7 already describes the step.
- `WHY:` comments in the code: applies, written by units 2 and 7, as `## Decisions` gives them.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: Settings without a per-case report
When the settings declare no per-case report, `cstack unit break` cannot see which case failed under the patch. Should it refuse to run, with exit code 3, so that a unit that names a negative criterion cannot be committed until the settings declare a report? The other choices are to check the whole test file, which lets cause 1 of ADR-SIC-G come back, or to let `cstack unit commit` skip the step in such a repository. The settings of this repository declare no report today, so its runs with the next version would need one more settings line, written outside this branch.
- For: the user
- Answer: refuse with exit code 3 when the settings declare no per-case report, and keep the refusal of `cstack unit commit` for a unit that names a negative criterion. (2026-11-24, the user's answer in the question round)

### Question 2: A case with the result error under the patch
Under the patch, should only the result `failed` prove the rule? pytest gives `error` when a fixture breaks, so the check of the rule never ran. #134 will refuse `error` in the red run for that reason. The recommendation is to accept only `failed`, and to refuse `error`, `skipped`, `passed` and a missing case, each with its own message.
- For: the user
- Answer: only the result `failed` proves the rule. `error`, `skipped`, `passed` and a missing case are refused, each with its own message. (2026-11-24, the user's answer in the question round)

### Question 3: A patch left on disk when cstack is stopped
A patch must never stay on disk unnoticed, even when cstack is killed. `runTests()` ends cstack at once after a SIGINT or a SIGTERM (`cstack/src/test-run.ts`, lines 140 to 144), so no `finally` block of the command runs. A SIGKILL, or a shell tool that kills the whole process tree at its own time limit, cannot be caught at all. Should the command do two things? First, catch SIGINT and SIGTERM while the patch is on disk and put the files back, which needs a small hook in `cstack/src/test-run.ts`. Second, before it applies the patch, write a marker in the run folder with the patch and a copy of each patched file, and remove the marker only when the files match the passing run again. While the marker exists, `cstack unit commit` and `cstack unit break` refuse the unit, and the message says how to put the files back. The recommendation is both.
- For: the user, after a check of the code
- Answer: both. The command catches SIGINT and SIGTERM while the patch is on disk and puts the files back, through a small hook in `cstack/src/test-run.ts`. Before it applies the patch, it writes a marker in the run folder with the patch and a copy of each patched file, and it removes the marker only when the files match the passing run again. While the marker exists, `cstack unit commit` and `cstack unit break` refuse the unit, and the message says how to put the files back. (2026-11-24, the user's answer in the question round, on the recommendation of the advice before the plan)

### Question 4: A unit commit while the patch is on disk
`cstack unit commit` takes the lock `unit-commit.lock` in the git folder of the worktree (`cstack/src/commands/unit-commit.ts`, lines 211 and 212). Should `cstack unit break` hold the same lock from before it applies the patch until the files are back? Then a unit commit in the same worktree waits, and after two minutes it refuses with exit code 1 (line 22 and lines 213 to 216), so it can never commit a file with the patch in it. The recommendation is yes.
- For: the user, after a check of the code
- Answer: yes. `cstack unit break` holds the lock `unit-commit.lock` of the worktree from before it applies the patch until the files are back. (2026-11-24, the user's answer in the question round)

### Question 5: Three places outside the file list of this ticket
"Ticket #101 needs three places outside its file list. First, `cstack/src/commands/unit-green.ts` (lines 143 to 149), to record a hash of each file of the unit in `green.json`. Second, `cstack/src/test-run.ts` (lines 140 to 152), so that a caller can put files back before `runTests()` ends cstack after a SIGINT or a SIGTERM. Third, `README.md`: one sentence in the `cstack unit green` paragraph, one in the `cstack unit commit` paragraph, and the count of commands at line 61, from eighteen to nineteen. Does another ticket of this wave change these places? May #101 change them?"
- For: the coordinator of the wave, through `orca orchestration ask`
- Answer: yes, #101 may change all three places, because no other running ticket changes them. #134 comes after this ticket and changes `cstack unit red` and `checkNamedCases()`, not `cstack unit green`. #108 changes only the `cstack audit` paragraph of `README.md`, and #132 changes no paragraph of it. Keep each change to the lines named in the question, so that later merges stay simple. (2026-11-24, the answer of the coordinator of the wave)

## Review log

Impact notes (executor, review phase):
- `runTests()` in `cstack/src/test-run.ts` got an optional `onSignal` argument. Existing callers pass nothing, so they keep their behaviour. Its tests are in `cstack/test/test-run.test.ts`.
- `green.json` got an optional `unitFiles` field, written by `cstack/src/commands/unit-green.ts` through `unitFileHashes()` in `cstack/src/unit-test-runs.ts`. Older `green.json` files have no such field, and only `cstack unit break` reads it. Companion tests: `cstack/test/unit-red-green.test.ts`.
- `cstack unit commit` has two new refusals, with `readSavedBreak()` in `cstack/src/saved-runs.ts`. Tests: `cstack/test/unit-commit.test.ts`.
- The new command is listed in `cstack/src/manifest.ts` and `cstack/src/cli.ts`. The manifest, cli and manifest-implemented tests cover it.
- The guides, the implementer prompt and the audit mention `cstack unit green` and `cstack unit commit` but not `cstack unit break`. Ticket #103 teaches the guides and #108 the audit, so this branch leaves them alone, as the plan says.
- No `WHY:` or `DECISION:` comment in the changed files conflicts with the branch.
Phase review (four reviewers) and fixes:
- Correctness: no bug at or above the bar. Two small points: a raw error when the marker could not be written (fixed), and a marker kept when the test run itself throws (safe, left as is).
- Security: the command checked one version of the patch and could apply another, and the saved patch copies were converted to UTF-8, which broke recovery for non-UTF-8 patches. Both fixed: the bytes are read once, kept in a private copy and used by every git call, and written as raw bytes. Also fixed: a patch for a unit file that is not on disk now gets the "does not apply" refusal. A case-insensitive path comparison in forbiddenPatchPaths() was below the bar and is left as is.
- Conventions and simplicity: the lock name, the lock wait, the timeout check and the saved-run reader were copied, and the tail of underLock was mis-indented. All fixed by sharing the code and by naming the function.
- The fixes carry three new tests, each proved by breaking its rule: the patch bytes after the checks, the non-UTF-8 copy, and the missing unit file.

Phase independent-review (fixes and judgment calls):
- Fixed (commit 4a689c5): `cstack unit break` refused a patch that adds a line with trailing spaces, because it also read the warning that git prints on its error output when it checks for file changes. It now reads only the normal output of `git apply --summary`. A test was written that failed first.
- Judgment call: the build guide, the implementer prompt and the audit do not mention `cstack unit break` yet. Ticket #103 and ticket #108 cover them, as the plan says.
- Judgment call: if the test run itself throws, or a unit file cannot be read during the hash check, the error is not caught and the user may see a raw error. The files are put back and the marker stays, which is safe.
- Judgment call: a user who sets `apply.whitespace=error` in git gets "does not apply" for a patch with trailing spaces. This is accepted.

## Briefing

### What you should know about what was built

The branch adds `cstack unit break`. It applies a patch that breaks a rule, runs only the test file of the unit, and accepts the patch only when the named case fails. It always puts the files back, with a marker and the commit lock as safety nets. `cstack unit commit` now refuses a unit whose negative criterion has no accepted break. It does what the ticket asked: the type check and the seven test files that the branch touches pass, 254 cases in all.

**What you need to do.**

- Merge with "Create a merge commit", not "Squash and merge". The repository allows both. A squash would drop the nine unit commits and their `Cstack-Unit` lines from `main`, and every earlier pull request here used a merge commit.

**What to watch.**

- Nothing tells an implementer to run `cstack unit break` until the ticket that puts the step in the guides (#103) ships. The settings of this repository also declare no per-case report. So after the next release, a unit here that names a negative criterion cannot be committed until both are in. Release them together.
- A unit commit waits two minutes for the lock, but a break can hold it for up to ten. A commit that gives up then says "Another unit commit holds the lock", which is misleading. With units run one at a time, this should not happen.
- Every new `cstack unit green` makes the earlier breaks of the unit stale. So #103 must put the step after the last passing run, after the refactor, or each unit runs its breaks twice.

**What changed since the plan.**

- The command reads the patch bytes once and applies a private copy, so the patch file cannot change between the checks and the apply.
- It reads only the normal output of git to spot a file creation, because a warning about trailing spaces made it refuse good patches.
- The timeout check moved into a shared function in `cstack/src/unit-test-command.ts`, although the plan wanted that file left alone for the ticket that hardens the failing run (#134). The change is ten lines in `prepareUnitTest()`, away from `checkNamedCases()`, so a conflict should stay small.

#### Details

I ran `npm run typecheck` and `npx vitest run` on `test/unit-break.test.ts`, `test/unit-commit.test.ts`, `test/test-run.test.ts`, `test/unit-red-green.test.ts`, `test/manifest.test.ts`, `test/cli.test.ts` and `test/manifest-implemented.test.ts`. All seven files passed, 254 cases. The branch is not behind `origin/main`. I read `cstack/src/commands/unit-break.ts` in full and the diffs of `unit-commit.ts`, `test-run.ts`, `unit-green.ts`, `run-state.ts` and `unit-test-command.ts`. The order of checks, the messages and the exit codes match `## Decisions`. The hash check after `git apply -R` comes before every verdict, the timeout included, as the decisions require.

The merge button is the only action that needs a person. `gh api repos/gambitl/claude-code-stack` reports `allow_squash_merge: true`, `allow_merge_commit: true` and `allow_rebase_merge: true`. The last five pull requests on `main` (#129, #130, #131, #133, #135) all landed as merge commits. A squash would replace the nine unit commits with one commit and lose their `Cstack-Unit` trailers, which `cstack plan status` and the audit read to know which unit a commit belongs to. If nobody decides, GitHub shows whatever button was used last, which may be squash.

The release risk is a coupling across three places. `cstack unit commit` now refuses any unit with a negative criterion and no accepted break (`cstack/src/commands/unit-commit.ts`, the new loop after line 80). `cstack unit break` refuses with exit code 3 when `usesReport()` is false, and `.cstack/settings.json` here has `"file": "cd cstack && npx vitest run ../{file}"` and no `"report"`. The guides and the implementer prompt do not mention the new step yet. So a release that holds this branch without #103 and without the settings change blocks every unit of a version 2 plan that names a negative criterion. The non-blocking question to the coordinator about who adds the report to the settings, asked before the plan, already covers the settings part. The release order is a matter for whoever cuts the release at the end of milestone R3.

The lock message is a small trap that was raised before the plan and left as it was. `withCommitLock()` in `cstack/src/commit-lock.ts` (lines 113 to 121) words its refusal as "Another unit commit holds the lock". `DEFAULT_LOCK_WAIT_MS` is 120 seconds, and a break holds the lock for its whole test run, up to the default `--timeout` of 10 minutes. A commit started in the same worktree during a long break would give up with that message. The units of a ticket run one at a time, so the case is unlikely. A fix would add a holder kind to the lock body, in `commit-lock.ts`, which belongs to no ticket of this wave. Nothing breaks if nobody changes it.

The staleness rule is by design: AC4 asks for a break newer than the passing run, and the check compares `time` of `break-<k>.json` with `time` of `green.json`. A unit whose flow is red, green, refactor, green again would have to run its breaks after the second green. The comment already left on #103 says the step goes between `cstack unit green` and `cstack unit commit`. It does not say "after the last green", so #103 should spell it out.

The private copy of the patch came from the security review. The command now reads the patch file once into a buffer. It gives that buffer to `git apply --numstat`, `--summary` and `--check` on standard input. It writes the same bytes into the marker, and it applies and removes the patch from that copy (`cstack/src/commands/unit-break.ts`, the `checkPatch` and `applyCopy` helpers). So the file can no longer change between the check and the apply. A patch that is not UTF-8 can also still be put back from the marker. The `--summary` check reads only standard output since commit 40a89ef, because git printed a trailing-space warning on standard error. The review log calls that fix commit 4a689c5. That hash exists in the object store but is on no branch, so the rebase gave it the new hash 40a89ef.

The shared timeout check is a departure from the plan. `## Decisions` said that `cstack/src/unit-test-command.ts` stays unchanged and that the command repeats the check. The simplicity review moved it into `readTimeout()` in that file and replaced ten lines of `prepareUnitTest()`. `checkNamedCases()` is untouched. #134 is still open and edits the same file. A conflict, if any, would be on those ten lines, and it is easy to resolve. Telling the run of #134 is enough.

Every question of the round before the plan is resolved as answered. Settings without a per-case report: exit code 3, tested by "refuses settings that declare no per-case report". A case with the result `error`: refused with its own message, tested. A patch left on disk: the `onSignal` hook in `runTests()` and the marker folder, both tested, including SIGTERM during the test and a killed cstack. A unit commit while the patch is on disk: the break holds `unit-commit.lock`, tested by "holds the commit lock while the test runs under the patch". The three places outside the file list: the coordinator agreed, and the branch touched only those lines, plus the shared timeout check above. The two non-blocking questions to the coordinator are still open in `## Non-blocking questions`, and I found no new question.

Two judgment calls of the reviews stay as they are, and I agree with both. When `runTests()` itself throws, the `finally` block still removes the patch, but the marker stays and the user sees a raw error. The next break finds the files matching and removes the marker. The lower-case path comparison of `forbiddenPatchPaths()` matches the rule of `cstack unit commit`, and git refuses a path that does not exist on a case-sensitive disk.

I checked these areas and found nothing to raise: security and authorization, data model lock-in, scale and performance, user-interface edge cases, and operations and cost.

## Non-blocking questions

- For the coordinator of the wave: "The `.cstack/settings.json` of this repository declares no per-case report. After the release, `cstack unit break` will refuse every unit here that names a negative criterion. Which ticket adds `"report": "junit"` and `{report}` to the `file` command, and before which ticket?"
- For the coordinator of the wave: "`cstack audit` finds evidence only for `cstack unit red`, `cstack unit green` and `cstack unit commit` (`cstack/src/audit/evaluate.ts`, lines 199 to 210). When #103 adds `cstack unit break` to the guides, should #103 or #108 teach the audit to read `units/<n>/break-<k>.json`?"

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): add cstack unit break to prove a negative test by breaking its rule

````markdown
## What this adds

This pull request adds the command `cstack unit break <n> --criterion <k> --patch <file>`. The patch breaks, for a moment, the rule that a negative test protects. The command runs the test file under a time limit and checks that the named test case fails. Only the result `failed` counts. The results `passed`, `error`, `skipped` and a missing case are each refused with their own message. Then the command removes the patch and checks that the files of the unit match the passing run again.

`cstack unit commit` now refuses a unit that names a negative criterion until an accepted break exists that is newer than its passing run. It also refuses while an unfinished break leaves its marker folder.

## Key decisions

A patch must never stay on disk unnoticed. So the command writes a marker folder, with a copy of the patch and of each patched file, before it applies the patch. It holds the commit lock of the worktree the whole time. It catches SIGINT and SIGTERM and puts the files back. For that, `runTests()` has a new optional `onSignal` argument. A SIGKILL cannot be caught, so the marker is what protects that case.

The command reads the patch once and applies its own copy, so the checked bytes and the applied bytes are the same. The patch can only change files of the unit, never a test file, and cannot create, delete, rename or copy a file.

The command needs a per-case report in the settings. Without it, it exits with code 3.

## Files touched

- New: `cstack/src/commands/unit-break.ts`, `cstack/src/unit-break.ts` and `cstack/test/unit-break.test.ts`.
- Changed: `cstack/src/commands/unit-commit.ts`, `unit-green.ts`, `unit-test-command.ts`, `saved-runs.ts`, `test-run.ts`, `run-state.ts`, `manifest.ts`, `cli.ts` and their tests.
- `README.md`: a paragraph for the new command, one sentence each in the `cstack unit green` and `cstack unit commit` paragraphs, and the count of commands, now nineteen.

`unit-green.ts`, `test-run.ts` and the README were outside the file list of the ticket. The coordinator of the wave agreed to the changes. `unit-test-command.ts` also changed a little, to share the `--timeout` check.

## Review

Four reviewers and one independent reviewer read the branch. They found and fixed four real problems: the checked patch could differ from the applied one, a patch that is not UTF-8 was saved wrongly, a patch for a unit file missing on disk crashed with a raw error, and a patch with trailing spaces was refused by mistake. Every refusal was proven by breaking its rule on purpose and seeing a test fail.

Judgment calls left as they are:

- If the test run itself throws, the error is not caught. The files are put back and the marker stays, which is safe.
- A user who sets `apply.whitespace=error` in git gets "does not apply" for a patch with trailing spaces.
- The guides, the implementer prompt and the audit do not mention the command yet. Ticket #103 and ticket #108 cover them.

Please merge with "Create a merge commit", so the `Cstack-Unit` trailers of the unit commits stay on `main`. After this release, a unit that names a negative criterion cannot be committed in this repository until the settings declare a per-case report and #103 adds the step to the guides.

The plan file is `docs/plans/2026-11-24-101-add-a-command-that-breaks-a-rule-to-prove-a-negative-test.md`.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- For the coordinator of the wave: "The `.cstack/settings.json` of this repository declares no per-case report. After the release, `cstack unit break` will refuse every unit here that names a negative criterion. Which ticket adds `"report": "junit"` and `{report}` to the `file` command, and before which ticket?"
- For the coordinator of the wave: "`cstack audit` finds evidence only for `cstack unit red`, `cstack unit green` and `cstack unit commit` (`cstack/src/audit/evaluate.ts`, lines 199 to 210). When #103 adds `cstack unit break` to the guides, should #103 or #108 teach the audit to read `units/<n>/break-<k>.json`?"

Fixes #101
````

## Documentation

- A comment on ticket #101: https://github.com/gambitl/claude-code-stack/issues/101
- A comment on ticket #103, with the usage line, the place of the step, the shell time limit rule and the patch file rule: https://github.com/gambitl/claude-code-stack/issues/103
- `README.md`, written by unit 9 on this branch.
- `WHY:` comments in `cstack/src/test-run.ts` and `cstack/src/unit-break.ts`, `cstack/src/commands/unit-break.ts`, written by units 2 and 7.
- No decision record and no change to the specification page, as the documentation duties say.

## Executor notes

- Unit 1 adds no refusal. The implementer still broke the regular-file rule, and the folder case failed.
- Unit 2 adds no refusal. It broke the rule that an error in onSignal is ignored, and "still ends with the signal when onSignal throws" failed.
- Unit 3 broke five refusals (no test breaks, other cases fail, case missing, git apply fails, exit 6 on file mismatch). Each made exactly one test fail. It also added three fallback refusals that units 4 to 6 replaced with the exact texts.
- Unit 4 broke the exit 6 check, the timeout, exit codes 126 and 127, the missing report, and the missing, errored and skipped case. Each one failed its own test.
- Unit 5 broke all 13 of its refusals one at a time. Each failed its own test.
- Unit 6 broke the unreadable patch, git cannot read it, no path, create/delete/rename/mode, test file, outside the unit, and does not apply. Each failed its own test.
- Unit 7 broke the lock, the marker refusal, the marker removal, and git apply -R in the signal handler. Each failed a test. The rule "keep the marker when files differ after a signal" had no test, so a case was added, and then it failed.
- Unit 8 broke the negative-criterion refusal, the age comparison and the marker refusal. Each failed its own test. One positive case passed before the code, which is expected.
- Unit 9 adds no refusal, so nothing was broken.
- The review fixes were made by a general-purpose agent, not an implementer, and it overwrote the command file once with a shared backup name. It rebuilt the file and redid the breaks.
- A sleep command in the shell was blocked while I waited for reviewers, so I waited for notifications instead.

## Hand-off log

- 2026-11-24, executor run 1 (build): moved ticket #101 to "in progress" with cstack tracker move. The branch gambitl/unit-break was already checked out.
- 2026-11-24, executor run 1 (build): built units 1 to 9 one at a time with sub-agent implementers, each committed with its trailer. Then ran the reviews, the fixes, the rebase onto main (no conflict, 1900 tests pass), the documentation and the briefing.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

1. **When the settings declare no per-case report, `cstack unit break` refuses with exit code 3.** Without a report, the command cannot see which case failed. The step would then accept a test that proves the wrong rule, which is the very cause this ticket fixes. I agree with the draft: refuse, and keep the refusal in `cstack unit commit`.

2. **Under the patch, only the result `failed` proves the rule.** `error` means a fixture broke before the check ran, and the ticket that hardens the failing run (#134) refuses it for that reason. I agree: refuse `error`, `skipped`, `passed` and a missing case, each with its own message.

3. **A patch must never stay on disk unnoticed, even when cstack is killed.** I agree with the draft on the signals and on holding the commit lock while the patch is on disk. But neither covers the likeliest case. The implementer runs the command through its shell tool, whose time limit can be shorter than the 10-minute timeout, and a kill of the whole process tree runs no handler. The commit lock is also taken over at once when its process is dead. I recommend a marker instead of deleting the accepted break. Before it applies the patch, the command saves the patch and a copy of each patched file in the run folder. It removes them only once the files match the passing run. While they exist, `cstack unit commit` and `cstack unit break` refuse, and the message says how to put the files back.

4. **The coordinator of the wave must agree to one more file.** Catching the signals needs a small hook in `cstack/src/test-run.ts`, because `runTests()` re-sends the signal and ends cstack itself. I recommend asking this in place of the draft question 5: "Ticket #101 needs three places outside its file list. First, `cstack/src/commands/unit-green.ts` (lines 143 to 149), to record a hash of each file of the unit in `green.json`. Second, `cstack/src/test-run.ts` (lines 140 to 152), so that a caller can put files back before `runTests()` ends cstack after a SIGINT or a SIGTERM. Third, `README.md`: one sentence in the `cstack unit green` paragraph, one in the `cstack unit commit` paragraph, and the count of commands at line 61, from eighteen to nineteen. Does another ticket of this wave change these places? May #101 change them?"

**I will do this unless you say no.**

- `break-<k>.json` keeps the list of every case that failed under the patch, and the command prints it. A patch that breaks everything also makes the named case fail and is accepted, so a reviewer needs to see that list. Accepted by default, 2026-11-24.
- The comment for the ticket that puts the step in the guides (#103) says two things. The shell time limit must be longer than `--timeout`, and the patch file is written outside the worktree. Accepted by default, 2026-11-24.

**I checked it myself.**

- Run from a subfolder, `git apply` exits with 0, changes nothing, and `--numstat` lists no path. So the command runs git from the repository root and refuses a patch that lists no path.
- The JUnit reporter of vitest writes `<failure>` for every failed test and never `<error>`, so a patch that makes the code throw counts as `failed`.

**Questions for other people that can wait.**

- For the coordinator of the wave: "The `.cstack/settings.json` of this repository declares no per-case report. After the release, `cstack unit break` will refuse every unit here that names a negative criterion. Which ticket adds `\"report\": \"junit\"` and `{report}` to the `file` command, and before which ticket?"
- For the coordinator of the wave: "`cstack audit` finds evidence only for `cstack unit red`, `cstack unit green` and `cstack unit commit` (`cstack/src/audit/evaluate.ts`, lines 199 to 210). When #103 adds `cstack unit break` to the guides, should #103 or #108 teach the audit to read `units/<n>/break-<k>.json`?"

#### Details

The CTO review block of the ticket already locks three rules: the step sits between `cstack unit green` and `cstack unit commit`, `git stash` is never used, and a file that cannot be put back stops the run. Nothing below reopens them.

The question about settings without a per-case report is blocking, and the user has to answer it. `usesReport()` in `cstack/src/test-run.ts` (lines 38 to 40) is true only with a `file` command and `"report": "junit"`. The settings of this repository (`.cstack/settings.json`) have `"file": "cd cstack && npx vitest run ../{file}"` and no report, and this branch may not change that file. Checking the whole test file instead would accept a patch under which only another case fails, which is cause 1 of ADR-SIC-G and the negative acceptance criterion of the ticket. Letting `cstack unit commit` skip the step would make the guard optional in exactly the repositories that cannot see cases. I keep the draft recommendation, exit code 3 with a message that names the two settings keys. If nobody decides, the planner would have to pick, and both other choices break an acceptance criterion. The follow-up question about who adds the report to this repository's settings is non-blocking, because this ticket is complete either way, and it goes to the coordinator word for word as written above.

The question about a case with the result `error` is blocking, and the user has to answer it. `CaseOutcome` in `cstack/src/junit-report.ts` (line 7) has four values, and `error` comes only from an `<error>` element (lines 92 and 101). The vitest JUnit reporter (`node_modules/vitest`, `JUnitReporter`) writes `<failure>` for every failed task and `<skipped/>` for skipped ones, so in this repository `error` never appears. pytest writes `<error>` for a fixture that broke, so there the check of the rule never ran. I keep the draft recommendation: accept only `failed`. Do not reuse `checkNamedCases()` with `"fail"`, because it counts `error` as a failure (`cstack/src/unit-test-command.ts`, line 153) and #134 owns that function. The command needs its own small check of the one named case.

The question about a patch left on disk is blocking, and the user has to answer it. It merges the draft questions 3 and 4. The draft covers SIGINT and SIGTERM and the commit lock. Three facts weaken that. First, `runTests()` installs its own SIGINT and SIGTERM listeners, kills the test group, removes its listeners and re-sends the signal to cstack (`cstack/src/test-run.ts`, lines 140 to 152). A second listener in the command would be called on the first signal, before the test group is killed, and again on the re-sent signal, so it needs a guard flag and must re-send the signal itself. A small option of `runTests()`, such as a synchronous callback that runs after the kill and before the re-send, is cleaner, but that file is outside the file list of this ticket. Second, `withCommitLock()` takes over a lock whose process has ended at once (`cstack/src/commit-lock.ts`, lines 105 to 110), so after a SIGKILL the lock protects nothing. Third, the implementer is an agent that runs cstack through its shell tool, which has its own time limit, and I could not confirm which signal that tool sends when the limit is reached. The default `--timeout` is 10 minutes, so a patch that makes a test loop forever is most likely stopped by the shell tool, not by cstack. A marker survives all of these. Before `git apply`, the command writes into `units/<n>/` of the run folder a pending record with the patch and a copy of each file it patches. It removes the record only after every file of the unit matches its hash in `green.json`. While a pending record exists for the unit, `cstack unit commit` adds a problem in `checkUnit()`, and `cstack unit break` refuses to apply a new patch. The message gives the command that puts the files back, `git apply -R --recount <saved patch>` run from the repository root, or names the saved copies. When the next `cstack unit break` finds the files matching the passing run again, it removes the stale record and goes on. This replaces the draft idea of deleting `break-<k>.json` before the patch, which does not stop a commit of another unit that shares a file. The lock is still needed, because a commit that started before the patch was applied could otherwise stage patched content between its checks and `git add`. One side effect of the lock is that a commit that waits more than two minutes prints "Another unit commit holds the lock" (`cstack/src/commit-lock.ts`, lines 113 to 120), which is misleading when a break holds it. The planner can accept that wording or add a field to the lock body, but the second choice touches `commit-lock.ts`, which is also outside the file list. If nobody decides, the draft recommendation stands, and a kill by the shell tool leaves a patch that only the hash check of the next `cstack unit break` would notice.

The question about files outside the list of this ticket is blocking. No test can answer it, so the coordinator of the wave has to be asked. The hash of the files of the unit can only be recorded where `green.json` is built, in `cstack/src/commands/unit-green.ts` (lines 143 to 149), next to the hash of the test file taken before the run (line 93). The signal hook belongs in `cstack/src/test-run.ts`. The README changes three places. The draft question 5 lacks `test-run.ts`, so asking it as written would mean a second round with the coordinator. The full question to send through `orca orchestration ask` is the one quoted in the short version above. If the coordinator refuses `test-run.ts`, the command can still install its own listeners with a guard flag, at the cost of a more fragile order of calls that needs its own test.

Saving the list of failed cases is non-blocking, and I will do it unless the user objects. A patch that deletes a whole function makes every case fail, the named one included, and the step is accepted. The guard proves that the named case depends on the patched lines, not that the patch targets the rule. Refusing when other cases also fail would refuse many honest patches, so I do not recommend it. Saving and printing the full list of failed cases lets the reviewers judge the patch. A patch that makes the code throw counts as `failed` in vitest, for the same reason.

The extra lines in the comment for #103 are non-blocking, and I will add them unless the user objects. The decision line on the document phase says this ticket leaves #103 a comment with the usage of the command. It should also say that the shell tool time limit must be longer than `--timeout`, and that the patch file must not live in the worktree, so that it never shows in `git status` next to the files of the unit.

I answered the question about running git from a subfolder with a test. A trial in a temporary repository applied a patch on a file at the top level while the shell was in a subfolder. `git apply --recount` exited with 0 and changed nothing, and `git apply --numstat` printed nothing. This is documented git behaviour: from a subfolder, paths outside it are ignored. The command must run every git call with the repository root as its working folder, as `cstack unit commit` already does with `located.root`, and must refuse a patch whose `--numstat` output lists no path. The same trial showed that `apply.whitespace=fix` in a user's git config changes the applied lines but still reverses cleanly, so the hash check after removal remains the real safety.

The question about the audit and the new step is non-blocking, and it is for the coordinator of the wave. `otherEvidence()` in `cstack/src/audit/evaluate.ts` (lines 199 to 210) reads only `red.json`, `green.json` and unit commits. Once #103 makes `cstack unit break` an expected step, the audit may find no evidence for it. #108 owns `cstack/src/audit/` in this wave, so this ticket does not touch it. The question goes to the coordinator word for word as written above.

I checked these areas and found nothing to raise: security and authorization (the patch is a local file, and its paths are already checked), data model lock-in (`break-<k>.json` is one more file in the run folder, read only by this command and `cstack unit commit`), scale and performance (one test file runs), user-interface edge cases, and operations and cost (no new dependency and no new bill).

### Open questions and answers

The question round of 2026-11-24. Each question has its label and the recommended answer. The user answered "ok" to every recommendation, including the advice before the plan.

1. Blocking question 1, settings without a per-case report. Recommended answer: refuse with exit code 3, and keep the refusal of `cstack unit commit`.
2. Blocking question 2, a case with the result `error` under the patch. Recommended answer: only `failed` proves the rule.
3. Blocking question 3, a patch left on disk when cstack is stopped. Checked by reading `cstack/src/test-run.ts`, lines 140 to 144: `stop()` kills the test, removes the listeners and sends the signal to cstack again, so the process ends before any `finally` block of the caller. Recommended answer, revised after the advice before the plan: catch SIGINT and SIGTERM while the patch is on disk, and write a marker with the patch and a copy of the patched files before the patch is applied.
4. Blocking question 4, a unit commit while the patch is on disk. Checked by reading `cstack/src/commands/unit-commit.ts`, lines 17 to 22 and 211 to 216: the lock lives in the git folder of the worktree, and a commit waits two minutes for it. Recommended answer: hold the same lock while the patch is on disk.
5. Blocking question 5, three places outside the file list of this ticket, for the coordinator of the wave. Recommended answer: change `cstack/src/commands/unit-green.ts`, `cstack/src/test-run.ts` and the README, with the coordinator's agreement.
6. Non-blocking. Which patches does the command accept? Recommended answer: only changes to the lines of existing files of the unit, and never a test file. A patch that creates, deletes, renames or copies a file, or changes a mode, is refused before it is applied. Written under `## Decisions` as an assumption not asked.
7. Non-blocking. How long may the test run under the patch take? Recommended answer: the same `--timeout <minutes>` flag, default and maximum as `cstack unit red` and `cstack unit green`. Written under `## Decisions` as an assumption not asked.

### Architecture options

No real choice remained after the question round, so no blueprint was drawn.
