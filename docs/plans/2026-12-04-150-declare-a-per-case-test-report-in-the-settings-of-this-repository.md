# Plan: #150 — V2-5: Declare a per-case test report in the settings of this repository

Format: cstack-plan/2
Written by: cstack 0.4.0
Date: 2026-12-04
Ticket: https://github.com/gambitl/claude-code-stack/issues/150
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/protect-the-verification-loop.md`), ADRs in `docs/decisions/`
Branch: gambitl/per-case-report-settings
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-04T14:04:59+01:00
Ready for review at: 2026-12-04T14:20:58+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Turn on the test report per case in the settings of this repository, so that the checks of `cstack` that need it work on the tickets of this repository.

- **What the title means**: A test report per case gives the result of each test case, not only one result for the whole test file. A test case is one `it(...)` in vitest. `cstack` reads this report when the settings file `.cstack/settings.json` declares it, with the key `"report": "junit"` and the placeholder `{report}` in the `file` command.
- **Why we are doing it**: `.cstack/settings.json` declares no such report today. Without it, `cstack unit red` and `cstack unit green` check only the whole test file. `cstack unit break` (#101) refuses to run, with exit code 3. So after the release of #104, every unit of this repository that names a negative criterion could not be committed. The tickets of milestone V2 change code with negative criteria, so they need the report first. The run of #101 raised this question in pull request #149.
- **For the user**: The runs on this repository check each named test case, and they can prove each negative test by breaking its rule.

**Goal.** This ticket adds the per-case report to `.cstack/settings.json`, after the release of #104 is installed, and proves that the three commands use it.

### Where things are today (read first)

* **The settings file**: `.cstack/settings.json` holds `"all": "cd cstack && npm run typecheck && npm test"` and `"file": "cd cstack && npx vitest run ../{file}"`. It has no `report` key.
* **How to declare the report**: the README section about the test report per case (lines 84 to 114) gives an example for vitest: `npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} {file}`, with `"report": "junit"`. It also lists the settings that `cstack` refuses.
* **Why it waits for the release**: the same README section says that an older `cstack` refuses the key `testCommands.report`, because it does not know it. `docs/decisions/ADR-SIC-D-settings-file-and-review-model.md` explains this rule. The installed `cstack` is the old 0.3.2 until the release of #104 is installed. If this key lands on `main` before that, every run on this machine stops at its first `cstack` call.
* **The names of the cases**: for vitest, a case in the report is named by the titles of its `describe` blocks and its test title, joined by ` > `. #98 explained this in a comment on #101 and #103.
* **The independent review**: `cstack/guides/resolve-issue/independent-review.md` (line 14) checks whether the branch changes `.cstack/settings.json`. When it does, the plan needs a line in `## Decisions` that accepts the change, or the review stops and asks the user.

### Scope

1. Check that the installed `cstack` is the release of #104, with `cstack --version`. Stop and ask the user if it is not.
2. In `.cstack/settings.json`, add `{report}` to the `file` command with the JUnit reporter of vitest, keep the usual console output, and add `"report": "junit"`. Keep the `cd cstack &&` prefix and the `../{file}` path.
3. Write a line in `## Decisions` of the plan that accepts the change of `.cstack/settings.json`, so that the independent review can go on.
4. Prove the change with the vitest tests of this repository. You can use a unit of this run, or a throwaway unit in a temporary copy of the repository. Run `cstack unit red` on a unit whose new case fails, and check that the saved run lists each case. Then run `cstack unit green`, and check the same.
5. Prove `cstack unit break` on the same unit. A patch that breaks the rule of a negative criterion is accepted, and the files are back afterwards.

### Acceptance (TDD)

* `cstack doctor` and `npm test` pass in `cstack/` with the new settings.
* In the saved run of the unit of step 4, the field `caseCheck` is `"cases"`, and no note about the whole test file appears under the unit in the plan file.
* `cstack unit break` accepts the break of step 5 and saves `units/<n>/break-<k>.json`.
* Negative: with the `report` key removed for a moment, `cstack unit break` refuses with exit code 3. Put the key back afterwards.
* `npm run typecheck` passes in `cstack/`.

**Size: S** · Blocked by: #104 · Feeds: #141, #142

### Decisions already taken upstream

From the block "Open questions and decisions" of epic #137 (https://github.com/gambitl/claude-code-stack/issues/137), copied word for word on 2026-12-04.

**Decisions taken on 2026-12-03.**

1. The hook stops mistakes, not an agent that hides a command on purpose. The checks of `cstack` at the commit and at the publish step stay the real safety net.
2. The publish step runs only the test files concerned, with the per-file test command.
3. Both checks reuse the marker of #101. Every `cstack` command refuses to run while a marker exists.
4. When `agent_type` is missing or unknown, the hook asks the user instead of guessing.
5. The publish step runs a failing case once more. A case that fails and then passes does not block, and the pull request body lists it as unstable.

**Open questions.** Each question has a default that applies if nobody decides.

1. Does a hook that asks the user reach the user from a sub-agent, and what does it do in bypass mode? By default, the spike finds out. If the prompt does not reach the user, the hook refuses the call and stops the session. The spike found that the prompt does reach the user in auto mode, from the main session and from a background sub-agent, and that it queues when calls wait. In bypass mode, an "ask" still shows the prompt and a "deny" still refuses the call. A sub-agent in bypass mode was not tested. Answered by #139 on 2026-12-03.
2. What value does `agent_type` hold for the agents of the plugin? By default, the spike finds out, and decision 4 applies until then. The agent types are `resolve-issue:executor` and `resolve-issue:implementer`, and both fields are absent in the main session, so decision 4 applies there. Answered by #139 on 2026-12-03.
3. Does `cstack skills install` make Claude Code load the hooks of the plugin? By default, the spike finds out. If it does not, the hook ticket makes the install command register the hook. Yes, and the install needs no change: Claude Code loads `hooks/hooks.json` from the plugin folder. Answered by #139 on 2026-12-03.
4. How does the eval case compare a session with the plugin and one without it? By default, the eval ticket decides.
5. What happens when a changed test renames a case that the unit names? By default, green refuses, and the implementer reports the unit as stuck.
6. How much do the extra runs cost? By default, the runs after V2 and V3 measure it.

**ADR candidates.** The ticket that implements each one creates it.

- ADR-PVL-A explains how `cstack` checks a test that changed after its red step. Its status is "to create", and #143 creates it.
- ADR-PVL-B explains which guard does what, and the limit of the hook. Its status is "to create", and #146 creates it.
- ADR-PVL-C explains which versions of the tests the publish step runs, and when a declaration counts. Its status is "to create", and #144 creates it.

The block names three ADR candidates, ADR-PVL-A, ADR-PVL-B and ADR-PVL-C. None of them exists yet in `docs/decisions/`, so there is no link to give.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

none

## Dependencies

clear

The only blocker is #104, which was closed as completed on 2026-12-04. Its release 0.4.0 is installed on this machine.

## Code mapping

The ticket changes one file, `.cstack/settings.json`, and no code. The mapping below explains which settings file `cstack` reads, and what that means for the order of the run.

