# Plan: #249 — A0-1: Remove cstack audit

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-15
Ticket: https://github.com/gambitl/claude-code-stack/issues/249
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/remove-cstack-audit
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-15T14:38:59+01:00
Ready for review at: 2026-12-15T15:01:56+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Delete the command that checks, after a run, which steps the run did, together with the hidden step lists in the guides that only this command reads.

- **What the title means**: `cstack` is the command-line tool of this repository. It guides each run of the `resolve-issue` skill, which takes one ticket to a pull request. `cstack audit` is one of its commands. After a run, it reads the session files, which are the records that Claude Code keeps of each session. Then it prints which steps of each phase the run did, skipped or did out of order. It finds the expected steps in a hidden list at the top of each phase guide, called the block of mandatory steps.
- **Why we are doing it**: Epic #245 replaces the 15 phases of a run with four, and lets the agents organise the work their own way. A fixed list of steps to check goes against that. If the audit stayed, every later ticket of the epic would have to keep its step lists and its code working.
- **For the user**: The guides get shorter, and the retrospective no longer copies a long block of audit lines. The later tickets of the epic have less to carry.

**Goal.** This ticket removes `cstack audit`, its code, the blocks of mandatory steps in the guides, the code that reads those blocks, the audit part of the retrospective, and their tests. The two shared files that other commands use move next to their users instead of being deleted.

### Where things are today (read first)

* **The command**: `cstack/src/commands/audit.ts` → `audit()` (line 27). It reads the plan, the run state, the block of each guide (lines 86 to 99), the settings and the session files. Then it prints one line for each phase and step, followed by the lines of the old tests and of the hook (lines 157 to 160). Its manifest entry is in `cstack/src/manifest.ts`, lines 77 to 90. Its dispatch is in `cstack/src/cli.ts`, at line 8 and line 61.
* **The audit folder**: `cstack/src/audit/` holds ten files. Eight of them serve only `audit.ts`. Two are shared. `shell.ts` → `commandsOf()` (line 41) finds the programs of a shell command without running it. The hook uses it in `cstack/src/hook/git-rules.ts` (line 1) and `cstack/src/hook/run-records.ts` (line 3). `old-tests.ts` → `oldTestLines()` (line 7) prints the result of the check of the old tests. `cstack/src/commands/publish.ts` uses it (lines 13 and 319), always with `true` as its second argument.
* **Two traps in the shared files**: `cstack/src/publish/old-tests.ts` already exists, with `oldFailureLines()` at line 256. So the moved function cannot become a new file with that name. In `shell.ts`, `cstackCommands()` (line 36) has one caller, `cstack/src/audit/calls.ts` (line 4), which goes. Its only test is `cstack/test/audit-shell.test.ts`. Those cases also test the shell parser that the hook relies on, so they are worth keeping.
* **Other code that only the audit uses**: `namesForMessage()` in `cstack/src/measure/sessions.ts` (line 76) has one caller, `audit.ts` (line 131). `findRunFiles()` (line 86) stays, because `measureSessions()` calls it (line 167). The comment above `readPlan()` in `cstack/src/plan/read.ts` (line 678) still names `cstack audit`. `GIT_ACTIONS` of `cstack/src/audit/records.ts` (line 4) is also read by `cstack/test/guides/document-guide.test.ts` (line 24).
* **The blocks of mandatory steps**: 15 of the 16 guides in `cstack/guides/resolve-issue/` start with a block whose line 1 is `<!-- mandatory steps`. Only `coordinator-questions.md` has none. `cstack/src/guide-steps.ts` reads the blocks with `readSteps()` (line 74), `withoutBlock()` (line 117) and `stepProblems()` (line 126). `cstack next` and `cstack guide` call `withoutBlock()` to hide the block before they print a guide (`cstack/src/commands/next.ts` line 49, `cstack/src/commands/guide.ts` line 74). That is why the manifest gives `cstack guide` the exit code 3 "A guide opens a block of mandatory steps that never closes" (`manifest.ts` line 63).
* **The retrospective**: The `retro` guide runs the audit in its section "Run the audit" (lines 13 to 33). It names the output of the audit as its fifth source (line 37), and it turns each skipped line into an "Improve" item (lines 43 and 44). `cstack/skills/resolve-issue/templates/retro.md` holds the section `## Steps` for the audit lines (lines 7 to 13), and its closing comment names that section (line 27). `skills/digest-retros/SKILL.md` names neither the audit nor that section.
* **Other prose that names the audit**: In `cstack/guides/resolve-issue/`, the guides name it in `briefing.md` (line 18), `document.md` (lines 26 and 34) and `plan.md` (line 39). In `cstack/skills/resolve-issue/agents/`, the prompts name it in `implementer.md` (line 39) and `implementer-escalation.md` (line 20). In `README.md`, line 80 counts sixteen commands, lines 84 and 87 say that `cstack guide` and `cstack next` leave out the block, line 86 describes the audit, and lines 93 and 95 name it. `docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md` records the blocks and the audit, and line 3 is its status line. The older specifications and plans under `docs/` describe the audit as history.
* **What stays**: `appendHookLog()` in `cstack/src/hook/log.ts` writes the hook log `hook-log.jsonl`. The log is not only for the audit, because the graders `hook-refused-main.md` and `hook-refused-sub-agent.md` of the eval case `cstack/skills/resolve-issue/evals/hook-in-trial/` read it (line 3 of each). The hook trace stays too, because `cstack next` refuses to start the build without it (`README.md` line 55). Only the reader `cstack/src/audit/hook-log.ts` goes.
* **Tests that only cover the audit or the blocks**: In `cstack/test/`, the files `audit.test.ts`, `audit-calls.test.ts`, `audit-chained-close.test.ts`, `audit-conditions.test.ts`, `audit-main-session.test.ts`, `audit-match.test.ts`, `audit-records.test.ts`, `audit-shell.test.ts`, `audit-version-1.test.ts`, `guide-steps.test.ts`, `guides/steps-blocks.test.ts` and `guides/retro-guide.test.ts` test nothing else. The fixtures `cstack/test/fixtures/audit/`, `fixtures/steps-block/` and `fixtures/steps-check/` serve only them, `manifest.test.ts` and `guide.test.ts`. The cases of `audit.test.ts` at lines 1570 to 1651 are the only tests of `oldTestLines()`.
* **Tests that read a block or the audit in part**: In `cstack/test/`, these parts change: `manifest.test.ts` (line 5, lines 113 and 114, lines 149 to 184), `guide.test.ts` (lines 90 to 118), `next.test.ts` (lines 51 to 83), `skill-size.test.ts` (line 5 and lines 17 to 19), `retro-template.test.ts` (lines 22 to 46) and `prompts.test.ts` (line 65). In `cstack/test/guides/`, these parts change too: `document-guide.test.ts`, `decision-record-duties.test.ts` (lines 21 and 32), `independent-review-entry.test.ts` (lines 23 to 36), `plan-guards.test.ts` (line 3 and lines 52 to 71), `executor-bookkeeping.test.ts` (lines 112 to 118), `executor-launch.test.ts` (lines 81 to 86), `orca-worker.test.ts` (lines 169 to 176), `questions-guards.test.ts` (lines 84 to 97) and `ticket-read.test.ts` (lines 4 to 9). `cstack/test/e2e/chain.ts` imports `withoutBlock()` (line 9) and uses it in `check` (lines 138 to 143). The titles of two cases in `plan/read.test.ts` (lines 95 and 154) and one in `publish.test.ts` (line 1264) name the audit, but their checks stay valid.
* **Order with the other tickets of A0**: `cstack/test/e2e/resolve-issue.test.ts` imports `withoutBlock()` (line 8) and runs `cstack audit` (lines 441 and 518). #248 deletes that file. #250 removes `cstack plan status`, which the block of `build.md` (line 7) and the fixture `cstack/test/fixtures/steps-block/guides/resolve-issue/build.md` (line 3) name, and which the fake guides of `audit.test.ts` name too.
* **Specification**: US-10 of `docs/projects/agents-run-the-ticket.md`. AC2 of US-11 still says that `cstack audit` reads the run state. The maintainer decided on 2026-12-15, after the specification, to remove the audit before the build of the epic instead.

### Scope

