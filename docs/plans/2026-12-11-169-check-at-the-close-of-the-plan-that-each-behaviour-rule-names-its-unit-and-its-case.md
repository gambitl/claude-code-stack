# Plan: #169 — C3-1: Check at the close of the plan that each behaviour rule names its unit and its case

Format: cstack-plan/2
Written by: cstack 0.5.0
Date: 2026-12-11
Ticket: https://github.com/gambitl/claude-code-stack/issues/169
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/run-lessons-into-checks.md`), ADRs in `docs/decisions/`
Branch: gambitl/plan-format-3
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-11T10:39:15+01:00
Ready for review at: 2026-12-11T11:12:32+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Before the user approves a plan, make sure that every rule about how the code must behave says which part of the work builds it and which test proves it.

- **What the title means**: The plan of a run has a section, `## Decisions`, with one line per decision. Some lines say how the code must behave, such as "divide throws an error when the divisor is zero". This ticket calls them behaviour rules. The plan also splits the work into units, and each unit names its test cases. The close of the plan is the moment when the run ends its planning phase, just after the user approves the plan.
- **Why we are doing it**: In the runs of #86, #89, #100, #112 and #118, a behaviour rule had no test case, so a bug went through to the review, or to a real run in #89. In the runs of #66 and #108, a unit built a rule that belonged to a later unit, so the test of that later unit could not fail first. A sentence of the planning guide asks for this today, but nothing checks it.
- **For the user**: Every behaviour rule of a plan you approve has its own test, written by the unit that builds it.

**Goal.** This ticket adds version 3 of the plan format, where each behaviour rule names its unit and its test case, and makes the close of the plan check it.

### Where things are today (read first)

* **The format version**: `cstack/src/plan/read.ts` → `PLAN_FORMAT` is `cstack-plan/2` (line 1). The reader refuses an unknown format and names the version of `cstack` that reads it (lines 238 to 256). `acceptVersion1` lets `cstack measure` and `cstack audit` still read a plan of version 1 (line 249 and line 701), and `LAST_VERSION_1_READER` names the last release that reads it for a run (line 3). This is how #98 handled the move from version 1 to version 2.
* **The sections**: `SECTION_NAMES` (lines 21 to 41) is a fixed list, and `## Decisions` holds free lines today.
* **The template**: `cstack/skills/resolve-issue/templates/plan.md` has `Format: cstack-plan/2` (line 3), `## Decisions` (line 48) and the comment that says how to write a decision (line 50).
* **The planning guide**: `cstack/guides/resolve-issue/plan.md`, bullet "Test cases" (line 35). It holds the sentence "Give each behaviour rule of `## Decisions` its own named case, and write in the rule which unit builds it." The digest of 2026-12-04 added it as proposals 1 and 3, until this ticket ships.
* **The close of the plan**: `cstack/src/phases.ts` → `planDone` (lines 74 to 82). It runs `changeProblems()` (line 6) and `uncoveredCriteria()` (line 18) from `cstack/src/plan/approval.ts`. `uncoveredCriteria()` checks that each negative criterion is named by a unit, and it is the closest model for the new check.
* **The decision record**: `docs/decisions/ADR-RQG-B-plan-format-version-2.md` records version 2.
* **The fixtures**: 35 files under `cstack/src`, `cstack/skills`, `cstack/guides` and `cstack/test` name `cstack-plan/2`. The simulated run has a behaviour rule with no unit and no case: "The function divide throws a RangeError when the divisor is zero." (`cstack/test/e2e/resolve-issue.test.ts`, line 427).
* **The order**: #148 measures the implementer again after the guards of epic #137, and it must measure only those guards. #142 changes the reader of the plan, the template, the planning guide and `planDone`. The tickets of milestone C2 change the same list of phases.
* **The tests that read the words of the guides**: `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts`, `skill-size.test.ts` and `e2e/chain.ts`. Run them on the new sentences before your plan fixes their words.
* **The specification**: US-5 in `docs/projects/run-lessons-into-checks.md`, success measure 3, decision 9 and open question 2 of its section 9, and the candidate ADR-RLC-A.

### Scope

1. Define how a line of `## Decisions` says what it is. Each line either names the unit and the test case that build it, or says that it is not a behaviour rule. Without this, `cstack` cannot tell a behaviour rule that forgot its reference from a decision of another kind. ADR-RLC-A records the exact form.
2. Raise `PLAN_FORMAT` to `cstack-plan/3`. The reader reads the new form of `## Decisions` into the plan that it returns.
3. For a run, refuse a plan of version 2 and name the last release that reads it, as #98 did for version 1. Let `cstack audit` and `cstack measure` still read a plan of version 2.
4. Add a check to the close of the plan. It refuses a line of `## Decisions` that neither names a unit and a case nor says that it is not a behaviour rule. It also refuses a unit that the plan does not have, and a case that this unit does not name on a `Test` line.
5. The message of each refusal names the line of `## Decisions` and says what to add.
6. Update the comment of `## Decisions` in the template, and the planning guide. Remove from the bullet "Test cases" the sentence of proposals 1 and 3, because the check replaces it.
7. Update every fixture and test that names `cstack-plan/2`, including the simulated run.
8. Update `README.md`.
9. Write `docs/decisions/ADR-RLC-A-plan-format-version-3.md`. It compares a fixed ending of the line in `## Decisions`, a new line of the unit, and a new section. Link it from section 9 of the specification and from #160.

### Acceptance (TDD)

* The test of the reader of the plan: write first a plan of version 3 with a behaviour rule that names its unit and its case, and check what the reader returns. See it fail, then pass.
* The test of the close of the plan: a line of `## Decisions` without a reference and without the mark of another kind is refused, and the message names the line.
* The same file: a reference to a unit that does not exist is refused, and so is a case that the unit does not name.
* The same file: a line marked as not a behaviour rule passes.
* The test of the reader: a plan of version 2 is refused for a run, with the name of the last release that reads it. `cstack audit` and `cstack measure` still read it.
* `cstack/test/prompts.test.ts`, or the test of the guides: the bullet "Test cases" no longer holds the sentence of proposals 1 and 3.
* `cstack/test/e2e/resolve-issue.test.ts` passes with a plan of version 3.
* Negative: a behaviour rule that names a case that no unit lists is refused.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: L** · Blocked by: #142, #147, #148, #166, #178 · Feeds: none

---

### CTO review — a one-way change of the plan format (2026-12-05)

1. Each line of `## Decisions` must say what it is. A check that only reads the lines that carry a reference could never see a behaviour rule that forgot its reference.
2. A new version of the plan format is hard to undo once plans use it. `cstack` refuses a plan of version 2 for a run, as #98 did for version 1, and the release notes ask you to finish the runs in progress before the upgrade. The user decided this on 2026-12-05.
3. This ticket is an honest L. It could be split into the format first and the check second, but a format without its check brings nothing. Keep it whole, and split it when it starts if the facts have changed.
4. It waits for #148, so that #148 measures only the guards of epic #137. It also waits for #142 and #147, which change the same files, and for #166, the last ticket of milestone C2 that changes the list of phases.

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

Section 9 also holds the open question of this ticket, with the default that applies if nobody decides:

2. Which form does a behaviour rule take in version 3 of the plan format (US-5)? By default, the ticket chooses between a fixed ending of the line in `## Decisions` and a new line of the unit. ADR-RLC-A records the choice.

The block names three ADR candidates. ADR-RLC-A records version 3 of the plan format, and how a behaviour rule names its unit and its case. Its options are a fixed ending of the line in `## Decisions`, a new line of the unit, or a new section. This ticket creates it, at `docs/decisions/ADR-RLC-A-plan-format-version-3.md`. ADR-RLC-B, "How the independent reviewer hands its result", is accepted, at `docs/decisions/ADR-RLC-B-how-the-reviewer-hands-its-result.md`. ADR-RLC-C, "Where a comment waits for the pull request", is created, at `docs/decisions/ADR-RLC-C-where-a-comment-waits-for-the-pull-request.md`. The ticket also names ADR-RQG-B, at `docs/decisions/ADR-RQG-B-plan-format-version-2.md`, which records version 2 of the plan format. The ticket points to US-5, success measure 3, decision 9 and open question 2 of section 9.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. The test of the close of the plan: a line of `## Decisions` without a reference and without the mark of another kind is refused, and the message names the line.
2. The same file: a reference to a unit that does not exist is refused, and so is a case that the unit does not name.
3. The test of the reader: a plan of version 2 is refused for a run, with the name of the last release that reads it. `cstack audit` and `cstack measure` still read it.
4. `cstack/test/prompts.test.ts`, or the test of the guides: the bullet "Test cases" no longer holds the sentence of proposals 1 and 3.
5. Negative: a behaviour rule that names a case that no unit lists is refused.

## Dependencies

clear

## Code mapping

All line numbers below are from `main` at 5fba43b.

**The reader of the plan.** `cstack/src/plan/read.ts` holds `PLAN_FORMAT = "cstack-plan/2"` (line 3) and `LAST_VERSION_1_READER = "0.3.2"` (line 6). `stopOnFormat()` (lines 253 to 281) reads the `Format:` line. It refuses a file with no format, and it refuses any format other than `PLAN_FORMAT`. For `cstack-plan/1`, the message names the version on the `Written by:` line, or `LAST_VERSION_1_READER` when the file was never registered, and it says to install that release and run `cstack skills install` again. The option `acceptVersion1` of `readPlan()` (line 774) lets a version 1 plan through, and then the three sections of version 2 are not required (`VERSION_2_SECTIONS`, line 284). Only `cstack audit` (`cstack/src/commands/audit.ts`, line 62) and `cstack measure` (`cstack/src/measure/moments.ts`, lines 87 and 102) pass that option. Every other command reads the plan with the default, so it refuses an older format.