**Which settings file `cstack` reads.** `readSettings(root)` reads `<root>/.cstack/settings.json` from disk (`cstack/src/settings.ts`, line 181). For the unit commands, `root` is the top folder of the git work tree where the command runs (`cstack/src/plan/locate.ts`, line 44). So `cstack` reads the working copy of the worktree, with any change that is not committed yet. The guide of the independent review says the same (`cstack/guides/resolve-issue/independent-review.md`, line 14). In a temporary clone, `cstack` reads the settings file of the clone.

**Why the unit that changes the settings cannot be its own proof.** `cstack unit red` refuses when a file of the unit that is not a test file already differs from HEAD (`cstack/src/commands/unit-red.ts`, line 20). So a unit whose files include `.cstack/settings.json` runs its red step with the old settings, which declare no report. That red step would check the whole test file and write a note under the unit in the plan (`cstack/src/unit-test-runs.ts`, line 139). The acceptance forbids that note. So the proofs of items 4 and 5 of the scope must run after the settings change, on another unit.

**The report in the unit commands.** A run writes a report only when the unit has a test file, the settings have a `file` command and `report` is `"junit"` (`cstack/src/test-run.ts`, line 39). Then the saved run gets `caseCheck: "cases"` and the list of every case of the report (`cstack/src/unit-test-runs.ts`, line 166). `testScript` turns `{file}` into `"$1"` and `{report}` into `"$2"`, so the command of the settings runs as `cd cstack && npx vitest run --reporter=default --reporter=junit --outputFile.junit="$2" ../"$1"`. `cstack` gives an absolute path for the report, so the `cd cstack` does not change where the report goes.

**The refusal of `cstack unit break` without a report.** `cstack unit break` first finds the unit and its negative criterion, and only then checks the report (`cstack/src/commands/unit-break.ts`, line 74). So the negative check needs a unit that names a negative criterion. This run cannot add a test to the repository, so that unit lives in the throwaway plan of a temporary clone.

**What happens when only the `report` key is removed.** The settings reader of 0.4.0 refuses a `file` command that holds `{report}` when the `report` key is missing (`cstack/src/settings.ts`, line 299). Every unit command turns that refusal into exit code 3 (`cstack/src/commands/errors.ts`, line 17). So removing only the key makes `cstack unit break` exit with 3, but with the message of the settings reader, not with the message "The settings declare no per-case report". To see that second message, the settings must go back to the old `file` command too.

**Where a run keeps its records.** The saved runs live in `<common git folder>/cstack/runs/<plan name>` (`cstack/src/run-state.ts`, line 94). For this worktree, that is the git folder of the main clone. A temporary clone has its own git folder, so a throwaway plan there leaves nothing in the records of this run.

**The audit.** `cstack audit` keeps a call of the main conversation for this run only when its `--plan` has the same file name as this plan, or when it has no `--plan` (`cstack/src/audit/main-session.ts`, line 29). The unit calls of a throwaway plan must therefore always carry `--plan <throwaway plan>`, and the throwaway plan must have a file name of its own.

**Tests that read the settings of this repository.** No test reads the `.cstack/settings.json` at the root of this repository. The tests write their own settings in temporary repositories. So the change cannot break a test by itself.

**The README example.** The README (lines 92 to 99) shows a vitest example for a repository whose root holds vitest. This repository keeps vitest in `cstack/`, so its command needs the prefix `cd cstack &&` and the path `../{file}`. The example is not wrong for this repository, so the README does not change.

**Recent history.** `.cstack/settings.json` changed in three commits only. The last one is 883636d, which moved the setup into `orca.yaml`. It changed together with `cstack/src/settings.ts` and its tests once. The file has few dependents in the code, but every run of `cstack` on this repository reads it.

**Governing decisions.** ADR-SIC-D (`docs/decisions/ADR-SIC-D-settings-file-and-review-model.md`) says that an older `cstack` refuses a key it does not know. The README repeats it at line 116. The decisions of epic #137 do not touch the settings file. The epic leaves out any protection of `.cstack/settings.json` by the hook.

**Risks.** Once the report lands on `main`, any machine with a `cstack` older than 0.4.0 stops at its first call in this repository. Today only this machine works on it, and it runs 0.4.0. The vitest version is 5.1 (`cstack/package.json`, line 27), and the run of #104 already checked that its JUnit reporter writes the report with this command.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `cstack` reads the settings file from disk, at the root of the work tree, so it sees a change that is not committed yet. Source: `cstack/src/settings.ts`, line 181: "const file = join(root, ".cstack", "settings.json");"
- For the unit commands, the root is the top folder of the git work tree where the command runs. Source: `cstack/src/plan/locate.ts`, line 44: "const top = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd, encoding: "utf8" });"
- `cstack unit red` refuses when a file of the unit that is not a test file already differs from HEAD, so a unit that changes the settings runs its red step with the old settings. Source: `cstack/src/commands/unit-red.ts`, line 20: "const code = status.entries.filter((e) => !isTestFile(e.path, testFile));"
- A test run writes a report only when the unit has a test file, the settings have a `file` command and `report` is `"junit"`. Source: `cstack/src/test-run.ts`, line 39: "return testFile !== undefined && commands.file !== undefined && commands.report === "junit";"
- With a report, the saved run gets `caseCheck: "cases"` and the list of every case of the report. Source: `cstack/src/unit-test-runs.ts`, line 166: "if ("cases" in report) return { caseRun: { caseCheck: "cases", cases: report.cases.map((c) => ({ name: c.name, outcome: c.outcome })) } };"
- Without a report, `cstack unit red` and `cstack unit green` write a note under the unit in the plan file, which says that the whole test file was checked. Source: `cstack/src/unit-test-runs.ts`, line 139: "if (fallback !== undefined) return `${noteStart(kind)}the whole test file was checked, because ${FALLBACK_REASONS[fallback]}.`;"
- `cstack unit break` checks the report only after it found the unit and its negative criterion. Source: `cstack/src/commands/unit-break.ts`, line 74: "if (!usesReport(commands, testFile)) {"
- The settings reader of 0.4.0 refuses a `file` command that holds `{report}` when the `report` key is missing. Source: `cstack/src/settings.ts`, line 299: "problems.push({ path: "testCommands.file", text: 'must not contain {report} unless testCommands.report is "junit"' });"
- `cstack unit break` turns a refusal of the settings reader into exit code 3. Source: `cstack/src/commands/errors.ts`, line 17: "return 3;"
- The tests of `cstack` already check the refusal of `cstack unit break` when the settings declare no report. Source: `cstack/test/unit-break.test.ts`, line 379: "'cstack unit break: The settings declare no per-case report, so cstack cannot see which case fails under the patch. Add {report} to testCommands.file and "report": "junit" to testCommands in .cstack/settings.json.\n',"
- The approval of the plan refuses a negative criterion that no unit covers. Source: `cstack/src/phases.ts`, line 80: "missing.push(...uncoveredCriteria(plan));"
- A unit with a `No test` line is committed directly with `cstack unit commit`. Source: `cstack/src/unit-test-command.ts`, line 95: "Commit it directly with"
- The saved runs live in the common git folder, so a temporary clone keeps its own records. Source: `cstack/src/run-state.ts`, line 94: "return join(gitFolders(cwd).commonDir, "cstack", "runs", planFileName(planFile).slice(0, -3));"
- The audit counts a call of the main conversation for this run only when its `--plan` has the file name of this plan, or when it has no `--plan`. Source: `cstack/src/audit/main-session.ts`, line 29: "const forThisPlan = (c: Call) => (planName(c) ?? name) === name;"
- The independent review checks whether the branch changes `.cstack/settings.json`. Source: `cstack/guides/resolve-issue/independent-review.md`, line 14: "So first run `git diff --name-only <target branch> -- .cstack/settings.json`."
- An older `cstack` refuses the key `testCommands.report`. Source: `README.md`, line 116: "An older `cstack` refuses the key `testCommands.report`, because it does not know that key."
- This repository uses vitest 5.1. Source: `cstack/package.json`, line 27: ""vitest": "^5.1.0""
- `cstack` refuses a `--plan` that leads outside the repository, so the throwaway plan lives inside the temporary clone. Source: `cstack/src/plan/locate.ts`, line 68: "throw new PlanLocationError(`The plan file "${candidate}" is outside the repository "${root}".`, planFlag !== undefined ? 2 : 3);"
- `cstack publish` runs the tests without a test file, so it uses the `all` command, which this ticket does not change. Source: `cstack/src/commands/publish.ts`, line 217: "const tests = await runTests(located.root, testScript(settings.testCommands), undefined);"
- Without a test file, `testScript` returns the `all` command. Source: `cstack/src/test-run.ts`, line 51: "return commands.all;"
- `cstack unit break` reads the settings inside the block whose errors become exit code 3. Source: `cstack/src/commands/unit-break.ts`, line 72: "const commands = readSettings(located.root).values.testCommands;"
- The installed `cstack` and the installed skill are both 0.4.0. Source: the user, on 2026-12-04
- The two lines of the last comment on #150 worked with the vitest of this repository in the run of #104, and the JUnit file held the 94 cases of `cstack/test/plan/read.test.ts`. Source: the user, on 2026-12-04
- With the report declared, a case that a unit names and that the report does not hold is refused. Source: `cstack/src/unit-test-runs.ts`, line 158: "missing: "is not in the test report.","
- Without the report, red and green fall back to the whole test file and give this reason in their note. Source: `cstack/src/unit-test-runs.ts`, line 13: ""no-report": "the settings declare no per-case report","

