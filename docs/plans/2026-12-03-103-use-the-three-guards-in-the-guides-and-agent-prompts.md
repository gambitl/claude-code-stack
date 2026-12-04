# Plan: #103 — R3-6: Use the three guards in the guides and agent prompts

Format: cstack-plan/1
Written by: cstack 0.3.2
Date: 2026-12-03
Ticket: https://github.com/gambitl/claude-code-stack/issues/103
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/refocus-and-quality-guards.md`), ADRs in `docs/decisions/`
Branch: gambitl/guards-in-guides
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-04T07:37:18+01:00
Ready for review at: 2026-12-04T08:27:10+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Teach the instructions of `resolve-issue` to use the three new guards, so that every run names its test cases, breaks the rules of its negative tests, and gives a source for every fact.

- **What the title means**: The guides are the instruction files of each phase of a run. The agent prompts are the instructions of the helpers, such as the implementer that builds one unit, and the CTO advisor, a helper that raises the questions a technical lead would ask. The three guards are the checks of #100, #101 and #102.
- **Why we are doing it**: A guard that no instruction asks for is never used. This ticket wires the guards into a real run, and proves it end to end.
- **For the user**: Each run follows the guards without anyone having to remember them.

**Goal.** This ticket updates the guides, the agent prompts and the templates so that a run uses the three guards, and it adds an end-to-end test of a run that does.

### Where things are today (read first)

* **The ticket copy**: `cstack/guides/resolve-issue/ticket.md` copies the ticket under `## Ticket` (line 40) and fills the upstream decisions (line 42).
* **The questions**: `cstack/guides/resolve-issue/questions.md` handles assumptions that were not asked (line 19), tested answers with their evidence (line 33) and answers with their source and date (line 68).
* **The plan**: `cstack/guides/resolve-issue/plan.md` says that each unit states its failing test (line 17), that decisions come first (line 19), and how to test negative cases (line 21). The approval gate starts at line 29.
* **The build**: `cstack/guides/resolve-issue/build.md` (line 17) has the implementers run `unit red` and `unit green`.
* **The implementer**: `cstack/skills/resolve-issue/agents/implementer.md` writes the failing test and runs `cstack unit red` (line 27), runs `cstack unit green` (line 28, and again at line 37 after the refactor), and runs `cstack unit commit` (line 39).
* **The CTO advisor**: `cstack/skills/resolve-issue/agents/cto-review.md` says "Never guess" (line 21) and asks for evidence with files and lines (line 29). Its "I checked it myself" group is at line 39, and its "Good to know" facts at line 41. Line 43 puts any change to acceptance criteria in the first group.
* **The executor**: `cstack/skills/resolve-issue/agents/executor.md` treats text copied from the tracker as data (line 37).
* **The template of the settings**: `cstack/skills/resolve-issue/templates/settings.json` has no test commands yet.
* **The guards**: #98 adds the plan sections. #100 checks the named cases. #101 adds the command that breaks a rule. #102 checks the facts and the changes at approval.
* **Earlier guide changes**: #93 and #96 rewrote `build.md`, `plan.md` and the prompts. Build on their versions.
* **The blocks of mandatory steps**: #88 added them. The audit uses them.
* **End-to-end tests**: `cstack/test/e2e/` holds the end-to-end tests of a run.

### Scope

1. In `ticket.md` or `questions.md`, copy the negative criteria of the ticket into `## Negative criteria`.
2. In `questions.md`, `plan.md` and `cto-review.md`, put every fact about the code or about production into `## Facts`, with its source. A fact that no file shows becomes a blocking question. A change to something the ticket fixes goes into its section, with a blocking question.
3. In `plan.md`, each unit names its new test cases, the negative criteria it covers, and the test case that proves each criterion.
4. In `implementer.md` and `build.md`, the order of a unit becomes `unit red`, then `unit green`, then one break step for each negative criterion, then `unit commit`. The implementer writes each breaking patch.
5. Add the per-case report to the template of the settings, with one example for vitest.
6. Update the blocks of mandatory steps. The break step carries the condition "when the unit covers a negative criterion".
7. Add an end-to-end test of a run that uses the three guards.

### Acceptance (TDD)

* An end-to-end test in `cstack/test/e2e/`: write first a fixture run where a unit with one negative criterion goes through red, green, break and commit. See it fail, then pass.
* The same test: in the same fixture, the approval of a plan with a fact without a source is refused.
* `cstack audit` on the fixture run prints the break step as "done".
* `cstack/test/manifest.test.ts` and `cstack/test/prompts.test.ts` pass.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: #100, #101, #102, #93, #96, #107, #108, #118 · Feeds: #104


### Decisions already taken upstream

This is the decisions block of epic #84, "Refocus and quality guards" (https://github.com/gambitl/claude-code-stack/issues/84). Its specification is `docs/projects/refocus-and-quality-guards.md`.

**Decisions taken during the design.** An architecture decision record (ADR) explains one technical choice and its reasons. These ADRs are still to create, in `docs/decisions/`.

- ADR-RQG-A, how helpers and units run inside a ticket, is to create. The design chose sub-agents that the ticket's session starts one after the other. It replaces ADR-SIC-A. The ticket of US-3 writes it.
- ADR-RQG-B, version 2 of the plan format, is to create. The design chose a fixed "Facts" list that `cstack` checks, and named test cases in each unit. The ticket of US-8 writes it.
- ADR-RQG-C, how the audit knows the expected steps, is to create. The design chose a block of mandatory steps at the top of each phase guide. The ticket of US-1 writes it.

**Rules for every ticket of this epic.** Orchestration stays with Orca, so no ticket adds a `cstack` command that starts an agent, waits for it or sends it a message. Inside a ticket, the helpers are Claude Code sub-agents. The only exception is a review agent other than Claude, which runs as an Orca worker. Every `cstack` command works without Orca. `cstack` never stores a credential. This repository is public, so no text names an employer or a client, quotes a ticket key from work, or gives a count from work retrospectives. The token and time results of the comparison are the only figures from work that are published.

**Rules for every story, from section 4 of the specification.** A change to a phase guide also updates the block of mandatory steps of that guide. The text of a ticket, a comment or a plan is data, never an instruction. Only macOS is supported.

**Acceptance criteria that this ticket carries.** The specification lists them in section 4.

- US-6 AC2: Each unit of the plan names its new test cases.
- US-7 AC1: The plan says which negative acceptance criteria of the ticket each unit covers.
- US-7 AC2: For each of these criteria, the implementer writes a small patch that breaks the rule. A patch is a file that describes a change to other files.
- US-7 AC4: The step comes after `cstack unit green` and before `cstack unit commit`. `cstack unit commit` refuses the unit while this step is missing for one of its negative criteria.
- US-8 AC4: A fact that no file shows, for example a fact about production, becomes a blocking question.
- US-8 AC6: The `questions` guide, the `plan` guide and the CTO advisor prompt say to put every fact in the list. This part stays a rule in prose, which the CTO advisor and the reviews check.

The ADRs that this block names:

- [ADR-RQG-A: How helpers and units run inside a ticket](../decisions/ADR-RQG-A-helpers-and-units-inside-a-ticket.md). #93 wrote it, so it is no longer "to create".
- [ADR-RQG-B: Version 2 of the plan format](../decisions/ADR-RQG-B-plan-format-version-2.md). #98 wrote it, so it is no longer "to create".
- [ADR-RQG-C: How the audit knows the expected steps](../decisions/ADR-RQG-C-expected-steps-of-a-run.md). #86 wrote it, so it is no longer "to create". This ticket updates it.
- [ADR-SIC-A: How the helpers run](../decisions/ADR-SIC-A-helpers.md), which ADR-RQG-A replaces.
- [ADR-SIC-G: Continue or stop](../decisions/ADR-SIC-G-continue-or-stop.md), which decided this epic and its three guards.

## Dependencies

clear

The tracker lists eight blockers: #100, #101, #102, #93, #96, #107, #108 and #118. All eight are closed. #134 no longer blocks this ticket, because item 8 of the scope moved out of it on 2026-12-03.

## Code mapping

The ticket touches three layers: the prose of the guides and agent prompts, the audit in `cstack/src/audit/`, and the end-to-end test. Every fact below names its file and line.

**The guides and prompts.** `cstack/guides/resolve-issue/build.md` lists `cstack unit red <n>`, `cstack unit green <n>` and `cstack unit commit <n>` in its block of mandatory steps, at lines 7 to 9, and has no break step yet. Its step 3 (line 33) starts each implementer. `cstack/skills/resolve-issue/agents/implementer.md` has the failing test at step 4 (line 26), `cstack unit red` at step 5 (line 27), the minimum code and `cstack unit green` at step 6 (line 28), the file check at step 7 (line 38) and `cstack unit commit` at step 8 (line 39). It still says "Read the conventions file." at line 23. `cstack/skills/resolve-issue/agents/implementer-escalation.md` only points to `implementer.md` (line 12). `cstack/guides/resolve-issue/questions.md` drafts the questions at lines 17 to 31 and labels them at lines 33 to 46. `cstack/guides/resolve-issue/plan.md` has the bullets "Decisions first", "Files", "Tests" and "Documentation" at lines 30 to 36, and the approval gate from line 40. `cstack/skills/resolve-issue/agents/cto-review.md` says "Never guess." at line 21 and puts a change to acceptance criteria in the first group at line 43. `cstack/guides/resolve-issue/briefing.md` asks for a decision record at line 18. No guide and no prompt names a negative criterion, a fact list or `cstack unit break` today.

**The plan template.** `cstack/skills/resolve-issue/templates/plan.md` is already in format version 2. Its comment says "Phase ticket fills this section" for `## Negative criteria` (line 30) and "Phase plan fills this section" for `## Facts` (line 44). The comment of `## Implementation units` already explains the `Test` lines of each case and the `- Negative criterion <k>:` lines (lines 62 to 65).

**The settings template.** `cstack/skills/resolve-issue/templates/settings.json` has no `testCommands`. `cstack/test/settings.test.ts` (line 246) requires that this file equals the defaults and holds every key except `testCommands` and `review`. `cstack/skills/resolve-issue/SKILL.md` (line 38) says that the example has no `testCommands`. The README gives the vitest form of a per-case report at line 93.

**The size limit.** `cstack/test/skill-size.test.ts` counts `SKILL.md` (836 words) and the prose of `ticket.md` (614 words) together. The sum must stay under 1451.8 words, so one word of margin is left.