1. Delete `cstack/src/commands/audit.ts`, its entry in `cstack/src/manifest.ts` and its dispatch in `cstack/src/cli.ts`.
2. Move `cstack/src/audit/shell.ts` to `cstack/src/hook/shell.ts`, and update the imports of `git-rules.ts` and `run-records.ts`. Remove `cstackCommands()`. Keep its test cases: move `cstack/test/audit-shell.test.ts` to `cstack/test/hook-shell.test.ts`, where each case calls `commandsOf(command, ["cstack"])`.
3. Move `oldTestLines()` into `cstack/src/publish/old-tests.ts`, next to `oldFailureLines()`, and update the import of `publish.ts`. Rewrite its `WHY:` comment, which names the exit code of `cstack audit`. Move its cases from `cstack/test/audit.test.ts` (lines 1570 to 1651) into `cstack/test/old-tests.test.ts`.
4. Delete the rest of `cstack/src/audit/`, and `namesForMessage()` of `cstack/src/measure/sessions.ts`. Change the comment above `readPlan()` so that it names only `cstack measure`.
5. Delete the block of mandatory steps at the top of the 15 guides. Delete `cstack/src/guide-steps.ts`. `cstack next` and `cstack guide` then print the guide file as it is. Remove the exit code 3 from the manifest entry of `cstack guide`.
6. Rewrite the `retro` guide without its section "Run the audit", without the fifth source, and without the two rules about `## Steps`. Remove the section `## Steps` from `templates/retro.md`, and its mention in the closing comment.
7. Delete each sentence that gives the audit as a reason in `briefing.md`, `document.md`, `plan.md`, `implementer.md` and `implementer-escalation.md`. When the rule around such a sentence existed only for the audit, delete the rule too.
8. Update `README.md`: delete the bullet of `cstack audit` (line 86), change the count of commands (line 80), remove the sentences about the block (lines 84 and 87), and remove the mentions at lines 93 and 95.
9. Change the status line of ADR-RQG-C to say that this ticket withdrew it, with the date and a link to the ticket. Leave the other records as they are.
10. Delete the tests and fixtures that cover only the audit or the blocks. Update the other tests listed above, and the import of `chain.ts`. Commit the README and the record apart from the code, as the conventions file asks.

### Acceptance (TDD)

* `cstack/test/cli.test.ts`: a new case runs `cstack audit` and expects exit code 2 with the words `unknown command "audit"`, like the case of the removed unit commands at line 328. It fails before the removal.
* `cstack/test/manifest.test.ts`: the command list holds fifteen built commands. It fails first with sixteen. The mention scan of the skills and guides (lines 36 to 41) still passes.
* `cstack/test/hook-shell.test.ts`: the cases of `audit-shell.test.ts` pass on `commandsOf()` imported from `cstack/src/hook/shell.ts`. The file fails first, because that path does not exist yet.
* `cstack/test/old-tests.test.ts`: the moved cases pass with `oldTestLines()` imported from `cstack/src/publish/old-tests.ts`. `cstack/test/publish.test.ts` still finds the same lines in the output of `cstack publish`.
* `cstack/test/guides/phases-have-guides.test.ts`: a new case finds no file under `cstack/guides/` whose first line is `<!-- mandatory steps`. It fails before the blocks go.
* `cstack/test/next.test.ts` and `cstack/test/guide.test.ts`: `cstack next` and `cstack guide` print the guide file exactly as it is.
* `cstack/test/retro-template.test.ts`: the template has the headings Protect, Improve and Trap hit, in this order, and no `## Steps`.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: no file under `cstack/src/` or `cstack/test/` imports from `cstack/src/audit/` or from `cstack/src/guide-steps.ts`, and both are gone.
* Negative: the hook still refuses an unsafe git command in a chain, and it still writes its log. `cstack/test/hook.test.ts` passes with no change to its cases.

**Size: M** · Blocked by: #248 · Feeds: #250, #260

---

### CTO review — the shared pieces move to their users, and #248 merges first (2026-12-15)

1. `shell.ts` moves to `cstack/src/hook/shell.ts`, because the hook is its only user after this ticket. `oldTestLines()` moves into `cstack/src/publish/old-tests.ts`, because `cstack publish` is its only user. This ticket creates no new shared folder.
2. This ticket starts after #248 has merged. The end-to-end test of a whole run imports `withoutBlock()` and runs `cstack audit`, so this ticket would otherwise have to edit a test that #248 deletes.

### Decisions already taken upstream

The parent project is epic #245, "Agents run the ticket" (https://github.com/gambitl/claude-code-stack/issues/245). Its specification is `docs/projects/agents-run-the-ticket.md`. This is the decisions block of the epic, copied as it is.

**Decisions taken on 2026-12-15.**

1. The page becomes the plan. A run no longer writes a file in `docs/plans/`, and the plans already there stay.
2. The run stops for the maintainer only for an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. It also stops for a blocked ticket. Section 11 of the specification defines each topic.
3. A shared structure is something that other tickets build on, such as a shared component, a boundary between modules, a public interface or a data schema. The run stops when a choice creates or changes one.
4. A strong security decision is about who may do what, secrets, one client's data seen by another, outside input that is run or stored, or a new outside dependency.
5. The CTO advisor decides the stops before the code. When it fails, the run stops and asks the maintainer.
6. `cstack` imposes five protections and nothing else. They are the CTO advisor before the code, the proof of the tests at the push, a review by an agent that did not write the code, the public text rules, and the check of the sourced facts.
7. A run goes through four phases guided by `cstack`. One builder organises the build, and one independent review is required.
8. Each ticket removes the plan code that it replaces. The way back is to install 0.7.0 again.
9. `main` may be half moved to the page between two merges of A2. No version is released before A3.
10. Before runs 9 and 10, the coordinator writes the list of the decisions of the comparison ticket that touch the four topics. The missed stops are counted against that list.
11. Benchmarks move to step 9 of the roadmap.
12. The maintainer decides after reading the results, with no rule written before. The agent recommended writing one rule before the runs.

**Decisions taken while cutting the tickets on 2026-12-15.**

1. A0 removes `cstack audit`, the end-to-end test of a whole run, and `cstack plan status` and `cstack plan section`, before anything is built.
2. No command reads both the plan and the page. Each ticket of A2 removes at once the plan code that it replaces.
3. Each visual of the page is a separate file. A chart or a diagram is an SVG file, and a sketch of a front-end page is a small HTML file. `cstack` builds the HTML file with its own small converter and no new runtime dependency. The browser blocks every script through images, sandboxed frames and a Content Security Policy.
4. A run takes the name of its ticket key, and the option `--plan` becomes `--run`.
5. The builder records a "no new behaviour" line in the run state, and the independent reviewer checks its reason.
6. ADR-ART-C and ADR-ART-D are written in A1 instead of A2.

**Open questions.** Section 9 of the specification lists them with a default each: where the page lives, the model of the builder, the size of the page, runs in progress during the upgrade, and front-end work without a design.

**ADRs to create.**

