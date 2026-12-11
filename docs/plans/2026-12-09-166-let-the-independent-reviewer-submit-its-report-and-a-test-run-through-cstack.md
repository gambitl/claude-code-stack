# Plan: #166 — C2-4: Let the independent reviewer submit its report and a test run through cstack

Format: cstack-plan/2
Written by: cstack 0.5.0
Date: 2026-12-09
Ticket: https://github.com/gambitl/claude-code-stack/issues/166
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/run-lessons-into-checks.md`), ADRs in `docs/decisions/`
Branch: gambitl/reviewer-report
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-09T15:42:32+01:00
Ready for review at: 2026-12-09T16:13:21+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Let the independent reviewer hand its report and its test results to `cstack`, so that they are never lost when its message goes to the wrong place.

- **What the title means**: Near the end of a run, a fresh agent that saw nothing of the run reads the finished branch. This is the independent reviewer. It runs the tests, fixes what it must, and sends a report back to the executor, the helper agent that runs the later phases. Submitting through `cstack` means that the reviewer gives its report to a command, which saves it in the folder of the run, next to the result of a full test run.
- **Why we are doing it**: In the runs of #104 and #134, the reviewer ended its turn while its tests still ran in the background. Its report then reached the main conversation instead of the executor, which had to be started again by hand. It happened three times in #134. A sentence in the prompt of the reviewer asks it to wait for its tests, but a sentence can be skipped.
- **For the user**: You no longer relay a lost report between agents. The run cannot leave the independent review without a saved report and tests that passed.

**Goal.** This ticket adds a `cstack` command that saves the report of the independent reviewer and runs the whole test suite, and makes the close of the independent-review phase require both.

### Where things are today (read first)

* **The reports of a run**: `cstack/src/commands/report-submit.ts` → `cstack report submit <kind> [--plan <file>]`. It reads the report from standard input with `readStdin()` (line 13), which stops past `MAX_BYTES`, 65,536 bytes (line 9). It checks the report (line 65) and saves it (line 70).
* **The kinds of report**: `cstack/src/report/reports.ts` → `EXECUTOR_KINDS` (line 10) holds `done`, `needs-decision`, `failed` and `published`. `checkReport()` (lines 100 to 103) refuses any other kind "for the role executor". `reportsFolder()` (line 108) gives `<run folder>/reports`. `saveInFolder()` (line 111) writes a record that already has an optional `helper` field.
* **The test runner**: `cstack/src/test-run.ts` → `runTests()` (line 111) and `testScript()` (line 47). `cstack publish` runs the whole suite with `runTests(root, testScript(settings.testCommands), undefined)`, and prints a sentence when the settings have no `testCommands` (`cstack/src/commands/publish.ts`, lines 212 to 226). Use it as the model.
* **The close of the phase**: `cstack/src/phases.ts` → `independentReviewLogged` (lines 62 to 69) requires a "Review log" line that starts with `Independent review:`. The independent-review phase is at line 116.
* **The root of the repository**: #165 lets the checks of the phases reach the repository through `phaseContext()` in `cstack/src/run-progress.ts`. The new done check needs it to read the run folder and git.
* **The guide**: `cstack/guides/resolve-issue/independent-review.md`. It launches `resolve-issue:pr-reviewer` when the review agent is `claude`, and any other agent only through a launcher of the harness (lines 20 to 23). After the review, the executor reads the report and writes its entry in the "Review log" (lines 29 to 32). The end of the phase is at lines 34 to 36.
* **The prompt of the reviewer**: `cstack/skills/resolve-issue/agents/pr-reviewer.md`, step 6 (line 25), says: "Run the test suite with the command the conventions file gives, in the foreground, and wait for its result before you end your turn." The digest of 2026-12-04 added the end of that sentence as proposal 6, until this ticket ships. #146 changes line 30 of the same file.
* **The simulated run**: `cstack/test/e2e/resolve-issue.test.ts` closes the independent-review phase right after the review phase (line 434). It must submit a report of the reviewer first once the close requires one.
* **The manifest**: `cstack/src/manifest.ts` lists every command. The entry of `cstack report submit` is at line 133.
* **The tests that read the words of the guides**: `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts`, `skill-size.test.ts` and `e2e/chain.ts`. Run them on the new sentences before your plan fixes their words.
* **The specification**: US-7 in `docs/projects/run-lessons-into-checks.md`, success measure 3, decision 10 and open questions 4 and 5 of its section 9, and the candidate ADR-RLC-B.

### Scope

1. Add a way for the reviewer to submit its report through `cstack`. It can be a new kind of `cstack report submit` for the role of the reviewer, or a new command. ADR-RLC-B records the choice.
2. The command reads the report from standard input, as `cstack report submit` does. Then it runs the whole test suite itself, with the `all` test command of the settings, in the foreground.
3. It saves the report and the result of the test run in the run folder, with the hash of `HEAD` at the start of the run and the time.
4. When the settings have no `testCommands`, it saves the report alone and says that no test command exists, as `cstack publish` does.
5. Add a done check to the independent-review phase. It requires a saved report of the reviewer, and a passing test run. A run counts only when no file other than the plan file changed between its commit and `HEAD`, because the executor commits the plan file after the review. Keep the check of the `Independent review:` line.
6. The message of each refusal says what is missing and which command gives it.
7. In the prompt of the reviewer, replace step 6 with the call of the new command. Give that call a time limit longer than the test suite, so that it never runs in the background. This removes the sentence of proposal 6.
8. In the independent-review guide, say in one sentence that the executor reads the saved report when the message of the reviewer did not reach it. Give the same command to a reviewer that is not Claude.
9. Update `README.md` and `cstack/src/manifest.ts` for the new command or the new kind.
10. Write `docs/decisions/ADR-RLC-B-how-the-reviewer-hands-its-result.md`. It compares today's message alone, a saved report, and a saved report with a test run that `cstack` makes. Link it from section 9 of the specification and from #160.

### Acceptance (TDD)

* The test of the new command: write first a case where the reviewer submits a report and the tests pass. Check that the report and the run are saved with the hash of `HEAD`. See it fail, then pass.
* The same file: when the tests fail, the command saves the report and the failing run, and exits with a code other than 0.
* The test of the phases: `cstack next --done independent-review` refuses without a saved report, and refuses with a failing run.
* The same file: a passing run followed by a commit of the plan file alone still counts.
* `cstack/test/prompts.test.ts`: the prompt of the reviewer no longer holds "in the foreground, and wait for its result before you end your turn", and it names the new command.
* `cstack/test/e2e/resolve-issue.test.ts` passes, with a submit of the reviewer before the close.
* Negative: a test run made before the last commit of code does not count, and the close refuses.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: #142, #143, #144, #145, #146, #147, #165 · Feeds: #169

---

### CTO review — the command runs the tests itself (2026-12-05)

1. The command runs the test suite itself, in the foreground, so the reviewer cannot end its turn while its tests run. The prompt gives the call a time limit longer than the suite. The user decided this on 2026-12-05.
2. A test run counts when no file other than the plan file changed since its commit. A run made before a later fix of code never counts.
3. #146 changes the same prompt, #142 and #147 change `cstack/src/phases.ts`, and #143, #144 and #145 change `cstack/src/manifest.ts`. So this ticket waits for all of them, and for #165, which changes the same list of phases.

### Decisions already taken upstream

The parent epic is #160, "Epic: Turn run lessons into checks" (https://github.com/gambitl/claude-code-stack/issues/160). Its specification page is `docs/projects/run-lessons-into-checks.md`. Section 9 of that page holds this block, copied word for word:

**Decisions taken on 2026-12-05.** The user took these decisions with the digest, or when the frame was approved.

1. The nine tickets of the digest form this new epic, apart from epic #137.
2. Epic #137 goes first. A ticket of this project that changes a file that an open ticket of #137 also changes waits for that ticket. This holds even for a ticket that changes one line, such as US-1 or US-3.
3. US-5 waits for #148, so that #148 measures only the guards of epic #137.
4. US-6 belongs to this project, although it serves only this repository.
5. US-9 refuses only a hash that can be reached neither from `HEAD` nor from the target branch.
6. The guide text of US-4 is two sentences at most.
7. Each ticket that ends a temporary text of the digest removes it in the same change.
8. US-8 checks one pattern only. A pattern reads the subject of a commit, not its files, so a `docs:` commit that changes code still passes. The pattern of this repository requires a scope for every type except `docs` and `chore`. This covers the runs of #90, #100 and #118.
9. When version 3 of the plan format ships, `cstack` does what #98 did for version 1. It refuses a plan of version 2 for a run, and it names the version that reads it. `cstack audit` and `cstack measure` still read a plan of version 2. Runs in progress finish before the upgrade.
10. The command of US-7 runs the test suite itself. The prompt of the reviewer gives that call a time limit longer than the suite, so that the reviewer cannot end its turn while the tests run in the background.
11. The message of each new done check says what to write in the plan file to fix it. Each ticket that adds a done check updates the simulated runs of `cstack/test/e2e/`.
12. A `cstack` command keeps a waiting comment in the run folder, and `cstack publish` posts it once the checks are green. An agent cannot write there itself, because the hook of #147 refuses every write of an agent into `.git/cstack/`.
13. A change to `README.md` does not make a ticket wait for another one. Each ticket changes a different paragraph of it, and the update-branch phase merges them.
14. Inside this project, the tickets that change the same file also wait for each other. This applies to the list of phases and to `cstack/src/commands/publish.ts`, but not to the separate entries of `cstack/src/manifest.ts`.
15. A refused commit subject of US-8 stops the run with a needs-decision report, because only the user may rewrite the history of a run.

Section 9 also holds two open questions of this ticket, each with a default that applies if nobody decides:

4. When does a test run of the reviewer count as made on the current commit (US-7)? By default, it counts when no file other than the plan file changed since the commit it ran on, because the executor commits the plan file after the review.
5. Does the command of US-7 serve a reviewer that is not Claude? By default, yes. The guide gives the same command to every reviewer.

The block names three ADR candidates: ADR-RLC-A (version 3 of the plan format, created by #169), ADR-RLC-B (how the independent reviewer hands its result to the run, created by this ticket) and ADR-RLC-C (where a comment that needs the pull request link waits, created by #168). This ticket creates ADR-RLC-B, at `docs/decisions/ADR-RLC-B-how-the-reviewer-hands-its-result.md`. The ticket points to US-7, success measure 3, decision 10, and open questions 4 and 5 of section 9.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. The same file: when the tests fail, the command saves the report and the failing run, and exits with a code other than 0.
2. The test of the phases: `cstack next --done independent-review` refuses without a saved report, and refuses with a failing run.
3. `cstack/test/prompts.test.ts`: the prompt of the reviewer no longer holds "in the foreground, and wait for its result before you end your turn", and it names the new command.
4. Negative: a test run made before the last commit of code does not count, and the close refuses.

## Dependencies

clear

## Code mapping

The map was made on `main` at d6bf304, after #163, #164, #165, #167, #176 and #197 merged. The line numbers below are those of that commit.

**The reports of a run.** `cstack/src/commands/report-submit.ts` reads standard input with `readStdin()` (line 14), up to `MAX_BYTES`, 65,536 bytes (line 10). It refuses text that is not UTF-8 (line 62), finds the plan with `locatePlan()` (line 67), only warns about leftover markers with `warnForRun()` (line 68), then calls `checkReport()` (line 70) and `saveReport()` (line 75). It reads no settings today. `cstack/src/report/reports.ts` holds `EXECUTOR_KINDS` (line 10), `checkExecutor()` (line 60), `checkReport()` (line 102), whose refusal of an unknown kind says "for the role executor" (line 104), `reportsFolder()` (line 110), `saveInFolder()` (line 113), which writes `<run folder>/reports/<time>-<kind>.json` and never replaces a file, `readReports()` (line 146) and `lastAcceptedDoneReportAt()` (line 166). `changedPaths()` (line 30) lists every path that `git status` reports, and the done report refuses any of them (lines 80 to 85). The saved record type is `SavedReport` in `cstack/src/run-state.ts` (lines 43 to 47), whose `kind` lists only the four executor kinds. cstack cannot tell which agent calls a command: a role exists only in the hook (`cstack/src/hook/input.ts`, `roleOf()`, line 32), where `resolve-issue:pr-reviewer` is a "plugin helper".

**The test runner.** `runTests()` in `cstack/src/test-run.ts` (line 111) runs a script with `/bin/sh -c` from the root, in its own process group, and stops it at `DEFAULT_TEST_TIMEOUT_MS`, ten minutes (line 9). It returns the exit code, `timedOut` and the last megabyte of the output. `testScript(commands)` (line 47) gives the `all` command when no test file is given. `lastLines()` (line 58) keeps the last 40 lines. `cstack publish` is the model (`cstack/src/commands/publish.ts`, lines 232 to 246). Without `testCommands` it prints "The tests did not run because .cstack/settings.json has no testCommands." and goes on. With them it runs `runTests(located.root, testScript(settings.testCommands), undefined)`, and on a failure it prints `redact(lastLines(tests.output))` and exits with 1. `readSettings(root).values` reads the settings (`cstack/src/settings.ts`), and a `SettingsError` gives exit code 3.

**The close of the phase.** `cstack/src/phases.ts` gives the independent-review phase the single done check `independentReviewLogged` (line 185, check at lines 68 to 75). The update-branch phase uses `allOf(noGoneCommit)` (line 186), and `allOf` is at lines 114 to 117. `PhaseContext` (lines 23 to 36) has the bound function fields `fileOnTarget` and `commitOnBranch`, which run git only when called, a lazy getter `lastAcceptedDoneReportAt`, and the optional `hookTraced`. `phaseContext()` in `cstack/src/run-progress.ts` (lines 29 to 53) binds the two functions to the root and the target branch, and defines the lazy getters that read the run folder. `checkExecutor()` in `reports.ts` (lines 66 to 72) builds a second literal `PhaseContext`. `cstack next --done` joins `missingToStart()`, the done check and, for the plan, `factProblems()` (`cstack/src/commands/next.ts`, line 167), and prints each line under "cstack: the phase <name> cannot be closed." with exit code 1. `cstack/src/plan/commits.ts` holds the git helpers of the checks (`targetRef`, `fileOnTarget`, `commitOnBranch`, `listCommitFiles`). None of them lists the files that changed between two commits.

**The guide and the prompt.** `cstack/guides/resolve-issue/independent-review.md` launches the reviewer at lines 20 to 23. Line 23 sends any other agent through a launcher of the harness, such as an Orca worker. Line 25 says what the reviewer receives. "After the review" is at lines 29 to 32, and step 2 asks the executor to run the `testCommands` again when the reviewer changed code. The end of the phase is at lines 36 and 38. Its block of mandatory steps (lines 1 to 6) is checked exactly by `cstack/test/guides/independent-review-entry.test.ts`, which also requires the sentences of lines 31, 32 and 36 word for word. `cstack/test/guides/executor-bookkeeping.test.ts` requires the close sentence of line 38. Step 6 of `cstack/skills/resolve-issue/agents/pr-reviewer.md` is line 25, and the report part is line 36. `cstack/test/prompts.test.ts` checks the reviewer prompt in the block "the independent reviewer prompt" (line 333).

**The tests that close the independent-review phase today.** Six cases of `cstack/test/phases.test.ts`, in "the done checks and start conditions > the independent review entry" (lines 240 to 283), call the done check through the helper `context()` (line 17). The case "cstack next > --done > --done of each executor phase records the close and prints the next guide in the same call" of `cstack/test/next.test.ts` (line 417) closes the phase in a real repository. The case "the resolve-issue skill, end to end > goes through the executor phases to ready, then accepts the done report (US-6, US-7, US-9)" of `cstack/test/e2e/resolve-issue.test.ts` (line 442) closes it at line 446. Its helper `follow()` (line 87) refuses a command that the guide printed last does not name, so the new command must appear in inline code in `independent-review.md`. The project of that test runs `node --test` as its `all` command (`cstack/test/fixtures/e2e/project/.cstack/settings.json`, line 3). `cstack/test/report.test.ts` tests `checkReport` and `cstack report submit` (lines 120 to 254), and its two cases about an unknown kind check each of the four kinds with `toContain`.

**Patterns to follow.** A new required field of `PhaseContext` needs a value in `context()` of `cstack/test/phases.test.ts`, the literals of `cstack/test/template.test.ts` (line 57) and `cstack/test/run-progress.test.ts` (line 72), and the literal of `checkExecutor()`. The type check covers the tests (`cstack/tsconfig.json`, line 11). A new done check is an exported, named `PhaseCheck` with a `WHY:` comment that names its ticket, joined with `allOf`. A new module of a test is imported with a dynamic `import()` inside each case. `cstack/test/report.test.ts` copies repositories that its `beforeAll` prepares, to stay fast. The helpers of `cstack/test/helpers/plan-repo.ts` (`makeRepo`, `commitPlan`, `commitFiles`, `git`, `collect`) build test repositories.

**Risks.** The check of the old tests of `cstack publish` runs the old version of each changed test file on the final code. The old `context()` of `phases.test.ts` has no value for a new field, so the six cases of "the independent review entry" fail there even when their words stay. The same goes for the case of `next.test.ts` and the end-to-end case, which close the phase without a saved report. The plan declares each of them with a `- Changes test:` line. `reports.ts` was changed six times, and `report.test.ts` four times, in their last thirty commits. Pull request #207 of #168 changes `cstack/src/run-state.ts` (the `PublishRecord` interface, line 70), `cstack/src/manifest.ts` (the entry of `cstack tracker comment`), and the README paragraphs of `cstack audit`, `cstack tracker` and `cstack publish`. None of these touches the lines that this ticket needs: the `SavedReport` interface, the entry of `cstack report submit` (line 145), and README lines 87 and 92. Its change of the specification page sits next to the ADR-RLC-B line of section 9, so the update of the branch may meet a conflict there. The Bash tool of Claude Code allows at most ten minutes for a call in the foreground, which equals the default timeout of `runTests()`.

**Governing decisions.** Decision 10 of the specification: the command runs the test suite itself, and the prompt gives the call a time limit longer than the suite. Decision 11: the message of each new done check says what to do to fix it, and the ticket updates the simulated runs. Decision 7: the ticket removes the temporary sentence of proposal 6. Decision 14: the separate entries of `cstack/src/manifest.ts` do not make tickets wait. Open questions 4 and 5 of section 9 give the defaults: a run counts when no file other than the plan file changed since its commit, and the same command serves a reviewer that is not Claude. The `WHY:` comment of `reports.ts` (line 1) says the done report refuses any uncommitted change, because a review fix left in the worktree would never reach the pull request. The `WHY:` comment of `report-submit.ts` (line 1) says the report text is external input that never reaches a shell. ADR-RQG-A says the executor reports with `cstack report submit`. The user chose on 2026-12-09, in #165, a bound function field over a plain `root` field, so that a check can be tested with a fake function.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The close of the independent-review phase runs only the check of the `Independent review:` line today. Source: `cstack/src/phases.ts`, line 185: "phase("independent-review", "8", EXEC, ["review"], { done: independentReviewLogged }),"
- `PhaseContext` reaches git through bound function fields, such as `commitOnBranch`, which #165 added. Source: `cstack/src/phases.ts`, line 33: "commitOnBranch: (word: string) => CommitOnBranch;"
- The run folder is the same for every worktree, because it sits under the common git folder. Source: `cstack/src/run-state.ts`, line 109: "return join(folders.commonDir, "cstack", "runs", planFileName(planFile).slice(0, -3));"
- A saved report is named after its time and its kind, so a new kind gets its own file name in the same folder. Source: `cstack/src/report/reports.ts`, line 125: "const stem = `${time.replace(/:/g, "-")}-${record.kind}`;"
- The saved record allows only the four kinds of the executor today. Source: `cstack/src/run-state.ts`, line 44: "kind: "done" | "needs-decision" | "failed" | "published";"
- The only code that reads the folder of saved reports is `readReports()`, and it reads every JSON file there. Source: `cstack/src/report/reports.ts`, line 150: "names = readdirSync(folder).filter((name) => name.endsWith(".json"));"
- The start check of the publish phase reads only the reports of kind `done`, so a report of another kind does not change it. Source: `cstack/src/report/reports.ts`, line 168: ".filter(({ report }) => report.kind === "done")"
- The refusal of an unknown kind names the role executor and lists the allowed kinds. Source: `cstack/src/report/reports.ts`, line 104: "return [`The kind ${report.kind} is not allowed for the role executor. Allowed kinds: ${EXECUTOR_KINDS.join(", ")}.`];"
- The done report already lists the uncommitted changes of the worktree with `git status`, untracked files included. Source: `cstack/src/report/reports.ts`, line 31: "const status = git(root, ["status", "--porcelain=v1", "-z", "--untracked-files=all"]);"
- `cstack publish` runs the whole suite with the `all` command and no test file. Source: `cstack/src/commands/publish.ts`, line 236: "const tests = await runTests(located.root, testScript(settings.testCommands), undefined);"
- Without `testCommands`, `cstack publish` prints one sentence and goes on. Source: `cstack/src/commands/publish.ts`, line 233: "The tests did not run because .cstack/settings.json has no testCommands."
- A test run of `cstack` stops after ten minutes by default. Source: `cstack/src/test-run.ts`, line 9: "export const DEFAULT_TEST_TIMEOUT_MS = 600_000;"
- The guide sends a reviewer that is not Claude through a launcher of the harness, such as an Orca worker. Source: `cstack/guides/resolve-issue/independent-review.md`, line 23: "Any other agent name is started only through a launcher that the harness offers for that exact agent, such as an Orca worker."
- The guide asks the executor to run the tests again when the reviewer changed code. Source: `cstack/guides/resolve-issue/independent-review.md`, line 30: "2. If it changed code, run the commands of the `testCommands` setting again."
- Step 6 of the prompt of the reviewer holds the sentence of proposal 6. Source: `cstack/skills/resolve-issue/agents/pr-reviewer.md`, line 25: "6. Run the test suite with the command the conventions file gives, in the foreground, and wait for its result before you end your turn."
- The project of the end-to-end test runs `node --test` as its whole suite. Source: `cstack/test/fixtures/e2e/project/.cstack/settings.json`, line 3: ""testCommands": { "all": "node --test", "file": "node --test {file}" },"
- The end-to-end test runs a command only when the guide that `cstack next` printed last names it. Source: `cstack/test/e2e/resolve-issue.test.ts`, line 89: "/** Runs a cstack command after checking that the text it comes from names it. */"
- `cstack next --done` prints the refusal lines of a close under one line that names the phase. Source: `cstack/src/commands/next.ts`, line 170: "cstack: the phase ${closed} cannot be closed."
- The implementer prompt already stops the tests after nine minutes, so that cstack saves the result before the shell tool stops it. Source: `cstack/skills/resolve-issue/agents/implementer.md`, line 27: "cstack then stops the tests after nine minutes and saves its result before the shell tool stops cstack."
- `runTests()` gives no exit code when the run reached its timeout. Source: `cstack/src/test-run.ts`, line 24: "exitCode: number | undefined;"
- A saved report never replaces a file that exists. Source: `cstack/src/report/reports.ts`, line 112: "never replaces a file that exists"
- `redact()` removes the user part of a URL from a text. Source: `cstack/src/publish/remote.ts`, line 30: "export const redact = (text: string): string =>"
- A test requires the executor prompt to name exactly four kinds of report. Source: `cstack/test/prompts.test.ts`, line 239: "expect([...kinds].sort()).toEqual("
- The helper `context()` of the phases test builds the context of the six cases of the independent review entry, and it has no field for a report of the reviewer. Source: `cstack/test/phases.test.ts`, line 18: "return { plan: readPlan(text), commits: { units: {}, invalid: [] }, doneAt: {},"
- A case of `next.test.ts` closes the independent-review phase in a real repository. Source: `cstack/test/next.test.ts`, line 421: "const order: PhaseName[] = ["
- The end-to-end test closes the independent-review phase right after the review phase. Source: `cstack/test/e2e/resolve-issue.test.ts`, line 446: "expectGuide(follow(lastGuide, ["

## Decisions

- This ticket builds on #165, which is merged. The line numbers of the ticket are older than #163, #164, #165, #167, #176 and #197, which are all merged. Read `cstack/src/phases.ts`, `cstack/src/run-progress.ts`, `cstack/src/commands/report-submit.ts`, `cstack/src/report/reports.ts`, `cstack/src/commands/publish.ts`, the guide `cstack/guides/resolve-issue/independent-review.md` and the prompt `cstack/skills/resolve-issue/agents/pr-reviewer.md` again on `main` before the plan. (2026-12-09, from the brief of the run)
- The close of a phase joins its checks with `allOf(...checks)` from `cstack/src/phases.ts`, as the update-branch phase does with `allOf(noGoneCommit)`. The independent-review phase still has the single check `independentReviewLogged`. Join the new check to it in an `allOf` list, so that the check of the `Independent review:` line stays. (2026-12-09, from the brief of the run and the comments on the ticket)
- #165 added the lazy function field `commitOnBranch(word)` to `PhaseContext`, next to `fileOnTarget`. `phaseContext()` in `cstack/src/run-progress.ts` and `checkExecutor()` in `cstack/src/report/reports.ts` both bind it, and git runs only when a check calls it. If the new check needs the run folder, add its own lazy field the same way. A new required field also needs a value in the three test helpers that build a `PhaseContext`: `context()` in `cstack/test/phases.test.ts`, and the contexts in `cstack/test/template.test.ts` and `cstack/test/run-progress.test.ts`. (2026-12-09, from the brief of the run and the comment of 2026-12-09 on the ticket)
- The plan phase has no start check any more, so do not rely on one. The plan reader counts a blocking question as answered only when its answer holds a real date in the form YYYY-MM-DD, so test data that answers a blocking question needs a date. The test helper `answered()` in `cstack/test/phases.test.ts` writes one. (2026-12-09, from the comment of 2026-12-08 on the ticket)
- Test data that closes the ready phase needs a real entry in its "Hand-off log", as the fixture `cstack/test/fixtures/plans/ready-for-review.md` has. The "Hand-off log" is not the last section of the plan, so an entry written at the end of the file lands under `## History`. (2026-12-09, from the comment of 2026-12-08 on the ticket)
- `cstack publish` changed since the ticket was written. #167 added the check of commit subjects, #165 added `noGoneCommit` right before `checkOldTests`, and #176 changed how publish reads the markers. Use the way publish runs the whole suite as a model, but change `cstack/src/commands/publish.ts` only if this ticket needs it. (2026-12-09, from the brief of the run)
- #168 (pull request #207) is open, and its worker is bringing it up to date with `main`. It changes `cstack/src/commands/publish.ts`, `cstack/src/manifest.ts`, `cstack/src/run-state.ts`, `cstack/src/publish/record.ts`, the audit, the README paragraph about `cstack audit`, and the guides `document.md` and `publish.md`. This ticket also changes `cstack/src/manifest.ts` and `README.md`, so change only the lines that this ticket needs. If #207 merges first, the `update-branch` phase brings it into this branch. #169 waits for this ticket. (2026-12-09, from the brief of the run)
- Several pull requests of the wave may change `README.md`, `cstack/src/manifest.ts` or the specification page `docs/projects/run-lessons-into-checks.md`. Change only what this ticket needs. (2026-12-09, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-09, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. This ticket changes `independent-review.md`, so the rule holds there too. (2026-12-09, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-09, from the brief of the run)
- The run uses the installed `cstack` 0.5.0 and its skills. Follow the installed skill and the guides that `cstack next` prints. Every helper starts as a Claude Code sub-agent, and the units run one after the other. The plan file is in format `cstack-plan/2`. (2026-12-09, from the brief of the run)
- When a guard of `cstack` 0.5.0 refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. The retrospective also lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. (2026-12-09, from the brief of the run)
- Never start an Orca worker for a helper. Nobody runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-09, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-09, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. Never change `.cstack/settings.json` in this branch. (2026-12-09, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-09, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-09, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-09, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-09, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-09, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-09, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-09, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. Give `cstack unit red` and `cstack unit green` the absolute path of the plan file, because a relative path did not work in the run of #176. (2026-12-09, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-09, from the brief of the run)
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. (2026-12-09, from the brief of the run)
- Before `cstack unit red`, make every change of an existing test that a `- Changes test:` line of the unit names. `cstack unit green` replays the copy of the test taken at the red run, so a change made after it is refused. (2026-12-09, from the brief of the run)
- When the user answers a decision after the build and the answer changes code or tests, build it as a unit of the plan, not as a fix commit. Otherwise a changed old test case is not declared, and the check of the old tests stops the push. (2026-12-09, from the brief of the run)
- The check of the old tests also puts back the old version of a fixture under `cstack/test/`. A case whose words do not change can still fail with the old fixture, so declare it in the plan. (2026-12-09, from the brief of the run)
- When the check of the old tests stops the push, the blocking question in the plan quotes each case exactly as the refusal prints it: the test file in backticks, a colon, then the name of the case in quotes. Otherwise the user's "Yes" does not count. (2026-12-09, from the brief of the run)
- A review fix that changes the words of a test case written by an earlier unit of the same run also stops the check of the old tests, because that check runs the version of the test file that the earlier unit committed, on the final code. Build such a fix as a unit of the plan with a `- Changes test:` line. (2026-12-09, from the brief of the run)
- Run the four reviewers of the review phase even when the change is small. The guide requires them. (2026-12-09, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-09, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says: the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop. Never answer a question yourself. (2026-12-09, from the brief of the run)
- Orca may wake this run with an automatic message that says the coordinator stopped without answering. That message is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-09, from the brief of the run)
- When this run must tell the coordinator about a problem, it sends it with `orca orchestration ask` and the `--from` value of Orca's preamble. (2026-12-09, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-09, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-09, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-09, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-09, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-09, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-09, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-09, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-09, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-09, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-09, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-09, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-09, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-09, from the brief of the run)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-09, from the brief of the run)

- At the close of the independent-review phase, only the newest saved report of the kind for the independent reviewer counts, by the time written in the report. (2026-12-09, an assumption not asked)
- The prompt of the reviewer asks it to give the shell call of the command the longest time limit that its shell tool allows, and never to run the call in the background. It names no number of minutes. (2026-12-09, an assumption not asked)
- The saved record keeps the report text, the time, the hash of `HEAD` taken before the tests start, the test command, its exit code, whether it reached the time limit, and the last 40 lines of its output. When the tests fail, the command also prints those 40 lines. (2026-12-09, an assumption not asked)
- A run counts at the close when `git diff --name-only` between its commit and `HEAD` lists no file other than the plan file. A commit that git cannot read makes the close refuse, with a message that says to run the command again. (2026-12-09, from the ticket and open question 4 of the specification)
- The same command serves a reviewer that is not Claude. The guide asks the executor to give that reviewer the command. (2026-12-09, from open question 5 of the specification)
- The reviewer submits through a new kind `independent-review` of `cstack report submit`, not through a new command. Only this kind reads the settings. ADR-RLC-B records the choice. (2026-12-09, the user, through the coordinator)
- When the settings have no `testCommands`, the close accepts a saved report of the reviewer without a test run, with the same rule about the commit as for a run. (2026-12-09, the user, through the coordinator)
- The command refuses with exit code 1, before any test, while the worktree holds a change other than the plan file. It looks again after the tests, and saves the run as a failing run when the tests changed a tracked file or added an untracked one. (2026-12-09, the user, through the coordinator)
- The ticket removes step 2 of "After the review" in `cstack/guides/resolve-issue/independent-review.md`, where the executor runs the `testCommands` again after a fix of the reviewer. (2026-12-09, the user, through the coordinator)
- The command prints the path of the file that it saved. The refusal of `cstack next --done independent-review` prints the path of the newest saved report of the reviewer when one exists. The guide tells the executor to open that path with the Read tool. (2026-12-09, the user, through the coordinator)
- The command saves the report text as soon as it is read, before the tests start, and stops the tests after nine minutes. A run that reaches that limit counts as a failing run. The command gets no `--timeout` flag. (2026-12-09, the user, through the coordinator)
- The prompt of the reviewer shows the call with a quoted heredoc, `<<'EOF'`, so that the shell of the reviewer never runs the backticks of a Markdown report. The command refuses an empty report text. (2026-12-09, the user, through the coordinator)
- The block of mandatory steps at the top of `cstack/guides/resolve-issue/independent-review.md` stays as it is. (2026-12-09, the user, through the coordinator)
- The four negative criteria under `## Negative criteria` are correct as copied. (2026-12-09, the user, through the coordinator)
- `cstack report submit` accepts five kinds: `done`, `needs-decision`, `failed`, `published` and `independent-review`. It refuses any other kind with the message "The kind <kind> is not allowed. Allowed kinds: done, needs-decision, failed, published, independent-review.". The message no longer names a role. Unit 1 builds this. (2026-12-09, the plan)
- `EXECUTOR_KINDS` in `cstack/src/report/reports.ts` keeps its four kinds. A new exported list, `REPORT_KINDS`, holds the five kinds that `cstack report submit` accepts. (2026-12-09, the plan)
- Do not name the kind `independent-review` in `cstack/skills/resolve-issue/agents/executor.md`, because a test requires that prompt to name exactly the four kinds of the executor. (2026-12-09, the plan)
- The kind `independent-review` refuses a report text that is empty or holds only spaces, with exit code 1 and the message "An independent-review report needs a text that is not empty.". It saves nothing then. Unit 1 builds this. (2026-12-09, the plan)
- The kind `independent-review` saves its records in the reports folder of the run folder, next to the reports of the executor, under the name `<time>-independent-review.json`. One submit saves two records. The first record holds `kind`, `text`, `time` and `commit`, which is the full hash of `HEAD` before the tests start. It is saved before the tests start. The second record holds the same `kind`, `text` and `commit`, a later `time`, and the field `tests`. Unit 1 builds this. (2026-12-09, the plan)
- The field `tests` holds either the string `no test commands` or an object with five fields. `command` is the script that ran. `exitCode` is the exit code of the shell, or `null` when the run reached the time limit. `timedOut` says whether the run reached the time limit. `changed` lists the files, other than the plan file, that the tests changed or added. `output` holds the last 40 lines of the output, after `redact()` of `cstack/src/publish/remote.ts`. Unit 1 builds this with an empty `changed`, and unit 2 fills `changed`. (2026-12-09, the plan)
- A test run passes when `exitCode` is 0, `timedOut` is false and `changed` is empty. Unit 1 builds the first two conditions, and unit 2 builds the third. (2026-12-09, the plan)
- After the first record, the kind `independent-review` prints "The independent-review report is saved in <path>. The tests run now." on standard output, with the path of that record. When the run passes, it prints "The tests passed. The report and the test run are saved in <path>." on standard output, with the path of the second record, and exits with 0. Unit 1 builds this. (2026-12-09, the plan)
- When the run fails, the kind `independent-review` exits with 1. On standard error it prints the line of each cause first, then the 40 lines of the saved output, then "The report and the failing run are saved in <path>. Fix the cause, commit the fix, and submit the report again.", with the path of the second record. The line of an exit code other than 0 is "The tests failed with exit code <n>.". The line of the time limit is "The tests did not end within the time limit, so cstack stopped them.". Unit 1 builds these lines. (2026-12-09, the plan)
- When the tests changed or added files, the line of that cause is "The tests changed files that the commit does not hold: <paths>.". Unit 2 builds this line. (2026-12-09, the plan)
- When `.cstack/settings.json` has no `testCommands`, the kind `independent-review` saves a single record, whose `tests` is `no test commands`, and exits with 0. It prints "The tests did not run because .cstack/settings.json has no testCommands. The independent-review report is saved in <path>." on standard output. Unit 1 builds this. (2026-12-09, the plan)
- Only the kind `independent-review` reads `.cstack/settings.json`, before it saves anything. An invalid settings file stops it with exit code 3, through `failWith()`. (2026-12-09, the plan)
- The time limit of the tests of the kind `independent-review` is 540,000 milliseconds, which is nine minutes. It lives in the exported constant `REVIEW_TEST_TIMEOUT_MS` of `cstack/src/commands/report-submit.ts`. `reportSubmit()` takes an optional `testTimeoutMs` in its options, so that a test can use a short limit. Unit 1 builds this. (2026-12-09, the plan)
- Before it saves anything, the kind `independent-review` lists the paths that `git status` reports, untracked files included and ignored files left out, without the plan file. When a path is left, it exits with 1 and prints "The worktree has changes other than the plan file: <paths>. Commit them, then submit the report again. Nothing was saved.". It names at most ten paths, followed by ", and <n> more" when there are more, as the done report does. Unit 2 builds this. (2026-12-09, the plan)
- After the tests, the kind `independent-review` lists the same paths again, without the plan file, and writes them into `changed`. Unit 2 builds this. (2026-12-09, the plan)
- The function `newestReviewerReport(where)` of `cstack/src/report/reports.ts` gives the newest saved record of the kind `independent-review`, by the time in the record, or nothing. When two records share the newest time, a record with `tests` wins over a record without it. Unit 5 builds this. (2026-12-09, the plan)
- `newestReviewerReport()` also gives the files that differ between the commit of the record and `HEAD`, from `git diff --name-only -z --no-renames <commit> HEAD`, without the plan file. When the commit is not 40 lowercase hexadecimal characters, or when git cannot read it, it gives no list. Unit 5 builds this. (2026-12-09, the plan)
- The close of the independent-review phase reaches that record through a new required field of `PhaseContext`, `reviewerReport: () => ReviewerReport | undefined`. `phaseContext()` in `cstack/src/run-progress.ts` and `checkExecutor()` in `cstack/src/report/reports.ts` bind it. The run folder and git are read only when a check calls it. Unit 6 builds this. (2026-12-09, the plan)
- The close of the independent-review phase keeps the check of the `Independent review:` line, and joins it with the new check of the record in `allOf`. The new check gives one line, for the first problem it finds, in the order of the next five rules. Unit 6 builds it. (2026-12-09, the plan)
- Without a saved record, the close refuses with "No report of the independent reviewer is saved. Pipe the text of its report into `cstack report submit independent-review --plan <plan file>`, which saves it and runs the whole test suite.". Unit 6 builds this. (2026-12-09, the plan)
- When the newest record has no `tests`, the close refuses with "The tests of the newest report of the independent reviewer never finished. Submit the report again with `cstack report submit independent-review --plan <plan file>`.". Unit 6 builds this. (2026-12-09, the plan)
- When the test run of the newest record did not pass, the close refuses with "The test run of the newest report of the independent reviewer failed. Fix the cause, commit the fix, and submit the report again with `cstack report submit independent-review --plan <plan file>`.". A record whose `tests` is `no test commands` skips this rule. Unit 6 builds this. (2026-12-09, the plan)
- When `newestReviewerReport()` gives no list of files, the close refuses with "cstack cannot read the commit `<commit>` of the newest report of the independent reviewer. Submit the report again with `cstack report submit independent-review --plan <plan file>`, so that the tests run on the current commit.". Unit 6 builds this. (2026-12-09, the plan)
- When files other than the plan file differ between the commit of the newest record and `HEAD`, the close refuses with "Files other than the plan file changed after the test run of the newest report of the independent reviewer: <paths>. Submit the report again with `cstack report submit independent-review --plan <plan file>`, so that the tests run on the current commit.". It names at most ten paths, followed by ", and <n> more" when there are more. Unit 6 builds this. (2026-12-09, the plan)
- When the close of the independent-review phase refuses for any reason and a saved record exists, its last line is "The newest report of the independent reviewer is saved in <path>. Read it with the Read tool.". This also holds when the only problem is the missing `Independent review:` line of the "Review log". The line about the "Review log" comes first, then the line about the record, then the line of the path. Unit 6 builds this. (2026-12-09, the plan)
- The `WHY:` comments of the new time limit and of the new check of the close name ADR-RLC-B, because the audit proves the duty of a decision record through such a comment. (2026-12-09, the plan)
- The tests of the kind `independent-review` use a fake `all` command, such as `true`, `false` or `sleep 5`, never the `npm test` of this repository. Each test commits its `.cstack/settings.json` before the submit, so that the worktree is clean. (2026-12-09, the plan)
- The ten existing test cases that unit 6 declares on its `- Changes test:` lines change on purpose, as those lines say. They are one case of `cstack/test/next.test.ts`, six cases of "the independent review entry" in `cstack/test/phases.test.ts`, and three cases of `cstack/test/e2e/resolve-issue.test.ts`. The user accepted each of them. (2026-12-09, the user, through the coordinator)
- The plan is approved as it is written, and the executor starts the build. (2026-12-09, the user, through the coordinator)

## Architecture

The approach is locked by the decisions of the specification and the answers of the question round, so no architecture option was drawn. No new decision since the question round.

The reviewer pipes its report into a new kind, `independent-review`, of `cstack report submit`. That kind saves the report first, runs the `all` test command itself with a limit of nine minutes, and saves the report again with the result of the run. The close of the independent-review phase reads the newest saved record through a new lazy field of `PhaseContext`, and checks that its run passed and that only the plan file changed since its commit. The reviewer prompt and the guide name the command, and the guide stops running the suite a second time.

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

### Unit 1: Save the report of the independent reviewer and a run of the whole test suite
- Files: `cstack/src/run-state.ts`, `cstack/src/report/reports.ts`, `cstack/src/commands/report-submit.ts`, `cstack/src/manifest.ts`, `cstack/test/report.test.ts`
- Test: `cstack/test/report.test.ts`: cstack report submit independent-review > saves the report and a passing run with the hash of HEAD, and prints the path of the saved file
- Test: `cstack/test/report.test.ts`: cstack report submit independent-review > saves the report and the failing run, and exits with 1 when the tests fail
- Test: `cstack/test/report.test.ts`: cstack report submit independent-review > saves the report text before the tests start
- Test: `cstack/test/report.test.ts`: cstack report submit independent-review > counts a run that reaches the time limit as a failing run
- Test: `cstack/test/report.test.ts`: cstack report submit independent-review > saves the report alone and says so when the settings have no testCommands
- Test: `cstack/test/report.test.ts`: cstack report submit independent-review > refuses an empty report text and saves nothing
- Test: `cstack/test/report.test.ts`: checkReport, other kinds > refuses an unknown kind, lists the five kinds and names no role
- Negative criterion 1: cstack report submit independent-review > saves the report and the failing run, and exits with 1 when the tests fail
- Minimum code: in `cstack/src/run-state.ts`, add `"independent-review"` to the `kind` of `SavedReport`, and add two optional fields to it: `commit?: string` and `tests?: SavedReviewerRun | "no test commands"`. Export the new interface `SavedReviewerRun { command: string; exitCode: number | null; timedOut: boolean; changed: string[]; output: string }`, with a doc comment for each field as `## Decisions` describes it. In `cstack/src/report/reports.ts`, export `REPORT_KINDS = [...EXECUTOR_KINDS, "independent-review"] as const`. `checkReport()` refuses a kind outside `REPORT_KINDS` with the new message, and for `independent-review` it refuses a text that is empty after `trim()`. Widen the record of `saveInFolder()` and the argument of `saveReport()` with the optional `commit` and `tests`, so that `saveReport()` writes them when they are given. In `cstack/src/commands/report-submit.ts`, export `REVIEW_TEST_TIMEOUT_MS = 540_000`, with the comment "// WHY: the Bash tool of Claude Code stops a shell call after ten minutes. cstack stops the tests first, so that it saves the failing run before the tool ends the call (ticket #166, ADR-RLC-B)." Add the optional `testTimeoutMs?: number` to the options of `reportSubmit()`. When the kind is `independent-review` and `checkReport()` gave no reason, read the settings with `readSettings(located.root).values`, read `HEAD` with `git rev-parse --verify HEAD` (a failure throws a `RunStateError`), then save, run and print as `## Decisions` says. Run the tests with `runTests(located.root, testScript(settings.testCommands), undefined, options.testTimeoutMs ?? REVIEW_TEST_TIMEOUT_MS)`, as `cstack publish` does, and keep `redact(lastLines(run.output))` as `output`. The other four kinds keep their behaviour and their output. In `cstack/src/manifest.ts`, change only the summary of `cstack report submit` to "Check and save the report of the executor or of the independent reviewer.".
- Refactor: none
- Commit message: feat(cli): let the independent reviewer submit its report and a run of the whole test suite
- Depends on: none

The new cases sit in a new `describe("cstack report submit independent-review")` block of `cstack/test/report.test.ts`, except the case of the unknown kind, which joins the block "checkReport, other kinds". Each case takes a repository from `setup()`, writes `.cstack/settings.json` with `{ "version": 1, "testCommands": { "all": "<command>" } }`, and commits it before the submit, so that the case still passes once unit 2 refuses a dirty worktree. The cases read the records from `join(runFolder(dir, PLAN), "reports")`. The passing case uses `true`, and checks two records, the same `commit` as `git rev-parse HEAD`, a second record with `tests.exitCode` 0, and the path of the second record in the standard output. The failing case uses `false`, and checks exit code 1, the line "The tests failed with exit code 1.", and a second record whose `tests.exitCode` is 1. The case of the order uses a command that exits with 0 only when the reports folder already holds a file whose name ends with `-independent-review.json`, such as `ls '<folder>' | grep -q -- '-independent-review[.]json$'`, and checks exit code 0. The case of the time limit passes `testTimeoutMs: 200` with `sleep 5`, and checks exit code 1, `tests.timedOut` true, `tests.exitCode` null and the line of the time limit. The case without `testCommands` commits a settings file that holds only `{ "version": 1 }`, and checks one record whose `tests` is `no test commands`, the sentence of `## Decisions` and exit code 0. The case of the empty text checks exit code 1, the message, and that the reports folder holds no file. The case of the unknown kind checks that the message names the five kinds and does not contain the word "role".

### Unit 2: Refuse a dirty worktree before the tests, and fail a run that changes files
- Files: `cstack/src/report/reports.ts`, `cstack/src/commands/report-submit.ts`, `cstack/test/report.test.ts`
- Test: `cstack/test/report.test.ts`: cstack report submit independent-review > refuses a change other than the plan file before any test, saves nothing, and accepts a change of the plan file alone
- Test: `cstack/test/report.test.ts`: cstack report submit independent-review > saves a run that changed a tracked file or added an untracked one as a failing run, and names the files
- Minimum code: in `cstack/src/report/reports.ts`, export a function that gives the paths of `changedPaths(where.root)` without `where.planFile`. `checkReport()` uses it for the kind `independent-review` and gives the refusal of `## Decisions`, with at most ten paths, as the done report does. In `cstack/src/commands/report-submit.ts`, call the same function after the tests, write its result into `changed`, and print the line of changed files when the list is not empty. The run then fails even when the test command exited with 0.
- Refactor: when the done report and the new refusal format their list of paths the same way, share one small helper in `cstack/src/report/reports.ts`.
- Commit message: feat(cli): refuse a report of the reviewer over uncommitted changes, and fail a test run that changes files
- Depends on: 1

The first case uses a test command that writes a file in a folder outside the repository, from `mkdtempSync()`, so that the case can see whether the tests ran. It adds an untracked file such as `src/extra.ts`, submits, and checks exit code 1, the refusal with `src/extra.ts`, no saved record and no file from the test command. Then it deletes `src/extra.ts`, changes the plan file without a commit, submits again, and checks exit code 0 and the file from the test command. The second case uses the command `echo x >> README.md && touch new.txt`, which exits with 0. It checks exit code 1, a second record whose `changed` is `["README.md", "new.txt"]`, and the line "The tests changed files that the commit does not hold: README.md, new.txt.".

### Unit 3: Make the independent reviewer submit its report through cstack
- Files: `cstack/skills/resolve-issue/agents/pr-reviewer.md`, `cstack/test/prompts.test.ts`
- Test: `cstack/test/prompts.test.ts`: the independent reviewer prompt > submits its report with cstack report submit independent-review and no longer runs the suite on its own
- Test: `cstack/test/prompts.test.ts`: the independent reviewer prompt > gives the submit call the longest time limit of the shell tool and never runs it in the background
- Test: `cstack/test/prompts.test.ts`: the independent reviewer prompt > passes the report through a quoted heredoc and submits it again after a fix
- Negative criterion 3: the independent reviewer prompt > submits its report with cstack report submit independent-review and no longer runs the suite on its own
- Minimum code: in `cstack/skills/resolve-issue/agents/pr-reviewer.md`, make three changes and no other. First, in step 2, replace "and run the tests that the search found in addition to the full suite." with "and run the tests that the search found. The whole suite runs when you submit your report.". Second, delete step 6, "6. Run the test suite with the command the conventions file gives, in the foreground, and wait for its result before you end your turn.", and number the old step 7 as step 6. Third, replace the paragraph under "## Report" with the text of the note below, word for word.
- Refactor: none
- Commit message: feat(skill): make the independent reviewer submit its report through cstack report submit
- Depends on: 1

The new text under "## Report" is the following, word for word, with a blank line between the blocks. The code block opens with three backticks and the word `sh`, and closes with three backticks.

    Write a short report in plain sentences: what you changed and why, the judgment calls, which acceptance criteria you verified, and whether the tests pass. Keep it under twenty lines.

    When every fix is committed, submit the report with the one shell call below. The call saves the report, then runs the whole test suite on your last commit. Give the call the longest time limit that your shell tool allows, and never run it in the background. The quotes around `EOF` stop the shell from running the backticks of your report.

    cstack report submit independent-review --plan <plan file> <<'EOF'
    <your report>
    EOF

    When the tests fail, the command still saves the report and exits with 1. Fix the cause, commit the fix, and submit the report again. When you cannot fix it, say so in the report. End your turn with the same report as your final message.

The first case checks that the prompt contains "cstack report submit independent-review --plan <plan file> <<'EOF'" and no longer contains "in the foreground, and wait for its result before you end your turn". The second case checks one sentence that contains "the longest time limit that your shell tool allows" and "never run it in the background". The third case checks the sentence about the quotes around `EOF`, and the sentence "Fix the cause, commit the fix, and submit the report again.". The check-wording script found no problem in this text on 2026-12-09.

### Unit 4: Tell the executor how the report of the reviewer reaches it
- Files: `cstack/guides/resolve-issue/independent-review.md`, `cstack/test/guides/independent-review-entry.test.ts`
- Test: `cstack/test/guides/independent-review-entry.test.ts`: the entry of the independent review > independent-review.md tells the executor to read the saved report when the message of the reviewer does not reach it
- Test: `cstack/test/guides/independent-review-entry.test.ts`: the entry of the independent review > independent-review.md gives the submit command to a reviewer that is not Claude
- Test: `cstack/test/guides/independent-review-entry.test.ts`: the entry of the independent review > independent-review.md no longer runs the tests again after the review, and numbers the steps of the entry from 2
- Test: `cstack/test/guides/independent-review-entry.test.ts`: the entry of the independent review > independent-review.md says that the close needs a passing run of the reviewer on the current code
- Minimum code: in `cstack/guides/resolve-issue/independent-review.md`, make four changes and no other. The block of mandatory steps does not change. First, after the bullet list of "## Launch the reviewer", add this paragraph: "A reviewer that is not Claude does not read the prompt of `resolve-issue:pr-reviewer`. Tell it in its task to end by piping its report into `cstack report submit independent-review --plan <plan file>`, in a shell call with the longest time limit it has.". Second, make step 1 of "## After the review" read: "1. Read its report. When its message does not reach you, read its saved report with the Read tool, at the path that the refusal of `cstack next --done independent-review --plan <plan file>` prints.". Third, delete step 2, "2. If it changed code, run the commands of the `testCommands` setting again.", and number the old steps 3 and 4 as steps 2 and 3. Fourth, after the sentence "`cstack next --done independent-review` refuses to close the phase while the "Review log" has no line that starts with `Independent review:`.", add on the same line: "It also refuses until the newest saved report of the reviewer holds a passing run of the whole test suite. A run counts only when no file other than the plan file changed since its commit. When the settings have no `testCommands`, the saved report alone is enough. When the run failed, fix the cause, commit the fix, and submit the report of the reviewer again with `cstack report submit independent-review --plan <plan file>`."
- Refactor: none
- Commit message: feat(skill): tell the executor where the saved report of the reviewer is, and stop running the suite twice
- Depends on: 1

Each case checks its sentences word for word with `toContain`. The third case checks that the guide no longer contains "If it changed code, run the commands of the `testCommands` setting again.", and that it contains "2. Write its entry into the \"Review log\"." and "3. When the reviewer changed nothing". The check-wording script found no problem in this text on 2026-12-09.

### Unit 5: Find the newest saved report of the reviewer and the files changed since its run
- Files: `cstack/src/report/reports.ts`, `cstack/test/report.test.ts`
- Test: `cstack/test/report.test.ts`: the newest report of the independent reviewer > gives nothing when no report of the reviewer is saved, and leaves out the reports of the executor
- Test: `cstack/test/report.test.ts`: the newest report of the independent reviewer > gives the newest record by its time, and prefers a record with a test run at the same time
- Test: `cstack/test/report.test.ts`: the newest report of the independent reviewer > lists the files other than the plan file that changed between the commit of the record and HEAD
- Test: `cstack/test/report.test.ts`: the newest report of the independent reviewer > gives no list of files when git cannot read the commit of the record
- Minimum code: in `cstack/src/report/reports.ts`, export the interface `ReviewerReport { path: string; report: SavedReport; changedSince: string[] | undefined }`, with doc comments, and the function `newestReviewerReport(where: Where): ReviewerReport | undefined`. It keeps the records of `readReports()` whose kind is `independent-review`, and takes the newest as `## Decisions` says. It runs `git diff --name-only -z --no-renames <commit> HEAD` through the local `git()` helper only when the commit matches `/^[0-9a-f]{40}$/`, and leaves out `where.planFile`. A failure of git gives `changedSince: undefined`.
- Refactor: none
- Commit message: feat(cli): find the newest saved report of the independent reviewer and the files that changed since its test run
- Depends on: 1

The cases save records with `saveReport()` and fixed times, in a repository from `setup()`. The first case saves a `done` report and checks that nothing comes back, then saves a record of the reviewer and checks that it comes back. The second case saves a passing record at one time and a failing one at a later time, and checks that the failing one comes back. Then it saves a record without `tests` and a passing record at the same, even later, time, and checks that the passing one comes back. The third case saves a record whose commit is `HEAD`, commits a change of the plan file alone and checks an empty list, then commits `src/x.ts` and checks `["src/x.ts"]`. The fourth case checks `changedSince` undefined for the commit `0000000000000000000000000000000000000000` and for the word `HEAD`. A static named import of `newestReviewerReport` from the existing module leaves it undefined until the code exists, so the other cases of the file still run, as the plan of #165 checked with vitest 5.1.0.

### Unit 6: Refuse to close the independent-review phase without a passing run of the reviewer on the current code
- Files: `cstack/src/phases.ts`, `cstack/src/run-progress.ts`, `cstack/src/report/reports.ts`, `cstack/test/next.test.ts`, `cstack/test/phases.test.ts`, `cstack/test/template.test.ts`, `cstack/test/run-progress.test.ts`, `cstack/test/e2e/resolve-issue.test.ts`
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done independent-review refuses without a saved report of the reviewer, and names the command that saves one
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done independent-review refuses a failing run of the reviewer, and prints the path of its newest saved report
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done independent-review refuses a report of the reviewer whose tests never finished
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done independent-review accepts a passing run of the reviewer followed by a commit of the plan file alone
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done independent-review refuses a passing run of the reviewer followed by a commit of code
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done independent-review refuses a report of the reviewer whose commit git cannot read
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done independent-review accepts a report saved without tests when the settings have no testCommands
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done independent-review prints the path of the newest saved report when it refuses for the Review log alone
- Negative criterion 2: cstack next > --done > --done independent-review refuses without a saved report of the reviewer, and names the command that saves one
- Negative criterion 4: cstack next > --done > --done independent-review refuses a passing run of the reviewer followed by a commit of code
- Changes test: `cstack/test/next.test.ts`: cstack next > --done > --done of each executor phase records the close and prints the next guide in the same call — the close of the independent-review phase now needs a saved passing run of the reviewer, so the case saves one at HEAD before its loop.
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > the independent review entry > independent-review refuses a Review log that holds only the entries of the review phase — the helper `context()` of the old file gives no `reviewerReport`, so the close fails with a TypeError. The words of the case stay, and the new `context()` gives a passing record by default.
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > the independent review entry > independent-review closes with the line Independent review: none — the same reason: the old `context()` gives no `reviewerReport`.
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > the independent review entry > independent-review closes with the findings below the line — the same reason: the old `context()` gives no `reviewerReport`.
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > the independent review entry > independent-review refuses the older forms of the entry — the same reason: the old `context()` gives no `reviewerReport`.
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > the independent review entry > independent-review does not count the line inside a comment — the same reason: the old `context()` gives no `reviewerReport`.
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > the independent review entry > independent-review does not count the line in another section — the same reason: the old `context()` gives no `reviewerReport`.
- Changes test: `cstack/test/e2e/resolve-issue.test.ts`: the resolve-issue skill, end to end > goes through the executor phases to ready, then accepts the done report (US-6, US-7, US-9) — the case now submits a report of the reviewer with `cstack report submit independent-review`, as the guide says, before it closes the independent-review phase.
- Changes test: `cstack/test/e2e/resolve-issue.test.ts`: the resolve-issue skill, end to end > writes the retrospective, then refuses to publish while a blocking question is open (US-6, US-12) — the words stay, but in the old file the case before it stops at the close of the independent-review phase, so this case starts from a run that never reached the ready phase.
- Changes test: `cstack/test/e2e/resolve-issue.test.ts`: the resolve-issue skill, end to end > publishes once, opens one pull request with the title of the plan and reads the checks of the pushed commit (US-12) — the same reason: in the old file the run never reaches the ready phase.
- Minimum code: in `cstack/src/phases.ts`, add the required field `reviewerReport: () => ReviewerReport | undefined` to `PhaseContext`, with the doc comment "The newest saved report of the independent reviewer. The run folder and git are read only when it is called.", and import the type with `import type` from `./report/reports.js`. Export the check `reviewerRunPassed = ({ reviewerReport }: Pick<PhaseContext, "reviewerReport">): string[]`, which gives the lines of `## Decisions`, with the comment "// WHY: in the runs of #104 and #134 the independent reviewer ended its turn while its tests still ran, and its report reached the main conversation instead of the executor. The close now needs a report that cstack saved and a run of the whole suite that passed on the final code (ticket #166, ADR-RLC-B)." Give the independent-review phase a done check that runs `allOf(independentReviewLogged, reviewerRunPassed)` and, when that gives a line and `reviewerReport()` gives a record, adds the line of the path. Keep `independentReviewLogged` as it is. In `phaseContext()` of `cstack/src/run-progress.ts`, bind `reviewerReport: () => newestReviewerReport({ root: cwd, planFile })` next to `commitOnBranch`. In `checkExecutor()` of `cstack/src/report/reports.ts`, bind it with `where`. In `cstack/test/template.test.ts` and `cstack/test/run-progress.test.ts`, add `reviewerReport: () => undefined` to the context literals. In `context()` of `cstack/test/phases.test.ts`, add `reviewerReport` with a passing record by default. In the case of `cstack/test/next.test.ts` that closes each executor phase, save a passing record at `HEAD` before the loop. In the case of `cstack/test/e2e/resolve-issue.test.ts` that goes through the executor phases, right before the close of the independent-review phase, run `follow(lastGuide, ["report", "submit", "independent-review", "--plan", PLAN], "The reviewer changed nothing.\n")`, and check exit code 0 and "The tests passed." in its output.
- Refactor: none
- Commit message: feat(cli): refuse to close the independent-review phase without a passing test run of the reviewer on the current code
- Depends on: 4, 5

Before `cstack unit red 6`, make the changes of `context()` in `cstack/test/phases.test.ts`, of the case of `cstack/test/next.test.ts` and of the end-to-end case, because `cstack unit green` replays the copy of the test taken at the red run. The new cases sit in the block `describe("--done")` of `cstack/test/next.test.ts`. Each one commits `readyPlan()` with `commitPlan()`, starts the run with every phase before independent-review marked done, as the case of each executor phase does, and saves records with `saveReport({ root: dir, planFile: PLAN }, ..., new Date(<time>))` from `../src/report/reports.js`, with `commit` set to `git(dir, "rev-parse", "HEAD")`. A refused close exits with 1, prints "cstack: the phase independent-review cannot be closed.", prints the line of `## Decisions` word for word, and leaves the phase not done. `cstack next` may also print a hook warning on standard error, so check the lines with `toContain`. The case of the plan file alone first closes without a record and checks the refusal, then saves a passing record, commits a change of the plan file, and checks exit code 0. The case without `testCommands` does the same with a record whose `tests` is `no test commands`. The case of the code commit saves a passing record, commits `src/x.ts`, and checks the refusal that names `src/x.ts`. The case of the unreadable commit uses the commit `0000000000000000000000000000000000000000`. The case of the Review log alone removes the line "Independent review: none" from the plan, saves a passing record, and checks the refusal about the "Review log" and the line of the path, which is the path that `saveReport()` returned.

## Documentation duties

- README: applies, written to `README.md` in the document phase, in one `docs:` commit apart from the code. The paragraph of `cstack report submit` says that the kind `independent-review` saves the report of the independent reviewer, runs the whole test suite, and prints the path of the saved file. The paragraph of `cstack next` says that `--done independent-review` also refuses without a passing run of the reviewer on the current code. Change only these two paragraphs.
- Agent prompt: applies, written to `cstack/skills/resolve-issue/agents/pr-reviewer.md` by unit 3.
- Guides of the skill: applies, written to `cstack/guides/resolve-issue/independent-review.md` by unit 4.
- Manifest: applies, written to the summary of `cstack report submit` in `cstack/src/manifest.ts` by unit 1.
- ADR-RLC-B: applies, written to `docs/decisions/ADR-RLC-B-how-the-reviewer-hands-its-result.md` in the document phase. It compares today's message alone, a saved report, and a saved report with a test run that `cstack` makes. It records the new kind of `cstack report submit`, the two records of one submit, the limit of nine minutes, and the fact that `cstack` cannot tell who submits a report. The `WHY:` comments of units 1 and 6 name it.
- Specification page: applies, written to `docs/projects/run-lessons-into-checks.md` in the document phase. Section 9 links ADR-RLC-B and says that #166 created it. Open questions 4 and 5 of section 9 get their answers. US-7 says that a repository without `testCommands` closes the phase with the report alone, as the user decided on 2026-12-09.
- Comment on the ticket #166: applies, written in the document phase. It says what was built, and the changes that the user decided in the question round.
- Comment on the epic #160: applies, written in the document phase. It links ADR-RLC-B.
- Comment on the next ticket #169: applies, written in the document phase. It says that `PhaseContext` now has the required field `reviewerReport`, bound in `phaseContext()` and in `checkExecutor()`, and that the independent-review phase now joins two checks with `allOf`.
- Release notes: does not apply. They are written when a version is released.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: The form of the command
Should the independent reviewer submit its report through a new kind `independent-review` of `cstack report submit`, or through a new command such as `cstack review submit`? I recommend the new kind. It reuses the reading of standard input, the size limit, the UTF-8 check and the folder of saved reports, and it changes one entry of the manifest and one line of the README. The refusal of an unknown kind then lists five kinds. ADR-RLC-B records the choice.
- For: the user
- Answer: Yes, a new kind `independent-review` of `cstack report submit`, as recommended. One command serves every report, and ADR-RLC-B records the choice. Source: the user, through the coordinator, on 2026-12-09.

### Question 2: A repository without test commands
When `.cstack/settings.json` has no `testCommands`, the command saves the report alone, as scope item 4 of the ticket says. Should the close of the independent-review phase then accept that report without a test run? I recommend yes, with the same rule about the commit as for a run. Otherwise a repository without test commands can never close the phase.
- For: the user
- Answer: Yes, with the same rule about the commit, as recommended. The report counts as long as no file other than the plan file changed since its commit. Source: the user, through the coordinator, on 2026-12-09.

### Question 3: Uncommitted changes when the reviewer submits
Should the command refuse to run, with exit code 1 and before any test, while the worktree holds a change other than the plan file? Should it also look again after the tests, and save the run as a failing run when the tests changed a tracked file or added an untracked one? I recommend both checks. The saved run then always tested the code of the commit that it names. Without the first check, a reviewer could leave a fix uncommitted, and the close would count the tests of that fix as done on the commit. Without the second, a test that writes a missing snapshot, or a formatter in the test command, would change the code after the commit.
- For: the user
- Answer: Both checks, before and after the tests, as recommended. The saved run then always tested the commit that it names. Source: the user, through the coordinator, on 2026-12-09.

### Question 4: The second run of the tests by the executor
Step 2 of "After the review" in `cstack/guides/resolve-issue/independent-review.md` asks the executor to run the `testCommands` again when the reviewer changed code. After this ticket, the command of the reviewer already ran the whole suite on the last commit of the reviewer, and the close refuses a run older than a change of code. Should this ticket remove step 2? I recommend yes. It saves one run of the whole suite per ticket, and the close still guards the result.
- For: the user
- Answer: Yes, remove step 2, as recommended. The close still guarantees that the tests cover the final code. Source: the user, through the coordinator, on 2026-12-09.

### Question 5: How the executor finds a lost report
The hook of the run refuses any shell command that names the folder of the run records, unless the whole call is one `cstack` command. The saved report is named after its time, to the millisecond. So the executor can neither list the folder nor guess the name of the file. Should the command print the path of the file that it saved, and should the refusal of `cstack next --done independent-review` print the path of the newest saved report of the reviewer when one exists? The guide then tells the executor to open that path with the Read tool, which the hook allows. I recommend yes. A new command that prints the report would need a manifest entry and its own tests for one sentence of the guide.
- For: the user
- Answer: The command and the refusal of the close print the path of the newest saved report, as recommended. The guide says to open that path with the Read tool. Source: the user, through the coordinator, on 2026-12-09.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- When the settings have no `testCommands`, the close of the independent-review phase accepts a saved report of the reviewer without a test run, although scope item 5 of the ticket asks for a passing test run. Blocking question: 2

## Review log

Impact notes (phase review): callers of the changed symbols (`REPORT_KINDS`, `PhaseContext`, `newestReviewerReport`, `changedWithoutPlan`) are in `phases.ts`, `run-progress.ts`, `commands/next.ts`, `report/reports.ts` and `commands/report-submit.ts`, and all are covered by the six touched test files. Only `lastAcceptedDoneReportAt` filters saved reports by kind, and it still selects `done`. `README.md` line 92 and the ADR are documentation duties for a later phase.

Review, correctness: no bug. Two findings. The refusal of a dirty worktree did not use the wording of the decisions: fixed in a fix commit. The settled-decisions entry of 2026-12-04 said the opposite of the new prompt: fixed with one sentence. The line of the changed-files cause comes after the output, not before it: declined, it is only an ordering of two printed lines.
Review, security: no finding. Two observations below the threshold: the `EOF` heredoc delimiter in the reviewer prompt and SHA-256 repositories. Both declined as unlikely; recorded as follow-ups.
Review, conventions: no finding. Follow-up: `reviewerRunPassed` repeats the ten-path trimming of `listPaths`.
Review, simplicity: proposal to delete the check that the tests changed the worktree is declined, because a decision of the plan requires it (unit 2). The other proposals (one `exitCode` line, a second read of the report in the phase check, a required `planFile`) are small and are recorded as follow-ups.
Tests: `npm run typecheck` and `npm test` passed on the six units (2479 tests); after the fixes, `report.test.ts` passes.

Independent review: no code change, and typecheck plus the full suite passed (124 files, 2479 tests). Judgment calls for the pull request body: (1) The subject of the commit "note that the reviewer submits its report through cstack" uses `skill:` and should be `fix(skill):`. It is not reworded, because only the user may rewrite the history of a run. (2) README.md, the ADR and the specification page are not written yet and belong to the document phase. (3) `reviewerRunPassed` repeats the ten-path trimming of `listPaths`, and the phase check reads the saved report twice when the Review log line is missing. Both are recorded follow-ups. (4) The run-records rule of the hook might refuse a reviewer report that quotes the run folder path inside its heredoc. This was not tested. The reviewer did not submit through `cstack report submit independent-review`, because its prompt is the version before this branch.

## Briefing

### What you should know about what was built

The independent reviewer can now pipe its report into `cstack report submit independent-review`. The command saves the report at once, runs the whole test suite itself with a nine-minute limit, and saves the result next to the report. The independent-review phase no longer closes without a passing run on the current code, and only a change of the plan file may follow that run. It does what the ticket asked, with the one change you accepted: a repository without `testCommands` closes with the report alone. The type check and the full suite passed in the review (2479 tests).

**What you need to do.**

- Nothing blocks the merge. One commit subject, "skill: note that the reviewer submits its report through cstack", has no type, and the conventions want `fix(skill): ...`. The settings of this repository have no commit pattern, so the publish step lets it through. A run may not rewrite a commit, so reword it in your own terminal before the push if you want a clean history, or leave it.

**What to watch.**

- The new path has never run with a real reviewer. The reviewer of this run still used the prompt installed with cstack 0.5.0, so only the simulated end-to-end test went through the new submit. On the first ticket after the next release, check that the report of the reviewer is saved and that the close passes on the first try.
- The hook refuses the submit when the report text names the folder of the run records, such as `.git/cstack/`, or the path that a failed submit printed. The hook reads the body of the heredoc, but does not count it as part of the cstack command. Reports in this repository often talk about that folder. The reviewer then stops, and the executor has to submit a reworded report itself.
- If the reviewer forgets to raise the time limit of its shell call, Claude Code stops the call after two minutes. The suite of this repository, type check included, comes close to that. The report stays saved, but the close then asks for a new submit.

**What changed since the plan.**

- The refusals of the close name the real path of the plan instead of `<plan file>`, through a new optional `planFile` field of `PhaseContext`, because a test written at the red step expected it.
- When the tests pass but change files, the command prints one more line first: "The tests passed, but they changed the worktree.".
- The entry of 2026-12-04 in `settled-decisions.md` now says that the reviewer submits through cstack, so it no longer contradicts the new prompt.

#### Details

The build matches the approved plan. `submitReview()` in `cstack/src/commands/report-submit.ts` (line 90) reads the settings, takes the hash of `HEAD`, saves a first record, runs the `all` command with `REVIEW_TEST_TIMEOUT_MS`, nine minutes (line 16), checks the worktree again (line 106) and saves a second record. `checkReport()` in `cstack/src/report/reports.ts` refuses an empty text and a dirty worktree before anything is saved, through `changedWithoutPlan()` (line 47). `newestReviewerReport()` (line 212) picks the newest record and lists the files changed since its commit with `git diff --name-only`. The close of the phase joins `independentReviewLogged` and `reviewerRunPassed` (`cstack/src/phases.ts`, lines 99 and 215), and adds the path of the newest record to any refusal. Each acceptance criterion and each negative criterion has a named case in units 1 to 6, and the review log records 2479 passing tests and a clean type check. The ADR and the specification page are written.

Every question of the question round was resolved as answered. The new kind `independent-review` of `cstack report submit` serves the reviewer (question 1). A repository without `testCommands` closes with the report alone, under the same rule about the commit (question 2, already listed under "Changes to what the ticket fixes"). The command refuses a dirty worktree before the tests and fails a run that changed files (question 3). Step 2 of "After the review" is gone from the guide (question 4). The command and the refusal of the close print the path of the saved record, and the guide says to read it with the Read tool (question 5). The defaults accepted without discussion were built too: the newest record wins, the tests stop after nine minutes, the prompt uses a quoted heredoc, an empty text is refused, and the block of mandatory steps of the guide did not change.

The commit `bca0ef7` has the subject "skill: note that the reviewer submits its report through cstack". The conventions file asks a fix after a review to keep its layer as scope, as in `fix(skill): ...`. `cstack publish` checks subjects only when `.cstack/settings.json` sets `commitSubjectPattern`, and this repository does not (`cstack/src/publish/commit-subjects.ts`, line 11). So nothing stops the push. The run may not reword it, because the hook refuses `git commit --amend` and only the user rewrites the history of a run (decision 15 of the specification). If nobody acts, the subject reaches `main` as it is, unless the pull request is squashed.

The reviewer of this run did not use the new submit. Its prompt came from the installed cstack 0.5.0, which the brief of the run requires, and the review log says so. The only real exercise of the new path is the end-to-end test, which pipes a fixed report into the command with `node --test` as its suite (`cstack/test/e2e/resolve-issue.test.ts`). The behaviour of a real reviewer, such as the time limit it gives its shell call and whether the hook lets its call through, is still unknown. The first ticket run on a release that holds this change is the real test.

The rule of the hook about run records refuses the submit when the report names that folder. `checkBash()` in `cstack/src/hook/run-records.ts` counts every mention of the folder in the whole command text (line 58), including the body of a heredoc. It allows the call only when the single cstack command holds the same number of mentions (line 62). The shell reader skips heredoc bodies on purpose (`cstack/src/audit/shell.ts`, lines 2 and 83), so the arguments of the cstack command never include the report text. A report that quotes `.git/cstack/`, or the absolute path that the command printed after a failing run, is therefore refused. I saw it happen in this session: the hook refused my own check script, because the script text named that folder. The refusal tells the agent to stop and not to try another form. The report then only survives in the final message of the reviewer, which is the channel this ticket exists to back up. Reports in this repository often mention that folder, because many tickets work on the hook and the run records. I rejected two fixes inside this branch. Widening the hook rule is a change to a guard, which the brief forbids without a decision. A sentence in the prompt that tells the reviewer not to name the folder would change approved words after the approval. This question is non-blocking, because the work is complete and correct whatever the answer. Only the user can answer it. The question, word for word, for the user: "The hook refuses `cstack report submit independent-review` when the heredoc body of the report names the folder of the run records. Should a follow-up ticket let the run-records rule ignore the heredoc body of a call that is a single cstack command, or should the reviewer prompt tell the reviewer never to quote that folder in its report?"

The prompt asks the reviewer to give its call the longest time limit that its shell tool allows, and it names no number, as decided. The Bash tool of Claude Code stops a foreground call after two minutes by default, and allows ten minutes at most. The `all` command of this repository runs the type check and then `npm test`, which the conventions file says takes about ninety seconds alone. A reviewer that keeps the default limit would often see its call stopped. Nothing is lost, because the first record is saved before the tests start, and the close then refuses with "The tests of the newest report of the independent reviewer never finished". The cost is one more submit. If this happens in practice, a later ticket can name the number in the prompt.

Three small changes go beyond the plan text. Unit 6 added the optional field `planFile` to `PhaseContext` (`cstack/src/phases.ts`, line 36), bound in `phaseContext()` (`cstack/src/run-progress.ts`, line 39) and in `checkExecutor()` (`cstack/src/report/reports.ts`, line 85), so that the refusals name the real plan path; the executor notes record it. `submitReview()` prints "The tests passed, but they changed the worktree." as the first cause line when the exit code is 0 and files changed (`cstack/src/commands/report-submit.ts`, line 120), before the output and the line of the files; the correctness review declined to reorder it. The review added one sentence to the entry of 2026-12-04 in `cstack/skills/resolve-issue/settled-decisions.md`. The comment for the ticket that ships version 3 of the plan format (#169) names `reviewerReport`, and `planFile` is optional, so that ticket needs no extra warning.

I checked security and authorization, data model lock-in, scale and performance, operations and cost, and reversibility, and found nothing there: the report text never reaches a shell inside cstack, the test output is redacted, the records are local JSON files with optional fields, the suite now runs once per ticket instead of twice, and the prompt, the guide and the check can all be undone.

## Non-blocking questions

The hook refuses `cstack report submit independent-review` when the heredoc body of the report names the folder of the run records. Should a follow-up ticket let the run-records rule ignore the heredoc body of a call that is a single cstack command, or should the reviewer prompt tell the reviewer never to quote that folder in its report?

Answer: the user chose a follow-up ticket for the hook. In that ticket, the run-records rule ignores the heredoc body of a call that is a single cstack command. The coordinator writes the ticket. Source: the user, through the coordinator, on 2026-12-09.

## Pull request

Title: feat(cli): let the independent reviewer submit its report and a test run through cstack

````markdown
## What this changes

The independent reviewer can now hand its report to `cstack report submit independent-review`. The command saves the report, runs the whole test suite itself in the foreground, and saves the result next to the report. The close of the independent-review phase now needs a saved report and a passing run. Before, a reviewer that ended its turn while its tests ran could send its report to the wrong place.

A run counts while no file other than the plan file has changed since its commit, because the executor commits the plan file after the review. The command stops the tests after nine minutes and counts that as a failing run. It also refuses to start on a dirty worktree, and it fails a run whose tests change files. A repository without `testCommands` closes with the report alone.

## Key decisions

The reviewer uses a new kind of `cstack report submit`, not a new command, because the command already reads a report from standard input and saves it. One submit saves two records, so the report text survives even if the tests are cut short. The reasons are in `docs/decisions/ADR-RLC-B-how-the-reviewer-hands-its-result.md`.

## Files

- `cstack/src/commands/report-submit.ts`, `cstack/src/report/reports.ts`, `cstack/src/run-state.ts`: the new kind, its records and the lookup of the newest one.
- `cstack/src/phases.ts`, `cstack/src/run-progress.ts`: the new check at the close of the phase.
- `cstack/skills/resolve-issue/agents/pr-reviewer.md`, `cstack/guides/resolve-issue/independent-review.md`: the prompt calls the new command, and the guide tells the executor to read the saved report.
- `cstack/src/manifest.ts`, `README.md`, the ADR, the specification page and `cstack/skills/resolve-issue/settled-decisions.md`: documentation.
- The plan file: `docs/plans/2026-12-09-166-let-the-independent-reviewer-submit-its-report-and-a-test-run-through-cstack.md`.

## Judgment calls and follow-ups from the reviews

- The commit "skill: note that the reviewer submits its report through cstack" should have the scope `fix(skill):`. It was not reworded, because only the user may rewrite the history of a run.
- Refusal messages print the real path of the plan, through a new optional field `planFile` of `PhaseContext`. The plan text had a literal placeholder.
- Follow-ups: `reviewerRunPassed` repeats the ten-path trimming of `listPaths`. The phase check reads the saved report twice when the Review log line is missing. The `EOF` delimiter of the heredoc in the reviewer prompt could collide with a report line that is exactly `EOF`. A repository with SHA-256 object names would never close the phase.
- The hook might refuse a report whose text names the folder of the run records. The reviewer of this run did not use the new command, because its prompt was the version before this branch, so the new path has not run with a real reviewer.

## Tests

`npm run typecheck` and `npm test` pass in `cstack/`, with 124 files and 2479 tests. After the update with `main`, which brought in #207, they pass with 125 files and 2497 tests.

## Open questions, not needed for this pull request

This pull request can be merged without an answer. Question for the user: the hook refuses `cstack report submit independent-review` when the heredoc body of the report names the folder of the run records. Should a follow-up ticket let the run-records rule ignore the heredoc body of a call that is a single cstack command, or should the reviewer prompt tell the reviewer never to quote that folder in its report?

The user answered on 2026-12-09, after this pull request opened. The answer is a follow-up ticket for the hook. In that ticket, the run-records rule ignores the heredoc body of a call that is a single cstack command. The ticket is written separately.

Fixes #166
````

## Documentation

- `README.md`, the paragraphs of `cstack report submit` and `cstack next`, in one `docs:` commit.
- `docs/decisions/ADR-RLC-B-how-the-reviewer-hands-its-result.md`, new.
- `docs/projects/run-lessons-into-checks.md`: US-7, open questions 4 and 5, and the ADR status.
- `cstack/skills/resolve-issue/settled-decisions.md`: the entry of 2026-12-04 now says that the reviewer submits through `cstack`.
- Comment on #166: https://github.com/gambitl/claude-code-stack/issues/166
- Comment on the epic #160: https://github.com/gambitl/claude-code-stack/issues/160
- Comment on the next ticket #169: https://github.com/gambitl/claude-code-stack/issues/169

## Executor notes

- A foreground `sleep` was refused by the harness while I waited for the first implementer, so I waited with a Monitor and the sub-agent messages instead.
- Unit 6 went beyond the plan text on one point: the refusal messages name the real plan path, through a new optional `planFile` field of `PhaseContext`, because the saved red test expected it.
- The auto mode classifier refused me when I tried to run the installed `cstack report submit independent-review` to try the new kind, so I did not try it; the reviewer did not use it either.

## Hand-off log

2026-12-09: executor run started; moved #166 to "in progress" through cstack tracker move. Built units 1 to 6 with fresh implementers, none stuck. Full typecheck and npm test pass (2479 tests). Reviews and the independent review done, documented in the ticket, #160, #169, ADR-RLC-B and the specification, drafted the pull request. Returned a done report.

2026-12-09: #207 merged into `main`, and the pull request of #166 conflicted with it. The branch was already pushed, and `cstack publish` never forces a push, so `main` came in through the merge commit 5398eac instead of a rebase. The conflicts in `README.md` and in the specification page were resolved by keeping the sentences of both sides. The specification page keeps the ADR-RLC-B line of this branch and the ADR-RLC-C line of `main`. No commit of the branch was dropped, so the logs of this plan name no commit that is gone. The answer to the non-blocking question was recorded.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

1. **The reviewer submits through a new kind `independent-review` of `cstack report submit`, not through a new command.** It reuses the reading of standard input, the size limit, the UTF-8 check and the folder of saved reports. Only the new kind reads the settings, so a broken settings file never blocks a `done` report. I recommend the new kind, and ADR-RLC-B records it.
2. **When the settings have no `testCommands`, the close accepts the report of the reviewer alone.** The ticket asks for a passing test run, so this changes its acceptance. Without it, a repository with no test command can never close the phase. I recommend yes, with the same rule about the commit.
3. **The command refuses to start while the worktree holds a change other than the plan file, and it looks again after the tests.** Without the first check, an uncommitted fix would count as tested on the commit. The second check is my addition. Vitest writes missing snapshots when it does not run in CI, and a formatter can rewrite files, so the run would no longer test the commit. I recommend both checks: a run that changed a tracked file is saved as a failing run.
4. **This ticket removes step 2 of "After the review", where I run the whole suite again after a fix of the reviewer.** The command of the reviewer already ran the suite on its last commit, and the close refuses a run older than a change of code. `cstack publish` runs the tests only when it merges the target branch, so the run of the reviewer becomes the last full run before the push. The close still guarantees that it tested the final code. I recommend yes.
5. **The close refusal and the output of the command print the path of the newest saved report of the reviewer.** The hook refuses any shell command that names the folder of the run records, so I cannot list that folder. The file name holds the time to the millisecond, so I cannot guess it either. The plan assumption "the guide names the folder" therefore does not work. With the path printed, I open the file with the Read tool, which the hook allows, and no new command is needed. I recommend this.

**I will do this unless you say no.**

- I save the report text as soon as it is read, before the tests start, and the tests of this command stop after nine minutes. The Bash tool stops a call at ten minutes, the same as the default limit of `runTests()`. The tool would stop first, and the report would be lost, which is the bug of this ticket.
- The prompt shows the call with a quoted heredoc (`<<'EOF'`). Without the quotes, the shell runs the backticks of the Markdown report as commands. The command also refuses an empty report text, which is what a forgotten pipe gives.
- The block of mandatory steps of the guide stays as it is. It lists my steps, not those of the reviewer, and the close already checks the saved report.

**I checked it myself.**

- Only `readReports()` reads the folder of saved reports, and its only caller keeps the `done` reports, so a new kind changes nothing else.
- Two submits at the same time never overwrite each other, because the save goes through a hard link that fails when the name exists.

**Good to know.**

- cstack cannot tell who submits a report, and no rule of the hook ties `cstack report submit` to a role. The close proves that the tests passed on the commit, not that the reviewer wrote the text. ADR-RLC-B should say so.
- The tests of the new command use a fake `all` command such as `true` or `false`, never the `npm test` of this repository, which would start the whole suite inside itself.
- When the tests fail, the message says that the report was saved, so the reviewer does not submit it again in a loop.

#### Details

The locked decisions stay as they are: decision 10 of the specification and the CTO review of 2026-12-05 (the command runs the suite itself, and the prompt gives the call a time limit longer than the suite), decision 11 (each refusal says how to fix it), and the defaults of open questions 4 and 5 of section 9. Nothing below reopens them.

The form of the command is blocking, and only the user can answer it. I keep the recommendation of the question round. The usage line `cstack report submit <kind> [--plan <file>]` does not change (`cstack/src/commands/report-submit.ts`, line 11), so the tests that run every command with an unknown flag keep passing. The refusal of an unknown kind says "for the role executor" and lists the kinds (`cstack/src/report/reports.ts`, line 104). It must list five kinds and stop naming a role. The two cases of `cstack/test/report.test.ts` about an unknown kind check each of the four kinds with `toContain`, so they still pass. The type `SavedReport` allows only the four executor kinds (`cstack/src/run-state.ts`, line 44), so it widens. `report-submit.ts` reads no settings today (lines 66 to 77), and `readSettings()` throws a `SettingsError` with exit code 3. If every kind read the settings, a broken settings file would also refuse a `done` or a `failed` report, so only the new kind reads them. I rejected a new command, such as a review submit command, because it needs a new manifest entry, a new usage line that the command tests check, and a second copy of the reading of standard input. If nobody decides, the plan uses the new kind.

The close without `testCommands` is blocking, and only the user can answer it, because it changes scope item 5 of the ticket. It is already written under "Changes to what the ticket fixes". I keep the recommendation. If nobody decides, a repository without test commands can never close the independent-review phase.

The refusal of uncommitted changes is blocking, and only the user can answer it. I keep the recommendation and add a second check after the tests. `changedPaths()` (`cstack/src/report/reports.ts`, line 30) already lists what `git status` reports, untracked files included, and skips the files that `.gitignore` covers, such as `cstack/dist/` (`.gitignore`, line 4). Run it before the tests and again after them, and leave the plan file out both times. Vitest writes a missing snapshot file when it does not run in CI, and an `all` command can hold a formatter that rewrites files. In both cases the run tested code that differs from the commit that the record names. A run that changed a tracked file, or added an untracked one, is then saved as a failing run, with a message that names the files. If nobody decides, the plan uses the check before the tests only.

The removal of step 2 of "After the review" is blocking, and only the user can answer it. I keep the recommendation, but I correct one argument that a reader could assume. `cstack publish` does not always run the suite again: it runs the tests only when it merged the target branch into the branch, or when an earlier run left a failure marker (`cstack/src/commands/publish.ts`, lines 230 and 231). So after this ticket, the run of the reviewer is the last full run before the first push, and the close check is what guarantees that it covers the final code. The test `cstack/test/guides/independent-review-entry.test.ts` checks the sentences of steps 3 and 4 with `toContain`, without their numbers (lines 14 to 20), so renumbering them breaks nothing. If nobody decides, step 2 stays and the suite runs twice per ticket.

How the executor reads a lost report is blocking, because it changes what the ticket builds and replaces the assumption under "Decisions" that the guide only names the folder. I answered its premise by reading the hook. The rule of the run records refuses, for every agent and the main session, any shell command that names the folder of the run records, unless the whole call is one `cstack` command (`cstack/src/hook/run-records.ts`, lines 10 and 56). The saved file is named `<time>-<kind>.json`, with the time to the millisecond (`cstack/src/report/reports.ts`, line 125), so the executor can neither list the folder nor guess the name. The hook text itself says to read a record with the Read tool. So I recommend that the command prints the path of the file it saved, and that the refusal of `cstack next --done independent-review` prints the path of the newest saved report of the reviewer when one exists. The guide then tells the executor to open that path with the Read tool. I rejected three other ways. A new command that prints the report adds a manifest entry and its usage tests for one sentence of the guide. A fixed file name breaks the rule that a save never replaces a file (`cstack/src/report/reports.ts`, line 112). A path built at run time in the shell gets past the hook, which its `WHY:` comment admits (`cstack/src/hook/run-records.ts`, lines 5 and 6), but the brief of the run forbids working around a guard. The user answers it. If nobody decides, the executor of a later run meets the refusal of the hook when the message of the reviewer is lost, which is the case this ticket exists for.

The order of the save and the time limit are non-blocking: the acceptance criteria hold either way, and only a suite close to ten minutes behaves differently. The Bash tool of Claude Code allows at most ten minutes for a call in the foreground, as the code mapping says, and `runTests()` stops the tests after ten minutes by default (`cstack/src/test-run.ts`, line 9). The command starts after the shell call, and it reads git and the settings before the tests, so the tool stops the call first. When `cstack` receives a stop signal, `runTests()` kills the tests and ends `cstack` with the same signal (`cstack/src/test-run.ts`, lines 145 to 164), so nothing is saved and the report text that came through the pipe is gone. Saving the text as soon as it is read keeps it in every case. Nine minutes leaves a margin for git and the settings, and a suite longer than that cannot run in a foreground shell call anyway. The plan chooses the shape of the records: one record for the report and one for the run, or a second save of the full record. This replaces the assumption that the command uses the default limit. If nobody objects, the plan follows this paragraph.

The quoted heredoc and the empty text are non-blocking. The `WHY:` comment of `cstack/src/commands/report-submit.ts` (line 1) says that `cstack` never passes the report text to a shell, but the shell of the caller does. With an unquoted heredoc it expands `$(...)`, `$NAME` and the backticks that a Markdown report is full of, and a backtick pair runs as a command. A report file written into the worktree is not an option either, because the brief of the run forbids temporary copies there, and the refusal of uncommitted changes would stop the command. `readStdin()` returns an empty buffer when standard input is not a terminal and nothing is piped (lines 18 to 26). `checkExecutor()` refuses an empty text only for the kinds `needs-decision` and `failed` (`cstack/src/report/reports.ts`, lines 63 and 64), so the new kind needs its own check.

Keeping the block of mandatory steps unchanged is non-blocking. The block at lines 1 to 6 of `cstack/guides/resolve-issue/independent-review.md` lists the steps of the executor, and `cstack/test/guides/independent-review-entry.test.ts` checks it exactly. A command step there would be searched for among the calls of the executor, while the reviewer makes the call. A reviewer that is not Claude runs outside Claude Code, and the audit already treats its launch apart (`cstack/src/audit/evaluate.ts`, line 297). The done check of the close enforces the saved report, so the block needs no new step.

Two points of the question round were answered by reading the code, and I checked their evidence again. Only `readReports()` reads the folder of saved reports (`cstack/src/report/reports.ts`, line 150), and its only caller keeps the reports of kind `done` (line 168). `saveInFolder()` writes through a hard link that fails when the name exists (lines 124 to 135), so two saves never overwrite each other.

Three facts are worth keeping in mind. First, `cstack` cannot tell which agent runs a command, and the four rules of the hook (`cstack/src/hook/rules.ts`, line 7) do not tie `cstack report submit` to a role. The executor could submit the kind of the reviewer itself. The close proves that the whole suite passed on the final code, not that the reviewer wrote the text, and ADR-RLC-B should say so. I do not propose a hook rule, because ADR-PVL-B says the hook stops mistakes, not an agent that hides a command, and the test run is the property that matters. Second, the tests of the new command use a fake `all` command, such as `true` and `false`, as the end-to-end project uses `node --test` (`cstack/test/fixtures/e2e/project/.cstack/settings.json`, line 3). The `all` command of this repository runs the whole suite of `cstack`, which would start itself again. Third, a failing run and a refused report both exit with code 1, so the message of a failing run says that the report was saved and that the reviewer must fix and submit again, never submit the same text again.

I checked data model lock-in, scale and performance, operations and cost, UX edge cases and reversibility, and found nothing there: the records stay local under the common git folder, the suite runs once per ticket instead of twice, and every change of the prompt and the guide can be undone.

### Open questions and answers

The round was drafted on 2026-12-09. Each question names its label and the recommended answer.

1. How does the reviewer submit: a new kind of `cstack report submit`, or a new command? Blocking. See Blocking question 1. Recommended: the new kind `independent-review`. Answer: the new kind `independent-review`. The user answered through the coordinator on 2026-12-09.
2. Does the close accept a report saved without a test run, when the settings have no `testCommands`? Blocking. See Blocking question 2. Recommended: yes, with the same rule about the commit. Answer: yes, with the same rule about the commit. The user answered through the coordinator on 2026-12-09.
3. Does the command refuse while the worktree holds a change other than the plan file? Blocking. See Blocking question 3. Recommended: yes. Answer: yes, with a second check after the tests. The user answered through the coordinator on 2026-12-09.
4. Does the ticket remove step 2 of "After the review" in the guide? Blocking. See Blocking question 4. Recommended: yes. Answer: yes, remove step 2. The user answered through the coordinator on 2026-12-09.
5. Which saved report counts at the close? Non-blocking, with an obvious default: the newest report of the kind `independent-review`, by its time. Written under `## Decisions` as an assumption not asked.
6. How long may the tests run? First drafted with the default limit of `runTests()`, ten minutes. The advisor pointed out that the Bash tool of Claude Code also stops a call at ten minutes, and would stop first, so the report text would be lost. Non-blocking, asked as "I will do this unless you say no": the command saves the report text before the tests start, and stops the tests after nine minutes. It gets no `--timeout` flag. The prompt asks the reviewer to give the shell call the longest time limit that its shell tool allows, and never to run it in the background. Accepted by default: the user agreed that a run that reaches the limit counts as a failing run, on 2026-12-09.
10. How does the prompt pass the report? Non-blocking, asked as "I will do this unless you say no": the prompt shows the call with a quoted heredoc, `<<'EOF'`, so that the shell of the reviewer does not run the backticks of a Markdown report. The command refuses an empty report text. Accepted by default: the user agreed on 2026-12-09.
11. Does the block of mandatory steps of the guide change? Non-blocking, asked as "I will do this unless you say no": it stays as it is, because it lists the steps of the executor, and the close already checks the saved report. Accepted by default: the user agreed on 2026-12-09.
7. How does the executor read the saved report when the message of the reviewer is lost? First drafted as non-blocking, with the default that the guide names the folder. The advisor found that the hook refuses any shell command that names the folder of the run records (`cstack/src/hook/run-records.ts`, lines 10 and 56), so the default does not work. Blocking. See Blocking question 5. Recommended: the command and the refusal of the close print the path of the newest saved report. Answer: print the path, and the guide says to open it with the Read tool. The user answered through the coordinator on 2026-12-09.
8. Does another command read the files of the reports folder, so that a new kind could change what it does? Tested: only `readReports()` reads that folder (`cstack/src/report/reports.ts`, line 150), and its only caller keeps the reports of kind `done` (line 168). A `grep -rn readdirSync cstack/src` on 2026-12-09 found no other reader. The marker search of `markersOfRun()` reads only folders whose name ends in `-pending` (`cstack/src/temporary-patch.ts`, line 32).
9. What happens when two submits run at once? Tested by reading the code: `saveInFolder()` writes through a hard link that fails when the name exists, so two saves never overwrite each other (`cstack/src/report/reports.ts`, lines 124 to 135). The close reads the newest report.

The user also confirmed the four negative criteria as copied, through the coordinator, on 2026-12-09.

At the approval gate, the user accepted the ten declared changes of existing tests and approved the plan, through the coordinator, on 2026-12-09.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