## Decisions

- After Unit 1, `.cstack/settings.json` holds exactly this text, with two spaces of indentation and a line break at the end of the file: `{`, `"version": 1,`, `"testCommands": {`, `"all": "cd cstack && npm run typecheck && npm test",`, `"file": "cd cstack && npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} ../{file}",`, `"report": "junit"`, `}`, `}`. Only the `file` line changes and the `report` line is new. The keys keep this order. (2026-12-04, from the scope of the ticket, item 2, and the last comment on #150)
- The commit of Unit 1 has the subject "chore: declare the per-case test report in the settings of this repository". The earlier commits of this file used the type `chore` with no scope. (2026-12-04, assumption not asked)
- The implementer of Unit 1 runs the proofs right after `cstack unit commit 1` and puts the evidence in its report. The executor then copies that evidence under Unit 1 in this plan, as free notes after its lines. (2026-12-04, accepted by default by the user, from the CTO advisor)
- `## Negative criteria` holds "none", although the ticket has one negative criterion: "with the `report` key removed for a moment, `cstack unit break` refuses with exit code 3. Put the key back afterwards." This branch may hold no test, so no unit can cover a criterion, and the approval of the plan refuses an uncovered criterion. The rule that the criterion checks lives in `cstack` and has its own test (`cstack/test/unit-break.test.ts`, line 379). So the run proves the criterion by hand in the temporary clone, and the evidence goes into this plan. (2026-12-04, from the user's answer to blocking question 1)
- The temporary clone is made with `git clone --branch gambitl/per-case-report-settings`, after `cstack unit commit 1`. The throwaway plan stays inside the clone, because `cstack` refuses a `--plan` outside the repository. Before the first unit command, check that the `.cstack/settings.json` of the clone holds `"report": "junit"`. (2026-12-04, accepted by default by the user, from the CTO advisor)
- Before the temporary clone is removed, copy the evidence into this plan, under Unit 1, without any path of this machine. The evidence is the field `caseCheck` and the list of cases of the saved red and green runs, the name of the saved break file, and each exit code with its message. The saved runs live in the git folder of the clone, so they disappear with it. (2026-12-04, accepted by default by the user, from the CTO advisor)
- The proofs of items 4 and 5 of the scope run on a throwaway unit in a temporary clone of this branch, after `cstack unit commit 1` committed the new settings. A unit that changes the settings runs its red step with the old settings, because `cstack unit red` refuses a unit whose code already differs from HEAD (`cstack/src/commands/unit-red.ts`, line 20). And this branch may hold no test. (2026-12-04, tested answer, from the code)
- The temporary clone gets its own copy of `cstack/node_modules`, made with `cp -R`, never a symbolic link. So nothing that runs in the clone writes into the worktree. (2026-12-04, assumption not asked)
- Every unit command on the throwaway plan carries `--plan <path of the throwaway plan>`, and the throwaway plan file has a name that differs from the name of this plan. The audit of this run then ignores those calls (`cstack/src/audit/main-session.ts`, line 29). (2026-12-04, assumption not asked)
- The README does not change. Its vitest example (lines 92 to 99) is for a repository whose root holds vitest, so it is not wrong for this repository. (2026-12-04, tested answer, from the code mapping)
- This ticket turns on the per-case test report of this repository. It changes `.cstack/settings.json`, and it proves that `cstack unit red`, `cstack unit green` and `cstack unit break` use the report. It changes no code of `cstack`. (2026-12-04, from the brief of the run)
- This branch may change `.cstack/settings.json`, because declaring the per-case report there is the whole goal of this ticket. The independent review accepts this change. It adds the placeholder `{report}` and the JUnit reporter of vitest to `testCommands.file`, and it adds the key `"report": "junit"`. No other ticket may change this file. (2026-12-04, from the scope of the ticket, item 3, and from the brief of the run)
- On 2026-12-04, the maintainer decided that this ticket declares the per-case report, instead of a change by hand. The last comment on #150 gives two lines for `testCommands`. The run of #104 tried them with the vitest of this repository, and the settings reader of 0.4.0 accepts them: `"file": "cd cstack && npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} ../{file}"` and `"report": "junit"`. (2026-12-04, from the brief of the run and the last comment on #150)
- Step 1 of the scope is done. `cstack --version` prints `0.4.0`, and the installed skill is 0.4.0 too. The main conversation checks it again at the start of the run. (2026-12-04, from the brief of the run)
- Until the worktree holds the report, `cstack unit break` refuses with exit code 3. The plan checks which settings file `cstack` reads during the run, and it orders the units so that the proofs of the scope really run with the new settings. (2026-12-04, from the brief of the run)
- Item 4 of the scope lets the run prove the change on a unit of this run, or on a throwaway unit in a temporary copy of the repository. A temporary copy is created outside the repository, and it is removed at the end. (2026-12-04, from the brief of the run)
- The negative check of the acceptance runs in two steps, in the temporary clone and never in this worktree. First, remove only the `report` key from the settings of the clone, and see `cstack unit break` exit with 3, with the message of the settings reader. Second, put back the old `file` command too, which is `"cd cstack && npx vitest run ../{file}"`, and see `cstack unit break` exit with 3, with the message "The settings declare no per-case report, so cstack cannot see which case fails under the patch.". Then restore the new settings, and check with `git diff` in the clone that the settings file is back as Unit 1 wrote it. (2026-12-04, from the brief of the run and from the user's answer to blocking question 2)
- This ticket is the only ticket of its wave. #141 and #142 wait for it, because their units have negative criteria and need the report. The specification of this ticket is `docs/projects/protect-the-verification-loop.md`, and its epic is #137. (2026-12-04, from the brief of the run)
- This branch changes only `.cstack/settings.json`, this plan file and the retrospective. (2026-12-04, from the brief of the run)
- If the README example of the per-case report turns out to be wrong for this repository, the main conversation asks the user in the chat before anyone changes the README. (2026-12-04, from the brief of the run)
- No ticket changes the version in `cstack/package.json`. (2026-12-04, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. (2026-12-04, from the brief of the run, confirmed by the user on 2026-12-03)
- This run is the first real run of `cstack` 0.4.0, so it also tests the release. Follow the installed skill and the guides that `cstack next` prints. They start every helper as a Claude Code sub-agent, and they run the units one after the other. (2026-12-04, from the brief of the run)
- Never start an Orca worker for a helper. Nobody runs `orca orchestration`, `orca worktree create` or `orca worktree rm` during this run, except the main conversation, which uses `orca orchestration` only to ask the coordinator about coordination and to send the final `worker_done`. The only exception that the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-04, from the brief of the run)
- The three quality guards of milestone R3 are part of `cstack` now. `cstack unit red` checks each named test case, `cstack unit break` proves each negative criterion, and `cstack next --done plan` checks the facts of the plan. Do not apply them by hand on top. Follow the guides. (2026-12-04, from the brief of the run)
- This plan file is in format `cstack-plan/2`, because 0.4.0 writes and reads it. (2026-12-04, from the brief of the run)
- If the skill or `cstack` 0.4.0 does something wrong, do not patch it, and never change the installed skills folder of Claude Code. Work around it, tell the user in the chat at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it in the chat. (2026-12-04, from the brief of the run)
- At the end, the retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-04, from the brief of the run)
- `## Decisions` gives the exact text of every new message, and of every message that a test checks. Otherwise the implementer chooses its own words. (2026-12-04, from the brief of the run, after the runs on 0.3.2)
- A line of `## Decisions` that says how a function behaves, or what it must not do, needs a test case of its own. (2026-12-04, from the brief of the run, after the runs on 0.3.2)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-04, from the brief of the run, after the runs on 0.3.2)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-04, from the brief of the run, after the runs on 0.3.2)
- Never use `git commit -a` for a fix. A fix commit after a review keeps the scope of the commit messages, such as `fix(cli):` or `fix(skill):`. (2026-12-04, from the brief of the run, after the runs on 0.3.2)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-04, from the brief of the run, after the runs on 0.3.2)
- Several runs can share this machine. If the full `npm test` fails on a 5-second timeout, run the failing test file alone before you conclude that the code is wrong. (2026-12-04, from the brief of the run)
- If the result of a sub-agent reaches the main conversation instead of the executor that started it, the main conversation sends it to the executor in a message, and the retrospective notes it. (2026-12-04, from the brief of the run)
- A question for the user reaches a ticket only after the user saw it, word for word, in the chat. (2026-12-04, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-04, from the brief of the run)
- If the run stops on a usage limit, the user asks to resume it. Resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-04, from the brief of the run)
- Every stop of the skill goes to the user, directly in the chat. That covers the blocked-ticket stop, the question round, the approval gate of the plan and the questions after the build. Nobody answers them in the user's place, and nobody sends them to the coordinator. The gate waits for the user's explicit approval, and a French "oui", "ok" or "go" counts as approval. (2026-12-04, from the brief of the run)
- The conversation with the user is in French. Everything written in the repository and on GitHub is in English. (2026-12-04, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-04, from the brief of the run)
- Never read, run or change anything in the two folders of private work data that the brief names, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-04, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-04, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-04, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, because they would change the tool and the skill that the user runs now. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-04, from the brief of the run)
- This repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, this plan file and the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-04, from the brief of the run)
- Before `cstack publish`, run two checks, and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, run `python3 -B scripts/private_names.py check <that file>`, and see it exit with 0. Never print the private list. (2026-12-04, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-04, from the brief of the run)
- If the `cstack` check of the pull request is cancelled with "The job was not acquired by Runner", it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-04, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-04, from the brief of the run)
- When the run ends, whatever the ending, the main conversation reports to the coordinator with one `worker_done`. It gives the pull request with its link and the state of its checks, or the reason the run stopped, and the path of the retrospective file. (2026-12-04, from the brief of the run)