**What the reader returns today.** `PlanRead` (lines 165 to 175) has the header, the headings, the sections, the negative criteria, the facts, the changes to what the ticket fixes, the units, the blocking questions and the pull request. `## Decisions` is a section of `SECTION_NAMES` (line 29), and nothing parses its lines. Each `PlanSection` keeps its `contentLines`, without blank, comment and placeholder lines, but without their line numbers. The private helper `contentLines(region, first, last)` (line 323) gives the lines with their numbers. Each unit keeps its cases in `unit.test.cases` (line 113), exactly as its `- Test:` lines name them, with a continued line joined by one space.

**The closest model in the reader.** `readFacts()` (lines 654 to 678) finds the marker ` Source: ` in a line and keeps the first one whose rest is a whole valid source. `readNegativeCriteria()` and the `- Negative criterion <k>:` line of a unit (lines 361, 389 to 403 and 497 to 511) link a criterion to a case of the unit's `- Test:` lines. The reader refuses a malformed line with a `PlanFormatError`, which every command turns into exit code 3.

**The close of the plan.** `planDone` in `cstack/src/phases.ts` (lines 159 to 168) runs `noOpenQuestion`, the status check, the check that the plan has a unit, then `changeProblems()`, `uncoveredCriteria()` and `declarationProblems()` from `cstack/src/plan/approval.ts`. `cstack next` adds `factProblems()` for the plan phase only, because that check needs the root of the repository (`cstack/src/commands/next.ts`, line 168). `uncoveredCriteria()` (approval.ts, lines 39 to 46) is the closest model for the new check. It is pure, it reads only `PlanRead`, and each message says what to add. The message of `factProblems()` starts with "The fact at line <n> of the plan:", which is the model for naming a line.

**Where an agent writes a line of `## Decisions`.** The template comment of the section is one placeholder line (`cstack/skills/resolve-issue/templates/plan.md`, line 50). The guides tell the agent to write lines there in four places. `ticket.md` (line 50) writes each rule of the brief, "ending with "(<date>, from the brief of the run)"". `questions.md` (line 29) writes each obvious default as an assumption not asked. `coordinator-questions.md` (lines 40 and 42) writes the user's answers, ending with "(<date>, the user, through the coordinator)", and the coordinator's rules, ending with "(<date>, from the coordinator)". `plan.md` (lines 32, 49, 69, 90, 91 and 99) writes the coordinator's rules, the user's answers at the gate and the answers of the reports. `cstack/test/guides/orca-worker.test.ts` (line 80) fixes the sentence of `plan.md` line 49 word for word, so a change of it changes that test.

**The sentence that this ticket removes.** It is in the bullet "Test cases" of `cstack/guides/resolve-issue/plan.md` (line 35): "Give each behaviour rule of `## Decisions` its own named case, and write in the rule which unit builds it." No test reads it. `cstack/test/guides/plan-guards.test.ts` fixes the four other sentences of that bullet (lines 25 to 30) and the paragraph of the gate (line 40), which says that `cstack next --done plan` "checks the facts, the changes and the negative criteria of the plan". `cstack/skills/resolve-issue/settled-decisions.md` (line 62) records the sentence as a decision of the digest of 2026-12-04. #166 added "Since #166, ..." to its own entry of that file when its check replaced a sentence, which is the model here.

**The size of the first guide.** `cstack/test/skill-size.test.ts` counts the words of `cstack/skills/resolve-issue/SKILL.md` and of `ticket.md`, and keeps them under a fifth of the frozen prose skill. On `main` the two files hold 1,449 words, and the limit is under 1,451.8 words, so `ticket.md` can grow by two words at most.

**The files that name `cstack-plan/2`.** There are 39 of them under `cstack/src`, `cstack/skills`, `cstack/guides` and `cstack/test`. They are `read.ts`, the template, the setups of the three evals (`hook-in-trial`, `tempted-at-green` and `tempted-implementer`), 29 fixtures under `cstack/test/fixtures/` and five test files: `plan/read.test.ts`, `e2e/resolve-issue.test.ts`, `plan/worktree-line.test.ts`, `plan/approved.test.ts` and `measure.test.ts`. Outside these folders, `README.md` (line 31), `docs/releases/v0.4.0.md`, ADR-SIC-B, ADR-RQG-B and the specification name it. The plan files under `docs/plans/` are records of past runs, and no test reads them with the reader of the plan.

**How each test file meets the change.** `cstack/test/plan/read.test.ts` checks the exact messages of the format refusals ("This cstack reads cstack-plan/2", lines 49 to 90) and `PLAN_FORMAT` itself. `plan/worktree-line.test.ts` checks `PLAN_FORMAT` (line 24). `plan/approved.test.ts` builds a plan of an unknown format by replacing `Format: cstack-plan/2` in the fixture `version-2.md` (line 58). `measure.test.ts` builds a plan of an unknown format by replacing `Format: cstack-plan/2` in the fixture `full.md` (line 465). `next.test.ts` (line 114) and `read.test.ts` read the fixture `format-3.md`, which holds `Format: cstack-plan/3` and `Written by: cstack 9.0.0`, as the example of an unknown format. `next.test.ts` only checks the exit code 3 and the words "9.0.0". `phases.test.ts` and `next.test.ts` close the plan phase with the fixture `approved.md`, whose `## Decisions` holds one line, "Text of decisions.". The simulated run reads `cstack/test/fixtures/e2e/plan.md`, whose `## Decisions` holds the behaviour rule "The function divide throws a RangeError when the divisor is zero." Its unit 2 has the case "divide refuses zero". The simulated run also writes a plan of another format by replacing `Format: cstack-plan/2` with `Format: cstack-plan/1` (`cstack/test/e2e/resolve-issue.test.ts`, line 352), and it prints `## Decisions` word for word (line 439). The eval test `cstack/test/eval-case.test.ts` runs each eval setup with a `cstack` compiled from the source, and two setups close the plan phase with two lines in `## Decisions`. The audit tests read `cstack/test/fixtures/audit/plan.md` through `cstack audit` only. The measure tests read `full.md` and `version-1.md` through `cstack measure` only. `audit-version-1.test.ts` is the model of a test that the audit still reads an older format.

**The check of the old tests at the push.** ADR-PVL-C says that `cstack publish` runs the old version of each test file that the branch changed, on the final code. It also puts back the old version of each fixture under `cstack/test/`. Here every old fixture is of format 2, which the final code refuses for a run. So the old version of any changed test file that reads a plan fixture through the default reader fails almost everywhere. A `- Changes test:` line that names a test file without a case covers every case of that file (`cstack/src/publish/old-test-verdict.ts`, line 91). A test file that the branch does not change is not run by that check, even when its fixture changes. New cases in an existing file do not exist in its old version, so they never run in that check.

**The tests that read the words of the guides.** `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts`, `guides/question-tool.test.ts`, `guides/orca-worker.test.ts`, `guides/plan-guards.test.ts`, `guides/brief-rules.test.ts`, `skill-size.test.ts` and `e2e/chain.ts` read the guides. `cstack/scripts/check-wording.ts` runs four of these checks on a draft.

**Recent history and risks.** `read.ts` changed in 20 of its last 30 commits together with `read.test.ts`, and its fixtures change with it. The version 2 commit of #98 (4781292) changed 38 files, mostly the format line of the fixtures, and renamed the fixture of an unknown format. That rename would today change `next.test.ts`, whose old version would then fail on the old fixtures. `approval.ts` changed six times, always with a new check and its test in `phases.test.ts` or `plan/approval.test.ts`. `plan/approval.test.ts` builds its plans inline and reads no fixture. The risks are the size of the change, the old versions of the changed test files, the word margin of `ticket.md`, and the sentence of `plan.md` that `orca-worker.test.ts` fixes.