- ADR-ART-A, "The page replaces the plan file", in A1 (#253). It replaces ADR-PTP-B.
- ADR-ART-B, "What the run state holds", in A1 (#252). It amends ADR-SIC-B.
- ADR-ART-C, "When a run stops for the maintainer", in A1 (#251).
- ADR-ART-D, "The shape of a run", in A1 (#251).
- ADR-ART-E, "Results of step 3", in A3 (#266).

The epic names these existing ADRs:

- [ADR-MFR-A: Results of the baseline measure](../decisions/ADR-MFR-A-results-of-the-baseline-measure.md)
- [ADR-PTP-B: Plan format version 4](../decisions/ADR-PTP-B-plan-format-version-4.md)
- [ADR-SIC-B: Where the run state lives and how its formats are versioned](../decisions/ADR-SIC-B-run-state.md)

The epic carries user story US-13 of the specification for milestone A0. Its first criterion says this: "`cstack audit` goes. It checked, by reading the session files, that a run followed the mandatory steps of the 15 guides. With four phases and a builder that organises its own work, nothing is left to audit. The blocks of mandatory steps in the guides go with it." Its second criterion says this: "The files that the audit folder lends to the hook and to `cstack publish` move to a folder that fits them." Its negative criterion says this: "No guide, prompt or README still names a removed command."

The rules for every story of the specification say this, among others: "A ticket that moves a check deletes the old check. No plan check stays beside its replacement."

The ticket says that AC2 of US-11 still names `cstack audit`. On `main`, that criterion now names only `cstack measure`, which reads the phases, the stops and the answers from the run state. The maintainer decided on 2026-12-15, after the specification, to remove the audit before the build of the epic, so US-11 does not hold this ticket back.

This ticket changes the status line of an existing decision record, [ADR-RQG-C: How the audit knows the expected steps](../decisions/ADR-RQG-C-expected-steps-of-a-run.md), to say that this ticket withdrew it.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. `cstack/test/cli.test.ts`: a new case runs `cstack audit` and expects exit code 2 with the words `unknown command "audit"`, like the case of the removed unit commands at line 328. It fails before the removal.
2. `cstack/test/guides/phases-have-guides.test.ts`: a new case finds no file under `cstack/guides/` whose first line is `<!-- mandatory steps`. It fails before the blocks go.
3. `cstack/test/retro-template.test.ts`: the template has the headings Protect, Improve and Trap hit, in this order, and no `## Steps`.
4. Negative: no file under `cstack/src/` or `cstack/test/` imports from `cstack/src/audit/` or from `cstack/src/guide-steps.ts`, and both are gone.
5. Negative: the hook still refuses an unsafe git command in a chain, and it still writes its log. `cstack/test/hook.test.ts` passes with no change to its cases.

## Dependencies

clear

## Code mapping

The search confirms the file map of the ticket. It found no file to change that the ticket does not name, and a few rules of the guides and prompts that existed only for the audit. The paths below are relative to `cstack/` unless they start with `docs/` or `README.md`.

**Entry points.** `src/cli.ts` imports `audit()` at line 8 and dispatches it at line 61. The manifest entry of `cstack audit` sits in `src/manifest.ts`, lines 77 to 90, and the entry of `cstack guide` gives exit code 3 for an unclosed block at line 63. `cstack next` keeps its exit code 3, because `INVALID` also covers a broken plan or settings file. `printGuide()` in `src/commands/next.ts` (lines 42 to 55) and the end of `guide()` in `src/commands/guide.ts` (lines 70 to 79) call `withoutBlock()` and return 3 when the block never closes. Without the block, both print `guide.text` and `result.text` as they are.

**The audit code.** `src/commands/audit.ts` and the ten files of `src/audit/` import from the rest of `cstack`, but nothing outside them imports from `src/audit/`, except three places. `src/hook/git-rules.ts` line 1 and `src/hook/run-records.ts` line 3 import `commandsOf()` from `../audit/shell.js`. `src/commands/publish.ts` line 13 imports `oldTestLines()` from `../audit/old-tests.js` and calls it once, at line 319, with `true`. The shared symbols that the audit used, such as `gitCommands()`, `IMPLEMENTER_TYPE`, `readLines()`, `planFileName()`, `readPublishRecord()` and `worktreeFolders()`, all keep other users, so nothing else becomes dead. `cstackCommands()` in `src/audit/shell.ts` has only the audit as caller (`src/audit/calls.ts` line 56) and `test/audit-shell.test.ts` as test.

**The moved function.** `src/audit/old-tests.ts` holds only `oldTestLines(runDir, publishOver)`. Its second argument only changes the result when `publish.json` holds no check, and its only caller after this ticket passes `true`. `src/publish/old-tests.ts` already imports `caseName` and `join`, and it already exports `oldFailureLines()` at line 256. Its imports lack `readFileSync` and the type `PublishRecord`. The four cases of `test/audit.test.ts` at lines 1570 to 1651 test `oldTestLines()` through `cstack audit`. Two of them also check the order of the audit output, which goes with the audit. `test/old-tests.test.ts` exists, with describes for `listOldTests`, `oldTestRuns` and `checkOldTests`, and imports `src/publish/old-tests.js` through `load()`.

**The session helpers.** `namesForMessage()` in `src/measure/sessions.ts` line 76 has one caller, `src/commands/audit.ts` line 131, and one test, in `test/audit.test.ts` at line 1708. `projectFolderName()` (line 30) and `findRunFiles()` (line 86) stay, because `cstack measure` and `test/measure.test.ts` and `test/measure-worktrees.test.ts` use them. The comment above `readPlan()` in `src/plan/read.ts` line 678 names `cstack audit` and `cstack measure`. After this ticket, `readPlan(text, { acceptOlderFormats: true })` has only `src/measure/moments.ts` (lines 87 and 102) as caller.

**The blocks.** The 15 guides of `guides/resolve-issue/` other than `coordinator-questions.md` start with `<!-- mandatory steps`. Each block ends with a line `-->` and one empty line, then the guide starts. `guides/cstack-example/` has no block. `src/guide-steps.ts` holds `readSteps()`, `withoutBlock()` and `stepProblems()`. `matchMention()` of `src/manifest.ts` stays, because `test/helpers/command-mentions.ts` uses it for the mention scan.

**The prose.** The retro guide runs the audit in "Run the audit", names its output as fifth source, and has two rules about `## Steps` (lines 43 and 44). The retro template holds `## Steps` (lines 7 to 13) and names it in its closing comment (line 27). Four sentences give the audit as a reason: `briefing.md` line 18, `document.md` lines 26 and 34, `plan.md` line 39, `agents/implementer.md` line 39 and `agents/implementer-escalation.md` line 20. Git and the older plans show that some rules around them exist only for the audit. Commit `c6f3f58` added both the duty line of a record in `plan.md` and the duty line of the briefing in `briefing.md`. Commit `a41d316` added "Post each comment with its own `cstack tracker comment` call" in `document.md`. The user chose on 2026-12-14, for the audit, that an implementer writes the number of its unit in the command and never puts the message in a file (plan of #226, line 605). The top-level `skills/` folder is frozen, and its `digest-retros` skill names neither the audit nor `## Steps`. `README.md` names the audit or the block at lines 81, 84, 86, 87, 93 and 95.

**The tests.** The ticket's list matches the search. `test/guides/decision-record-duties.test.ts` reads only the two duty sentences of `plan.md` and `briefing.md`. `test/guides/document-guide.test.ts` reads the block, `GIT_ACTIONS` and the two audit sentences, and its fourth case also checks the sentence about the short name on the `WHY:` line. `test/prompts.test.ts` checks the shell-variable rule and "Never put the message in a file." at lines 40, 41 and 47, besides the escalation sentence at line 65. `test/e2e/chain.ts` uses `withoutBlock()` only inside `check` (lines 138 to 143). `test/cli.test.ts` holds the case of the removed unit commands at lines 327 to 338. `test/guides/phases-have-guides.test.ts` reads the real guides folder. The titles of two cases of `test/plan/read.test.ts` and one of `test/publish.test.ts` name the audit, and their checks stay valid.

**Risks.** `src/commands/publish.ts` changed 28 times in its last 30 commits, together with `test/publish.test.ts` 23 times. #242 and #243 may change `test/publish.test.ts` and the publish guide during this run, so this ticket changes neither. The check of the old tests at the push runs the old version of each deleted audit test on the new code. Those files import `src/audit/` and `src/guide-steps.ts`, which this ticket deletes, so they will most likely fail there, but the result counts only as information. `skill-size.test.ts` counts `SKILL.md` and `ticket.md` together with almost no margin, and removing the block of `ticket.md` shortens the raw file, so its count does not grow.

**Governing decisions.** ADR-RQG-C records the blocks and the audit, and two `WHY:` comments in `src/audit/evaluate.ts` (lines 241 and 257) name it. ADR-PVL-C governs the check of the old tests: the `WHY:` comment of `oldTestLines()` and the one at line 190 of `src/publish/old-tests.ts` name it. The epic's decisions, the CTO review of the ticket and the brief fix every other choice.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `cstack publish` imports `oldTestLines()` from the audit folder. Source: `cstack/src/commands/publish.ts`, line 13: "import { oldTestLines } from "../audit/old-tests.js";"
- `cstack publish` calls `oldTestLines()` once, with `true` as its second argument. Source: `cstack/src/commands/publish.ts`, line 319: "...oldTestLines(folder, true),"
- The comment of `oldTestLines()` names the exit code of `cstack audit`. Source: `cstack/src/audit/old-tests.ts`, line 6: "// WHY: ADR-PVL-C. These lines carry no verdict, so they never change the exit code of cstack audit."
- `cstack/src/publish/old-tests.ts` already exports `oldFailureLines()`. Source: `cstack/src/publish/old-tests.ts`, line 256: "export function oldFailureLines(record: OldTestsRecord): string[] {"
- The git rules of the hook import `commandsOf()` from the audit folder. Source: `cstack/src/hook/git-rules.ts`, line 1: "import { commandsOf } from "../audit/shell.js";"
- The rule of the hook that protects the run records imports `commandsOf()` from the audit folder. Source: `cstack/src/hook/run-records.ts`, line 3: "import { commandsOf } from "../audit/shell.js";"
- The audit is the only caller of `cstackCommands()`. Source: `cstack/src/audit/calls.ts`, line 56: "for (const args of cstackCommands(command))"
- The audit is the only caller of `namesForMessage()`. Source: `cstack/src/commands/audit.ts`, line 131: "const names = namesForMessage(found.folderNames, [real, resolved]).join(", ");"
- `namesForMessage()` is defined in the session helpers of `cstack measure`. Source: `cstack/src/measure/sessions.ts`, line 76: "export function namesForMessage(names: string[], homes: string[]): string[] {"
- The comment above `readPlan()` names `cstack audit` and `cstack measure`. Source: `cstack/src/plan/read.ts`, line 678: "`acceptOlderFormats` lets `cstack audit` and `cstack measure` read"
- `cstack measure` keeps reading older plan formats after the audit goes. Source: `cstack/src/measure/moments.ts`, line 87: "header = readPlan(text, { acceptOlderFormats: true }).header;"
- `cstack next` hides the block of mandatory steps before it prints a guide. Source: `cstack/src/commands/next.ts`, line 49: "const body = withoutBlock(guide.text, `guides/${SKILL}/${name}.md`);"
- `cstack guide` hides the block of mandatory steps before it prints a guide. Source: `cstack/src/commands/guide.ts`, line 74: "const body = withoutBlock(result.text, `guides/${skill}/${phase}.md`);"
- The manifest gives `cstack guide` an exit code 3 that only the block causes. Source: `cstack/src/manifest.ts`, line 63: "3: "A guide opens a block of mandatory steps that never closes.""
- The guide test of the document phase reads `GIT_ACTIONS` from the audit folder. Source: `cstack/test/guides/document-guide.test.ts`, line 24: "const { GIT_ACTIONS } = await import("../../src/audit/records.js");"
- The user chose on 2026-12-14, for the audit, that an implementer writes the line `Cstack-Unit: <n>` in the `git commit` call itself and never in a message file. Source: `docs/plans/2026-12-14-226-remove-the-unit-commands-and-let-implementers-commit.md`, line 605: "The implementer writes the line in the command itself, never in a message file."
- The guide that sends a stop to the coordinator has no block of mandatory steps. Source: `cstack/guides/resolve-issue/coordinator-questions.md`, line 1: "# Send a stop to the coordinator"
- The README gives the audit as the reason why the hook log masks a secret. Source: `README.md`, line 57: "so `cstack audit` never shows the text of a command"
- The README compares the lines of the check of the old tests with the words of the audit. Source: `README.md`, line 97: "with the same words as `cstack audit`"
- The README says that the audit uses the same search of the session folders as `cstack measure`. Source: `README.md`, line 192: "`cstack audit` uses the same search"
- The first comment of the shell parser says that it finds `cstack` commands. Source: `cstack/src/audit/shell.ts`, line 1: "// Finds the `cstack` commands inside a shell command, without running it."

## Decisions

- Remove `cstack audit` and the blocks of mandatory steps at the top of the guides. The user chose on 2026-12-15 to remove both before the build of epic #245, so do not ask it again. (2026-12-15, from the brief of the run)
- Move `cstack/src/audit/shell.ts` to `cstack/src/hook/shell.ts`, and move `oldTestLines()` into `cstack/src/publish/old-tests.ts`. The section "CTO review" of the ticket fixes these two places, so do not ask about them again. (2026-12-15, from the brief of the run)
- The three tickets of milestone A0 run in this order: #248, then #249, then #250. #248 has merged. #250 removes `cstack plan status` and `cstack plan section` after this ticket. The user chose this order on 2026-12-15, so do not ask it again. (2026-12-15, from the brief of the run)
- #248 deleted `cstack/test/e2e/resolve-issue.test.ts`, the end-to-end test of a whole run, with its fixtures `cstack/test/fixtures/e2e/plan.md`, `retro.md`, `sections/` and `units/`. That test imported `withoutBlock()` and ran `cstack audit`. Nothing is left to do for it in this ticket. (2026-12-15, from a comment of the maintainer on the ticket)
- `cstack/test/e2e/no-orca.test.ts` and its helper `cstack/test/e2e/chain.ts` stay. `no-orca.test.ts` does not call `cstack audit`. Only the import of `withoutBlock()` in `chain.ts` and its use in `check` change. (2026-12-15, from a comment of the maintainer on the ticket)
- Keep `projectFolderName()` when you change `cstack/src/measure/sessions.ts`, because `cstack/test/measure.test.ts` and `cstack/test/measure-worktrees.test.ts` use it. (2026-12-15, from a comment of the maintainer on the ticket)
- The ticket says that AC2 of US-11 of the specification names `cstack audit`. The maintainer decided after the specification to remove the audit, so that criterion does not hold this ticket back. (2026-12-15, from the brief of the run)
- This ticket adds cases that fail on the old code: `cstack audit` is an unknown command, the manifest lists fifteen commands, and no guide starts with a block of mandatory steps. So `## Implementation units` has no `No new behaviour:` line, and `cstack publish` proves the ticket with these cases at the push. (2026-12-15, from the brief of the run)
- `cstack publish` runs the old version of each changed or deleted test file on the new code. The old audit tests import files that this ticket deletes, so some of them may fail there. Such a failure is information for the pull request, and it never blocks the push. The pull request says what `cstack publish` really printed, never a forecast, and explains each failure in one sentence. (2026-12-15, from the brief of the run)
- Tickets #242 and #243, two small fixes of `cstack publish`, may start during this run. They change `cstack/src/temporary-patch.ts`, `cstack/src/publish/branch.ts`, `cstack/test/publish.test.ts` and the publish guide. In `cstack/src/commands/publish.ts` and `cstack/src/publish/old-tests.ts`, change only the moved function `oldTestLines()` and its import. (2026-12-15, from the brief of the run)
- The user leads like a CTO, without micromanagement. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. A ticket that reaches its pull request with no question is the normal case. This ticket removes a command and moves two shared pieces to places that the ticket already names, so none of these topics should come up unless something appears that the ticket did not foresee. (2026-12-15, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-15, from the brief of the run)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. Never change `.cstack/settings.json` in this branch. (2026-12-15, from the brief of the run)
- Commit the README and the decision record apart from the code. A commit that changes code, prompts or tests uses its layer label as scope, such as `fix(cli): ...`, and a fix after a review keeps that scope. (2026-12-15, from the conventions file `CLAUDE.md`)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-15, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-15, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer writes its code and tests in the order it likes, runs the tests of its unit, and commits with plain git, with the trailer `Cstack-Unit: <n>`. (2026-12-15, from the brief of the run)
- This branch removes `cstack audit` from the source, but the installed `cstack` 0.7.0 still has it. Follow the installed guides as they are, including the step of the `retro` guide that runs the audit. (2026-12-15, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-15, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-15, from the brief of the run)
- The retrospective lists each refusal or question of the hook and each refusal of `cstack publish`, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` 0.7.0 did. (2026-12-15, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-15, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says, and never answer a question yourself. Questions after the build that can wait are not a stop. Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-15, from the brief of the run)
- When the run needs to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of the preamble of Orca. (2026-12-15, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-15, from the brief of the run)
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-15, from the brief of the run)
- Never merge the pull request, because the user merges it. Never push a tag that starts with `v`. (2026-12-15, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-15, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-15, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-15, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-15, from the brief of the run)
- This branch changes the source of the `cstack` that the user and the other runs use. Never run `npm install -g`, `npm link` or `cstack skills install`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-15, from the brief of the run)
- The repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, the plan file and the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-15, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, and `python3 -B scripts/private_names.py check <that file>` exits with 0. Never print the private list. (2026-12-15, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. (2026-12-15, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-15, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-15, from the brief of the run)
- Never use `git commit -a` for a fix. Run one action per shell call when an action changes files or commits. (2026-12-15, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-15, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-15, from the brief of the run)
- In the run of #248, `cstack tracker move` exited with 1 although it printed "Moved" and the label was set. If it happens again, check the label on GitHub and go on. Keep the full standard error output, and copy it into the retrospective with the tag `[cli]`. (2026-12-15, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. (2026-12-15, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-15, from the brief of the run)
- Never name the folder of the run records, `<git dir>/cstack`, in a shell command, not even to read it or to wait on it. The hook refuses such a command. Use the `cstack` commands that the guides give. (2026-12-15, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-15, from the brief of the run)
- Before a helper reports, it waits until each background task that it started has finished, such as a test run. The same holds for the executor before its report. The prompt of each helper that runs tests says this. (2026-12-15, from the brief of the run)
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts`. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-15, from the brief of the run)
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-15, from the brief of the run)
- `cstack/test/` changes a lot in this ticket. When one test file fails during a full run, run it alone before you look for a bug. The full `npm test` takes about 90 seconds, so give it a shell timeout above two minutes. (2026-12-15, from the brief of the run and the conventions file `CLAUDE.md`)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts` on the new sentence, because the script does not cover them. (2026-12-15, from the conventions file `CLAUDE.md`)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Give the pull request with its link and the state of its checks, or the reason the run stopped, and the path of the retrospective. Stay available after it, because the coordinator may ask to update the branch after another pull request merges. (2026-12-15, from the brief of the run)
- Move `oldTestLines()` with its signature unchanged, `oldTestLines(runDir: string, publishOver: boolean)`. In `cstack/src/commands/publish.ts`, change only the import at line 13, and keep the call at line 319 as it is. The ticket and the brief ask to update only the import, and a later ticket of the epic rewrites `cstack publish` for the page. (2026-12-15, an assumption not asked)
- Rewrite the `WHY:` comment of `oldTestLines()` so that it names ADR-PVL-C and `cstack publish` instead of `cstack audit`. For example: "WHY: ADR-PVL-C. These lines carry no verdict, so they never change the exit code of cstack publish." (2026-12-15, an assumption not asked)
- The moved cases of `oldTestLines()` call the function directly, on a temporary folder that holds a `publish.json`, with `true` as second argument. They keep the expected lines of the four old cases. The checks of the order of the audit output, against the line of the whole test file and the `hook:` lines, go with the audit. One more case checks that the function returns no line when `publish.json` holds no check and the second argument is `false`. (2026-12-15, an assumption not asked)
- Delete each rule of the guides and prompts that exists only for the audit, together with the sentence that gives the audit as its reason. In `briefing.md`, delete the sentence "Also add its line to `## Documentation duties`, as the `plan` guide says, so that the audit checks that record too." In `plan.md`, delete the three sentences of the Documentation bullet that start "When a duty is a decision record", "When the record lives in another tool" and "The audit needs one of them". In `document.md`, delete "Post each comment with its own `cstack tracker comment` call." and "Never post several comments in one loop of the shell, because the audit counts one call for each comment.", and the whole paragraph that starts "The audit of the run checks both". In `agents/implementer.md`, delete "Write the number of your unit in the command, such as `Cstack-Unit: 3`, and never a shell variable such as `$n`.", "Never put the message in a file." and the words "The audit ties your work to your unit through this call, and", so that the sentence starts with "`cstack publish` counts your unit". In `agents/implementer-escalation.md`, delete the whole bullet that starts "Write the plain number of your unit". (2026-12-15, an assumption not asked, from scope point 7 of the ticket)
- Keep the sentence "Write the short name of the record on the same line as `WHY:`." of `document.md`, because the next ticket's code mapping finds the record through it. (2026-12-15, an assumption not asked)
- Delete `cstack/test/guides/decision-record-duties.test.ts`, because it reads only the two duty sentences that go. In `cstack/test/guides/document-guide.test.ts`, keep one case that checks the sentence about the short name on the `WHY:` line, and delete the cases about the block, `GIT_ACTIONS`, the call per comment and the audit. In `cstack/test/prompts.test.ts`, remove the checks of the deleted implementer sentences, and turn the escalation case into a check that the escalation prompt names neither `cstack unit` nor the audit. (2026-12-15, an assumption not asked)
- The new cases of `cstack/test/next.test.ts` and `cstack/test/guide.test.ts` give each command a guide whose text starts with a block that looks like `<!-- mandatory steps`, and expect the command to print the whole file as it is, with exit code 0. They fail on the old code, which hides the block. The old cases about a block that never closes go, because exit code 3 of `cstack guide` goes. (2026-12-15, an assumption not asked)
- In the retro guide, the section "Write the retrospective" names four sources: the plan file, the git log of the branch, the reports of the executor and what you saw of the user. The rule about the fifteen lines keeps only its first sentence, "Keep the prose under fifteen lines, in full sentences." In the template, the closing comment becomes "Keep the file under fifteen lines of prose, in full sentences. Empty headings are normal: never invent an item to fill one." (2026-12-15, an assumption not asked)
- The status line of ADR-RQG-C becomes: "Status: withdrawn on 2026-12-15 by ticket #249, which removed `cstack audit` and the blocks of mandatory steps, see https://github.com/gambitl/claude-code-stack/issues/249. It was accepted on 2026-11-23. Ticket #226 changed it in part on 2026-12-14. Version 4 of the plan format removed the unit lines that this record describes, see [ADR-PTP-B](ADR-PTP-B-plan-format-version-4.md)." The other decision records, specifications, plans and retrospectives that name the audit stay as they are, because they are history. (2026-12-15, the user, through the coordinator)
- The titles of two cases in `cstack/test/plan/read.test.ts` and one in `cstack/test/publish.test.ts` name the audit, and they stay as they are. Their checks stay valid, and #242 and #243 may change `cstack/test/publish.test.ts`. (2026-12-15, an assumption not asked, from the ticket)
- `cstack next` keeps its exit code 3, because a broken plan or settings file still causes it. Only the exit code 3 of `cstack guide` goes. (2026-12-15, an assumption not asked)
- `README.md` also names `cstack audit` at lines 57, 97 and 192, which the ticket does not list. Fix them too, because no README may still name a removed command. At line 57, the hook log still writes `[masked]`, so the sentence becomes "The hook log writes `[masked]` in its place, so the log never holds the text of a command." At line 97, "`cstack publish` prints the lines of both results, with the same words as `cstack audit`." becomes "`cstack publish` prints the lines of both results." At line 192, delete "`cstack audit` uses the same search." and the next sentence, which starts "When it finds no session, it names the folders it looked for", because only the audit printed those folder names. Before the push, a search of `README.md` for "audit" finds nothing. (2026-12-15, the user, through the coordinator)
- The other changes of `README.md` follow scope point 8 of the ticket. At line 81, write "`cstack` has fifteen commands." At line 84, delete "It leaves out the block of mandatory steps at the top of a guide. It exits with code 3 when that block never closes." Delete the whole bullet of `cstack audit` at line 86. At line 87, delete "It also leaves out the block of mandatory steps at the top of the guide." At line 93, "`cstack plan status` and `cstack audit` read that line" becomes "`cstack plan status` reads that line", and the two sentences that start "To audit a run that `cstack` 0.6.0 made" and "The new audit shows" go. At line 95, the list of commands that only warn about a marker loses `audit`, and starts "`cstack next`, `measure`, `plan status`, `plan section` and `report submit`". (2026-12-15, an assumption not asked, from scope point 8 of the ticket)
- When `shell.ts` moves to `cstack/src/hook/shell.ts`, rewrite its first comment. It says the parser finds `cstack` commands, but after this ticket it finds the commands of the programs that the caller gives, such as `git`. (2026-12-15, the user, through the coordinator)
- The user approved this plan with its four units at the approval gate. Build it as written, and stop only for an architecture decision, a shared structure, the algorithmic complexity, a strong security decision or a blocked ticket. (2026-12-15, the user, through the coordinator)

## Architecture

The approach is locked and the change is small. The ticket removes a command, its code and the blocks of the guides, and it moves two shared pieces to the places that its CTO review block names. No new decision since the question round. The change touches no endpoint, no database query and no outside input, so there is no security surface, skip.

## Implementation units

<!-- Phase plan writes the units here. Until then this section holds no unit. Every unit has the heading "### Unit <n>: <name>", numbered 1, 2, 3 with no gap. The heading carries no status, because the status comes from git. The lines of a unit come in this order:
- Minimum code: what the unit builds, and what its tests check
- Refactor:
- Commit message: on one line only
- Depends on: unit numbers separated by ", ", or the word none
- Design specification: optional, for user-interface units only
- Blocked: <reason>, optional, written by the executor
- Worktree: <path, with ~/ in place of the home folder>, optional, written by older versions of cstack when a unit ran in a child worktree, never by a person
Free notes come after these lines.
A unit declares no files and no tests. Its implementer writes the code and the tests in the order it wants, and it may change files that the unit does not name.
Each unit commit carries the trailer "Cstack-Unit: <n>" in the final paragraph of its message, together with any other trailer such as Co-Authored-By. git does not read a trailer outside the final paragraph. A commit with two Cstack-Unit lines counts for both units. -->

### Unit 1: Remove cstack audit and move its two shared pieces

- Minimum code: Delete `cstack/src/commands/audit.ts`, its entry in `cstack/src/manifest.ts` and its import and dispatch in `cstack/src/cli.ts`. Move `cstack/src/audit/shell.ts` to `cstack/src/hook/shell.ts` with `git mv`, remove `cstackCommands()`, rewrite its first comment, and make `cstack/src/hook/git-rules.ts` and `cstack/src/hook/run-records.ts` import `commandsOf()` from `./shell.js`. Move `oldTestLines()` into `cstack/src/publish/old-tests.ts`, next to `oldFailureLines()`, with its signature unchanged and its `WHY:` comment rewritten, and import it in `cstack/src/commands/publish.ts` from `../publish/old-tests.js`. Delete the rest of `cstack/src/audit/`, then `namesForMessage()` and the comment line above it in `cstack/src/measure/sessions.ts`, and change the comment above `readPlan()` in `cstack/src/plan/read.ts` so that it names only `cstack measure`. Tests: move `cstack/test/audit-shell.test.ts` to `cstack/test/hook-shell.test.ts` with `git mv`, where each case calls `commandsOf(command, ["cstack"])` imported from `../src/hook/shell.js` and keeps its expected value. Add a describe `oldTestLines` to `cstack/test/old-tests.test.ts` with the cases that the decisions describe. Add to `cstack/test/cli.test.ts` a case that runs `cstack audit docs/plans/x.md` and expects exit code 2 and the words `unknown command "audit"` on standard error, like the case of the removed unit commands. In `cstack/test/manifest.test.ts`, the command list holds fifteen built commands. Delete the case about `GIT_ACTIONS` in `cstack/test/guides/document-guide.test.ts`. Delete `cstack/test/audit.test.ts`, `audit-calls.test.ts`, `audit-chained-close.test.ts`, `audit-conditions.test.ts`, `audit-main-session.test.ts`, `audit-match.test.ts`, `audit-records.test.ts`, `audit-version-1.test.ts` and the folder `cstack/test/fixtures/audit/`. Do not change `cstack/test/hook.test.ts`, `cstack/test/publish.test.ts` or `cstack/test/plan/read.test.ts`.
- Refactor: none
- Commit message: feat(cli): remove cstack audit and move its shell parser and old-test lines to their users
- Depends on: none

Run `npm run typecheck` and the test files that this unit adds or changes, then `cstack/test/hook.test.ts`, `cstack/test/publish.test.ts`, `cstack/test/measure.test.ts`, `cstack/test/measure-worktrees.test.ts` and `cstack/test/manifest-implemented.test.ts`.

### Unit 2: Remove the blocks of mandatory steps and the code that reads them

- Minimum code: Delete the block of mandatory steps at the top of the 15 guides of `cstack/guides/resolve-issue/` that have one, together with the empty line after it, so that each guide starts with its first heading. Leave `coordinator-questions.md` as it is. Delete `cstack/src/guide-steps.ts`. `cstack next` and `cstack guide` then print the guide file as it is, with no call of `withoutBlock()`. Remove the exit code 3 from the manifest entry of `cstack guide`, and any text of `cstack/src/commands/guide.ts` that names that exit code or the block. Tests: add to `cstack/test/guides/phases-have-guides.test.ts` a case that finds no file under `cstack/guides/`, in any folder, whose first line is `<!-- mandatory steps`. Add to `cstack/test/cli.test.ts` a case that checks that `cstack/src/audit/` and `cstack/src/guide-steps.ts` do not exist, and that no `.ts` file under `cstack/src/` or `cstack/test/` imports from either of them; the case skips its own file, or writes its pattern so that its own text does not match. Replace the two block cases of `cstack/test/next.test.ts` and the describe "guide with a block of mandatory steps" of `cstack/test/guide.test.ts` with the cases that the decisions describe. Delete `cstack/test/guide-steps.test.ts`, `cstack/test/guides/steps-blocks.test.ts`, `cstack/test/guides/retro-guide.test.ts` and the folders `cstack/test/fixtures/steps-block/` and `cstack/test/fixtures/steps-check/`. In `cstack/test/manifest.test.ts`, remove the import of `guide-steps`, `scanSteps()` and the describe "the check of the blocks of mandatory steps". In `cstack/test/skill-size.test.ts` and `cstack/test/guides/ticket-read.test.ts`, read the guide file as it is. In `cstack/test/e2e/chain.ts`, remove the import of `withoutBlock()`, and make `check` look for the command in the source text itself. Delete the cases that read a block: `cstack/test/guides/independent-review-entry.test.ts` lines 23 to 36 with its import, `cstack/test/guides/plan-guards.test.ts` lines 52 to 71 with its import, `cstack/test/guides/executor-bookkeeping.test.ts` lines 112 to 118, `cstack/test/guides/executor-launch.test.ts` lines 81 to 86 with its helper `block`, `cstack/test/guides/orca-worker.test.ts` lines 169 to 176, `cstack/test/guides/questions-guards.test.ts` lines 84 to 97, and in `cstack/test/guides/document-guide.test.ts` the case about the order of the steps with its helper `steps()` and its import.
- Refactor: none
- Commit message: feat(cli): remove the blocks of mandatory steps from the guides and print each guide as it is
- Depends on: 1

Run `npm run typecheck` and every test file that this unit changes, then `cstack/test/e2e/no-orca.test.ts`.

### Unit 3: Remove the audit from the retro guide, its template and the other guides and prompts

- Minimum code: In `cstack/guides/resolve-issue/retro.md`, delete the section "Run the audit", name four sources in "Write the retrospective", and delete the two rules about `## Steps` as the decisions say. In `cstack/skills/resolve-issue/templates/retro.md`, delete the section `## Steps` with its code block and its sentence, and rewrite the closing comment as the decisions say. Delete the sentences and rules of `briefing.md`, `plan.md` and `document.md` in `cstack/guides/resolve-issue/`, and of `implementer.md` and `implementer-escalation.md` in `cstack/skills/resolve-issue/agents/`, that the decisions list. Tests: `cstack/test/retro-template.test.ts` checks that the template has the level-2 headings Protect, Improve and Trap hit, in this order, and no `## Steps`; its cases about `## Steps` go. Delete `cstack/test/guides/decision-record-duties.test.ts`. In `cstack/test/guides/document-guide.test.ts`, delete the case "asks for one call per comment", and turn the last case into a check that the section "## Record every big decision" holds "Write the short name of the record on the same line as `WHY:`." and that the guide never holds the word "audit". In `cstack/test/prompts.test.ts`, remove the checks of the deleted implementer sentences, and check that the escalation prompt names neither `cstack unit` nor the audit. Add no new rule to any guide or prompt.
- Refactor: none
- Commit message: feat(skill): remove the audit from the retro guide, its template and the other guides and prompts
- Depends on: 2

Run `npm run typecheck` and every test file that this unit changes, then every file under `cstack/test/guides/`, `cstack/test/manifest.test.ts`, `cstack/test/skill-size.test.ts` and `cstack/test/e2e/no-orca.test.ts`. Before the commit, a search of `cstack/guides/` and `cstack/skills/` for "audit" finds nothing.

### Unit 4: Remove cstack audit and the blocks from the README

- Minimum code: Change `README.md` as the decisions say: the count of commands at line 81, the two sentences about the block at lines 84 and 87, the bullet of `cstack audit` at line 86, the mentions at lines 93 and 95, and the three mentions at lines 57, 97 and 192. This unit changes no code and no test, so it has no test to run. Before the commit, a search of `README.md` for "audit" and for "mandatory steps" finds nothing.
- Refactor: none
- Commit message: docs: remove cstack audit and the blocks of mandatory steps from the README
- Depends on: 3

## Documentation duties

- Decision record `docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md`: applies, written to its status line in the document phase, which says that this ticket withdrew the record.
- README `README.md`: applies, written by unit 4.
- Specification page `docs/projects/agents-run-the-ticket.md`: does not apply, because US-13 already describes this removal and its section 7 describes the code as it was.
- Other decision records, older specifications, plans and retrospectives that name the audit: does not apply, because they are history.
- Ticket comment on #249 and comments on the dependent tickets #250 and #260: applies, written in the document phase.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

none

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

**Impact notes.** A search of the repository outside `docs/` finds no mention of `cstack audit`, `guide-steps`, `withoutBlock` or `cstackCommands`, except in the tests that check the removal and in the titles of two cases that the plan keeps. The dependents of the moved pieces are the hook rules `git-rules.ts` and `run-records.ts`, and `cstack publish`. Their tests pass.

**Reviewers.** The reviewers of correctness, security and conventions found no problem at confidence 80 or above. Each negative criterion has code that enforces it and a test that fails without that code.

**Fixed.** The simplicity reviewer found the field `folderNames` of `RunFiles` in `cstack/src/measure/sessions.ts`. Only the deleted audit read it, so a fix commit removed it.

**Declined.** The simplicity reviewer found the case in `cstack/test/cli.test.ts` that checks the removed folder and file. The plan asks for it in unit 2, so it stays. The reviewer of conventions saw that the status line of ADR-RQG-C is unchanged. The document phase writes it, as the plan says. Two minor notes stay open: the unused function form of the `programs` parameter in `cstack/src/hook/shell.ts`, and an import scan that misses dynamic imports. Neither has a real effect.

**Tests.** `npm run typecheck` and the full `npm test` pass, with 110 files and 1923 tests. After the fix, the typecheck and the measure tests pass again.

Independent review: none. The reviewer changed nothing and found no bug. It raised four judgment calls for the pull request body. First, the status line of ADR-RQG-C is still unchanged, and the document phase writes it. Second, line 92 of `README.md` still says that an implementer writes the number of its unit in the command, while the implementer prompt no longer asks for it. Third, `oldTestLines()` keeps its parameter `publishOver` although its only caller passes `true`, because a later ticket rewrites `cstack publish`. Fourth, the title of one case in `cstack/test/prompts.test.ts` still says "the line Cstack-Unit written in the command", which is more than the case checks.

## Briefing

### What you should know about what was built

The branch removes `cstack audit`, its source folder, the hidden step lists at the top of 15 guides, the code that read them, and the audit part of the retrospective. The shell parser moved into the hook folder and `oldTestLines()` moved into the publish code, where the ticket put them. It does what the ticket asked: the type check and the full suite pass, and no source file, guide, prompt or README names the audit any more. One slip is left. Line 96 of `README.md` now reads "prints the lines of both results,." with a stray comma, and it needs a one-character fix before the push.

**What to watch.**

- The check of the old tests at the push will list many failing cases. Thirteen deleted test files import code that is gone, and about fifteen changed tests read the removed step lists. This is expected and never blocks the push. But the pull request must explain each failing file in one sentence, from what `cstack publish` really printed, so check that this list is complete. I checked an earlier pull request that removed commands (#238): a deleted test that could not load showed up as an ordinary failure, not as an error that stops the push.
- Nothing changes for the runs until the next release. The installed 0.7.0 still has the audit and the step lists, so the next runs of A0 and A1, such as the one that removes `cstack plan status` (#250), still run the audit in their retrospective. The epic plans no release before A3, so this is normal.

**What changed since the plan.** A review fix also removed the field `folderNames` from the session search of `cstack measure`, because only the audit read it. The measure tests pass after that fix.

#### Details

The build matches the ticket. A search of `README.md`, `cstack/src/`, `cstack/guides/` and `cstack/skills/` for "audit", "## Steps" and "mandatory steps" finds nothing, the evals included. `cstack/src/cli.ts` no longer imports or dispatches `audit()`. `cstack/src/commands/next.ts` and `cstack/src/commands/guide.ts` print the guide text as it is, with no call of `withoutBlock()`. The review log records `npm run typecheck` and a full `npm test` passing with 110 files and 1923 tests, then the type check and the measure tests again after the fix commit 4b7a04c0. No new question came out of the build, blocking or not.

The README edit for scope point 8 and the decision on line 97 left a stray comma. Line 96 of `README.md`, inside the bullet of `cstack publish`, now says "`cstack publish` prints the lines of both results,." The decision under `## Decisions` asked for "`cstack publish` prints the lines of both results." The fix is to delete the comma, in a `docs:` commit apart from the code. No test reads the README, so nothing else would catch it. If nobody fixes it, the public README carries a visible typo, and nothing else breaks.

The check of the old tests will be long and noisy, and that is expected. The deleted test files are the nine `audit*.test.ts` files, `guide-steps.test.ts`, `guides/steps-blocks.test.ts`, `guides/retro-guide.test.ts` and `guides/decision-record-duties.test.ts`. Their versions on `main` import `cstack/src/audit/`, `cstack/src/guide-steps.ts` or text that the branch deletes, so they fail on the new code. The changed tests whose old cases read a block or the audit are `manifest.test.ts`, `guide.test.ts`, `next.test.ts`, `skill-size.test.ts`, `retro-template.test.ts`, `prompts.test.ts`, `cli.test.ts` and, under `guides/`, `document-guide`, `independent-review-entry`, `plan-guards`, `executor-bookkeeping`, `executor-launch`, `orca-worker`, `questions-guards`, `ticket-read` and `phases-have-guides`. The decision on old tests under `## Decisions` makes every such failure information only, explained in one sentence each from the real output. I checked the risk of exit code 5 ("a test file writes no report"). The body of pull request #238 lists `cstack/test/marker-warning.test.ts` as "cannot load on the final code" among the ordinary failures, so a file that fails at import still writes its per-case report.

Nothing changes for the runs until a release. The installed `cstack` 0.7.0 keeps the audit, the blocks and the old retro guide, and every run of A0 to A2 uses it. Decision 9 of epic #245 says no version is released before A3. So the retrospectives of the next runs keep their `## Steps` section, and the new template only applies after the release. No reader of the retrospectives depends on `## Steps`: the `digest-retros` skill names neither the audit nor that section.

The hook log keeps its writer and loses its only reader inside `cstack`. `appendHookLog()` in `cstack/src/hook/log.ts` (line 15) still writes `hook-log.jsonl`. The reader `cstack/src/audit/hook-log.ts` is gone. The graders of the eval case `cstack/skills/resolve-issue/evals/hook-in-trial/` still read the log, as the code mapping says. This is intended, and no action follows.

Three judgment calls of the independent review need no change. First, line 92 of `README.md` says that the implementer runs `git commit --trailer "Cstack-Unit: <n>"` "with the number of its unit written in the command". That stays true, because the command in `cstack/skills/resolve-issue/agents/implementer.md` (line 39) still carries the trailer. Only the rules against a shell variable and a message file went. Second, `oldTestLines()` keeps `publishOver`, as the decision on its signature under `## Decisions` asks. Third, the title of the case at line 37 of `cstack/test/prompts.test.ts` still says "the line Cstack-Unit written in the command". Its check still looks for the trailer inside the `git commit` command, so the title only overstates the case a little. The fourth call, the status line of ADR-RQG-C, is now done, see below.

One review note is inverted, and it needs no action. The log calls the function form of the `programs` parameter of `commandsOf()` unused. In fact both hook callers use the function form: `cstack/src/hook/git-rules.ts` line 18, and `cstack/src/hook/run-records.ts` lines 60 and 61. Only the tests in `cstack/test/hook-shell.test.ts` use the list form.

Every earlier question is resolved as the user chose. The three extra mentions of the audit in `README.md`, at the old lines 57, 97 and 192, are gone, and the search of the README finds no "audit". Line 3 of `docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md` starts with the withdrawal and keeps the three earlier sentences, with the link to ADR-PTP-B, in commit dfaa42e6. Line 1 of `cstack/src/hook/shell.ts` now says "Finds the commands of given programs inside a shell command, without running it." The five negative criteria were confirmed, and the review log says each one has code that enforces it and a test that fails without that code.

The change is easy to undo. Reverting the branch brings everything back, and decision 8 of the epic also allows reinstalling 0.7.0. The locked choices are cited and not reopened: the two new places of the shared pieces and the ticket order, from the CTO review block of the ticket. I checked security, the data model, scale, failure and rollback, edge cases of the output, operations and cost, and reversibility, and found nothing to raise there.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): remove cstack audit and the blocks of mandatory steps

````markdown
## What this changes

This pull request removes `cstack audit`. That command read the session files after a run and printed which steps of each phase the run did, skipped or did out of order. It found the expected steps in a hidden block at the top of each guide. Epic #245 replaces the 15 phases with four and lets the agents organise their own work, so a fixed list of steps to check no longer fits.

The pull request also removes the blocks of mandatory steps from 15 guides, the code that read them, and the audit part of the retrospective guide and its template. `cstack next` and `cstack guide` now print each guide exactly as the file holds it. The command `cstack guide` loses its exit code 3, which only the blocks caused.

## Two pieces moved instead of going

The shell parser moved from `cstack/src/audit/shell.ts` to `cstack/src/hook/shell.ts`, because only the hook uses it now. Its function `cstackCommands()` is removed. The function `oldTestLines()` moved into `cstack/src/publish/old-tests.ts`, next to `oldFailureLines()`, because only `cstack publish` uses it. Its signature is unchanged. The `WHY:` comment of both pieces no longer names the audit.

## Other changes

- Five guides and prompts lose the sentences that gave the audit as a reason, and the rules that existed only for the audit.
- `README.md` no longer names the audit and now counts fifteen commands. It had three mentions that the ticket did not list, and they are fixed too.
- ADR-RQG-C now says that this ticket withdrew it. Older plans, specifications and records that name the audit stay as history.
- A review fix removed the field `folderNames` of the session search in `cstack/src/measure/sessions.ts`, because only the audit read it.

## Tests

The new cases check that `cstack audit` is an unknown command with exit code 2, that the manifest lists fifteen commands, that no guide starts with a block of mandatory steps, that the retro template has no `## Steps`, and that nothing imports the removed files. The moved cases of the shell parser and of `oldTestLines()` pass on their new paths. `cstack/test/hook.test.ts` has no change and passes. `npm run typecheck` and the full `npm test` pass.

## What the check of the old tests printed

Before the push, I ran `cstack publish --checks-only` on commit 13c9e49. It printed these two summary lines:

```text
publish: new tests: proved on commit 13c9e49, 19 file run(s), 14 case(s) fail on an assertion, 6 case(s) fail with an error, 287 case(s) pass on the old code
publish: old tests: failed on commit 13c9e49, 34 file run(s), 0 unstable case(s)
```

The check of the old tests ran the version on `main` of 34 changed or deleted test files on the new code. Seven of them pass: `cli.test.ts`, `old-tests.test.ts`, `guides/phases-have-guides.test.ts`, `e2e/chain.ts` and the three deleted fixtures. Each of the other 27 files has failing cases, and these failures are information only. Here is why each one fails, with its number of failing cases:

- `audit.test.ts` (122): it runs `cstack audit`, which this branch removes. Its cases of `oldTestLines()` now live in `old-tests.test.ts`.
- `audit-calls.test.ts` (32): it imports a file of `cstack/src/audit/`, which this branch deletes.
- `audit-conditions.test.ts` (23): it imports a file of `cstack/src/audit/`, which this branch deletes.
- `audit-records.test.ts` (11): it imports a file of `cstack/src/audit/`, which this branch deletes.
- `audit-main-session.test.ts` (9): it imports a file of `cstack/src/audit/`, which this branch deletes.
- `audit-chained-close.test.ts` (2): it runs `cstack audit`, which this branch removes.
- `audit-match.test.ts` (1): it imports a file of `cstack/src/audit/`, which this branch deletes.
- `audit-version-1.test.ts` (1): it runs `cstack audit`, which this branch removes.
- `audit-shell.test.ts` (1): it imports `cstackCommands()` from the old path. Its cases now run on `commandsOf()` in `hook-shell.test.ts`.
- `guide-steps.test.ts` (18): it tests `cstack/src/guide-steps.ts`, the reader of the blocks, which this branch deletes.
- `guides/steps-blocks.test.ts` (1): it imports that deleted reader to check the blocks of the guides.
- `guides/retro-guide.test.ts` (1): it imports that deleted reader, and it checks the section of the retro guide that ran the audit.
- `guides/document-guide.test.ts` (1): the file cannot load, because it imports that deleted reader.
- `guides/independent-review-entry.test.ts` (1): the file cannot load, because it imports that deleted reader.
- `guides/plan-guards.test.ts` (1): the file cannot load, because it imports that deleted reader.
- `guides/ticket-read.test.ts` (1): the file cannot load, because it imports that deleted reader.
- `manifest.test.ts` (1): the file cannot load, because it imports that deleted reader.
- `skill-size.test.ts` (1): the file cannot load, because it imports that deleted reader.
- `guide.test.ts` (2): its cases expect `cstack guide` to hide a block and to exit with 3 when a block never closes, and the command now prints the guide as it is.
- `next.test.ts` (2): its cases expect `cstack next` to hide a block and to exit with 3 when a block never closes, and the command now prints the guide as it is.
- `guides/executor-bookkeeping.test.ts` (9): each case reads the block of one executor guide, and the blocks are gone.
- `guides/executor-launch.test.ts` (1): the case reads the blocks to find the executor and the report commands, and the blocks are gone.
- `guides/orca-worker.test.ts` (3): each case checks that the block of one guide names no Orca worker, and the blocks are gone.
- `guides/questions-guards.test.ts` (2): the cases check the order of the steps in the block of the questions guide, and the block is gone.
- `guides/decision-record-duties.test.ts` (2): the cases check two sentences of the plan and briefing guides that existed only for the audit, and this branch deletes them.
- `prompts.test.ts` (3): the cases check sentences of the implementer prompts that existed only for the audit, and this branch deletes them.
- `retro-template.test.ts` (4): the cases check the section `## Steps` of the retro template, and this branch deletes it.

## Judgment calls from the independent review

- Line 92 of `README.md` still says that an implementer writes the number of its unit in the command. The implementer prompt no longer asks for a literal number, but the command still carries the trailer, so the sentence stays true.
- `oldTestLines()` keeps its parameter `publishOver`, although its only caller passes `true`. A later ticket of the epic rewrites `cstack publish`.
- The title of one case in `cstack/test/prompts.test.ts` says a little more than the case checks. The check itself is right.

## Notes

Nothing changes for the runs before the next release. The installed 0.7.0 keeps the audit. The epic plans no release before A3.

The plan file is `docs/plans/2026-12-15-249-remove-cstack-audit.md`.

Fixes #249
````

## Documentation

- Ticket comment on #249, which says what was removed, what moved and what went beyond the ticket: https://github.com/gambitl/claude-code-stack/issues/249
- Comment on #250, with the places that still name `cstack plan status` and `cstack plan section`: https://github.com/gambitl/claude-code-stack/issues/250
- Comment on #260, with the new state of the guides, the moved shell parser and `oldTestLines()`: https://github.com/gambitl/claude-code-stack/issues/260
- Decision record `docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md`: the status line now says that this ticket withdrew it, in commit dfaa42e6.
- `README.md`: written by unit 4, in commit 1699a97d.

## Executor notes

- My first report went out as an interim "failed" while the implementer of unit 1 still ran, because I tried to end my turn before it finished. The coordinator had to resume me.
- The line numbers that the plan gave for the guide-test deletions in unit 2 were approximate, so the implementer cut the cases by content.
- Two cases of `cstack/test/manifest.test.ts` failed after unit 1, because the retro guide and template still said `cstack audit`. They passed again after unit 3, as the plan expected.
- `cstack publish` pushed, then `gh pr create` refused the body ("Body is too long (maximum is 65536 characters)"), because the section of the checks listed every old case that fails on the new code. A fix commit caps each list at 50 items in `cstack/src/publish/section.ts`.

## Hand-off log

2026-12-15, executor run 1: moved #249 to "in progress" with `cstack tracker move`, which exited with 0. Built units 1 to 4 with fresh implementers, each with its `Cstack-Unit` commit. Reviewed the branch with four reviewers and fixed one finding, then ran the independent review, which changed nothing. The branch was already up to date with `main`. Documented the ticket, #250, #260 and ADR-RQG-C, drafted the pull request, and closed the build. The report is done.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

No question for you. Nothing in this ticket touches an architecture choice, a shared structure, the complexity or security beyond what the ticket already fixes.

**I will do this unless you say no.**

- `README.md` names `cstack audit` in three places that the ticket does not list: lines 57, 97 and 192. The epic says no README may still name a removed command, and no test reads the README. So I will fix these three too, and search the README for the audit before the push.
- The new status line of the record about the audit steps (ADR-RQG-C) will keep its current last sentence, which links to the record of plan format 4. The drafted line drops it.
- When `shell.ts` moves into the hook folder, I will rewrite its first comment. It still says that it finds `cstack` commands, but the hook uses it to find `git` commands.

**I checked it myself.** The hook starts through `cstack hook pre-tool-use`, never through a file path, and `cstack/dist/` is not in git. So moving the shell parser cannot break an installed hook or leave old built files in the branch.

#### Details

The README misses three mentions of the audit (non-blocking, because the epic's negative criterion of US-13 already decides the answer). Scope point 8 lists README lines 80, 84, 86, 87, 93 and 95. A search of the README finds three more. Line 57 says that the hook log writes `[masked]` in place of a secret "so `cstack audit` never shows the text of a command". The masking stays, because the graders of the eval case `hook-in-trial` read the log. So the sentence needs a reason that does not name the audit, such as "so the log never holds the text of a command". Line 97 says that `cstack publish` prints the lines of the old-test check "with the same words as `cstack audit`", and that clause goes. Line 192 says "`cstack audit` uses the same search", and that sentence goes. The mention scan of `cstack/test/manifest.test.ts` (line 37) reads only `cstack/skills/` and `cstack/guides/`, so no test would catch these lines. Without this point, the pull request would leave the README naming a command that no longer exists. A grep of `README.md` for `audit` before the push is enough; a new test is not needed for a one-time removal.

The status line of ADR-RQG-C loses a sentence (non-blocking). Line 3 of `docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md` today reads: "Status: accepted, 2026-11-23. Ticket #226 changed it in part on 2026-12-14. Version 4 of the plan format removed the unit lines that this record describes, see [ADR-PTP-B](ADR-PTP-B-plan-format-version-4.md)." The line drafted under `## Decisions` keeps the first two facts and drops the link to ADR-PTP-B. The status lines of the other records are free text with no test that reads them (the only tests that name `docs/decisions` are audit tests that go), so "withdrawn" is fine. The recommendation is to prepend the withdrawal and keep the three existing sentences as they are.

The header comment of the moved parser is stale (non-blocking). Lines 1 to 3 of `cstack/src/audit/shell.ts` say "Finds the `cstack` commands inside a shell command, without running it." After this ticket, `cstackCommands()` goes and the only users are `cstack/src/hook/git-rules.ts` (line 1) and `cstack/src/hook/run-records.ts` (line 3), which look for `git` and other programs. The comment should say that it finds the commands of the given programs. The code reviewers would catch it, but it is cheaper to write it right during the move.

The move of the parser is safe for the installed hook (checked). `cstack/skills/resolve-issue/hooks/hooks.json` starts the hook with `exec cstack hook pre-tool-use`. So no installed file path points into `src/audit/` or `dist/audit/`. `.gitignore` lists `cstack/dist/`, and `cstack/test/manifest-implemented.test.ts` reads `src/commands/`, so a stale local `dist/audit/` cannot make a test fail or reach the branch. A search of `cstack/src/` for "audit" outside the audit folder finds only `cli.ts`, `manifest.ts`, `plan/read.ts`, `commands/publish.ts` and the two hook imports, so no settings key or other code lives only for the audit.

Two points need no action. First, `cstack/test/skill-size.test.ts` (line 18) counts the first guide after `withoutBlock()`, so the count stays the same once the block and the call both go. Second, deleting the implementer rule "never a shell variable such as `$n`" is safe: a variable inside single quotes would reach git unexpanded, but the implementer still checks the trailer with `git log -1` (`cstack/skills/resolve-issue/agents/implementer.md`, line 39), and `cstack publish` reads the trailer from git (`cstack/src/plan/commits.ts`, line 77), so such a mistake fails loudly.

The locked decisions are cited and not reopened: the two new places of the shared pieces and the order #248, #249, #250 (CTO review block of the ticket), and the way back through reinstalling 0.7.0 (decision 8 of epic #245). I checked security, the data model, scale, failure and rollback, edge cases of the output, operations and cost, and reversibility, and found nothing to raise there.

### Open questions and answers

No question survived the filter. The ticket, its CTO review block, the epic's decisions and the brief of the run decide the scope, the two places of the shared pieces and the order of the tickets. The remaining choices have an obvious default, so they are written under `## Decisions` as assumptions not asked:

- Which rules around the sentences that name the audit go (non-blocking). Recommended answer: every rule whose only reason was the audit, as scope point 7 of the ticket says. Git and the plan of #226 show that reason for each one.
- Whether `oldTestLines()` keeps its second argument (non-blocking). Recommended answer: yes, because the ticket and the brief ask to change only the import in `cstack/src/commands/publish.ts`.
- How the moved cases of `oldTestLines()` test it without `cstack audit` (non-blocking). Recommended answer: direct calls on a temporary folder with a `publish.json`.
- The wording of the status line of ADR-RQG-C (non-blocking). Recommended answer: "withdrawn", with the date, the ticket link and the earlier history of the record.

The question round went to the user through the coordinator on 2026-12-15. The user picked the recommended option of each of its four questions:

- Fix the three other mentions of `cstack audit` in `README.md`, at lines 57, 97 and 192: "Oui, corrige-les (recommandé)". Accepted, the user, through the coordinator, 2026-12-15.
- Keep the current history of ADR-RQG-C in its new status line, after the withdrawal: "Oui, garde-le (recommandé)". Accepted, the user, through the coordinator, 2026-12-15.
- Rewrite the first comment of the shell parser when it moves to the hook folder: "Oui (recommandé)". Accepted, the user, through the coordinator, 2026-12-15.
- The five criteria under `## Negative criteria`: "Ils sont bons (recommandé)". Confirmed, the user, through the coordinator, 2026-12-15.

Before the answer, Orca sent one automatic message that said the coordinator stopped without answering. It was not the user's answer, so the run sent one message saying that it still waited.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