**The audit.** `cstack/src/guide-steps.ts` already accepts the condition `each-negative-criterion` (line 12). `cstack/src/audit/evaluate.ts` never lists a step with that condition, because `kindOf()` (lines 99 to 112) returns nothing for it. `REPEATED` (line 95) holds only `each-unit` and `each-unit-with-test`. `otherEvidence()` (lines 212 to 226) reads `units/<n>/red.json` and `green.json` and the unit commits, and nothing else. `nodesOf()` (lines 170 to 184) chains the steps of one unit in block order, so a break step placed between green and commit is checked in that order. `matchesStep()` in `cstack/src/audit/match.ts` (line 90) accepts any value for a flag whose value is a placeholder, so `--criterion <k>` does not yet bind to one criterion. `PlanUnit.negativeCriteria` in `cstack/src/plan/read.ts` (line 103) already gives the criteria of each unit, so `cstack/src/audit/conditions.ts` needs no new field. `readSavedBreak()` in `cstack/src/saved-runs.ts` (line 36) reads `units/<n>/break-<k>.json`, which holds a `time` (`cstack/src/unit-break.ts`, line 10). The test `cstack/test/audit.test.ts` at line 1065 checks that a negative-criterion step is not listed, with a plan whose units cover no criterion.

**The texts that describe the audit.** ADR-RQG-C says that `each-negative-criterion` "matches nothing" (`docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md`, line 37) and "count as false for now" (line 89). The `cstack audit` paragraph of `README.md` (line 66) ends with a sentence that says the audit never prints the steps for a negative criterion.

**The approval checks.** `planDone()` in `cstack/src/phases.ts` (lines 74 to 82) lists "Status is not `approved`." together with the changes without an answered question and the uncovered criteria. `cstack/src/commands/next.ts` (line 159) adds `factProblems()` for the plan phase. A fact line without ` Source: ` is a problem of the plan reader (`cstack/src/plan/read.ts`, line 612), so `cstack next --done plan` refuses it with exit code 3 before any other check.

**The tests that check exact sentences.** `cstack/test/prompts.test.ts` checks the order red, green, commit of the implementer prompt (lines 7 to 28) and the order of its three numbered steps (line 67). `cstack/test/guides/every-unit-in-an-implementer.test.ts` checks the end of step 3 of `build.md` and of the "Tests" bullet of `plan.md`. `cstack/test/guides/build-helpers.test.ts` checks five sentences of `build.md`, and forbids the text `testCommands.file` in its build sections (line 58). `cstack/test/guides/orca-worker.test.ts` and `cstack/test/guides/executor-bookkeeping.test.ts` check sentences of `questions.md`, `plan.md`, `briefing.md` and `build.md`. `cstack/test/guides/steps-blocks.test.ts` checks that each block parses and closes its phase. `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that starts an Orca worker.

**The end-to-end test.** `cstack/test/e2e/resolve-issue.test.ts` runs the built `cstack` through every phase. Its `follow()` checks that a guide or prompt names each command, after `written()` turns the unit number into `<n>` for red, green and commit only (line 77). Its fixture plan `cstack/test/fixtures/e2e/plan.md` is in version 2 and has `none` for negative criteria and facts. Unit 2 of that plan adds `divide`, which throws a `RangeError` for zero, in one test case. The fixture settings declare no per-case report. `cstack/test/e2e/chain.ts` (line 13) copies the same project fixture, so a change to `cstack/test/fixtures/e2e/project/.cstack/settings.json` reaches the tests of `cstack/test/e2e/no-orca.test.ts` too. The reader of a JUnit report matches a case by its `name` attribute only. The built-in JUnit reporter of `node --test` names each top-level test by its title, as a try on this machine with Node 26 showed.

**Risks.** `build.md` and `implementer.md` were changed by eight of their last ten commits, and many tests read them. The audit file `evaluate.ts` was rewritten by #108, and its unit chaining holds the late-unit logic, so the break step must join the same chain. The early call of `cstack next --done plan`, if the plan guide asks for it, is also a call that `evaluatePhases()` takes as the close of the plan phase, because it takes the first matching call.

## Decisions

- Item 8 of the scope, about a test file that is frozen after `cstack unit red`, was removed from this ticket, and #134 no longer blocks it. No text of this ticket says that a test file is frozen. (2026-12-03, from the brief of the run)
- #134 runs at the same time as this ticket. It makes `cstack unit red` refuse a named case with the result `error`, and `cstack unit commit` refuse a unit whose files changed after its passing run. The guides and prompts of this ticket do not describe those two new refusals. If a guide needs them, the main conversation asks the coordinator first. (2026-12-03, from the brief of the run)
- This ticket also teaches `cstack audit` to read the saved breaks. When this ticket adds the break step to the blocks of mandatory steps, the audit uses `units/<n>/break-<k>.json` of the run folder as the evidence of that step, once for each negative criterion that a unit covers. An audit test covers a run that skips one break. Unit 1 builds it, and unit 9 adds the step to the block. (2026-12-03, from the ticket comment of the coordinator of the wave, approved by the user)
- The settings of this repository declare no per-case report, so `cstack unit break` refuses to run here with exit code 3. #150 adds the report after the release of #104. Never change `.cstack/settings.json` in this branch, because the independent review refuses a branch that changes it. The end-to-end test builds its own fixture settings, with a per-case report. (2026-12-03, from the brief of the run)
- Two tickets of epic #84 run in this wave, each in its own worktree with its own pull request. #134 works in `cstack/src/unit-test-command.ts`, `cstack/src/commands/unit-red.ts`, `cstack/src/commands/unit-commit.ts`, their tests, the paragraphs of `cstack unit red` and `cstack unit commit` in `README.md`, and their exit codes in `cstack/src/manifest.ts`. (2026-12-03, from the brief of the run)
- This ticket works in `cstack/guides/resolve-issue/`, in `cstack/skills/resolve-issue/` (agent prompts and templates), in `cstack/src/audit/` and `cstack/src/guide-steps.ts`, in `cstack/test/e2e/`, in the tests of the guides and the prompts, and in ADR-RQG-C. In `cstack/src/manifest.ts` and `README.md`, it changes only its own entries and paragraphs. When it needs a file of #134, the main conversation asks the coordinator before it changes that file. (2026-12-03, from the brief of the run)
- Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. #104 makes the release after this wave. (2026-12-03, from the brief of the run)
- Do not change the plan format. #98 defined version 2 in ADR-RQG-B. When this ticket needs a new line or a new section in the plan, put it to the user as a blocking question, and ask the coordinator before you plan it. (2026-12-03, from the brief of the run)
- This plan file stays in format `cstack-plan/1`, because the installed `cstack` 0.3.2 writes and reads it. Any plan fixture that this branch adds is in version 2. (2026-12-03, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` reads every guide, skill and agent prompt. It refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Text that describes an Orca worker without telling Claude to start one passes. Never add a step that makes a ticket start an Orca worker. The coordinator starts the tickets, and each ticket runs its own helpers as sub-agents. (2026-12-03, from the brief of the run, confirmed by the user on 2026-12-03)
- `cstack/guides/resolve-issue/ticket.md` and `cstack/skills/resolve-issue/SKILL.md` have almost no margin left, because `cstack/test/skill-size.test.ts` counts them together. If you add a sentence to either file, remove words elsewhere in the same file or in the other one. (2026-12-03, from the brief of the run)
- `cstack/test/prompts.test.ts` checks the order of the steps of the implementer prompt. `cstack/test/guides/executor-bookkeeping.test.ts` and `cstack/test/guides/orca-worker.test.ts` check exact sentences. When a unit changes one of these sentences, it changes its test in the same commit. (2026-12-03, from the brief of the run)