## Architecture

The change is small: one unit changes `.cstack/settings.json`, and the proofs run on a throwaway unit in a temporary clone. No architecture choice remains. No new decision since the question round.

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

### Unit 1: Declare the per-case test report in the settings
- Files: `.cstack/settings.json`
- No test: this branch may hold no test, and a unit that changes the settings runs its red step with the old settings. The proofs run on a throwaway unit in a temporary clone, right after `cstack unit commit 1`, as the notes below say.
- Minimum code: change the `file` line of `testCommands` and add the `report` line, so that `.cstack/settings.json` holds exactly the text that `## Decisions` gives.
- Refactor: none
- Commit message: chore: declare the per-case test report in the settings of this repository
- Depends on: none

Evidence of the proofs (run by the implementer in a temporary clone of the branch at commit 4cb5ec4, removed afterwards):

- Red on the throwaway unit exited with 0. The saved run had `caseCheck` "cases", and both cases, "countWords > counts the words of a sentence" and "countWords > refuses an empty text", had the outcome "failed". The throwaway plan held no note of `cstack unit red`.
- Green exited with 0. The saved run had `caseCheck` "cases", and both cases had the outcome "passed". The throwaway plan held no note of `cstack unit green`.
- Break exited with 0 and saved `break-1.json`. Under the patch, the case "countWords > refuses an empty text" failed, so it proves negative criterion 1 of the throwaway unit. The code file had its `throw` line back afterwards.
- Negative check, first step: with only the `report` key removed, `cstack unit break` exited with 3. The message was: testCommands.file: must not contain {report} unless testCommands.report is "junit".
- Negative check, second step: with the old `file` command put back too, `cstack unit break` exited with 3. The message was: The settings declare no per-case report, so cstack cannot see which case fails under the patch. Add {report} to testCommands.file and "report": "junit" to testCommands in .cstack/settings.json.
- After the restore, `git diff --exit-code -- .cstack/settings.json` printed nothing and exited with 0. The clone was removed.
- In the repository, `cstack doctor` exited with 0, `npm run typecheck` passed, and `npm test` passed with 111 files and 2018 tests.