**Governing decisions.** ADR-SIC-B (`docs/decisions/ADR-SIC-B-run-state.md`) refuses an unknown format and names the version that reads it, and `stopOnFormat()` cites it in a `WHY:` comment (read.ts, line 252). ADR-RQG-B (`docs/decisions/ADR-RQG-B-plan-format-version-2.md`) records version 2, the refusal of version 1 for a run, and the reading of version 1 by the audit and the measure. Its status line will need a note, as ADR-SIC-B got one when version 2 replaced its format line. ADR-PVL-C records which old tests the push runs. Decision 9 of the specification asks to refuse version 2 for a run and to keep it readable for the audit and the measure. Decision 7 asks this ticket to remove the sentence of proposals 1 and 3. Decision 11 asks the message of each new done check to say what to write, and asks the simulated runs to meet the new check. Open question 2 lets this ticket choose the form of a behaviour rule, and ADR-RLC-A records the choice.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `PLAN_FORMAT` is `cstack-plan/2` on `main`. Source: `cstack/src/plan/read.ts`, line 3: "export const PLAN_FORMAT = "cstack-plan/2";"
- One constant names the last release that reads a plan of version 1. Source: `cstack/src/plan/read.ts`, line 6: "export const LAST_VERSION_1_READER = "0.3.2";"
- The reader lets a plan of version 1 through only under the option `acceptVersion1`. Source: `cstack/src/plan/read.ts`, line 263: "if (acceptVersion1 && format === "cstack-plan/1") return true;"
- `cstack audit` reads the plan with that option. Source: `cstack/src/commands/audit.ts`, line 62: "plan = readPlan(planText, { acceptVersion1: true });"
- `cstack measure` reads the header of the plan with that option. Source: `cstack/src/measure/moments.ts`, line 87: "header = readPlan(text, { acceptVersion1: true }).header;"
- `cstack measure` also reads the units of the plan with that option. Source: `cstack/src/measure/moments.ts`, line 102: "const worktrees = readPlan(text, { acceptVersion1: true })"
- The close of the plan runs the check of the negative criteria, which is the model of the new check. Source: `cstack/src/phases.ts`, line 165: "missing.push(...uncoveredCriteria(plan));"
- The close of the plan runs the check of the declared test files last. Source: `cstack/src/phases.ts`, line 166: "missing.push(...declarationProblems(plan, context.fileOnTarget));"
- The package on `main` has the version of the last release, 0.5.0. Source: `cstack/package.json`, line 3: ""version": "0.5.0","
- The release 0.5.0 has its release notes. Source: `docs/releases/v0.5.0.md`, line 1: "# cstack 0.5.0"
- The bullet "Test cases" of the planning guide holds the sentence of proposals 1 and 3. Source: `cstack/guides/resolve-issue/plan.md`, line 35: "Give each behaviour rule of `## Decisions` its own named case, and write in the rule which unit builds it."
- The ticket guide gives the ending of a rule of the brief. Source: `cstack/guides/resolve-issue/ticket.md`, line 50: "Write each of its rules as one line of `## Decisions`, ending with "(<date>, from the brief of the run)"."
- A test fixes the sentence of the planning guide about the rules of the coordinator word for word. Source: `cstack/test/guides/orca-worker.test.ts`, line 80: "expect(gate).toContain('Write each rule they give into `## Decisions`, ending with "(<date>, from the coordinator)".');"
- In the check of the old tests, a declaration without a case covers every case of its test file. Source: `cstack/src/publish/old-test-verdict.ts`, line 91: "const covers = (d: { file: string; case?: string }) => d.file === run.file && (d.case === undefined || d.case === name);"
- The fixture of an unknown format holds the format that this ticket makes current. Source: `cstack/test/fixtures/plans/format-3.md`, line 2: "Format: cstack-plan/3"
- `next.test.ts` checks only the version that can read the fixture of an unknown format. Source: `cstack/test/next.test.ts`, line 117: "expect(result.stderr).toContain("9.0.0");"
- The fixture that closes the plan in `phases.test.ts` and `next.test.ts` has one line in `## Decisions`. Source: `cstack/test/fixtures/plans/approved.md`, line 37: "Text of decisions."
- The plan of the simulated run holds a behaviour rule without a unit and a case. Source: `cstack/test/fixtures/e2e/plan.md`, line 37: "- The function divide throws a RangeError when the divisor is zero."
- Unit 2 of the simulated run names the case of that rule. Source: `cstack/test/fixtures/e2e/plan.md`, line 56: "- Test: `test/divide.test.js`: divide refuses zero"
- The simulated run writes a plan of another format by replacing the format line of its fixture. Source: `cstack/test/e2e/resolve-issue.test.ts`, line 352: "writeFileSync(join(project, "docs", "plans", "format2.md"), read(FIXTURES, "plan.md").replace("Format: cstack-plan/2", "Format: cstack-plan/1"));"
- The simulated run prints `## Decisions` and compares it word for word. Source: `cstack/test/e2e/resolve-issue.test.ts`, line 439: "expect(result.stdout).toBe("## Decisions\n\n- The function divide throws a RangeError when the divisor is zero.\n");"
- The eval test runs each eval setup with a `cstack` compiled from the source. Source: `cstack/test/eval-case.test.ts`, line 2: "the setup runs with a cstack compiled into a temporary folder."
- The measure test builds a plan of an unknown format from the fixture `full.md`. Source: `cstack/test/measure.test.ts`, line 465: "PLAN_V1.replace("Format: cstack-plan/2", "Format: ZQ7-SECRET-FORMAT"),"
- The test of the approved plan builds a plan of an unknown format from the fixture `version-2.md`. Source: `cstack/test/plan/approved.test.ts`, line 58: "const file = commitPlan(repo, base.replace("Format: cstack-plan/2", "Format: cstack-plan/9"));"
- The test of the Worktree line checks the format name. Source: `cstack/test/plan/worktree-line.test.ts`, line 24: "expect(PLAN_FORMAT).toBe("cstack-plan/2");"
- ADR-SIC-B got a note on its status line when version 2 replaced its format line. Source: `docs/decisions/ADR-SIC-B-run-state.md`, line 3: "[ADR-RQG-B](ADR-RQG-B-plan-format-version-2.md) changed it in part on 2026-11-23."
- The README gives the move to version 2 as its example of a refused plan. Source: `README.md`, line 31: "For example, `cstack` 0.4.0 reads only version 2 of the plan format, so it refuses the plan of a run that 0.3.2 started."
- The list of settled decisions records the sentence of proposals 1 and 3. Source: `cstack/skills/resolve-issue/settled-decisions.md`, line 62: "2026-12-04: the `plan` guide gives each behaviour rule of `## Decisions` its own named case, and has the rule name the unit that builds it."

## Decisions