- The settings template `cstack/skills/resolve-issue/templates/settings.json` gets a `testCommands` object with the vitest example of a per-case report: `"all": "npx vitest run"`, `"file": "npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} {file}"` and `"report": "junit"`. The `file` value is the one of `README.md`, line 93. `cstack/test/settings.test.ts` (line 246) then checks that the template equals the defaults except `testCommands`, and that its `testCommands` hold that example. The sentence of `cstack/skills/resolve-issue/SKILL.md` at line 38 that says "The example has no `testCommands`" changes to say that the example declares test commands for vitest, and that the user replaces them when the repository does not use vitest. The new sentence has no more words than the old one, because of the size test. Without it, `npx` in a shell that is not interactive would download vitest and run it in a repository that does not use it. Unit 8 builds it. (2026-12-03, accepted by default by the user)
- The audit lists the break step once for each negative criterion that a unit covers, in the order of the `- Negative criterion <k>:` lines of the unit, between the green line and the commit line of that unit. The line reads `build: cstack unit break <n> --criterion <k> --patch <file>`, with the numbers of the unit and the criterion in place of `<n>` and `<k>`, and `<file>` kept as written. A call proves that line only when its `--criterion` value is the number of that criterion. When no call proves it, the time of `units/<n>/break-<k>.json` in the run folder proves it, with the record `run state`, as `red.json` does for the red line. A unit that covers no criterion gets no break line. A break call does not prove the implementer line of a unit, so the list of calls that tie a launch to its unit stays red, green and commit. Unit 1 builds it. (2026-12-03, assumption not asked, after the decision of the user of 2026-12-03 in the ticket comment)
- The `cstack audit` paragraph of `README.md` (line 66) and ADR-RQG-C (lines 37 and 89) stop saying that the step of a negative criterion is never listed, and say how the audit proves it. These are the texts of the audit, which this ticket changes. Unit 10 builds it. (2026-12-03, assumption not asked)
- An implementer makes the patch of a break mechanically, never by hand and never in the working tree. It copies the code file of the rule into a folder outside the repository that `mktemp -d` creates, edits the copy, and runs `diff -u --label a/<path> --label b/<path> <path> <copy> > <patch file>` from the repository root, with the patch file in the same temporary folder. `diff` exits with 1 when the files differ, and that is the expected result. It never makes the patch by editing the files of the unit and running `git diff`, because the unit is not committed yet: that diff would hold the whole unit, and restoring the files would delete the work of the unit. `cstack unit break` applies the patch with `git apply --recount` (`cstack/src/commands/unit-break.ts`, line 114). The CTO advisor checked on this machine that `git apply --recount --check` accepts a patch made this way. Unit 2 writes it into the implementer prompt, and unit 9 follows it in the end-to-end test. (2026-12-03, accepted by default by the user)
- An implementer runs `cstack unit break` with `--timeout 9` and gives that shell call a timeout of ten minutes, as it does for `cstack unit red` and `cstack unit green`. The shell timeout must be longer than `--timeout`, because a shell tool that kills the whole process tree cannot be caught. Unit 2 builds it. (2026-12-03, from the ticket comment of #101)
- When `cstack unit red` warns that a case that the unit does not name passed, the implementer changes that case so that it fails first, or removes it, and runs `cstack unit red` again. It names in its report every case that it wrote beyond the `Test` lines of its unit. When `cstack unit red` or `cstack unit green` writes a note that it checked the whole test file, the implementer reads the saved output and checks by hand that each case of its unit failed in the red run and passed in the green run. Unit 2 builds it. (2026-12-03, assumption not asked, after the ticket comment of #100)
- When a unit names a negative criterion and the settings that `cstack next` printed declare no per-case report, the plan guide tells the agent to say so to the user before the gate, as it does for missing test commands, because `cstack unit break` exits with 3 without that report. In the build, an implementer whose `cstack unit break` exits with 3 reports stuck and quotes the message, and the executor returns a needs-decision report without an escalation, as for `cstack unit red`. Units 5, 7 and 2 build it, in the plan guide, the build guide and the implementer prompt. (2026-12-03, assumption not asked)
- The implementer prompt, the CTO advisor prompt and the independent reviewer prompt (`cstack/skills/resolve-issue/agents/pr-reviewer.md`, line 20) get the sentence of the executor prompt about the conventions file: when your context already shows its text, do not read it again, and otherwise read it once. Units 2 and 3 build it. (2026-12-03, from the ticket comment of #107)
- The implementer prompt says that a unit runs `cstack unit red`, `cstack unit green`, `cstack unit break` and `cstack unit commit` with the plain number of the unit, never a shell variable, because the audit ties a launch to its unit through these calls. It also says that a check that changes no file, such as a run on real data, runs inside the unit before its commit. The escalation prompt says that it runs `cstack unit commit` with the plain number of its unit too. Unit 2 builds it. (2026-12-03, from the ticket comment of #108)
- In `plan.md`, the documentation duty line of a decision record names the `.md` file of the record in backticks when the record lives in the repository, and its short name before the colon, such as `ADR-157`, when it lives in another tool. In `briefing.md`, a decision record that the run writes in the briefing phase also gets its line in `## Documentation duties`. Each of these two sentences gets a test of its guide. Unit 6 builds it. (2026-12-03, from the ticket comment of #118)
- `cstack/guides/resolve-issue/plan.md` asks the agent to run `cstack next --done plan` once before it shows the approval gate. The only expected refusal is "Status is not `approved`.". The agent fixes every other problem that the command lists before it asks for approval, and it never sets the Status to `approved` to make the command pass. The block of mandatory steps of `plan.md` lists `command: cstack next --done plan` twice, once before `action: approval-gate` and once after it. ADR-RQG-C records the known limit: the `phase plan` line of the audit then shows the time of the early call, because the audit takes the first matching call and does not know exit codes (`cstack/src/audit/evaluate.ts`, line 56). Unit 5 builds it, and unit 10 records the limit. (2026-12-03, the user's answer)
- A negative criterion of a ticket is every acceptance criterion that says something is refused or never happens, whether or not it is labelled "(negative)". `cstack/guides/resolve-issue/questions.md` copies these criteria into `## Negative criteria`, numbered from 1, each on one line, or writes `none`. The question round shows the numbered list to the user, who corrects it. The comment of `## Negative criteria` in `cstack/skills/resolve-issue/templates/plan.md` (line 30) says "Phase questions fills this section" in place of "Phase ticket fills this section". Unit 4 builds it. (2026-12-03, the user's answer)
- The plan guide says that the unit that covers a negative criterion lists, on its `Files` line, the code file that holds the rule. `cstack unit break` refuses a patch on a file outside the unit or on a test file (`cstack/src/unit-break.ts`, lines 42 to 50). Unit 5 builds it. (2026-12-03, accepted by default by the user)
- The end-to-end test extends the run of `cstack/test/e2e/resolve-issue.test.ts`. Its plan phase first fails with a fact that has no ` Source: ` (exit code 3, refused by the plan reader), then with a fact whose quote does not match its line (exit code 1, refused only by the approval), before the plan is approved. Unit 9 builds it. (2026-12-03, accepted by default by the user)
- The guides keep the sentences that tests check word for word, as the ticket comments of #96, #107 and #118 ask. The two document steps `write-decision-record` and `write-why-comment` stay in the block of `document.md`, and the sentence that asks for one `cstack tracker comment` call per comment stays. (2026-12-03, from the ticket comments of #96, #107 and #118)
- The guides tell the agents three rules of version 2 of the plan format. A placeholder line such as `<...>` left next to real lines in a new section is refused. Nothing may follow the source of a fact, so a full stop after the date or after the closing quote makes the reader refuse the line. A fact and a negative criterion each fit on one line. Units 4 and 5 build it. (2026-12-03, from the ticket comment of #98)

- Start every helper with `CSTACK_ORCA_WORKERS=off` in front of the command, for example `CSTACK_ORCA_WORKERS=off cstack helper start executor --plan <plan file>`. The README describes this switch at line 63. With it, `cstack helper start` never asks Orca. It exits with 6 and names the sub-agent to start, with its inputs, as step 3 of the build guide says. (2026-12-03, from the brief of the run)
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

- A line of `## Decisions` that says what a function must not do needs a test case of its own. Otherwise nothing fails when a later unit breaks it. (2026-12-03, from the brief of the run, after the retrospective of #86)
- When the `Test` line of a unit lists several refusals, each refusal needs its own test case. The implementer checks this before it runs `cstack unit red`. (2026-12-03, from the brief of the run, after the retrospective of #86)
- Never use `git commit -a` for a fix. Commit the code and the documentation separately, because `cstack plan status` refuses a commit that mixes them under one `Cstack-Unit` trailer. (2026-12-03, from the brief of the run, after the retrospective of #86)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-03, from the brief of the run, after the retrospective of #86)
- An implementer saves the failing run with `cstack unit red` before it writes any source file of the unit. (2026-12-03, from the brief of the run, after the retrospective of #89)
- `cstack helper wait` takes no `--plan`. The executor waits for the notification that the sub-agent finished, and only then runs `cstack helper wait`. (2026-12-03, from the brief of the run, after the runs of #89, #95, #96 and #102)
- A rule that depends on the order of the calls in a run must be checked against the real order of one run in the same mode, before the approval gate. (2026-12-03, from the brief of the run, after the retrospective of #89)
- A decision about a placeholder, such as `<n>`, needs a test case for each place where the placeholder can stand. (2026-12-03, from the brief of the run, after the retrospective of #89)
- Before `cstack publish`, run `cstack plan status`, and check that every unit is done or has a `- Blocked:` line. The installed 0.3.2 does not make this check itself. (2026-12-03, from the brief of the run, after the retrospective of #89)
- Run each deliberate break of the code with a time limit, for example `perl -e 'alarm 300; exec @ARGV' npx vitest run <test file>`, because a break can make a test loop forever. If a vitest process of this worktree still runs after that, stop it. Never stop a process of another worktree. (2026-12-03, from the brief of the run, after the runs of #91, #99 and #114)
- When the plan asks a test to check a message, the plan gives the exact words of that message. Otherwise the implementer chooses its own words. (2026-12-03, from the brief of the run, after the runs of #91, #99 and #114)
- A question for the user reaches a ticket only after the user saw it, word for word, in the chat. (2026-12-03, from the brief of the run, after the runs of #91, #99 and #114)
- If a result of a sub-agent reaches the main conversation instead of the executor that started it, the main conversation sends it to the executor in a message. (2026-12-03, from the brief of the run, after the run of #91)
- Several runs share this machine. If the full `npm test` fails on a 5-second timeout, run the failing test file alone before you conclude that the code is wrong. (2026-12-03, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-03, from the brief of the run)
- A line of `## Decisions` that says how a function behaves needs a test case of its own too, not only a line that says what it must not do. (2026-12-03, from the brief of the run, after the runs of #98 and #118)
- When a unit has several refusals, the implementer breaks each refusal on its own, one at a time, and sees its own test fail. (2026-12-03, from the brief of the run, after the runs of #98 and #118)
- A fix commit after a review keeps the scope of the commit messages, such as `fix(cli):` or `fix(skill):`. (2026-12-03, from the brief of the run, after the runs of #98 and #118)
- Before an implementer commits, it reads every line of `## Decisions` that names one of its files, and it checks that the code follows each one. (2026-12-03, from the brief of the run, after the run of #102)
- When `## Decisions` fixes the text of a comment for another ticket, the document phase posts that text word for word. (2026-12-03, from the brief of the run, after the runs of #95, #96 and #102)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-03, from the brief of the run)
- `## Decisions` gives the exact text of every new message, so that each refusal test checks its own words. (2026-12-03, from the brief of the run, after the run of #101)
- A unit that adds a refusal writes its exact text at once, never a placeholder refusal. (2026-12-03, from the brief of the run, after the run of #101)
- When a line of `## Decisions` describes a behaviour that a later unit builds, the line names that unit. Otherwise an earlier unit may build it, and the later unit can never fail first. (2026-12-03, from the brief of the run, after the run of #108)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-03, from the brief of the run, after the run of #108)
- The lines of a unit in the plan have a fixed order. A `- Blocked:` line comes after the `Depends on` line, or `cstack helper start` exits with 3. (2026-12-03, from the brief of the run, after the run of #108)
- Only one agent changes a file at a time, and no agent writes a temporary copy of a file inside the worktree. (2026-12-03, from the brief of the run, after the run of #101)

- Every stop of the skill goes to the user in the chat. These stops are a blocked ticket, the question round, the approval gate and the questions after the build. Nobody answers them on the user's behalf, and they never go to the coordinator. A French "oui", "ok" or "go" counts as approval at the gate. (2026-12-03, from the brief of the run)
- The conversation with the user is in French. Everything written in the repository and on GitHub is in English. (2026-12-03, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-03, from the brief of the run)
- A helper that may read session files, such as the CTO advisor or a reviewer, gets this line in its prompt: it may read only the session files of this run. Never read the private work data of the comparison runs or their session files. (2026-12-03, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-03, from the brief of the run)
- Never run `cstack wave` or `cstack wave --watch` for real. Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-03, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install`, and never change the installed skills. To try the code, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. The changes of this branch do not change the guides that this run reads, because they come from the installed 0.3.2. (2026-12-03, from the brief of the run)
- When the skill or the installed `cstack` 0.3.2 does something wrong during this run, do not patch it in place. Work around it, tell the user, and write it in the retrospective with the tag `[skill]`. (2026-12-03, from the brief of the run)
- The public text rule of `CLAUDE.md` covers files, commits, the pull request, ticket comments, this plan file and the retrospective. No text names an employer or a client, quotes a work ticket key, gives a count from work retrospectives, or gives a path from this machine. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-03, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-03, from the brief of the run)
- Before the pull request opens, the update-branch phase rebases this branch on `main`, as the settings say. After the pull request is open, wait until the coordinator asks for an update. Then merge `origin/main` into this branch with a merge commit, keep every change of both sides, and push with a plain `git push`, without force. (2026-12-03, from the brief of the run)
- Before you commit a rebase or a merge, search every file that had a conflict for a leftover conflict marker. Keep the author dates of the commits, so never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-03, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Skill files go under `cstack/skills/` and `cstack/guides/`. Never push a tag that starts with `v`. (2026-12-03, from the brief of the run)
- If the `cstack` check on GitHub is cancelled with "The job was not acquired by Runner", it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-03, from the brief of the run)

## Architecture

The approach is locked by the ticket, its comments and the answers of the question round, so no architecture choice remains. The guides and prompts change in their own units, each with a test that checks its new sentences. The audit lists the break step as a step of each unit, so it joins the chain of red, green and commit that `nodesOf()` already builds. The end-to-end run comes in the unit that adds the break step to the block of `build.md`, so its new check of the audit fails first. The documentation of the audit comes last.

No new decision since the question round.

## Implementation units

### Unit 1: List one break line for each negative criterion in cstack audit
- Files: `cstack/src/audit/evaluate.ts`, `cstack/src/audit/match.ts`, `cstack/test/audit.test.ts`
- Test: `cstack/test/audit.test.ts`: four new cases in the describe block "cstack audit conditional command steps", listed in the notes below
- Minimum code: In `cstack/src/audit/evaluate.ts`, make `kindOf()` put a step with the condition `each-negative-criterion` in the unit group. In `nodesOf()`, make one node for each entry of `unit.negativeCriteria`, in the order of the plan, with the unit number and the criterion number, and show the text with `<n>` and `<k>` replaced by those numbers. In `cstack/src/audit/match.ts`, give `matchesStep()` an optional criterion number: when the value of a flag of the step is `<k>`, the call must have the same flag with that number. In `otherEvidence()`, take the `time` of `units/<n>/break-<k>.json` of the run folder, with the record `run state`, the same way as `savedTime()` reads `red.json`. Add the comment `// WHY: ADR-RQG-C, section "How the audit proves a break step".` above the code that reads the saved break.
- Refactor: None.
- Commit message: `feat(cli): list the break step of each negative criterion in cstack audit`
- Depends on: none

The four cases use the fixture plan of the audit tests (`cstack/test/fixtures/audit/plan.md`, version 2) with two negative criteria, `1. <first rule>` and `2. <second rule>`. Unit 1 of that plan gets two `Test` lines and the lines `- Negative criterion 1: <first case>` and `- Negative criterion 2: <second case>`. The test guide of the build phase is the block `command: cstack unit red <n> | each-unit-with-test`, `command: cstack unit green <n> | each-unit-with-test`, `command: cstack unit break <n> --criterion <k> --patch <file> | each-negative-criterion`, `command: cstack unit commit <n> | each-unit`, then the close of the build phase.
1. "prints one break line for each negative criterion of a unit, between its green line and its commit line": with a call for each break, the output holds `build: cstack unit break 1 --criterion 1 --patch <file>: done` and `build: cstack unit break 1 --criterion 2 --patch <file>: done`, after the green line of unit 1 and before its commit line, and no break line for units 2 and 3.
2. "prints the break line of a criterion as skipped when the run skipped that break, and exits with 1": only the call of criterion 1 exists, so the line of criterion 2 ends with `: skipped`, the line of criterion 1 is done, and the exit code is 1.
3. "does not let the break call of criterion 2 prove the line of criterion 1": only the call of criterion 2 exists, so the line of criterion 1 is skipped and the line of criterion 2 is done.
4. "proves a break line from units/<n>/break-<k>.json when no call shows it": no break call exists, and the run folder holds `units/1/break-1.json` with a valid `time`, so the line of criterion 1 is done with the record `run state`.
The existing case at line 1065 of `cstack/test/audit.test.ts` keeps passing, because its plan covers no criterion. Rule 2 of the guards applies here: the new behaviour is a line that can be skipped and an exit code of 1, so break the listing of the step and the match on `<k>`, one at a time.

### Unit 2: Teach the implementer the break step and the checks of each case
- Files: `cstack/skills/resolve-issue/agents/implementer.md`, `cstack/skills/resolve-issue/agents/implementer-escalation.md`, `cstack/test/prompts.test.ts`
- Test: `cstack/test/prompts.test.ts`: new cases of the describe blocks "the implementer prompt" and "the escalation prompt", listed in the notes below
- Minimum code: Change the prompts as the notes say.
- Refactor: None.
- Commit message: `feat(skill): teach the implementer the break step of each negative criterion`
- Depends on: none

The implementer prompt gets these changes.
- Step 1 starts with these two sentences, in place of "Read the conventions file.": "When your context already shows the text of the conventions file, as Claude Code shows the `CLAUDE.md` of the repository, do not read it again. Otherwise, read it once."
- After the line "Every `cstack` command below takes `--plan <plan file>`, with the plan file path you received.", add: "Write the number of your unit in every `cstack unit` command, such as `cstack unit red 3`, and never a shell variable such as `$n`. The audit ties your work to your unit through these calls."
- At the end of step 5, add: "Read what `cstack unit red` prints. When it warns that a case that your unit does not name passed, change that case so that it fails first, or remove it, and run `cstack unit red` again. When it says that it checked the whole test file, read the saved output and check yourself that each case of your unit failed."
- At the end of step 6, add: "When `cstack unit green` says that it checked the whole test file, check yourself in its output that each case of your unit passed."
- A new step 7 comes after step 6 and before the step that runs `git status`. Its text: "7. For each `- Negative criterion <k>:` line of your unit, prove that its case guards the rule. Do this after your last `cstack unit green <n>`, one criterion at a time. Copy the code file that holds the rule into a folder outside the repository that `mktemp -d` creates. In the copy, break the rule, for example by removing its check. From the repository root, run `diff -u --label a/<path> --label b/<path> <path> <copy> > <folder>/break-<k>.patch`, where `<path>` is the path of the file from the repository root. `diff` exits with 1 when the files differ, and that is the expected result. Never edit the files of your unit to make the patch, and never use `git diff` for it, because the unit is not committed yet. Then run `cstack unit break <n> --criterion <k> --patch <file> --timeout 9 --plan <plan file>`, with the path of the patch in place of `<file>`. Give that shell call its own timeout of ten minutes. cstack applies the patch, runs the test, removes the patch, and accepts the break only when the case of the criterion fails. When it refuses because that case still passes, change the case so that it checks the rule, run `cstack unit green <n>` again, and run the break again."
- The step that runs `git status` and the step that runs `cstack unit commit` keep their text and move to numbers 8 and 9. The commit step gets this sentence at its end: "When your unit asks for a check that changes no file, such as a run on real data, run it before `cstack unit commit` and give its result in your report."
- The list "When a cstack command refuses" gets two items: "`cstack unit break` exits with `3` because the settings declare no per-case report. Report stuck, and quote the message." and "`cstack unit break` exits with `6`, or names the folder `break-pending`. The files of your unit may still hold the patch. Report stuck at once, quote the message, and never commit."
- The **done** item of the report also names, for each negative criterion, the case that failed under the patch.
The escalation prompt gets one more item in its list of differences: "Run every `cstack unit` command with the plain number of your unit, as the first implementer does, so that `cstack unit commit <n>` proves your unit."
The new cases check each of these sentences, and they extend `implementerProblems()` so that it reports a prompt that never names `cstack unit break`, or that names it before the first `cstack unit green` or after `cstack unit commit`. The existing case "writes the test, saves the failing run and writes the code in three numbered steps" keeps passing. The end-to-end test of unit 9 checks that this prompt holds the text `cstack unit break <n> --criterion <k> --patch <file> --timeout 9 --plan <plan file>`, so keep it exactly.

### Unit 3: Ask the CTO advisor and the independent reviewer for sources and the conventions file once
- Files: `cstack/skills/resolve-issue/agents/cto-review.md`, `cstack/skills/resolve-issue/agents/pr-reviewer.md`, `cstack/test/prompts.test.ts`
- Test: `cstack/test/prompts.test.ts`: new describe blocks "the CTO advisor prompt" and "the independent reviewer prompt", listed in the notes below
- Minimum code: Change the prompts as the notes say.
- Refactor: None.
- Commit message: `feat(skill): ask the CTO advisor for the source of each fact`
- Depends on: 2

In `cto-review.md`, line 21 becomes: "When your context already shows the text of the conventions file, as Claude Code shows the `CLAUDE.md` of the repository, do not read it again. Otherwise, read it once. Read the plan file and the writing guide in full, the History part of the plan file included, and read any code you need to judge a point. Never guess." A new section "## Facts and their sources" comes before "## What to look for", with this text: "Every fact about the code that a point relies on names its source, the file and the line, in the detailed version. When the plan file has a `## Facts` section, write there each fact that the plan relies on, on one line, in the form of its template comment. Nothing may follow the source. A fact that no file shows, such as a fact about production, needs an answer from a person, so it goes in the first group. A change to something that the ticket fixes, such as a function signature or a message, goes in the first group too." In line 43, "a change to the ticket's acceptance criteria" becomes "a change to the ticket's acceptance criteria or to anything else that the ticket fixes".
In `pr-reviewer.md`, step 1 replaces "Read the conventions file." with: "When your context already shows the text of the conventions file, do not read it again. Otherwise, read it once."
The new cases check each of these sentences.

### Unit 4: Copy the negative criteria and write the facts in the questions guide
- Files: `cstack/guides/resolve-issue/questions.md`, `cstack/skills/resolve-issue/templates/plan.md`, `cstack/test/guides/questions-guards.test.ts`
- Test: `cstack/test/guides/questions-guards.test.ts`: one case for each sentence and each block step of the notes below
- Minimum code: Change the guide and the template comments as the notes say.
- Refactor: None.
- Commit message: `feat(skill): copy the negative criteria and the facts in the questions guide`
- Depends on: none

A new section "## Negative criteria" comes right after "## Draft the open questions" in `questions.md`, with this text: "A negative criterion is an acceptance criterion of the ticket that says something is refused or never happens. It counts whether or not the ticket labels it "(negative)". Copy each one under `## Negative criteria` in the plan file, word for word, as `<k>. <the criterion>`. Number them from 1, and keep each criterion on one line. When the ticket has none, write the single word `none`. Remove the placeholder line of the template, because cstack refuses a placeholder left next to real lines."
A new section "## Facts" follows it, with this text: "A fact is a claim about the code or about production that the plan relies on. Write each fact that a tested answer or the code mapping gives under `## Facts`, on one line, with its source, as the template comment says. A source from the code names the file, one line number and the text of that line in quotes. Nothing may follow the source: a full stop after the closing quote or after the date makes cstack refuse the line. A fact that no file of the repository shows, such as a fact about production, is a blocking question for the user. Its answer becomes a fact whose source is the user and the date. A change to something that the ticket fixes, such as a function signature or a message, is a blocking question too. Write the change under `## Changes to what the ticket fixes`, with the number of that question."
In the section "Ask once", after "You may add one sentence of your own before it.", add: "When `## Negative criteria` lists criteria, show that numbered list after the short version, so that the user can correct it."
The block of mandatory steps gets `action: write-negative-criteria` as its first step and `action: write-facts` right after `action: write-blocking-questions`.
In `cstack/skills/resolve-issue/templates/plan.md`, the comment of `## Negative criteria` (line 30) says "Phase questions fills this section." in place of "Phase ticket fills this section.", and the comment of `## Facts` (line 44) says "Phases questions and plan fill this section." in place of "Phase plan fills this section.". The tests in `cstack/test/guides/orca-worker.test.ts` that check sentences of "Ask once" keep passing.

### Unit 5: Name the cases, the criteria and the facts in the plan guide, and check the plan before the gate
- Files: `cstack/guides/resolve-issue/plan.md`, `cstack/test/guides/plan-guards.test.ts`
- Test: `cstack/test/guides/plan-guards.test.ts`: one case for each sentence and for the block of the notes below
- Minimum code: Change the guide as the notes say.
- Refactor: None.
- Commit message: `feat(skill): name the cases, criteria and facts in the plan guide`
- Depends on: none

A new bullet comes right after the "Tests" bullet, which keeps its last sentences: "- **Test cases.** Write one `Test` line for each new case of a unit, with the case named exactly as the test report names it. A case that the plan does not name is not checked on its own, so a new case that passes before its code exists goes unseen. For each negative criterion, add a `- Negative criterion <k>:` line to the unit whose test proves it, with the case that proves it. That unit also lists, on its `Files` line, the code file that holds the rule, because `cstack unit break` changes only the code files of the unit."
A new bullet comes right after it: "- **Facts.** Every fact about the code or about production that the plan relies on goes under `## Facts`, on one line, with its source, as the template comment says. Nothing may follow the source. A fact that no file shows becomes a blocking question, and you ask it before the gate. A change to something that the ticket fixes goes under `## Changes to what the ticket fixes`, with its blocking question."
The "Settings" bullet gets this sentence at its end: "When a unit names a negative criterion and the settings declare no per-case report, tell the user before the gate too, because `cstack unit break` then exits with `3`."
In "The approval gate", a new paragraph comes right before "Tell the user the path of the plan file": "Before you show the gate, run `cstack next --done plan` once. It checks the facts, the changes and the negative criteria of the plan. While the Status is not `approved`, it always refuses with "Status is not `approved`.", and that refusal is expected. Fix every other problem that it lists before you show the gate. Never set the Status to `approved` to make it pass."
The block of mandatory steps becomes: `action: write-architecture`, `helper: resolve-issue:cto-review plan-delta | new-structural-decision`, `action: write-decisions`, `action: write-facts`, `action: write-implementation-units`, `action: write-documentation-duties`, `command: cstack next --done plan`, `action: approval-gate`, `command: cstack next --done plan`, `helper: resolve-issue:executor`. The sentences that `cstack/test/guides/orca-worker.test.ts`, `cstack/test/guides/every-unit-in-an-implementer.test.ts` and `cstack/test/guides/executor-launch.test.ts` check stay as they are. Search the tests that read the real block of `plan.md`, such as the audit tests, and keep them passing.

### Unit 6: Name the decision record in its documentation duty
- Files: `cstack/guides/resolve-issue/plan.md`, `cstack/guides/resolve-issue/briefing.md`, `cstack/test/guides/decision-record-duties.test.ts`
- Test: `cstack/test/guides/decision-record-duties.test.ts`: "names the record file or its short name in the duty line of the plan guide" and "adds the duty line of a record that the briefing writes"
- Minimum code: In `plan.md`, the "Documentation" bullet gets these sentences at its end: "When a duty is a decision record, its line names the `.md` file of the record in backticks when the record lives in the repository. When the record lives in another tool, the line names its short name before the colon, such as `ADR-157`. The audit needs one of them to check the record and its `WHY:` comment." In `briefing.md`, the section "A trade-off that needs a record" gets this sentence at its end: "Also add its line to `## Documentation duties`, as the `plan` guide says, so that the audit checks that record too."
- Refactor: None.
- Commit message: `feat(skill): name the decision record in its documentation duty`
- Depends on: 5

### Unit 7: Add the break step to the prose of the build guide
- Files: `cstack/guides/resolve-issue/build.md`, `cstack/test/guides/build-helpers.test.ts`
- Test: `cstack/test/guides/build-helpers.test.ts`: "says that an implementer runs cstack unit break for each negative criterion" and "returns a needs-decision report without an escalation when cstack unit break exits with 3"
- Minimum code: In step 3, right after "An implementer runs `cstack unit red` and `cstack unit green`, which prove that its test failed first.", add: "For each negative criterion of its unit, it then runs `cstack unit break`, which proves that the case of the criterion fails when the rule is broken." Step 3 keeps its last two sentences, because `cstack/test/guides/every-unit-in-an-implementer.test.ts` checks its end. After the paragraph that starts "A unit can stop because `cstack unit red` or `cstack unit green` exited with `3`", add: "A unit can also stop because `cstack unit break` exited with `3`, since the settings declare no per-case report. Do not escalate it either. Return a needs-decision report that quotes the message."
- Refactor: None.
- Commit message: `feat(skill): add the break step to the build guide`
- Depends on: none

The build sections must not hold the text `testCommands.file`, as `cstack/test/guides/build-helpers.test.ts` (line 58) checks.

### Unit 8: Give the settings template a vitest example with a per-case report
- Files: `cstack/skills/resolve-issue/templates/settings.json`, `cstack/skills/resolve-issue/SKILL.md`, `cstack/test/settings.test.ts`
- Test: `cstack/test/settings.test.ts`: "the example settings file declares the vitest commands with a per-case report"
- Minimum code: Add `"testCommands": { "all": "npx vitest run", "file": "npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} {file}", "report": "junit" }` to the template. In `SKILL.md`, replace the sentence "The example has no `testCommands`, so tell the user to add their own, or a command that runs tests exits with `3`." with "The example declares test commands for vitest, so tell the user to replace them when the repository does not use vitest."
- Refactor: None.
- Commit message: `feat(skill): add a vitest example with a per-case report to the settings template`
- Depends on: none

The existing case "is accepted, equals the defaults and holds every key except testCommands and review" changes so that the template equals the defaults except `testCommands`. `cstack/test/skill-size.test.ts` must still pass: the new sentence has 21 words and the old one 22. Read `cstack/test/guides/settings-applied.test.ts` and `cstack/test/skills-install.test.ts`, which read `SKILL.md`, and keep them passing.

### Unit 9: Add the break step to the block of the build guide, proven by a run of the three guards end to end
- Files: `cstack/guides/resolve-issue/build.md`, `cstack/test/e2e/resolve-issue.test.ts`, `cstack/test/fixtures/e2e/plan.md`, `cstack/test/fixtures/e2e/sections/negative-criteria.md`, `cstack/test/fixtures/e2e/units/1/test/multiply.test.js.fixture`, `cstack/test/fixtures/e2e/units/2/test/divide.test.js.fixture`
- Test: `cstack/test/e2e/resolve-issue.test.ts`: the audit of the retro phase prints `build: cstack unit break 2 --criterion 1 --patch <file>: done`
- Minimum code: Add `command: cstack unit break <n> --criterion <k> --patch <file> | each-negative-criterion` to the block of `build.md`, between the green step and the commit step.
- Refactor: None.
- Commit message: `feat(skill): list the break step in the block of the build guide`
- Depends on: 1, 2, 5, 7

Write every test change first, then run `cstack unit red`. The red run must fail because the audit prints no break line, since the block of `build.md` has no break step yet. The test changes are these.
- In `beforeAll`, after the copy of the project fixture and before its first commit, the test writes its own `.cstack/settings.json` with a per-case report: `"all": "node --test"`, `"file": "node --test --test-reporter=spec --test-reporter-destination=stdout --test-reporter=junit --test-reporter-destination={report} {file}"`, `"report": "junit"`, and the same `commitAttribution` as the fixture. The shared file `cstack/test/fixtures/e2e/project/.cstack/settings.json` does not change, because `cstack/test/e2e/chain.ts` copies it too. The new settings file keeps the text `"version": 1,`, because the first case of the test replaces that text.
- The fixture plan gets `<!-- later -->` under `## Negative criteria`. In the questions phase, the test fills it with the new section file `negative-criteria.md`, which holds `1. divide refuses a divisor of zero.`. Unit 1 of the plan keeps one `Test` line whose case is the exact title `multiply returns the product`. Unit 2 gets two `Test` lines, `divide returns the quotient` and `divide refuses zero`, and the line `- Negative criterion 1: divide refuses zero`.
- The two test fixtures import the module with `import * as math from "../src/math.js";` and call `math.multiply` or `math.divide`. A missing export is then `undefined` inside each case, so each case fails on its own and is in the report. The divide fixture splits its case in two, with the titles above.
- In the plan phase, before the approval, the test writes a fact without a source under `## Facts`, and `cstack next --done plan` exits with 3. Then it writes a fact whose quote does not match line 1 of `src/math.js`, and the command exits with 1 and names that fact. Then it writes the fact `- The function add returns the sum of its two arguments. Source: \`src/math.js\`, line 1: "export const add = (a, b) => a + b;"`, and the command exits with 1 with "Status is not `approved`." as its only problem. Then the test sets the Status to `approved`, as today.
- In the build, after the green run of unit 2, the test makes the patch as the implementer prompt says. It copies `src/math.js` into a folder that `mkdtempSync` makes under the temporary folder of the test, removes the line with `RangeError` from the copy, and runs `diff -u --label a/src/math.js --label b/src/math.js src/math.js <copy>`, with exit code 1 as the expected result. Then it calls `follow(IMPLEMENTER, ["unit", "break", "2", "--criterion", "1", "--patch", <patch path>, "--timeout", "9", "--plan", PLAN])`, which exits with 0, and checks that `units/2/break-1.json` exists in the run folder.
- `written()` turns `unit break <number> --criterion <number> --patch <path>` into `unit break <n> --criterion <k> --patch <file>`.
- In the retro phase, the printed lines of the audit hold a line that starts with `build: cstack unit break 2 --criterion 1 --patch <file>: done `. No printed line holds the path of the patch, as the existing check of paths says.

### Unit 10: Describe the break step and the early check in ADR-RQG-C and the README
- Files: `docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md`, `README.md`
- No test: The unit changes prose only.
- Minimum code: In ADR-RQG-C, line 37 says that `each-negative-criterion` repeats the step once for each negative criterion that a unit covers, in the order of its `- Negative criterion <k>:` lines, and that `<k>` stands for the number of the criterion. Line 89 keeps `each-stuck-unit` as false and lists `each-negative-criterion` with the conditions that repeat a step. A new section "How the audit proves a break step" says that a call proves the line only when its `--criterion` value is the number of that criterion, that the time of `units/<n>/break-<k>.json` proves it otherwise with the record `run state`, and that a break call does not tie an implementer to its unit. The same section records the known limit of the early check of the plan phase: the `phase plan` line shows the time of the first `cstack next --done plan` call, and a second early call can prove the line after the gate, because the audit does not know exit codes. In the `cstack audit` paragraph of `README.md` (line 66), the sentence "The audit never prints the steps for a stuck unit or for a negative criterion, because it does not read the stuck reports of the run folder and has no data for the criteria yet." becomes "The audit never prints the steps for a stuck unit, because it does not read the stuck reports of the run folder.", and new sentences say the same as the new section of the ADR, one fact per sentence.
- Refactor: None.
- Commit message: `docs: describe the break step of the audit in ADR-RQG-C and the README`
- Depends on: 1, 5

## Documentation duties

- ADR-RQG-C (`docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md`): applies, updated by unit 10, with the `WHY:` comment of unit 1 in `cstack/src/audit/evaluate.ts`.
- The `cstack audit` paragraph of `README.md`: applies, updated by unit 10.
- The comment on this ticket (#103): applies, written in the document phase. It says what the guides, the prompts and the audit now do, and which sentences tests check word for word.
- The comment on the dependent ticket #104, the release: applies, written in the document phase. It says that the guides now ask for the break step, and that a repository without a per-case report stops at `cstack unit break` with exit code 3.
- The comment on #150, which adds the per-case report to the settings of this repository: applies, written in the document phase. It says that the guides of this ticket run `cstack unit break` for each negative criterion, so runs in this repository need that report.
- The specification page `docs/projects/refocus-and-quality-guards.md`: does not apply, because this ticket changes none of its stories or decisions.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: An early check of the plan before the gate
In `plan.md`, should the agent run `cstack next --done plan` once before the approval gate, so that the user approves a plan whose facts `cstack` already checked?
- For: the user. The run of #102 asked it on 2026-11-24, and it waited for this ticket.
- Answer: Yes. The agent runs it once before the gate, fixes every problem that it lists except "Status is not `approved`.", and never sets the status to `approved` to silence it. The user, in the chat, 2026-12-03.

### Question 2: What counts as a negative criterion
What counts as a negative criterion of a ticket: only a criterion labelled "(negative)", or every acceptance criterion that says something is refused or never happens?
- For: the user. The CTO advisor raised it before the plan, on 2026-12-03.
- Answer: Every acceptance criterion that says something is refused or never happens counts, labelled or not. The numbered list is shown to the user in the question round, and the user corrects it. The user, in the chat, 2026-12-03.

## Review log

Impact notes.

- `matchesStep()` in `cstack/src/audit/match.ts` has one new optional argument. Its callers are `cstack/src/audit/evaluate.ts` and `cstack/test/audit-match.test.ts`. The new branch runs only when a step value is `<k>` and a criterion is given, so older calls behave as before.
- `REPEATED`, `nodesOf()` and `otherEvidence()` in `cstack/src/audit/evaluate.ts` changed. `cstack/src/guide-steps.ts` and `cstack/src/audit/main-session.ts` also name `each-negative-criterion`, and they are untouched. The tests that read them are `cstack/test/audit.test.ts` and `cstack/test/guide-steps.test.ts`.
- The files that usually change with `evaluate.ts` are `cstack/test/audit.test.ts`, `cstack/src/commands/audit.ts` and `README.md`. The test and `README.md` are in the branch. `cstack/src/commands/audit.ts` is untouched, and the audit prints its lines unchanged.
- The prompts and guides are read by `cstack/test/prompts.test.ts`, `cstack/test/manifest.test.ts`, `cstack/test/skill-size.test.ts` and the tests under `cstack/test/guides/`. The full `npm test` passed after unit 10.
- ADR-RQG-C is updated by unit 10. The `WHY:` comment in `evaluate.ts` points to its new section, and no recorded decision conflicts with the branch.

Reviewer findings and fixes.

- Correctness: no bug in the code. One README sentence named the wrong audit line for the early plan check. Fixed, as it now names the `plan: cstack next --done plan` line after the gate. Two notes were not fixed: a documentation duty line needs "ADR" or "decision record" before the colon for the audit, and an implementer that reruns green after a refused break must run its breaks again, which the refusal message already says.
- Security: nothing found. A remark about `npx` in the vitest example was left as is, because `## Decisions` fixes those commands and accepts that risk.
- Conventions: two findings. The saved-break reader copied `savedTime`, and it now shares it. The comparison-run sentence of unit 3 does not belong in the shipped prompts, because it was a rule of this run for helpers, so it was removed from `cto-review.md`, `pr-reviewer.md` and their tests.
- Simplicity: the same duplicated reader, fixed. The suggested merge of two replace steps was skipped, because it saves little.

Independent review. The reviewer changed nothing. Typecheck, build and the full `npm test` passed. Its judgment calls follow.

- The early check of the plan phase makes the `phase plan` line of the audit show the time of the early call. This is recorded in ADR-RQG-C and the README, and it gives no wrong verdict.
- When an implementer reruns `cstack unit green` after a refused break, the breaks accepted before are older than that run, and `cstack unit commit` refuses them. The refusal message names the fix, and the implementer prompt does not say so.
- The escalation prompt says that the plain unit number makes `cstack unit commit <n>` prove the unit. The audit also ties a launch to its unit through the red and green calls, so the sentence is narrower than the rule, but not wrong.
- A `## Negative criteria` section that still holds its placeholder reads as no criteria. This is the non-blocking question that stays open.

## Briefing

### What you should know about what was built

The guides and prompts now ask for the three guards. The questions phase copies the negative criteria, every fact carries its source, and the plan is checked once before you approve it. Each negative criterion goes through `cstack unit break`, between the green run and the commit, and `cstack audit` prints one break line for each criterion. Every acceptance criterion of the ticket is met. I ran the end-to-end test and the tests of the prompts, the manifest, the audit, the size limit and the settings myself, and all 267 cases passed.

**What to watch**

- Between the release (#104) and the ticket that adds the per-case report to this repository's settings (#150), no unit here that covers a negative criterion can be committed. `cstack unit break` stops with exit code 3, and `cstack unit commit` refuses a unit without its break. Run #150 right after the release, before any other ticket with a negative criterion.
- The broad definition of a negative criterion also catches criteria whose rule lives in code that the ticket does not change. The first case will be #150 itself: "with the `report` key removed, `cstack unit break` refuses with exit code 3". No unit of #150 can break that rule, because a patch may only touch the files of its unit. Remove that criterion from the list when the question round shows it to you.
- When an implementer runs `cstack unit green` again after a refused break, the breaks it already made become older than that run, and `cstack unit commit` refuses the unit. The refusal message says what to do, but the implementer prompt does not, so expect an occasional escalation there.

**What changed since the plan**

- The implementer prompt says "every unit command of `cstack`" instead of "every `cstack unit` command", because the manifest test refuses a bare `cstack unit` mention.
- The end-to-end test adds the `- Negative criterion 1:` line to the fixture plan only after the questions phase, because the plan reader refuses a unit that names a criterion before `## Negative criteria` holds it.

#### Details

What was built, and the acceptance criteria. The branch changes `questions.md`, `plan.md`, `build.md` and `briefing.md` in `cstack/guides/resolve-issue/`, the prompts `implementer.md`, `implementer-escalation.md`, `cto-review.md` and `pr-reviewer.md`, the plan and settings templates, `SKILL.md`, the audit (`cstack/src/audit/evaluate.ts` and `cstack/src/audit/match.ts`), ADR-RQG-C and the `cstack audit` paragraph of `README.md`. The end-to-end test `cstack/test/e2e/resolve-issue.test.ts` takes unit 2 of its fixture through red, green, break and commit. In its plan phase, a fact without ` Source: ` is refused with exit code 3, and a fact with a wrong quote is refused with exit code 1. In its retro phase, it checks that the audit prints `build: cstack unit break 2 --criterion 1 --patch <file>: done`. On 2026-12-04, I ran `npx vitest run` on `test/e2e/resolve-issue.test.ts`, `test/prompts.test.ts`, `test/manifest.test.ts`, `test/audit.test.ts`, `test/skill-size.test.ts` and `test/settings.test.ts` from `cstack/`: 6 files and 267 cases passed. The independent review ran the typecheck, the build and the full `npm test` after the last code commit, and all passed. The commits after it change only the plan file.

The window between the release and #150. `cstack unit commit` refuses a unit that names a negative criterion without an accepted break newer than its passing run (`cstack/src/commands/unit-commit.ts`, line 87). `cstack unit break` exits with 3 when the settings declare no per-case report, and `.cstack/settings.json` of this repository declares none, as `## Decisions` records. #150 is blocked by #104 and says itself that, after the release, every unit here that names a negative criterion could not be committed. The plan guide now warns the user before the gate in that case (the "Settings" bullet of `cstack/guides/resolve-issue/plan.md`), so nothing breaks silently, but a run would stop at the gate or at the break. If nobody orders the work, the first V2 ticket with a negative criterion that runs before #150 stops there. #141 and #142 are already blocked by #150, so the risk is limited to tickets outside that chain.

Negative criteria whose rule this ticket does not write. `cstack/guides/resolve-issue/questions.md` now counts every acceptance criterion that says something is refused or never happens, as the user decided on 2026-12-03. Approval refuses a criterion that no unit covers (`uncoveredCriteria()` in `cstack/src/plan/approval.ts`, line 18). `forbiddenPatchPaths()` in `cstack/src/unit-break.ts` (lines 42 to 50) refuses a patch on a file outside the `Files` line of the unit or on a test file. So a criterion about a refusal of code that the ticket does not change cannot be covered. #150 has one: "Negative: with the `report` key removed for a moment, `cstack unit break` refuses with exit code 3". The guide already lets the user correct the list in the question round, so the work of this ticket is complete and correct whatever happens. A new non-blocking question for the maintainer follows, word for word: "Should the `questions` guide say that an acceptance criterion counts as negative only when this ticket writes or changes the rule it describes, so that a criterion that checks an existing refusal of another tool, such as the exit code 3 of `cstack unit break` in #150, stays out of `## Negative criteria`?" For: the maintainer of the repository.

A green run after a refused break. Step 7 of `cstack/skills/resolve-issue/agents/implementer.md` ends with "run `cstack unit green <n>` again, and run the break again". The break of the refused criterion is then newer than the green run, but the breaks of the other criteria of the same unit are older, so `cstack unit commit` refuses the unit (`cstack/src/commands/unit-commit.ts`, line 87). The refusal message names the command to run. The list "When a cstack command refuses" of the prompt does not cover it, so an implementer may report stuck and trigger an escalation. The independent review raised the same point. The coordinator already plans a small follow-up ticket that adds the new commit refusal of #134 to this prompt (pull request #151, answer of the coordinator on 2026-12-04). A new non-blocking question for the coordinator follows, word for word: "The follow-up ticket that adds the new commit refusal of #134 to `cstack/skills/resolve-issue/agents/implementer.md` could also add one sentence to step 7 of that prompt: after a new `cstack unit green <n>`, run every break of the unit again, because `cstack unit commit` accepts only breaks newer than the last passing run. Can that follow-up carry this sentence too?" For: the coordinator of the wave.

The changes since the plan. The plan gave the sentence "Write the number of your unit in every `cstack unit` command". `cstack/test/manifest.test.ts` failed on it in the full run of unit 5, and commit f25b5e7 reworded it to "every unit command of `cstack`", with the same meaning. Unit 9 adds the line `- Negative criterion 1: divide refuses zero` in the test, right after it fills `## Negative criteria`, instead of in `cstack/test/fixtures/e2e/plan.md`, because the plan reader refuses a unit that names a criterion while the section still holds its placeholder. In a real run the questions phase fills the section before the plan phase writes units, so this order matches the guides. After the reviews, the saved-break reader shares `savedTime()` in `evaluate.ts` instead of copying it (commit a7265cf), and the sentence about comparison runs left `cto-review.md` and `pr-reviewer.md`, because it was a rule of this run and not of the shipped prompts (commit acd7e94).

How the earlier questions were resolved. Blocking question 1, the early check before the gate: `plan.md` now asks for one `cstack next --done plan` before the gate, its block lists the command before and after `action: approval-gate`, and ADR-RQG-C and the README record that the `phase plan` line shows the time of the early call. Blocking question 2, what counts as a negative criterion: `questions.md` gives the broad definition, and "Ask once" shows the numbered list to the user. Draft question 2: the questions guide copies the criteria, and the template comment says "Phase questions fills this section". Draft question 3: the existing end-to-end run was extended, with the second fact whose quote is wrong. Draft question 4, the unfilled `## Negative criteria`, stays open and is under `## Non-blocking questions`. The points accepted by default are built: the patch made with `diff -u --label` on a copy outside the repository (step 7 of the implementer prompt, followed by `breakRule()` in the end-to-end test), the `Files` line of the unit that covers a criterion (the "Test cases" bullet of `plan.md`), and the vitest example of the settings template with the 21-word sentence of `SKILL.md`, which keeps `cstack/test/skill-size.test.ts` passing.

The parallel ticket #134 (pull request #151). The two pull requests share no file, as `gh pr diff 151 --name-only` shows. #151 makes `cstack unit red` refuse a named case whose JUnit outcome is `error`. I checked on this machine, with Node 26.10.0, that the JUnit reporter of `node --test` writes `<failure type="testCodeFailure">` for a case that throws `math.divide is not a function`, so the red run of the end-to-end fixture stays a failure after both merge. #151 also makes `cstack unit commit` compare the content of the unit files with the hashes of the passing run, never their modification times, and `cstack unit break` puts the bytes back, so the break of the fixture does not trip it.

I checked security, data model lock-in, scale, failure modes and rollback, user-facing edge cases, operations and cost, and reversibility, and found nothing beyond the points above. The `npx` risk of the vitest example is accepted in `## Decisions`, and every change of the branch can be reverted.

## Non-blocking questions

- Should a later ticket make `cstack next --done questions` refuse a `## Negative criteria` section that still holds its template placeholder? Today a placeholder reads as an empty list, so a run that forgets to copy the criteria gets no break step. For: the maintainer of the repository.
- Should the `questions` guide say that an acceptance criterion counts as negative only when this ticket writes or changes the rule it describes, so that a criterion that checks an existing refusal of another tool, such as the exit code 3 of `cstack unit break` in #150, stays out of `## Negative criteria`? For: the maintainer of the repository.
- The follow-up ticket that adds the new commit refusal of #134 to `cstack/skills/resolve-issue/agents/implementer.md` could also add one sentence to step 7 of that prompt: after a new `cstack unit green <n>`, run every break of the unit again, because `cstack unit commit` accepts only breaks newer than the last passing run. Can that follow-up carry this sentence too? For: the coordinator of the wave.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(skill): use the three quality guards in the guides and agent prompts

````markdown
This pull request teaches the guides and the agent prompts of `resolve-issue` to use the three quality guards. A run now copies the negative criteria of the ticket, gives a source for every fact, and breaks the rule of each negative criterion before it commits a unit.

## What was built

- The `questions` guide copies the negative criteria into `## Negative criteria`, and writes each fact with its source. A criterion counts as negative when it says something is refused or never happens, whether or not the ticket labels it.
- The `plan` guide asks each unit to name its test cases and the criteria it covers. It also asks the agent to run `cstack next --done plan` once before the approval gate, and to fix everything it lists except "Status is not `approved`.".
- The `build` guide and the implementer prompt run `cstack unit break` for each negative criterion, after green and before commit. The implementer makes the patch with `diff -u` on a copy of the file outside the repository.
- The CTO advisor and the independent reviewer read the conventions file once. The advisor asks for the source of each fact.
- `cstack audit` prints one break line for each negative criterion of a unit. A call proves it only when its `--criterion` value matches. Otherwise `units/<n>/break-<k>.json` proves it. ADR-RQG-C and the README say so.
- The settings template has a vitest example with a per-case report.
- The end-to-end test runs a unit with a negative criterion through red, green, break and commit. It also checks that a fact without a source and a fact with a wrong quote are refused.

## Decisions and why

The early plan check and the broad definition of a negative criterion were decided by the user in the question round. The break patch is made mechanically, because a patch made from `git diff` on an uncommitted unit would hold the whole unit. The settings of this repository declare no per-case report, so `cstack unit break` exits with 3 here until #150 adds it. The shared `.cstack/settings.json` is not changed.

## Judgment calls from the independent review

The reviewer changed nothing. It raised these points, and none needs a change here.

- The early plan check makes the `phase plan` line of the audit show the time of the early call. ADR-RQG-C and the README record this limit.
- After a refused break, an implementer that runs `cstack unit green` again must run its other breaks again. The refusal message says so, but the prompt does not.
- The escalation prompt says the plain unit number makes `cstack unit commit <n>` prove the unit. The audit also uses the red and green calls, so the sentence is narrower than the rule.

## Review findings fixed

The saved-break reader now shares the reader of the red and green runs. A sentence about comparison runs was removed from the shipped prompts. One README sentence now names the right audit line.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- Should a later ticket make `cstack next --done questions` refuse a `## Negative criteria` section that still holds its template placeholder? Today a placeholder reads as an empty list, so a run that forgets to copy the criteria gets no break step. For: the maintainer of the repository.
- Should the `questions` guide say that an acceptance criterion counts as negative only when this ticket writes or changes the rule it describes, so that a criterion that checks an existing refusal of another tool, such as the exit code 3 of `cstack unit break` in #150, stays out of `## Negative criteria`? For: the maintainer of the repository.
- The follow-up ticket that adds the new commit refusal of #134 to `cstack/skills/resolve-issue/agents/implementer.md` could also add one sentence to step 7 of that prompt: after a new `cstack unit green <n>`, run every break of the unit again, because `cstack unit commit` accepts only breaks newer than the last passing run. Can that follow-up carry this sentence too? For: the coordinator of the wave.

The plan file is `docs/plans/2026-12-03-103-use-the-three-guards-in-the-guides-and-agent-prompts.md`.

Fixes #103
````

## Documentation

- Comment on the ticket #103, posted with `cstack tracker comment`: https://github.com/gambitl/claude-code-stack/issues/103
- Comment on the dependent ticket #104, the release: https://github.com/gambitl/claude-code-stack/issues/104
- Comment on #150, which adds the per-case report to the settings of this repository: https://github.com/gambitl/claude-code-stack/issues/150
- ADR-RQG-C (`docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md`): updated by unit 10 with the new section "How the audit proves a break step". The `WHY:` comment is in `cstack/src/audit/evaluate.ts`.
- The `cstack audit` paragraph of `README.md`: updated by unit 10.
- The specification page `docs/projects/refocus-and-quality-guards.md`: not changed, as the plan says.

## Executor notes

- Unit 1 broke three rules by hand, because `cstack unit break` exits with 3 here: the listing of the break step (all four new cases failed), the match on `<k>` (the criterion 2 case and the break-json case failed), and the read of `break-<k>.json` (the break-json case failed).
- Unit 2 broke fourteen sentences of the prompts, one at a time, and the case of each failed. Its helper in the test file passed at once in the red run, so the implementer removed its break checks to see three cases fail.
- Unit 3 broke each new sentence of the CTO advisor and reviewer prompts, and the case of each failed. It also added the session-files sentence to both prompts, as `## Decisions` asks.
- Unit 4 broke ten of its new sentences and steps, and the case of each failed. It did not break the others one by one. The unit has no code refusal.
- Unit 5 broke all twelve new sentences and steps, and the case of each failed.
- Units 6 and 7 broke each new sentence, and the case of each failed. Units 8 and 10 add no refusal and broke nothing.
- Unit 9 broke the missing-source refusal in `cstack/src/plan/read.ts`, the wrong-quote refusal in `cstack/src/plan/approval.ts` and the break line in `build.md`. Five, five and two cases failed. It moved the `- Negative criterion 1:` line into the test, because the plan reader refuses it next to a placeholder.
- Unit 2 wrote "every `cstack unit` command" in its prompts, and `cstack/test/manifest.test.ts` failed on it in the full run of unit 5. I reworded it in a fix commit.

## Hand-off log

- 2026-12-04: The executor moved #103 to "in progress", committed the plan file, and built units 1 to 10 one at a time with sub-agent implementers. It then ran the review, update-branch, document, briefing and ready phases, and drafted the pull request. It returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan**

**In `plan.md`, should the agent run `cstack next --done plan` once before the approval gate, so that the user approves a plan whose facts `cstack` already checked?**
Today `cstack` checks the source of each fact (file, line, quoted text) only after your "ok". When a source is wrong, the agent fixes the plan after you approved it, so you approved another text. The early call cannot close the phase by mistake, because it always refuses with "Status is not `approved`.". I recommend yes. The guide will say that this refusal is the only expected one, and that the agent never sets the status to `approved` to silence it.

**What counts as a negative criterion of a ticket?**
Each negative criterion forces one break step in a unit, and `cstack unit commit` refuses the unit without it. If the guide counts only the criteria labelled "(negative)", it misses the others, such as "the approval of a plan with a fact without a source is refused" in this very ticket. I recommend: every criterion that says something is refused or never happens. You then see the numbered list when I ask my questions, and you correct it.

**I will do this unless you say no**

- The `questions` guide copies the negative criteria, not the `ticket` guide. `ticket.md` has one word of margin left under the size test, and you see the list during the questions.
- The end-to-end test extends the existing run. Its settings turn on the per-case report, so every unit of that run is checked by case name. I also add a fact whose quote does not match its line, because a fact without a source is refused by every command, not only by the approval.
- The breaking patch is not written by hand. The agent that builds the unit copies the file outside the repository, edits the copy, and makes the patch with `diff -u --label a/<path> --label b/<path>`. `diff` exits with 1 when the files differ, which is not an error.
- The plan guide says that the unit that covers a criterion lists the file that holds the rule. `cstack unit break` refuses a patch outside the files of the unit, and any patch on a test.
- The vitest example goes into the settings template. The sentence of `SKILL.md` says to replace it when the repository does not use vitest, with no extra word. Without that, `npx` in a non-interactive shell downloads and runs vitest in a repository that never used it.
- A later ticket can refuse an unfilled `## Negative criteria`.

**I checked it myself**

- On this Mac, a patch made by `diff -u --label` is accepted by `git apply --recount --check`.

**Good to know**

- `cstack unit commit` already refuses a unit without its break, so this ticket does not touch the files of the ticket that runs beside it (#134).
- The audit cannot see whether a call was refused. With the early call, the "phase plan" line shows the time of that first call.

#### Details

The early check before the approval gate (blocking question 1, only the user can answer it). I keep the draft recommendation. `planDone()` in `cstack/src/phases.ts` (lines 74 to 82) refuses while `Status` is not `approved`, so an early call can never close the phase. `cstack/src/commands/next.ts` calls `markDone()` and writes the header only when the list of problems is empty (lines 159 to 170), so a refused call changes no state. `factProblems()` runs only for the plan phase (`next.ts`, line 159), and a missing ` Source: ` is a reader problem that makes every command that reads the plan exit with 3. So without an early call, a wrong path, line or quote surfaces only after the user's "ok", and the plan is edited after approval. The guide must say three things: the only expected refusal is "Status is not `approved`."; every other line of the refusal gets fixed before the gate; and the agent never sets the status to `approved` to make the call pass. On the audit side, `Call` in `cstack/src/audit/calls.ts` (line 5) carries no exit code, so `evaluatePhases()` (`cstack/src/audit/evaluate.ts`, line 56) takes the early, refused call as the close of the plan phase. The `taken` set of `evaluateSteps()` gives each of the two listed `next --done plan` lines its own call, so both print as done. If the agent runs the early check twice, the second refused call proves the line after the gate. That limit is acceptable and goes into ADR-RQG-C with the other one. I rejected a new check-only flag of `cstack next`, because it adds a command surface that this ticket does not own. If nobody decides, there is no early call and facts are checked only after approval.

What counts as a negative criterion (blocking, only the user can answer it, it changes the text of `questions.md` and of the template comment). The specification defines a negative test as one that "checks that something forbidden is refused" (`docs/projects/refocus-and-quality-guards.md`, line 56), and labels its own criteria "AC (negative)". Tickets do not always carry that label. The acceptance list of this ticket has none, yet its second criterion is a refusal. The template comment of `## Negative criteria` (`cstack/skills/resolve-issue/templates/plan.md`, line 30) says "each negative criterion of the ticket" without a definition. The choice has a cost each way. Each criterion needs a unit that covers it, or approval fails (`uncoveredCriteria()` in `cstack/src/plan/approval.ts`), and each covered criterion needs a break before `cstack unit commit` accepts the unit (`cstack/src/commands/unit-commit.ts`, line 87). Counting only labelled criteria is predictable but lets unlabelled refusals skip the guard. Counting every criterion that says something is refused, rejected or never happens catches more, and the user corrects the list when the questions are shown. I recommend the broad rule with that correction. If nobody decides, each run guesses, and two runs of similar tickets get different guards.

Which guide copies the negative criteria (draft question 2, non-blocking). I keep the draft answer, `questions.md`. `cstack/test/skill-size.test.ts` leaves one word of margin for `SKILL.md` and `ticket.md` together, and the user sees the numbered list in the question round, which is where the definition above is checked. The template comment at line 30 then says "Phase questions fills this section". No test reads that comment.

The end-to-end test (draft question 3, non-blocking). I keep the draft answer: extend `cstack/test/e2e/resolve-issue.test.ts`. Two points for the plan. First, once the test writes settings with `"report": "junit"`, `cstack unit red` and `cstack unit green` check named cases for every unit of the run, not only unit 2. So unit 1's `Test` line in `cstack/test/fixtures/e2e/plan.md` (line 47) must match the exact `node --test` title, and unit 2's single case (line 55) splits into one case for the quotient and one for the refusal of zero, as the decisions already ask. Second, a fact without ` Source: ` is a reader problem (`cstack/src/plan/read.ts`, line 612), so `cstack next` refuses it on any phase, not only at approval. The acceptance criterion is met by that, but it does not prove `factProblems()`. I add a second fact in the same fixture whose quote does not match its line, which only the approval refuses.

How the breaking patch is made (non-blocking, I checked it). I would rather not keep the decision that the patch is written by hand. A hand-written unified diff must repeat the context lines of the uncommitted working tree exactly, and `--recount` in `cstack/src/commands/unit-break.ts` (line 114) fixes only the line counts of the hunk headers. The safer way is mechanical: copy the file of the unit to a folder outside the repository made by `mktemp -d`, edit the copy, then run `diff -u --label a/<path> --label b/<path> <path> <copy> > <patch>`. This never touches the working tree, so the work of the unit cannot be lost, which was the reason behind the original decision. I tried it in a scratch repository on this machine. The system `diff` of macOS is "Apple diff (based on FreeBSD diff)", and it accepts `--label`. `git apply --recount --check` accepted the patch. `diff` exits with 1 when the files differ, so the prompt must say that exit 1 is the expected result. The decision line about the patch changes accordingly.

Which unit covers a criterion (non-blocking). `forbiddenPatchPaths()` in `cstack/src/unit-break.ts` (lines 42 to 50) refuses any patch path that is not in the `Files` line of the unit, and any test file. So a criterion must be covered by the unit whose `Files` line holds the code of the rule. If the rule lives in a file of an earlier unit, the break is impossible and the commit is refused. The plan guide says so next to the negative criterion lines.

The vitest example in the settings template (non-blocking). The template is only an example that the user copies (`cstack/skills/resolve-issue/SKILL.md`, line 38). Today, copying it gives no `testCommands`, so a test command exits with 3 and the user sees why. With a vitest example, a repository that uses another runner gets `npx vitest run`. npm documents that `npx` assumes "yes" to installing a missing package when standard input is not a terminal, which is how an agent's shell runs. So the example would download vitest and run it on a repository that never used it. The new sentence of `SKILL.md` says to replace the example when the repository does not use vitest. It must fit in the words that the old sentence frees, because of the one-word margin of the size test.

An unfilled `## Negative criteria` (draft question 4, non-blocking, open). I keep it out of this ticket. `cstack/src/phases.ts` is outside its files, and the coordinator has given it no such scope. It stays as an idea for a later ticket.

Already locked, not reopened: version 2 of the plan format (ADR-RQG-B), the block of mandatory steps as the audit's source (ADR-RQG-C), the audit reading `units/<n>/break-<k>.json` (approved by the user on 2026-12-03), and the refusal of a commit without its break, which #101 built (`cstack/src/commands/unit-commit.ts`, line 87), so this ticket needs no change to the files of #134.

I checked security, data model lock-in, scale, operations and cost, and reversibility, and found nothing there: the ticket changes prose, an example file, the audit and tests, adds no dependency, and every change can be reverted.

### Open questions and answers

1. Should the plan guide ask for an early `cstack next --done plan` before the approval gate? This is Blocking question 1. The recommended answer is yes. The agent runs the command once before it shows the gate. The command then refuses at least with "Status is not `approved`.", and the agent fixes every other problem that it lists before it asks for approval. The block of `plan.md` lists `command: cstack next --done plan` twice, once before `action: approval-gate` and once after it, so the audit shows both calls. One known limit follows: the `phase plan` line of the audit then shows the time of the early call, because `evaluatePhases()` takes the first matching call (`cstack/src/audit/evaluate.ts`, line 56). The verdicts do not change. ADR-RQG-C records the limit.
   Answer: yes, as recommended (Blocking question 1, the user, 2026-12-03).

2. Which guide copies the negative criteria of the ticket into `## Negative criteria`: `ticket.md` or `questions.md`? Non-blocking, because the work is complete either way. The recommended answer is `questions.md`. `ticket.md` has one word of margin under the size test, and the user then sees the numbered criteria in the question round, where they can correct them. The template comment changes from "Phase ticket fills this section" to "Phase questions fills this section".
   Answer: `questions.md`, accepted by default (the user, 2026-12-03).

3. Should the end-to-end test of the three guards extend the existing run of `cstack/test/e2e/resolve-issue.test.ts`, or be a new file? Non-blocking, because both prove the acceptance criteria. The recommended answer is to extend the existing run. Unit 2 of its fixture, which adds `divide`, gets the negative criterion "divide refuses zero" with its own case, and goes through red, green, break and commit. The plan phase of that run first tries an approval with a fact without a source. The audit of that run prints the break line as done. A new file would compile `cstack` and build a whole run a second time. The test writes its own settings with a per-case report, so the shared project fixture of `cstack/test/e2e/chain.ts` does not change.
   Answer: extend the existing run, and add a second fact whose quote does not match its line, accepted by default (the user, 2026-12-03).

4. Should a run be stopped when `## Negative criteria` still holds its template placeholder? Non-blocking, open, not needed for this ticket. Today a placeholder reads as an empty list, so a run that forgets to copy the criteria gets no break step and no refusal. A later ticket could make `cstack next --done questions` refuse an unfilled `## Negative criteria`. `cstack/src/phases.ts` is outside the files of this ticket.
   Answer: open, not needed for this ticket. A later ticket may add the refusal (the user accepted this by default, 2026-12-03).
5. What counts as a negative criterion of a ticket? This is Blocking question 2, raised by the CTO advisor.

The points of the CTO advisor under "I will do this unless you say no" were accepted by default by the user on 2026-12-03, and `## Decisions` holds them.

The answers to these points need no question, so they are written in `## Decisions` as assumptions not asked: the vitest example in the settings template, the shape of the break line of the audit, the way an implementer writes its patch, what an implementer does with an unnamed case that passed, and what a run does when the settings declare no per-case report.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