The proofs of this unit run right after `cstack unit commit 1`, by the same implementer, before its report. Step 9 of the implementer prompt runs a check that changes no file before the commit. This unit runs its proofs after the commit on purpose, because a clone copies only commits. The user accepted this order on 2026-12-04. Never write a path of this machine in the report: write `<clone>` for the folder of the clone and `<repository>` for the repository path.

1. Run `T=$(mktemp -d)`. Then run `git clone -q --branch gambitl/per-case-report-settings <repository> "$T/repo"`. Check that `git -C "$T/repo" rev-parse HEAD` prints the commit that `cstack unit commit 1` printed. Check that `"$T/repo/.cstack/settings.json"` holds `"report": "junit"`.
2. Run `cp -R <repository>/cstack/node_modules "$T/repo/cstack/node_modules"`. Never use a symbolic link, so that nothing that runs in the clone writes into the repository.
3. Write the throwaway plan at `"$T/repo/docs/plans/2026-12-04-throwaway-report-proof.md"`. Its text is the indented block below, with the four spaces at the start of each line removed. Write the test file `"$T/repo/cstack/test/throwaway-report-proof.test.ts"` the same way, from its block below. Do not write the code file yet.
4. From `"$T/repo"`, run `cstack unit red 1 --timeout 9 --plan docs/plans/2026-12-04-throwaway-report-proof.md`. It must exit with 0. Read `"$T/repo/.git/cstack/runs/2026-12-04-throwaway-report-proof/units/1/red.json"`. Its field `caseCheck` must be `"cases"`, and its field `cases` must list both cases of the test file, each with the outcome `"failed"`. The throwaway plan must hold no line that starts with "Note of cstack unit red:".
5. Write the code file `"$T/repo/cstack/src/throwaway-report-proof.ts"` from its block below. Run `cstack unit green 1 --timeout 9 --plan docs/plans/2026-12-04-throwaway-report-proof.md`. It must exit with 0. In `green.json` next to `red.json`, `caseCheck` must be `"cases"`, and `cases` must list both cases, each with the outcome `"passed"`. The throwaway plan must hold no line that starts with "Note of cstack unit green:".
6. Make the break as step 7 of the implementer prompt says. Copy the code file into `"$T/copy/"`, and remove the line that holds `throw new Error("The text is empty.")` in the copy only. From `"$T/repo"`, run `diff -u --label a/cstack/src/throwaway-report-proof.ts --label b/cstack/src/throwaway-report-proof.ts cstack/src/throwaway-report-proof.ts "$T/copy/throwaway-report-proof.ts" > "$T/break-1.patch"`. Then run `cstack unit break 1 --criterion 1 --patch "$T/break-1.patch" --timeout 9 --plan docs/plans/2026-12-04-throwaway-report-proof.md`. It must exit with 0 and say that the case "countWords > refuses an empty text" fails under the patch. The file `break-1.json` must exist next to `red.json`. Check with `git -C "$T/repo" status --porcelain` and by reading the code file that it holds the `throw` line again.
7. Negative check, first step. Run `cp "$T/repo/.cstack/settings.json" "$T/settings.saved"`. In the settings of the clone only, remove the line `"report": "junit"` and the comma at the end of the line before it, so that the JSON stays valid. Run the same `cstack unit break` command as in item 6. It must exit with 3, with the message of the settings reader about `testCommands.file` and `{report}`.
8. Negative check, second step. In the settings of the clone only, also change the `file` line back to `"file": "cd cstack && npx vitest run ../{file}"`. Run the same `cstack unit break` command again. It must exit with 3, with the message "cstack unit break: The settings declare no per-case report, so cstack cannot see which case fails under the patch. Add {report} to testCommands.file and "report": "junit" to testCommands in .cstack/settings.json."
9. Run `cp "$T/settings.saved" "$T/repo/.cstack/settings.json"`. Then run `git -C "$T/repo" diff --exit-code -- .cstack/settings.json`. It must print nothing and exit with 0, which shows that the settings are back as Unit 1 wrote them.
10. Run `rm -rf "$T"`, and check that the folder no longer exists.
11. In the repository, run `cstack doctor`, which must exit with 0. Then run `cd cstack && npm run typecheck && npm test`, with a shell timeout of five minutes. Both must pass. When one test file fails on the five-second timeout of vitest, run that file alone before you conclude anything.
12. Your report may be longer than fifteen lines, to hold the evidence. Give the commit hash. For red and green, give the value of `caseCheck` and the name and outcome of each case. Give the name of the saved break file and the message of the break. Give the exit code and the message of each of the two negative checks. Give the output of the `git diff` of item 9, and the results of `cstack doctor`, the type check and the tests. If a step does not give the expected result, stop, report stuck with what you saw, and still run item 10.

The throwaway plan:

    # Plan: throwaway — Prove the per-case test report of the settings

    Format: cstack-plan/2
    Written by: not yet
    Date: 2026-12-04
    Ticket: https://github.com/gambitl/claude-code-stack/issues/150
    Tracker: GitHub
    Documentation tool: none, ADRs in none
    Branch: gambitl/per-case-report-settings
    Target branch: main
    Conversation language: French
    Status: approved
    Approved at: not yet
    Ready for review at: not yet

    ## Ticket

    A throwaway unit that proves the per-case test report of the settings. It is never committed.

    ## Negative criteria

    1. countWords refuses an empty text.

    ## Dependencies

    clear

    ## Code mapping

    none

    ## Facts

    none

    ## Decisions

    none

    ## Architecture

    The change is small.

    ## Implementation units

    ### Unit 1: Count the words of a text
    - Files: `cstack/src/throwaway-report-proof.ts`, `cstack/test/throwaway-report-proof.test.ts`
    - Test: `cstack/test/throwaway-report-proof.test.ts`: countWords > counts the words of a sentence
    - Test: `cstack/test/throwaway-report-proof.test.ts`: countWords > refuses an empty text
    - Negative criterion 1: countWords > refuses an empty text
    - Minimum code: `countWords` throws "The text is empty." for a text of spaces, and otherwise returns the number of words.
    - Refactor: none
    - Commit message: test: count the words of a throwaway text
    - Depends on: none

    ## Documentation duties

    does not apply

    ## Blocking questions

    none

    ## Changes to what the ticket fixes

    none

    ## Review log

    ## Briefing

    ## Non-blocking questions

    ## Pull request

    ## Documentation

    ## Executor notes

    ## Hand-off log

    ## History

The test file `cstack/test/throwaway-report-proof.test.ts`:

    import { describe, expect, it } from "vitest";

    describe("countWords", () => {
      it("counts the words of a sentence", async () => {
        const { countWords } = await import("../src/throwaway-report-proof.js");
        expect(countWords("one two three")).toBe(3);
      });

      it("refuses an empty text", async () => {
        const { countWords } = await import("../src/throwaway-report-proof.js");
        expect(() => countWords("   ")).toThrow("The text is empty.");
      });
    });