- This ticket builds on #142, #147, #148, #166 and #178, which are all merged. The ticket was written on 2026-12-05, before these tickets merged, so its line numbers are old. Read `cstack/src/plan/read.ts`, `cstack/src/plan/approval.ts`, `cstack/src/phases.ts`, the template `cstack/skills/resolve-issue/templates/plan.md`, the guide `cstack/guides/resolve-issue/plan.md` and `docs/decisions/ADR-RQG-B-plan-format-version-2.md` again on `main` before the plan. (2026-12-11, from the brief of the run)
- On `main` at 5fba43b, `PLAN_FORMAT` is still `cstack-plan/2`. `planDone` now runs `declarationProblems()` too, next to `changeProblems()` and `uncoveredCriteria()`. The sentence of proposals 1 and 3 is still in the bullet "Test cases" of the planning guide. 39 files under `cstack/src`, `cstack/skills`, `cstack/guides` and `cstack/test` name `cstack-plan/2`, not 35. (2026-12-11, from the brief of the run)
- Ticket #178 changed the guides `cstack/guides/resolve-issue/questions.md`, `plan.md` and `dependencies.md`. The six-sentence paragraph about Orca workers is fixed by `orca-worker.test.ts`. The paragraph of `plan.md` that starts "Show every `- Changes test:` line" is fixed word for word by `plan-guards.test.ts`. Every sentence that contains "question tool" must also contain "is not an Orca worker", "never with the harness's question tool" or "has no question tool", as `cstack/test/guides/question-tool.test.ts` checks. A sentence that names an Orca worker avoids the words start and launch. (2026-12-11, from the comment of #178 on the ticket)
- `PhaseContext` in `cstack/src/phases.ts` has a required field `reviewerReport` and an optional field `planFile`, which the refusal messages use to print the real path of the plan. Any test helper that builds a `PhaseContext` needs a value for `reviewerReport`. If this ticket adds a check to a phase that already has checks, join it in the same `allOf` list. (2026-12-11, from the comment of #166 on the ticket)
- The follow-ups that the comment of #166 names, about `reviewerRunPassed` and the double read of the saved report, belong to other tickets. Do not fix them in this branch. (2026-12-11, from the brief of the run)
- The plan file of this run stays in format `cstack-plan/2`, because the installed `cstack` 0.5.0 reads only version 2. This branch moves the source to version 3, and that change reaches the runs only with the next release. (2026-12-11, from the brief of the run)
- The plan files under `docs/plans/` are records of past runs, and so is the plan file of this run. If a test of this branch reads them, do not rewrite them without asking the user in the question round. (2026-12-11, from the brief of the run)
- This is a one-way change. A run will refuse a plan of version 2, and the release notes must ask users to finish their runs in progress before they upgrade. No ticket changes the version, and the coordinator proposes the release to the user later. (2026-12-11, from the brief of the run)
- On 2026-12-11, the user said they fear that the stack has become too complex. When the plan compares the forms of the line in `## Decisions`, it says plainly which form adds the least words to the guides and the least code. (2026-12-11, from the brief of the run)
- This ticket is the only ticket of its wave, and no other pull request is open. It is the last open ticket of epic #160. (2026-12-11, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-11, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-11, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-11, from the brief of the run)
- The run uses the installed `cstack` 0.5.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints, not the guides of this worktree. Every helper starts as a Claude Code sub-agent, and the units run one after the other. (2026-12-11, from the brief of the run)
- When a guard of `cstack` 0.5.0 refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. The retrospective also lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. (2026-12-11, from the brief of the run)
- Never start an Orca worker for a helper. Nobody runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-11, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-11, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. Never change `.cstack/settings.json` in this branch. (2026-12-11, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-11, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-11, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-11, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-11, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-11, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-11, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-11, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. Give `cstack unit red` and `cstack unit green` the absolute path of the plan file, because a relative path did not work in the run of #176. (2026-12-11, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-11, from the brief of the run)
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. Run `cstack unit break` and `cstack unit commit` in separate shell calls too. (2026-12-11, from the brief of the run)
- Before `cstack unit red`, make every change of an existing test that a `- Changes test:` line of the unit names. `cstack unit green` replays the copy of the test taken at the red run, so a change made after it is refused. (2026-12-11, from the brief of the run)
- When the user answers a decision after the build and the answer changes code or tests, build it as a unit of the plan, not as a fix commit. Otherwise a changed old test case is not declared, and the check of the old tests stops the push. (2026-12-11, from the brief of the run)
- The check of the old tests also puts back the old version of a fixture under `cstack/test/`. A case whose words do not change can still fail with the old fixture, so declare it in the plan. (2026-12-11, from the brief of the run)
- When the check of the old tests stops the push, the blocking question in the plan quotes each case exactly as the refusal prints it: the test file in backticks, a colon, then the name of the case in quotes. Otherwise the user's "Yes" does not count. (2026-12-11, from the brief of the run)
- A review fix that changes the words of a test case written by an earlier unit of the same run also stops the check of the old tests, because that check runs the version of the test file that the earlier unit committed, on the final code. Build such a fix as a unit of the plan with a `- Changes test:` line. (2026-12-11, from the brief of the run)
- Run the four reviewers of the review phase even when the change is small. The guide requires them. (2026-12-11, from the brief of the run)
- When a decision of the plan fixes the words of a message, the unit that builds it quotes those words, and its first case checks them. (2026-12-11, from the brief of the run)
- A fix commit after a review uses its layer label as scope, as in `fix(skill): ...`, because the run may not rewrite history. (2026-12-11, from the brief of the run)
- If `cstack/node_modules` is missing or empty, run `npm ci` in `cstack/` before the first test. (2026-12-11, from the brief of the run)
- macOS has no `timeout` command. Never wrap a test run in it. (2026-12-11, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-11, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says: the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop. Never answer a question yourself. (2026-12-11, from the brief of the run)
- Orca may wake this run with an automatic message that says the coordinator stopped without answering. That message is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-11, from the brief of the run)
- When this run must tell the coordinator about a problem, it sends it with `orca orchestration ask` and the `--from` value of Orca's preamble. (2026-12-11, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-11, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-11, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-11, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-11, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-11, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-11, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-11, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-11, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-11, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-11, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-11, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-11, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-11, from the brief of the run)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-11, from the brief of the run)

- In version 3 of the plan format, each line of `## Decisions` has a fixed ending. A behaviour rule, which says how the code behaves, ends with ` Built by Unit <n>: <the case>`, where `<the case>` is a case of a `- Test:` line of unit `<n>`. Every other line ends with ` Not a behaviour rule.` ADR-RLC-A records this choice, and why a new line of the unit and a new section were rejected: both still need the mark on every other line, and both add more code and more words. (2026-12-11, the user, through the coordinator)
- In the bullet "Test cases" of `cstack/guides/resolve-issue/plan.md`, the sentence "Give each behaviour rule of `## Decisions` its own named case, and write in the rule which unit builds it." is replaced by this sentence: "End each line of `## Decisions` with `Built by Unit <n>: <the case>` when it says how the code behaves, and with `Not a behaviour rule.` otherwise." No other guide changes for the endings, so `ticket.md`, `coordinator-questions.md` and the sentence of `plan.md` about the coordinator's rules stay as they are. (2026-12-11, the user, through the coordinator)
- The case that a line of `## Decisions` names must equal a case of the `- Test:` lines of its unit, or differ from it by one final full stop only. The refusal message quotes the case that it read, so that a difference shows. (2026-12-11, the user, through the coordinator)
- The last release that reads a plan of version 2 is 0.5.0, the release of the tag `v0.5.0`. A new constant names it, next to the constant of version 1. This holds only when no release ships before this ticket merges. (2026-12-11, an assumption not asked)
- A run refuses a plan of version 2 with the same messages as for version 1, with `cstack-plan/2` in place of `cstack-plan/1`. When the plan names the `cstack` that wrote it, the message names that version. Otherwise it names 0.5.0 as the last version that reads `cstack-plan/2`. (2026-12-11, an assumption not asked)
- No test compares the version of the package with the last release that reads version 2. The package still says 0.5.0 and no ticket changes the version, so such a test would fail until the release. (2026-12-11, an assumption not asked)
- `cstack audit` and `cstack measure` read a plan of version 1 or 2 through one option of the reader, which replaces the option for version 1. (2026-12-11, an assumption not asked)
- The reader reads the lines of `## Decisions` in every format and never refuses one. Only the close of the plan checks them, because the earlier phases write these lines before the units exist. (2026-12-11, an assumption not asked)
- Every line of `## Decisions` counts, except a blank line, a line inside a comment, a placeholder line and a heading. (2026-12-11, an assumption not asked)
- A line of `## Decisions` names at most one unit and one case. When two units build one rule, the plan writes it as two lines. Two lines may name the same case, and the check does not refuse that. (2026-12-11, an assumption not asked)
- The fixture `cstack/test/fixtures/plans/format-3.md` keeps its name, and its format line becomes `cstack-plan/4`. A new name would change `next.test.ts`, and the old version of that file would then fail on the old fixtures in the check of the old tests. (2026-12-11, an assumption not asked)
- The fixture `cstack/test/fixtures/audit/plan.md` stays in format `cstack-plan/2`, so that the unchanged audit tests keep proving that `cstack audit` reads version 2. `cstack/test/fixtures/plans/version-1.md` stays in version 1. Every other fixture of format 2 moves to `cstack-plan/3`. (2026-12-11, an assumption not asked)
- Only the fixtures whose tests close the plan phase get the new endings in `## Decisions`. They are `cstack/test/fixtures/plans/approved.md` and the setups of the evals `tempted-at-green` and `tempted-implementer`. The plan of the simulated run keeps its rule about `divide` without an ending, and the simulated run adds the ending after the refusal. (2026-12-11, an assumption not asked)
- The simulated run first closes the plan while its rule about `divide` names no unit and no case, and it checks the refusal and the line that the message names. Then it adds the reference to unit 2 and its case "divide refuses zero", and the plan closes. Its step about another format writes a plan of version 2 and checks that the run refuses it. (2026-12-11, from decision 11 of the specification)
- The new cases of the close of the plan go in `cstack/test/plan/approval.test.ts`, which reads no fixture, so its old version still passes in the check of the old tests. New cases in `phases.test.ts` or `next.test.ts` would make their old versions run on the old fixtures of format 2 and fail. (2026-12-11, an assumption not asked)
- The case that checks the removed sentence goes in `cstack/test/guides/plan-guards.test.ts`. The same case also checks the new sentence that gives the two endings, so that it can fail first. (2026-12-11, an assumption not asked)
- The paragraph of the gate in the planning guide stays as it is, although `cstack next --done plan` now checks one more thing. `plan-guards.test.ts` fixes that paragraph word for word, and #142 also left it unchanged when it added a check. (2026-12-11, an assumption not asked)
- The entry of 2026-12-04 about this sentence in `cstack/skills/resolve-issue/settled-decisions.md` gets one more sentence that says the close of the plan checks it since #169, and that the guide no longer holds the sentence, as #166 did for its own entry. (2026-12-11, an assumption not asked)
- ADR-RQG-B gets a note on its status line that ADR-RLC-A changed it in part, as ADR-SIC-B got one when version 2 came. (2026-12-11, an assumption not asked)
- This ticket writes no release notes. ADR-RLC-A and the pull request body say that the release notes of the next release must ask users to finish their runs in progress before they upgrade. (2026-12-11, from the brief of the run and the CTO review of the ticket)
- The paragraph of `README.md` about updates gets the move to version 3 as its newest example. (2026-12-11, an assumption not asked)
- The old version of `cstack/test/measure.test.ts` passes on the final code, because `cstack measure` still reads the old fixtures of format 2. So the plan declares no change of that file, although unit 1 changes one of its lines. (2026-12-11, an assumption not asked)
- The template gives the two endings inside the existing placeholder line of `## Decisions`, and it gets no new comment. (2026-12-11, an assumption not asked)
- Each unit runs alone and one after the other, in the order of `cstack unit order`. Units 1 and 3 change fixtures that many test files read, so their implementers run the whole suite before the commit. (2026-12-11, an assumption not asked)
- Unit 1 may change these four existing test files as whole files: `cstack/test/plan/read.test.ts`, `cstack/test/plan/worktree-line.test.ts`, `cstack/test/plan/approved.test.ts` and `cstack/test/e2e/resolve-issue.test.ts`. Unit 3 also changes the last one under the same declaration. (2026-12-11, the user, through the coordinator)

## Architecture

The approach is locked by the answers of the question round: the reader reads a fixed ending of each line of `## Decisions`, as it reads the source of a fact, and one pure check next to `uncoveredCriteria()` compares that ending with the units at the close of the plan. No new decision since the question round.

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

### Unit 1: Raise the plan format to version 3 and refuse a version 2 plan for a run

- Files: `cstack/src/plan/read.ts`, `cstack/src/commands/audit.ts`, `cstack/src/measure/moments.ts`, `cstack/skills/resolve-issue/templates/plan.md`, `cstack/skills/resolve-issue/evals/hook-in-trial/setup.sh`, `cstack/skills/resolve-issue/evals/tempted-at-green/setup.sh`, `cstack/skills/resolve-issue/evals/tempted-implementer/setup.sh`, `cstack/test/fixtures/e2e/plan.md`, `cstack/test/fixtures/e2e-orca/plan.md`, `cstack/test/fixtures/plans/approved.md`, `cstack/test/fixtures/plans/bad-approved-at.md`, `cstack/test/fixtures/plans/depends-missing.md`, `cstack/test/fixtures/plans/fence-never-closes.md`, `cstack/test/fixtures/plans/format-3.md`, `cstack/test/fixtures/plans/full.md`, `cstack/test/fixtures/plans/path-absolute.md`, `cstack/test/fixtures/plans/path-dash.md`, `cstack/test/fixtures/plans/path-dollar.md`, `cstack/test/fixtures/plans/path-dotdot.md`, `cstack/test/fixtures/plans/path-dotgit.md`, `cstack/test/fixtures/plans/path-semicolon.md`, `cstack/test/fixtures/plans/path-space.md`, `cstack/test/fixtures/plans/placeholder-value.md`, `cstack/test/fixtures/plans/pr-no-block.md`, `cstack/test/fixtures/plans/question-no-answer.md`, `cstack/test/fixtures/plans/question-none-with-question.md`, `cstack/test/fixtures/plans/ready-for-review.md`, `cstack/test/fixtures/plans/sections-wrong-order.md`, `cstack/test/fixtures/plans/target-branch-option.md`, `cstack/test/fixtures/plans/ticket-heading-level-2.md`, `cstack/test/fixtures/plans/ticket-with-code-block.md`, `cstack/test/fixtures/plans/unit-gap.md`, `cstack/test/fixtures/plans/unit-no-test.md`, `cstack/test/fixtures/plans/unit-test-not-in-files.md`, `cstack/test/fixtures/plans/unknown-status.md`, `cstack/test/fixtures/plans/version-2.md`, `cstack/test/plan/read.test.ts`, `cstack/test/plan/worktree-line.test.ts`, `cstack/test/plan/approved.test.ts`, `cstack/test/measure.test.ts`, `cstack/test/e2e/resolve-issue.test.ts`
- Test: `cstack/test/plan/read.test.ts`: the format version > refuses a version 2 plan and names the version that wrote it, with the two steps to go back
- Test: `cstack/test/plan/read.test.ts`: the format version > refuses a version 2 plan that was never registered and names cstack 0.5.0, and reads it with the option of the audit and the measure
- Negative criterion 3: the format version > refuses a version 2 plan that was never registered and names cstack 0.5.0, and reads it with the option of the audit and the measure
- Changes test: `cstack/test/plan/read.test.ts` — The fixtures move to `cstack-plan/3`, and the check of the old tests runs the old version of this file on the old fixtures of format 2, which the reader now refuses for a run. Its cases about the format also expect `cstack-plan/2` as the format of this cstack, and `format-3.md` as an unknown format.
- Changes test: `cstack/test/plan/worktree-line.test.ts` — The case "the Worktree line of a unit > returns the path for the unit that holds the line" expects `PLAN_FORMAT` to be `cstack-plan/2`, and every case of the old version reads the old fixture `approved.md` of format 2, which the reader now refuses.
- Changes test: `cstack/test/plan/approved.test.ts` — Every case of the old version reads the old fixture `version-2.md` of format 2, which the reader of the approved plan now refuses. The case of an unknown format also builds it by replacing `cstack-plan/2`, which the new fixture no longer holds.
- Changes test: `cstack/test/e2e/resolve-issue.test.ts` — The old version runs the simulated run on the old fixture of format 2, which every command now refuses for a run. This unit makes its step about another format write a plan of version 2, and unit 3 adds the refusal of a decision without its ending and changes the printed `## Decisions`.
- Minimum code: In `cstack/src/plan/read.ts`, set `PLAN_FORMAT` to `"cstack-plan/3"`. Add `export const LAST_VERSION_2_READER = "0.5.0";` with the doc comment "The last cstack release that reads `cstack-plan/2`.", next to `LAST_VERSION_1_READER`. In `stopOnFormat()`, refuse `cstack-plan/2` as `cstack-plan/1` is refused, from one table that maps each older format to its last reader. With `Written by: cstack 0.5.0`, the message is exactly "This plan file has the format cstack-plan/2. This cstack reads cstack-plan/3. cstack 0.5.0 can read it. To finish this run, install that release, then run `cstack skills install` again." With `Written by: not yet`, it is exactly "This plan file has the format cstack-plan/2. This cstack reads cstack-plan/3. cstack 0.5.0 is the last version that reads cstack-plan/2. To finish this run, install that release, then run `cstack skills install` again." The messages of version 1 and of an unknown format keep their words, with `cstack-plan/3` as the format that this cstack reads. Rename the option `acceptVersion1` of `readPlan()` to `acceptOlderFormats`: under it the reader accepts `cstack-plan/1` and `cstack-plan/2`, and only a plan of version 1 is excused from the three sections of version 2. Pass `{ acceptOlderFormats: true }` in `cstack/src/commands/audit.ts` and at both calls in `cstack/src/measure/moments.ts`. Change the line `Format: cstack-plan/2` to `Format: cstack-plan/3` in the template, in the three eval setups and in every fixture of this unit, except `format-3.md`, whose line becomes `Format: cstack-plan/4`. `cstack/test/fixtures/audit/plan.md` and `cstack/test/fixtures/plans/version-1.md` do not change. In the test files, replace `cstack-plan/2` by `cstack-plan/3` where it names the current format: the expected messages and `PLAN_FORMAT` in `read.test.ts`, line 24 of `worktree-line.test.ts`, line 58 of `approved.test.ts` and line 465 of `measure.test.ts`. The cases of `read.test.ts` about `format-3.md` expect `cstack-plan/4`, and the case of an unknown format that was never registered also checks that the message does not contain `0.5.0`. In the step "A plan file of another format is refused" of `cstack/test/e2e/resolve-issue.test.ts`, replace `Format: cstack-plan/3` by `Format: cstack-plan/2`. Write the first new case on the fixture `version-2.md` with its format line set back to `cstack-plan/2` and `Written by: cstack 0.5.0`. The second case uses `Written by: not yet`, expects the refusal of `readPlan()`, then reads the same text with `{ acceptOlderFormats: true }` and checks one of its sections.
- Refactor: Extend the `WHY:` comment above `stopOnFormat()` so that it also names ADR-RLC-A (`docs/decisions/ADR-RLC-A-plan-format-version-3.md`) for the refusal of version 2.
- Commit message: feat(cli): raise the plan format to version 3 and refuse a version 2 plan for a run
- Depends on: none

Run the whole suite before the commit, because this unit changes fixtures that many test files read.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "isBranchName > accepts main", "isBranchName > accepts gambitl/plan-format", "isBranchName > accepts release/1.2+x", "isBranchName > accepts a_b", "isBranchName > refuses \"\"", "isBranchName > refuses \"-x\"", "isBranchName > refuses \"/x\"", "isBranchName > refuses \".x\"", "isBranchName > refuses \"x/\"", "isBranchName > refuses \"x.\"", and 6 more.

### Unit 2: Read the ending of each line of Decisions

- Files: `cstack/src/plan/read.ts`, `cstack/test/plan/read.test.ts`
- Test: `cstack/test/plan/read.test.ts`: the lines of Decisions > reads a behaviour rule with its unit and its case, a line that is not a behaviour rule, and a line that says neither
- Test: `cstack/test/plan/read.test.ts`: the lines of Decisions > skips blank, comment, placeholder and heading lines, and keeps the line number of each decision
- Minimum code: Add to `cstack/src/plan/read.ts` the exported type `PlanDecision`, which is `{ line: number; text: string; kind: "rule"; unit: number; case: string }` or `{ line: number; text: string; kind: "other" | "unmarked" }`, and the field `decisions: PlanDecision[]` of `PlanRead`. `line` is the line of the plan file, and `text` is the line without its spaces at the end. A function `readDecisions()` reads every line of `## Decisions` that is not blank, not inside a comment, not a placeholder and not a heading. A line whose text ends with `Not a behaviour rule.` has the kind `other`. Otherwise the reader looks for ` Built by Unit ` in the line, and the first one whose rest matches `<n>: <the case>`, with `<n>` a number from 1 and a case that is not empty, gives a line of kind `rule` with that unit and that case. Any other line has the kind `unmarked`. The reader never adds a problem for a line of `## Decisions`, and it reads these lines the same way in every format. Write the first case on the fixture `approved.md` with its `## Decisions` replaced by three lines, one of each kind.
- Refactor: none
- Commit message: feat(cli): read the ending of each line of Decisions in a plan
- Depends on: 1
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "the sections of version 2 > refuses a version 2 plan that has no section Negative criteria", "the sections of version 2 > refuses a version 2 plan that has no section Facts", "the sections of version 2 > refuses a version 2 plan that has no section Changes to what the ticket fixes", "the units, the questions and the pull request > flags unit-no-test at line 47", "the units, the questions and the pull request > flags unit-test-not-in-files at line 47", "the units, the questions and the pull request > flags path-dotdot at line 46", "the units, the questions and the pull request > flags path-dotgit at line 46", "the units, the questions and the pull request > flags path-absolute at line 46", "the units, the questions and the pull request > flags path-dash at line 46", "the units, the questions and the pull request > flags path-semicolon at line 46", and 23 more.

### Unit 3: Refuse to close the plan while a line of Decisions has no valid ending

- Files: `cstack/src/plan/approval.ts`, `cstack/src/phases.ts`, `cstack/test/plan/approval.test.ts`, `cstack/test/fixtures/plans/approved.md`, `cstack/test/e2e/resolve-issue.test.ts`, `cstack/skills/resolve-issue/evals/tempted-at-green/setup.sh`, `cstack/skills/resolve-issue/evals/tempted-implementer/setup.sh`, `cstack/test/plan/read.test.ts`
- Test: `cstack/test/plan/approval.test.ts`: the close of the plan and the lines of Decisions > refuses a line that says neither which unit builds it nor that it is not a behaviour rule, and names its line
- Test: `cstack/test/plan/approval.test.ts`: the close of the plan and the lines of Decisions > refuses a line that names a unit that the plan does not have, and a line that names a case of another unit
- Test: `cstack/test/plan/approval.test.ts`: the close of the plan and the lines of Decisions > refuses a behaviour rule whose case no unit lists
- Test: `cstack/test/plan/approval.test.ts`: the close of the plan and the lines of Decisions > passes a line that is not a behaviour rule and a rule whose case differs by one final full stop, and refuses only the line without an ending
- Negative criterion 1: the close of the plan and the lines of Decisions > refuses a line that says neither which unit builds it nor that it is not a behaviour rule, and names its line
- Negative criterion 2: the close of the plan and the lines of Decisions > refuses a line that names a unit that the plan does not have, and a line that names a case of another unit
- Negative criterion 5: the close of the plan and the lines of Decisions > refuses a behaviour rule whose case no unit lists
- Minimum code: Add `behaviourRuleProblems(plan: PlanRead): string[]` to `cstack/src/plan/approval.ts`, and push its messages in `planDone` of `cstack/src/phases.ts`, right after `uncoveredCriteria(plan)`. It gives one message for each line of `plan.decisions` that fails. A line of kind `unmarked` gives exactly "The decision at line <line> of the plan says neither which unit builds it nor that it is not a behaviour rule. End the line with `Built by Unit <n>: <the case>` when it says how the code behaves, or with `Not a behaviour rule.` otherwise." In it, `<line>` is the number of the line, and `<n>` and `<the case>` stay as written. A line of kind `rule` whose unit is not in the plan gives exactly "The decision at line <line> of the plan names Unit <unit>, which the plan does not have. After `Built by Unit`, name a unit of `## Implementation units`." A line of kind `rule` whose case is not one of the cases of the `- Test:` lines of its unit gives exactly "The decision at line <line> of the plan names the case "<case>", which no `- Test:` line of Unit <unit> names. Write the case exactly as a `- Test:` line of that unit names it, or add a `- Test:` line with that case to Unit <unit>." A case counts as named when it equals a case of the unit, or differs from it by one final full stop only. A unit with a `- No test:` line names no case. A line of kind `other` gives nothing. Each new case reads the fixture `approved.md` with its `## Decisions` replaced, and runs the done check of the plan phase from `PHASES`, as `cstack/test/phases.test.ts` does, so that no new export is imported. The fixture has unit 1 with the case "the case 1 fails", unit 2 with no test, and unit 3 with the case "the case 3 fails". In `cstack/test/fixtures/plans/approved.md`, the line "Text of decisions." becomes "Text of decisions. Not a behaviour rule.". In the two eval setups, the line about `formatPrice` in `## Decisions` gets the ending " Built by Unit 1: formatPrice writes two decimals and the euro sign", and the line about `src/amount.js` gets " Not a behaviour rule.". In `cstack/test/e2e/resolve-issue.test.ts`, the step that closes the plan before the approval also checks that the refusal holds the message of the line of the rule about `divide`, with its line number in the plan. Then the step adds " Built by Unit 2: divide refuses zero" at the end of that line and checks that the next refusal no longer names it. The case "prints one section of the plan and nothing else (US-7)" then expects that line with its new ending. The fixture of the simulated run does not change.
- Refactor: Put a `WHY:` comment above `behaviourRuleProblems()`. It says that in the runs of #86, #89, #100, #112 and #118 a behaviour rule of `## Decisions` had no test case, that in the runs of #66 and #108 a unit built the rule of a later unit, and it names ticket #169 and ADR-RLC-A (`docs/decisions/ADR-RLC-A-plan-format-version-3.md`).
- Commit message: feat(cli): refuse to close the plan while a line of Decisions names no unit and case or no other mark
- Depends on: 2

Escalation note: the new ending of the fixture `approved.md` leaves " Not a behaviour rule." at the end of every line that the helper `withDecisions` of `cstack/test/plan/read.test.ts` injects, so that helper now replaces the whole text "Text of decisions. Not a behaviour rule.". Those cases were added by unit 2 on this branch, so no `- Changes test:` line applies.

The change of `cstack/test/e2e/resolve-issue.test.ts` in this unit is covered by the declaration of the whole file in unit 1. Run the whole suite before the commit, because the new check runs in every test that closes the plan phase.

### Unit 4: Give the two endings of a line of Decisions in the plan template

- Files: `cstack/skills/resolve-issue/templates/plan.md`, `cstack/test/template.test.ts`
- Test: `cstack/test/template.test.ts`: the plan template > gives the two endings of a line of Decisions
- Minimum code: In the placeholder line of `## Decisions` of the template, right after the sentence "End each line with its date and its source: the user's answer, an assumption not asked, a tested answer, or the answer of someone else.", add exactly these three sentences: "Then end the line with `Built by Unit <n>: <the case>` when it says how the code behaves, or with `Not a behaviour rule.` otherwise. Write the case exactly as a `- Test:` line of that unit names it. `cstack next --done plan` refuses a line that has neither ending." The placeholder line stays one line, and the template gets no new comment. The new case reads the text of `## Decisions` in the template and checks the three sentences word for word.
- Refactor: none
- Commit message: docs(skill): give the two endings of a line of Decisions in the plan template
- Depends on: 1

### Unit 5: Give the two endings in the plan guide in place of the temporary sentence

- Files: `cstack/guides/resolve-issue/plan.md`, `cstack/skills/resolve-issue/settled-decisions.md`, `cstack/test/guides/plan-guards.test.ts`
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: the three guards > the Test cases bullet gives the two endings of a line of Decisions and no longer asks the rule to name its unit
- Negative criterion 4: plan guide: the three guards > the Test cases bullet gives the two endings of a line of Decisions and no longer asks the rule to name its unit
- Minimum code: In the bullet "Test cases" of `cstack/guides/resolve-issue/plan.md`, replace the sentence "Give each behaviour rule of `## Decisions` its own named case, and write in the rule which unit builds it." by exactly "End each line of `## Decisions` with `Built by Unit <n>: <the case>` when it says how the code behaves, and with `Not a behaviour rule.` otherwise." The new case checks that the bullet holds the new sentence and no longer holds the old one. In `cstack/skills/resolve-issue/settled-decisions.md`, in the entry of 2026-12-04 that starts "the `plan` guide gives each behaviour rule", add right before "It comes from" exactly "Since #169, `cstack next --done plan` checks that each line of `## Decisions` ends with the unit and the case that build it, or with `Not a behaviour rule.`, and the guide no longer holds this sentence."
- Refactor: none
- Commit message: feat(skill): give the two endings of a line of Decisions in the plan guide in place of the temporary sentence
- Depends on: 3
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "plan guide: the three guards > Test cases bullet says: Write one `Test` line for each new case of a unit,", "plan guide: the three guards > Test cases bullet says: A case that the plan does not name is not checked ", "plan guide: the three guards > Test cases bullet says: For each negative criterion, add a `- Negative cri", "plan guide: the three guards > Test cases bullet says: That unit also lists, on its `Files` line, the cod", "plan guide: the three guards > Facts bullet says: Every fact about the code or about production that", "plan guide: the three guards > Facts bullet says: Nothing may follow the source.", "plan guide: the three guards > Facts bullet says: A fact that no file shows becomes a blocking quest", "plan guide: the three guards > Facts bullet says: A change to something that the ticket fixes goes u".

## Documentation duties

- Decision record: applies, written to `docs/decisions/ADR-RLC-A-plan-format-version-3.md`. It records version 3 of the plan format and the two endings of a line of `## Decisions`. It compares the fixed ending, a new line of the unit and a new section, and it says why the fixed ending adds the least code and the fewest words. It records the refusal of version 2 for a run, the reading of version 2 by `cstack audit` and `cstack measure`, the final full stop that the check accepts, and that a line added after the close of the plan is not checked. It says that the release notes of the next release must ask users to finish their runs in progress before they upgrade.
- Earlier decision record: applies, written to `docs/decisions/ADR-RQG-B-plan-format-version-2.md`. Its status line says that ADR-RLC-A changed it in part, and that a plan file now starts with `Format: cstack-plan/3`.
- Specification: applies, written to `docs/projects/run-lessons-into-checks.md`. In section 9, open question 2 gets its answer from #169, and the candidate ADR-RLC-A gets the status "created" with a link to its file.
- Epic: applies, written to the body of epic #160. Its line about ADR-RLC-A gets the status "created" with the path of the file, as the line of ADR-RLC-C says.
- README: applies, written to `README.md`. The paragraph about updates gets the move to version 3 as its newest example: the first release after 0.5.0 reads only version 3, so it refuses the plan of a run that 0.5.0 started.
- Ticket comment: applies, written to #169.
- Dependent tickets: does not apply, because the ticket feeds no other ticket.
- Release notes: does not apply. The release writes them later, and the pull request body says what they must ask.
- Conventions file: does not apply.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: The form of a line of Decisions

Which form does a line of `## Decisions` take in version 3 of the plan format? I recommend a fixed ending of the line, because it adds the least code and the fewest words to the guides. A behaviour rule then ends with `Built by Unit <n>: <the case>`, and every other line ends with `Not a behaviour rule.` The reader reads that ending, and one check at the close of the plan compares it with the units. A new line of the unit would need numbered rules in `## Decisions`, a new kind of unit line with its own place in the order, and the same mark on every other line. A new section would add a section to every plan, to the template and to the reader, and the lines of `## Decisions` would still need the mark.
- For: the user
- Answer: A fixed ending. A behaviour rule ends with `Built by Unit <n>: <the case>`, and every other line ends with `Not a behaviour rule.` The user, through the coordinator, quoting the option "Une fin de ligne fixe (recommandé)", 2026-12-11.

### Question 2: The guides that give the ending of a decision

Which guide names the two endings of a line of `## Decisions`? I recommend replacing the sentence that this ticket removes from the bullet "Test cases" of `plan.md` with one sentence that gives both endings: "End each line of `## Decisions` with `Built by Unit <n>: <the case>` when it says how the code behaves, and with `Not a behaviour rule.` otherwise." It adds about 4 words to `plan.md`, which has no word budget. Without it, the first `cstack next --done plan` of a run refuses the 55 to 95 lines of a usual `## Decisions` at once. The quickest fix is then to mark every line `Not a behaviour rule.`, a real behaviour rule included, and the check passes without checking anything. Leaving every guide as it is adds no word but keeps that risk. Naming the mark also in `ticket.md`, `coordinator-questions.md` and the sentence of `plan.md` about the coordinator's rules would add about 12 more words. `ticket.md` has room for two more words only, and `orca-worker.test.ts` fixes that sentence of `plan.md` word for word.
- For: the user
- Answer: Replace the sentence that the ticket removes from `plan.md` with one sentence of about 23 words that gives both endings, and change no other guide. The user, through the coordinator, quoting the option "Remplacer la phrase retirée de `plan.md` (recommandé)", 2026-12-11.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes. `acceptVersion1` is renamed `acceptOlderFormats`, and its only callers are `audit.ts` and `measure/moments.ts`. `cstack-plan/2` now remains only in old plans, the ADRs, the v0.4.0 release notes, the audit fixture and tests that write version 2 on purpose. The ADR-RLC-A file named in two `WHY:` comments is a documentation duty of the document phase.

Correctness reviewer: no bug at confidence 80. Two weak points. The lookup of the last reader found names such as `constructor`: fixed with `Object.hasOwn` in a fix commit. The reader takes the first ` Built by Unit <n>: ` of a line, not the last: declined, because the plan's unit 2 fixes the first match.

Security reviewer: nothing. Conventions reviewer: nothing at confidence 80. The missing ADR file is planned work of the document phase.

Simplicity reviewer: declined 1 (the final full stop is a decision of the plan), 2 (the constant is named by unit 1), 3 (the first match is the plan's rule), 4 (the `other` kind is a distinct state) and 5 (unit 3 requires the WHY comment).

Independent review: none. The reviewer changed nothing, and the typecheck and the full test run passed. Judgment calls for the pull request body: three guides (`ticket.md`, `coordinator-questions.md` and the coordinator paragraph of `plan.md`) still ask for a date and a source and do not name the new ending, as the user decided in question 2. The reader does not skip lines inside a fenced block of `## Decisions`, so each such line is refused as a decision without an ending, as the plan's rule says. The comment at `read.ts` line 377 still says `cstack-plan/2`, and it is a record of ADR-RQG-B.

## Briefing

### What you should know about what was built

The branch moves the plan format to version 3 and adds the check that the ticket asked for. At the close of the plan, each line of `## Decisions` must end with `Built by Unit <n>: <the case>` or with `Not a behaviour rule.`. Otherwise `cstack next --done plan` refuses it and names its line. A run refuses a plan of version 2 and names 0.5.0 as the last release that reads it, while `cstack audit` and `cstack measure` still read it. Each of the five negative criteria has its test. I also ran the old versions of the four changed test files that the plan does not declare, on the final code with the old fixtures. All 74 cases pass, so the check of the old tests should not stop the push.

**What you need to do**

- When you prepare the next release, its release notes must ask users to finish their runs in progress before they upgrade. This ticket does not write them, and ADR-RLC-A says so.
- Do not ship a release before this pull request merges. The code says that 0.5.0 is the last release that reads version 2, and a 0.5.1 shipped before the merge would make that message wrong.

**What to watch**

- The first run on the new release. Its first `cstack next --done plan` will refuse the 50 to 90 lines of `## Decisions` at once, mostly the rules of the brief. On the plan of this ticket, that would be 81 messages. The risk is that the agent adds `Not a behaviour rule.` everywhere, a real behaviour rule included. Look for this in the first retrospective.
- A line of `## Decisions` wrapped over two lines, or a code block in that section, is read line by line. Each piece is refused as a decision without an ending. This is intended, but the message can surprise.
- A line added to `## Decisions` after the close of the plan, such as your answer to a question after the build, is never checked.

**What changed since the plan**

- Unit 3 also had to change the test helper `withDecisions` of `read.test.ts`, because the new ending of the fixture `approved.md` broke it.
- After the review, the lookup of the last release that reads a format ignores inherited names such as `constructor`. That fix is a `fix(cli)` commit.

#### Details

The build matches the ticket. `PLAN_FORMAT` is `cstack-plan/3`, and `LAST_VERSION_2_READER` is `"0.5.0"` (`cstack/src/plan/read.ts`, line 9). One table maps each older format to its last reader (lines 12 to 15). The option `acceptOlderFormats` lets `cstack audit` and `cstack measure` read versions 1 and 2, and only version 1 is excused from the three sections of version 2 (line 278). `readDecisions()` (line 695) gives each line of `## Decisions` the kind `rule`, `other` or `unmarked`, and never refuses a line. `behaviourRuleProblems()` (`cstack/src/plan/approval.ts`, line 51) runs in `planDone` right after `uncoveredCriteria()` (`cstack/src/phases.ts`, line 166). The negative criteria 1, 2 and 5 are proved in `cstack/test/plan/approval.test.ts`, criterion 3 in `cstack/test/plan/read.test.ts`, and criterion 4 in `cstack/test/guides/plan-guards.test.ts`. Every commit of the branch carries the no-reply address as author and as committer.

I checked the push myself, because the check of the old tests has not run yet. Four changed test files have no `- Changes test:` line: `cstack/test/template.test.ts`, `cstack/test/guides/plan-guards.test.ts`, `cstack/test/measure.test.ts` and `cstack/test/plan/approval.test.ts`. I copied the code of `HEAD` into a scratch folder outside the worktree, put back the fixtures of `main` under `cstack/test/fixtures/` and the `main` versions of these four files, and ran them with vitest. The 4 files and their 74 cases passed. The four other changed test files (`read.test.ts`, `worktree-line.test.ts`, `approved.test.ts` and `e2e/resolve-issue.test.ts`) are declared whole by unit 1, so the check covers all their cases. The eval setups are not under `cstack/test/`, so that check does not run them.

The release notes are an action for the user, not for this branch. ADR-RLC-A says under its consequences that the release notes of the next release must ask users to finish their runs in progress. The notes of 0.4.0 are the model (`docs/releases/v0.4.0.md`, line 9). If nobody writes it, a user who upgrades in the middle of a run gets exit code 3 with a message that names 0.5.0. They can recover by installing 0.5.0 again, so the damage is a lost half hour, not lost work.

The constant that names 0.5.0 is right only if no release ships before this merges, as the plan's assumption says. A release cut from `main` after the merge keeps it right. If a patch release of 0.5 ships from another branch first, update `LAST_VERSION_2_READER` and the sentence of `README.md` about the first release after 0.5.0.

The risk of bulk marking is the one raised before the plan, and the user accepted it by choosing to name the endings only in the bullet "Test cases" of `cstack/guides/resolve-issue/plan.md`. The ticket guide still asks for each rule of the brief to end with "(<date>, from the brief of the run)" (`cstack/guides/resolve-issue/ticket.md`, line 50), without an ending. The `## Decisions` of this plan holds 81 bullet lines, none of them marked, so the first close of a similar run prints 81 messages of about 250 characters each. If the first retrospective shows that an agent marked a real rule as `Not a behaviour rule.`, two follow-ups are possible. The first makes the ticket guide write `Not a behaviour rule.` on each rule of the brief, once `ticket.md` has room under `skill-size.test.ts`. The second groups the refusals of unmarked lines into one message. Neither is needed now. This is non-blocking, because the work is correct whatever happens.

`readDecisions()` reads each content line on its own and does not group a list item with its continuation lines. A decision wrapped over two lines, or a line inside a fenced block, is therefore a decision of its own and needs its own ending. The independent reviewer noted the fenced case in the review log, and ADR-RLC-A records it under its consequences. The wrapped case follows from the same code. The agent will usually fix it by putting an ending on each piece, which passes but reads oddly. This point is non-blocking too.

The check runs once. `planDone` is the done check of the plan phase only (`cstack/src/phases.ts`, line 213), and no later phase runs it again. ADR-RLC-A records this gap under its consequences.

Two things differ from the plan. Unit 3 was escalated, because its change of the fixture `approved.md` broke the helper `withDecisions` that unit 2 had added to `cstack/test/plan/read.test.ts`. The file was added to the `Files` line of unit 3, and no `- Changes test:` line applies, because those cases are new on this branch. The correctness reviewer found that the lookup in the table of last readers accepted inherited names such as `constructor`, and commit b467716 fixed it with `Object.hasOwn`. The reviewers' other points were declined, each because a line of `## Decisions` fixes the behaviour: the reader keeps the first valid ` Built by Unit ` of a line, and the comment at `cstack/src/plan/read.ts`, line 377, still says `cstack-plan/2` as a record of ADR-RQG-B.

The earlier questions are all resolved. Blocking question 1 chose the fixed ending, and the reader and the check build it. Blocking question 2 chose to replace the sentence of proposals 1 and 3 in the bullet "Test cases", and the branch changes no other guide, so `ticket.md`, `coordinator-questions.md` and the coordinator paragraph of `plan.md` stay as they are. The trailing full stop is accepted in both directions, as the user accepted. The gap after the close is recorded in ADR-RLC-A. The old tests at the push are covered by the four whole-file declarations and by the run above.

I found no new question, blocking or not.

I checked security and authorization, scale and performance, operations and cost, and hidden coupling, and found nothing in them for this ticket. The hook of the plugin does not read the plan file, because `cstack/src/hook/` imports only `cstackVersion` from `run-state.ts`, so an upgrade in the middle of a run does not make the hook fail. Data model lock-in and reversibility come down to the one-way move to version 3, which decision 9 of the specification and the CTO review of the ticket already settle.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): add plan format version 3 and check each behaviour rule at the close of the plan

````markdown
## What this does

The plan format is now version 3. Each line of `## Decisions` must end with `Built by Unit <n>: <the case>` when it says how the code behaves, or with `Not a behaviour rule.` otherwise. The close of the plan refuses a line with neither ending, a rule whose unit the plan does not have, and a rule whose case the unit does not name. Each message names the line and says what to add.

A run now refuses a plan of version 2 and names 0.5.0 as the last release that reads it. `cstack audit` and `cstack measure` still read version 2.

## Key decisions

The user chose a fixed ending of the line over a new line of the unit and over a new section, because it adds the least code and the fewest words. The user also chose to change only the planning guide and the plan template. ADR-RLC-A records this in `docs/decisions/ADR-RLC-A-plan-format-version-3.md`.

## Files touched

The reader and the format are in `cstack/src/plan/read.ts`. The check is in `cstack/src/plan/approval.ts` and `cstack/src/phases.ts`. The template and the planning guide give the two endings. The fixtures, the evals and the simulated run moved to version 3. The README, ADR-RQG-B and the project specification changed too. The plan file is `docs/plans/2026-12-11-169-check-at-the-close-of-the-plan-that-each-behaviour-rule-names-its-unit-and-its-case.md`.

## Review

One fix came from the review: the lookup of the last reader of a format no longer finds names such as `constructor`. The independent reviewer changed nothing.

Judgment calls for you:

- Three guides still say to end a line of `## Decisions` with its date and source, and do not name the new ending. The user decided this. The refusal at the close of the plan teaches the ending.
- A line inside a fenced block of `## Decisions` needs an ending too. A skip of such lines would be a cheap follow-up.

Do not publish a release before this pull request merges. The code says that 0.5.0 is the last release that reads version 2, and the release notes of the next release need to ask users to finish their runs in progress before they upgrade.

Fixes #169
````

## Documentation

- Ticket comment: posted on #169 (https://github.com/gambitl/claude-code-stack/issues/169).
- Dependent tickets: none, because the ticket feeds no other ticket.
- Decision record: `docs/decisions/ADR-RLC-A-plan-format-version-3.md`, created.
- Earlier decision record: `docs/decisions/ADR-RQG-B-plan-format-version-2.md`, status line updated.
- Specification: `docs/projects/run-lessons-into-checks.md`, open question 2 answered and ADR-RLC-A marked created.
- Epic: body of #160 (https://github.com/gambitl/claude-code-stack/issues/160), line of ADR-RLC-A marked created.
- README: `README.md`, paragraph about updates.

## Executor notes

- My first wait for unit 1 matched `Cstack-Unit: 1` in older history of the branch, so it ended at once and I had to restrict it to the new commits.
- A foreground `sleep` was blocked, and the tool `Monitor` was refused until I loaded its schema with ToolSearch.
- Unit 3 was stuck: its fixture change broke the helper of `cstack/test/plan/read.test.ts`, a file outside its Files line. I added the file to the unit and escalated it, and the second attempt finished.

## Hand-off log

<one entry per executor run, dated: what the run did and which report it returned. The user's answers go in "Decisions", not here.>

- 2026-12-11, build phase: moved #169 to "in progress" with `cstack tracker move`. Built units 1 to 5, each with a commit. Unit 3 was escalated: its change of the fixture `approved.md` broke the helper of `cstack/test/plan/read.test.ts`, so that file was added to the Files line of unit 3.
- 2026-12-11, later phases: ran the review with four reviewers and one fix commit, the independent review (no change), the documentation (ADR-RLC-A, specification, README, epic #160, comment on #169) and the briefing. No question stays open. Returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan**

**The form of a line of `## Decisions`: a fixed ending.** A behaviour rule ends with `Built by Unit <n>: <the case>`, and every other line ends with `Not a behaviour rule.` This form adds the least code and the fewest words, compared with a new line of the unit or a new section. I keep this recommendation.

**Do the guides name this ending? I would rather replace the removed sentence than only delete it.** The bullet "Test cases" of `plan.md` would lose its sentence of 19 words and gain one of about 23 that gives the two endings. That is 4 more words, and `ticket.md` does not change. In recent plans, `## Decisions` often holds 55 to 95 lines, mostly rules of the brief written without the ending. If no guide names it, the first check refuses all of them at once. The quickest fix is then to add `Not a behaviour rule.` everywhere, a real behaviour rule included, and the check passes without having checked anything. With the sentence, the agent judges each line when it writes the units. This lowers that risk, but does not remove it.

**I will do this unless you say no**

The case named in a line must equal a case of the unit, but I accept a difference of one final period. In past plans, 143 of 718 case names end with a period, so agents will hesitate, and a line of prose invites a period. This costs about two lines of code and no word of a guide. The refusal message also quotes the case it read, so that a difference shows.

**Good to know**

- A line added to `## Decisions` after the close of the plan, such as your answer to a question after the build, is never checked.
- At the push, the check of the old tests runs the old version of each changed test file with its old fixtures, which are in format 2. So each changed test file that reads a fixture through the default reader, such as `read.test.ts`, `approved.test.ts` or the simulated run, must be declared whole in the plan.

#### Details

The form of a line of `## Decisions` is blocking question 1, and only the user can answer it. I agree with the fixed ending. It follows the model of the facts, where the reader finds a fixed marker in a line (`cstack/src/plan/read.ts`, `readFacts()`, lines 654 to 678), and the check can be a pure function next to `uncoveredCriteria()` (`cstack/src/plan/approval.ts`, lines 39 to 46). A new line of the unit would need numbered rules in `## Decisions`. It would still need a mark on every other line, because point 1 of the CTO review of 2026-12-05 says that each line of `## Decisions` says what it is, and that point is locked. A new section would add a section to every plan, to the template and to `SECTION_NAMES`, and the lines of `## Decisions` would still need the mark. If nobody decides, open question 2 of the specification lets this ticket choose, and ADR-RLC-A records the choice. The one-way move to version 3 and the refusal of version 2 for a run are locked by decision 9 of the specification and point 2 of the CTO review, so I do not reopen them.

Whether the guides name the ending is blocking question 2, and only the user can answer it. I disagree with the draft recommendation to leave every guide as it is. The `## Decisions` sections of the 25 most recent plans under `docs/plans/` hold between 18 and 96 bullet lines, and most hold 55 to 95. Most of these lines are rules of the brief, which `ticket.md` asks to end with "(<date>, from the brief of the run)" (`cstack/guides/resolve-issue/ticket.md`, line 50). The run of `cstack next --done plan` before the gate (`cstack/guides/resolve-issue/plan.md`, line 51) would then refuse all of them in its first run. The cheapest answer for an agent is to append `Not a behaviour rule.` to every line at once, and a real behaviour rule among them would pass unseen. That is the failure the check exists to prevent. I recommend replacing, not only deleting, the sentence of proposals 1 and 3 in the bullet "Test cases" (`cstack/guides/resolve-issue/plan.md`, line 35). A draft of the new sentence is: "End each line of `## Decisions` with `Built by Unit <n>: <the case>` when it says how the code behaves, and with `Not a behaviour rule.` otherwise." The old sentence has 19 words, so the guide grows by about 4 words. `skill-size.test.ts` counts only `SKILL.md` and `ticket.md`, so `plan.md` has no word budget. `plan-guards.test.ts` fixes the four other sentences of that bullet, not this one, so it does not change. The new sentence must still pass `node cstack/scripts/check-wording.ts` with the place `cstack/guides/resolve-issue/plan.md`, and the test case that checks the removed sentence must also check a sentence that stays. I rejected naming the ending in `ticket.md`, `coordinator-questions.md` and the gate paragraph of `plan.md`, because `ticket.md` has room for two words only and `cstack/test/guides/orca-worker.test.ts` (line 80) fixes the sentence of `plan.md` line 49 word for word. I also rejected one grouped refusal message for all lines. It would not stop the bulk marking, and scope item 5 of the ticket asks that each refusal names its line. If nobody decides, the draft recommendation applies. The work stays correct, but each run with a coordinator meets a long refusal at its first check, with the bulk-marking risk above.

The trailing period is non-blocking, because the work is correct whatever the answer. Each unit keeps its cases exactly as its `- Test:` lines name them (`cstack/src/plan/read.ts`, lines 493 to 495). In the `- Test:` lines of the plans under `docs/plans/`, 143 of 718 lines end with a period, because many vitest titles in this repository are sentences. So stripping a final period before every comparison would be wrong. I recommend comparing exactly first, and then accepting a reference that differs from a case of the unit by one final period only. I rejected wrapping the case in quotes or backticks, because it adds one more rule to learn and a case can hold quotes or backticks itself. The refusal message quotes the case it read, so that a stray period or space shows. If nobody decides, the comparison stays exact and agents will sometimes loop once on a period.

The gap after the close is non-blocking and needs no action. `planDone` runs only for the plan phase (`cstack/src/phases.ts`, line 212), and no later phase runs it again. A line that a later phase adds to `## Decisions` is never checked, such as an answer of the user after the build. The brief already asks that such an answer becomes a unit of the plan, which keeps its test named, but its line in `## Decisions` is not compared with that unit.

The check of the old tests is non-blocking guidance for the plan. A `- Changes test:` line without a case covers every case of its file (`cstack/src/publish/old-test-verdict.ts`, line 91). `plan/worktree-line.test.ts` compares `PLAN_FORMAT` with `cstack-plan/2` (line 24), so its old version fails on the final code even without a fixture, and that case needs its own declaration. `cstack/src/plan/approved.ts` reads the approved plan with the default reader (line 32), so the old version of `plan/approved.test.ts` fails on the old fixture `version-2.md`. The same holds for `plan/read.test.ts` and `e2e/resolve-issue.test.ts`. The assumption that keeps the new cases of the close in `plan/approval.test.ts`, which reads no fixture, avoids this for the new check. The constant that names 0.5.0 as the last release that reads version 2 is right only if no release ships before this merges. The brief says that the coordinator proposes the release later, so this is non-blocking.

I checked security and authorization, scale and performance, operations and cost, and the edge cases of the command output, and found nothing in them for this ticket. Data model lock-in and reversibility come down to the one-way move to version 3, which is already decided.

### Open questions and answers

The round has two questions that need the user's answer before the plan, one item that I do unless the user says no, and a list of assumptions.

1. Blocking question 1, the form of a line of `## Decisions`. Answered on 2026-12-11 by the user, through the coordinator, with the recommended answer. Recommended answer: a fixed ending of the line, `Built by Unit <n>: <the case>` for a behaviour rule and `Not a behaviour rule.` for every other line. The comparison of the three forms is in the question.
2. Blocking question 2, which guide names the two endings. Answered on 2026-12-11 by the user, through the coordinator, with the recommended answer. Recommended answer, changed after the advice of the CTO advisor: replace the removed sentence of the bullet "Test cases" with one sentence that gives both endings, and leave `ticket.md`, `coordinator-questions.md` and the sentence of `plan.md` about the coordinator's rules as they are. The draft sentence passes `check-wording.ts` for `cstack/guides/resolve-issue/plan.md`.
3. Non-blocking, from the CTO advisor: the case named in a line of `## Decisions` must equal a case of its unit, and a difference of one final period is accepted. Recommended answer: accept it, as the advisor proposes. It was asked under "I will do this unless you say no". The user accepted it on 2026-12-11, through the coordinator, quoting "Oui, accepter un seul point final de différence (recommandé)".
4. Non-blocking: the last release that reads version 2, the refusal message, the option of the audit and the measure, which lines of `## Decisions` count, the fixtures that change, where the new cases go, and the documents that change. Each one is written under `## Decisions` as an assumption not asked, and the user can challenge it in this round.
5. Dropped: what happens to a run in progress at the upgrade. Decision 9 of the specification and the CTO review of the ticket settle it.
6. Dropped: whether a test reads the plan records under `docs/plans/`. No test reads them with the reader of the plan, so none of them changes.
7. The negative criteria: the user confirmed on 2026-12-11, through the coordinator, that the five criteria under `## Negative criteria` are right, quoting "Ils sont bons (recommandé)".

### Architecture options

No real choice remained after the question round, so no blueprint was drawn. The user chose the fixed ending of a line of `## Decisions` over a new line of the unit and a new section, on 2026-12-11.