The code file `cstack/src/throwaway-report-proof.ts`:

    export function countWords(text: string): number {
      if (text.trim() === "") throw new Error("The text is empty.");
      return text.trim().split(/\s+/).length;
    }

## Documentation duties

- A comment on the ticket (#150) that says what was built and how it was proven: applies, written to the ticket by the document phase.
- Comments on the tickets that this ticket feeds (#141 and #142): applies, written to those tickets by the document phase. Each comment says that the settings of `main` now declare the per-case report, and that a branch made from `main` before this merge keeps the old settings, where `cstack unit break` refuses with exit code 3.
- The README: does not apply. Its vitest example is for a repository whose root holds vitest, and it is not wrong for this repository.
- A new decision record: does not apply. ADR-SIC-D already explains the rule about unknown keys, and this ticket makes no structural choice.
- The specification page `docs/projects/protect-the-verification-loop.md`: does not apply. It says nothing about the per-case report, and this ticket changes no behaviour of `cstack`.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: The negative criterion of the ticket
The ticket has one negative criterion: with the `report` key removed for a moment, `cstack unit break` refuses with exit code 3. `cstack` 0.4.0 approves a plan only when a unit covers each negative criterion with a test case of its own. This branch may change only `.cstack/settings.json`, the plan file and the retrospective, so no unit of this run can hold a test. Should the plan write "none" under "Negative criteria" and run this check by hand on the throwaway unit of the temporary clone, with the exit code and the message as evidence in the plan? Or should it keep the criterion and add a test file to the branch, such as a test that reads the settings of this repository?
- For: the user
- Answer: write "none" under "Negative criteria", and run the check by hand on the throwaway unit of the temporary clone, with its evidence copied into this plan. Source: the user, in the chat, on 2026-12-04 ("ok go" to the recommended answer)

### Question 2: What the negative check proves
Removing only the `report` key leaves `{report}` in the `file` command. The settings reader of 0.4.0 refuses that combination, so `cstack unit break` exits with 3 because the settings are invalid, not because they declare no report. Should the negative check also put back the old `file` command for a moment, to see the refusal "The settings declare no per-case report", and then restore the new settings?
- For: the user
- Answer: yes, run both steps, then restore the new settings. Source: the user, in the chat, on 2026-12-04 ("ok go" to the recommended answer)

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes. The branch changes only `.cstack/settings.json`, which has no symbols. Its dependents are the settings reader (`cstack/src/settings.ts`) and the test runner (`cstack/src/test-run.ts`), and both accept the new text. No test reads the settings file of this repository. The files that usually change with it are `orca.yaml` and the settings tests, and neither needs a change. No decision record conflicts with the change.

Reviewers. The correctness, security, conventions and simplicity reviewers found no issue. The correctness reviewer ran the exact command and got a JUnit file with 30 cases. One low-confidence note says that a person who runs the `file` command by hand and replaces only `{file}` would leave a stray file named `{report}`. It needs a misuse of the command, so no fix was made.

Fixes. None. The type check and the full test run passed (111 files, 2018 tests).

Independent review: none. The reviewer changed nothing. One judgment call for the pull request body: the negative criterion is proven only by the evidence in this plan, not by a test that stays in the repository. Nothing will catch it if someone later removes the `report` key from the settings. The settings test could check that the key is present, if the team wants that protection. This was a deliberate decision of the run (blocking question 1).

## Briefing

### What you should know about what was built

The branch changes one file. `.cstack/settings.json` now declares the per-case test report, with the two lines from the last comment on the ticket. It does what the ticket asked. In a throwaway copy of the branch, red and green checked each test case by name, `cstack unit break` accepted a real break, and both negative checks exited with 3. The type check and the full test run pass.

**What you need to do**

- Merge the pull request yourself once its check is green. Any merge button works, because the branch only changes one settings line and adds the plan file.
- Start the ticket that shares the patch mechanism (#141) and the ticket that declares test changes (#142) from `main` after this merge. A branch made earlier keeps the old settings, and `cstack unit break` refuses there with exit code 3.

**What to watch**

- Those two tickets are the first real users of the report. A unit's test line must name a case exactly as vitest writes it: the `describe` titles and the test title, joined by " > ". A wrong name is now refused with "is not in the test report". That refusal means the check works, not that the settings are broken.
- Nothing in the repository tests that the report stays declared. If someone removes it, `cstack unit break` fails loudly. But red and green quietly go back to checking the whole file, and they only leave a note under the unit in the plan. If you see such a note, look at the settings first.

#### Details

Commit 4cb5ec4 changes the `file` line of `testCommands` and adds `"report": "junit"`. The file on the branch now holds exactly the text that `## Decisions` fixes. The diff against `origin/main` touches only `.cstack/settings.json` and this plan file. `origin/main` has no commit that the branch lacks, so nothing needs to be merged in before the pull request. Every commit of the branch carries the `@users.noreply.github.com` address as author and committer.

Each acceptance line is met by the evidence under Unit 1. `cstack doctor` exited with 0, `npm run typecheck` passed, and `npm test` passed with 111 files and 2018 tests. The saved red and green runs had `caseCheck` "cases" and listed both cases. The throwaway plan held no note of red or green. `cstack unit break` saved `break-1.json`. The negative line was proven in the two steps that the user chose. The first step exited with 3 and the message of the settings reader. The second step exited with 3 and the message "The settings declare no per-case report". After the restore, `git diff --exit-code` printed nothing. `cstack doctor` does not read the settings, as the briefing before the plan said. So the real proof that the reader of 0.4.0 accepts the new file is that `cstack unit commit 1` succeeded in this worktree.

Blocking question 1, about the negative criterion, was resolved as the user chose. The plan writes "none" under `## Negative criteria`, a line in `## Decisions` explains why, and the evidence sits under Unit 1. Blocking question 2, about what the negative check proves, was resolved by running both steps. The three points accepted by default all held. The negative check ran in the clone, never in this worktree. The clone was made with `--branch` after the settings commit, and its settings were checked before the first unit command. The evidence was copied into the plan before the clone was removed, with no path of this machine. The build followed the plan. The executor notes record two incidents: the implementer stopped twice with an interim report, and its first negative check wrote invalid JSON because of shell quoting. Neither changed the result. Both negative checks were redone with valid JSON, and the final `git diff` was clean.

The next tickets will meet the case names for the first time. With the report declared, a case that a unit names and that the report does not hold is refused (`cstack/src/unit-test-runs.ts`, line 158). Vitest names a case by its `describe` titles and its test title, joined by " > ". The throwaway proof showed it with "countWords > refuses an empty text". Until now, the runs on this repository checked the whole file, so a loose case name in a plan never failed. The first units of #141 and #142 are where a mismatch will show up. Titles built with `it.each` or with template strings are the usual trap, because the report holds the expanded title. If nobody pays attention, the first red step of those tickets is refused. The implementer then reports the unit as stuck, which costs a round trip but breaks nothing.

The independent review pointed out that no test keeps the report declared. If someone removes it, `cstack unit break` refuses loudly with exit code 3 (`cstack/src/commands/unit-break.ts`, line 74). Red and green stay quiet. They fall back to the whole file and only write a note under the unit (`cstack/src/unit-test-runs.ts`, line 139). The note gives the reason "the settings declare no per-case report" (`cstack/src/unit-test-runs.ts`, line 13). I recommend no new test for now. The file changed only three times in its history, and the plan note is visible in every review. This leaves one non-blocking question for the user, word for word: "Should a later ticket add a test that fails when `.cstack/settings.json` of this repository stops declaring the per-case report? My recommendation is no, because removing it already makes `cstack unit break` refuse with exit code 3, and red and green leave a note in the plan." It is non-blocking, because this ticket is complete and correct whatever the answer.

Once the merge lands, any machine with a `cstack` older than 0.4.0 stops at its first call in this repository. An older reader refuses the key `testCommands.report` (`README.md`, line 116, and ADR-SIC-D). Today only this machine works on the repository, and it runs 0.4.0, so nobody needs to act. A revert of one commit undoes the change. A plan whose units already ran with the report keeps its saved runs, and its later runs would fall back to the whole file. The reviewer also made a low-confidence note about a stray file named `{report}`. It appears only when someone runs the `file` command by hand and replaces only `{file}`. That needs a misuse of the command, so it needs no change.

I did not reopen the locked decisions: ADR-SIC-D on unknown keys, the decisions of epic #137, and the two lines for `testCommands` from the last comment on #150. I checked security, data model lock-in, scale, operations and cost, and user-facing edge cases, and found nothing in them for this ticket.

## Non-blocking questions

- For: the user. "Should a later ticket add a test that fails when `.cstack/settings.json` of this repository stops declaring the per-case report? My recommendation is no, because removing it already makes `cstack unit break` refuse with exit code 3, and red and green leave a note in the plan."

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: chore: declare the per-case test report in the settings of this repository

````markdown
## What this changes

This pull request turns on the per-case test report in `.cstack/settings.json`. The `file` command now writes a JUnit report with the vitest reporter and the `{report}` placeholder, and the settings gain the key `"report": "junit"`. No code of `cstack` changes.

With the report on, `cstack unit red` and `cstack unit green` check each named test case. `cstack unit break` can prove a negative criterion, where it used to refuse with exit code 3. The tickets #141 and #142 have negative criteria, so they needed this first.

## How it was proven

The proof ran in a temporary clone of this branch, on a throwaway unit with two cases. Red and green both saved `caseCheck` as "cases" and listed each case. `cstack unit break` accepted a patch that removed a rule, and the files came back. With only the `report` key removed, `cstack unit break` exited with code 3. With the old `file` command put back too, it exited with code 3 and the message "The settings declare no per-case report". The type check and the full test run pass. The evidence is in the plan file, under Unit 1.

## Files and risks

The branch changes `.cstack/settings.json`, and it adds the plan file and the retrospective of this run. An older `cstack` than 0.4.0 refuses the new `report` key, so this needs the installed `cstack` to be 0.4.0 or newer, which holds on this machine. A branch made from `main` before this merge keeps the old settings, so `cstack unit break` still refuses there.

## Judgment call from the independent review

The negative criterion of the ticket is proven by the evidence in the plan, not by a test that stays in the repository. Nothing will catch it if someone later removes the `report` key. This was a deliberate decision, because this branch holds no test.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- For the user: "Should a later ticket add a test that fails when `.cstack/settings.json` of this repository stops declaring the per-case report? My recommendation is no, because removing it already makes `cstack unit break` refuse with exit code 3, and red and green leave a note in the plan."

Plan file: `docs/plans/2026-12-04-150-declare-a-per-case-test-report-in-the-settings-of-this-repository.md`

Fixes #150
````

## Documentation

- Ticket comment on #150: https://github.com/gambitl/claude-code-stack/issues/150 (posted by `cstack tracker comment`).
- Comment on #141: https://github.com/gambitl/claude-code-stack/issues/141, with the context about the settings of `main`.
- Comment on #142: https://github.com/gambitl/claude-code-stack/issues/142, with the same context.
- No decision record, README change or specification page change, as "Documentation duties" says.

## Executor notes

- The implementer of Unit 1 stopped twice with an interim report after status-check messages, so it was resumed twice before it gave the final report.
- The implementer's first negative check wrote an invalid settings file in the clone because of shell quoting. It redid both checks with valid JSON and restored the settings.
- While recording the non-blocking question, my first edit cut the wrong section, the one inside the throwaway plan block. I saw it in the diff, reset my own unpushed commit and redid the edit.

## Hand-off log

- 2026-12-04: the executor moved #150 to "in progress", committed the plan, and built Unit 1 with one implementer (commit 4cb5ec4). The proofs and the full test run passed. The run then handed over to the ready phase.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan**

1. **Write "none" under "Negative criteria", and prove the refusal by hand in the temporary clone.** The ticket names one negative criterion. `cstack` approves the plan only when a unit covers that criterion with a test case. This branch may hold no test, so no unit can cover it. The refusal itself is already tested inside `cstack` (`cstack/test/unit-break.test.ts`). I recommend "none", plus a line in the plan's decisions that says why and where the evidence is, so that a later review does not flag the gap with the ticket.

2. **Run the negative check in two steps.** Removing only `"report": "junit"` leaves `{report}` in the command, so `cstack` refuses the settings as invalid. You get exit code 3, but not the refusal the ticket means. I recommend both steps: first remove only the key, then also put back the old `file` command and see "The settings declare no per-case report".

**I will do this unless you say no**

- I will run the negative check in the clone, never in this worktree. (Accepted by default by the user on 2026-12-04.) While the settings are half changed, every `cstack` command here fails. A stop in the middle, such as a usage limit, would leave the worktree broken.
- Before I delete the clone, I will copy the evidence into this plan. (Accepted by default by the user on 2026-12-04.) That means `caseCheck` and the case list of the saved runs, the name of the saved break file, and the exit codes and messages. The saved runs live in the clone's git folder and disappear with it.
- I will make the clone with `--branch` set to this branch, after the settings commit. (Accepted by default by the user on 2026-12-04.) The throwaway plan stays inside the clone, because `cstack` refuses a plan outside the repository. I will check that the clone's settings hold the report before the first unit command.

**I checked it myself**

- `cstack doctor` does not read `.cstack/settings.json`, so that acceptance line proves nothing about the settings. `cstack unit commit 1` and `cstack next` do read them, so they are the real proof.
- CI does not use the settings, and `cstack publish` runs only the `all` command, which does not change.

**Good to know**

- The two tickets that wait for this one (#141, #142) must start from `main` after this merge. A branch made earlier keeps the old settings, and `cstack unit break` refuses there with exit code 3.

#### Details

The negative criterion of the ticket is blocking, and only the user can answer it, because it changes how an acceptance criterion of the ticket is proven. The approval of the plan refuses a criterion that no unit names (`cstack/src/phases.ts`, line 80, through `uncoveredCriteria` in `cstack/src/plan/approval.ts`, line 23). A unit can name a criterion only with a `Test` line whose case it repeats, and a unit with a `No test` line is refused (`cstack/src/plan/read.ts`, lines 470 and 472). The branch scope from the brief allows only `.cstack/settings.json`, this plan and the retrospective, so adding a test file is ruled out unless the user widens the scope. A test that reads the settings of this repository would only test configuration, and the refusal it would cover is already tested (`cstack/test/unit-break.test.ts`, line 379). I keep the draft recommendation. I add one thing: the guide of the question phase asks to copy each negative criterion word for word (`cstack/guides/resolve-issue/questions.md`, line 37). So writing "none" departs from the guide, and a line in `## Decisions` must say why and point to the evidence, or the final review may report it as a missed criterion. If nobody decides, the plan cannot be approved while the criterion stays and no unit covers it.

The two-step negative check is blocking, and only the user can answer it, because it decides what counts as meeting the negative acceptance line. `cstack unit break` reads the settings at `cstack/src/commands/unit-break.ts`, line 72, inside a block whose errors become exit code 3 (`cstack/src/commands/errors.ts`, line 17). The settings reader refuses `{report}` without the key (`cstack/src/settings.ts`, line 299). The message "The settings declare no per-case report" only appears when the settings are valid and declare no report (`cstack/src/commands/unit-break.ts`, line 74). The literal reading of the ticket is met by the first step alone. The second step costs one more command and proves the refusal the ticket was written for. I keep the draft recommendation. If nobody decides, the run does only the first step, and the evidence shows the settings reader's message rather than the per-case refusal.

The place of the negative check is non-blocking, and I decided it from the code. The line of `## Decisions` about the negative check leaves open whether the key is removed in the worktree or in the clone. In the worktree, the half-changed settings make every command that reads them fail: `cstack next`, `cstack unit commit` (`cstack/src/commands/unit-commit.ts`, line 242), `cstack audit` (`cstack/src/commands/audit.ts`, line 98) and `cstack publish` (`cstack/src/commands/publish.ts`, line 194). A stop between the removal and the restore would leave this branch unusable until someone restores the file by hand. In the clone, `cstack` reads the clone's own settings (`cstack/src/settings.ts`, line 181, with the root from `cstack/src/plan/locate.ts`, line 44), so the proof is the same. A crash of `cstack unit break` there also leaves its marker in the clone's own run folder (`cstack/src/unit-break.ts`, line 53, under the folder of `cstack/src/run-state.ts`, line 94), not in the records of this run. By default, the check runs in the clone.

Copying the evidence before the clone is removed is non-blocking. The saved runs and the `break-<k>.json` file live in the clone's common git folder (`cstack/src/run-state.ts`, line 94). The line of `## Decisions` about the temporary copy removes the clone at the end. So without a copy the acceptance lines about `caseCheck`, the saved break and exit code 3 would have no evidence left for the reviewers. The copy goes into the unit notes or the review log of this plan, with the field values and messages quoted, and without any path of this machine. By default, the evidence is copied.

The clone setup is non-blocking. `locatePlan` refuses a `--plan` that lies outside the repository root (`cstack/src/plan/locate.ts`, line 68), so the throwaway plan must live inside the clone. Cloning a worktree path takes the HEAD of that worktree in most cases, but an explicit `--branch` removes the doubt. The clone must be made after `cstack unit commit 1`, because a clone copies commits, not the uncommitted file. A quick check that the clone's `.cstack/settings.json` holds `"report": "junit"` catches a clone of the wrong commit before any unit command runs. The unit commands themselves do not need an approved throwaway plan: `prepareUnitTest` only finds the plan and the unit (`cstack/src/unit-test-command.ts`, line 82).

I checked that `cstack doctor` does not read the settings file. `cstack/src/commands/doctor.ts` and `cstack/src/doctor/requirements.ts` never import `readSettings`, and the files that do are `settings.ts`, `claude-settings.ts`, `unit-test-command.ts`, and the commands `next`, `publish`, `unit-commit`, `skills`, `unit-break` and `audit`. So the acceptance line "`cstack doctor` passes with the new settings" is met but proves little. `cstack unit commit 1` reads the settings in this worktree, so its success shows that the reader of 0.4.0 accepts the new file. This is non-blocking, and it does not change the acceptance.

I checked that nothing else consumes the new keys. The CI workflow `.github/workflows/ci.yml` runs `npm ci`, the type check, `npm test` and the build in `cstack/`, and never reads `.cstack/settings.json`. `cstack publish` runs `testScript(settings.testCommands)` without a test file (`cstack/src/commands/publish.ts`, line 217), and `testScript` then returns the `all` command (`cstack/src/test-run.ts`, line 51), which this ticket does not change. Each report goes to a fresh temporary folder (`cstack/src/test-run.ts`, line 124), so two runs on the same machine cannot overwrite each other's report.

The two tickets that wait for this one, #141 and #142, need the report in their own worktree, because `cstack` reads the settings of the worktree where it runs. A branch made from `main` before this merge has the old settings, and `cstack unit break` refuses there with exit code 3 (`cstack/src/commands/unit-break.ts`, line 74). The coordinator should start them only after the merge, or merge `main` into them first. This is non-blocking for this ticket.

Locked decisions that I did not reopen: ADR-SIC-D on unknown keys (`docs/decisions/ADR-SIC-D-settings-file-and-review-model.md`), the decisions of epic #137, and the choice of the two lines for `testCommands` given in the last comment on #150. I checked data model lock-in, scale, operations and cost, user-facing edge cases, and security, and found nothing in them for this ticket beyond the points above.

### Open questions and answers

1. Blocking question 1, the negative criterion of the ticket. Recommended answer: write "none" under "Negative criteria", and run the check by hand in the temporary clone. I checked it in the code: the approval of the plan refuses a negative criterion that no unit covers (`cstack/src/phases.ts`, line 80, and `cstack/src/plan/approval.ts`, line 23). A unit can name a criterion only with a `Test` line (`cstack/src/plan/read.ts`, line 470). The rule that the criterion checks lives in `cstack` and has its own test already (`cstack/test/unit-break.test.ts`, line 379). This ticket adds no rule of its own, so a new test in the branch would only test the configuration. The user chose "none" with a check by hand on 2026-12-04.
2. Blocking question 2, what the negative check proves. Recommended answer: yes, run both steps. I checked it in the code: the settings reader refuses `{report}` without the `report` key (`cstack/src/settings.ts`, line 299), and `cstack unit break` reads the settings inside the block whose errors become exit code 3 (`cstack/src/commands/unit-break.ts`, lines 72 and 98, and `cstack/src/commands/errors.ts`, line 17). So removing only the key gives exit code 3 with the message of the settings reader. The refusal "The settings declare no per-case report" needs the old `file` command (`cstack/src/commands/unit-break.ts`, line 74). The user chose both steps on 2026-12-04.
3. Non-blocking: where do the proofs of items 4 and 5 run? Answered from the code, so it is a decision and not a question. They run on a throwaway unit in a temporary clone, after `cstack unit commit 1` committed the settings. A unit that changes the settings runs its red step with the old settings (`cstack/src/commands/unit-red.ts`, line 20), and this branch may hold no test.
4. Non-blocking: does the README example need a change? No. It is an example for a repository whose root holds vitest. This repository needs `cd cstack &&` and `../{file}`, which the settings add.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
