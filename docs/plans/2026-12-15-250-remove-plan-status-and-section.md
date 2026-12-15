# Plan: #250 — A0-3: Remove cstack plan status and cstack plan section

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-15
Ticket: https://github.com/gambitl/claude-code-stack/issues/250
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/remove-plan-status-and-section
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-15T16:02:32+01:00
Ready for review at: 2026-12-15T16:22:25+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Delete two small commands that only read the plan file, and tell the agents to read the plan file directly instead.

- **What the title means**: `cstack` is the command-line tool of this repository. Today a run of the `resolve-issue` skill writes a long plan file, split into parts called units. `cstack plan status` prints which units already have a commit. `cstack plan section` prints one section of the plan file.
- **Why we are doing it**: Epic #245 removes the plan file. These two commands exist only for it, so every ticket that changes the plan would have to keep them working. An agent can read a section of a file with its own file reading tool, and it can ask git which units have a commit.
- **For the user**: `cstack` has two commands fewer, and the instructions of the agents name two commands fewer.

**Goal.** This ticket removes `cstack plan status` and `cstack plan section`, with their code, their manifest entries, their dispatch, their tests and every mention of them. Each guide or prompt that ran them now tells the agent to read the plan file with the Read tool, or to check the commits with git.

### Where things are today (read first)

* **The commands**: `cstack/src/commands/plan-status.ts` → `planStatus()` (line 23) prints each unit with its commits, through `listUnitCommits()` of `cstack/src/plan/commits.ts`. `cstack/src/commands/plan-section.ts` → `planSection()` (line 16) prints one section, from the headings that `readPlan()` found. Their entries in `cstack/src/manifest.ts` are at lines 115 to 123 and 124 to 131. Their dispatch is the `plan` group of `cstack/src/cli.ts`, with its imports at lines 13 and 14 and the group at lines 64 to 68. The `plan` group has no other command, so the whole group goes.
* **What stays**: `listUnitCommits()`, `locatePlan()` and `readPlan()` have other callers, such as `cstack publish`. `warnForMarkers()` in `cstack/src/temporary-patch.ts` (line 195) stays, because `warnForRun()` calls it (line 207). In `cstack/src/`, only the two command files, `cli.ts` and `manifest.ts` name the two commands. No message of the hook, of `cstack next` or of `cstack report submit` names them.
* **The guides and prompts that run them**: `cstack/guides/resolve-issue/build.md` line 31 asks the executor to run `cstack plan status` after each unit. The executor uses it to check that the unit has a commit with its line `Cstack-Unit: <n>`. `cstack/guides/resolve-issue/review.md` line 33 reads the section `Negative criteria` with `cstack plan section`. `cstack/skills/resolve-issue/agents/executor.md` line 28 prints a section again with `cstack plan section`, and its line 36 names `cstack plan status` for a resume. `cstack/skills/resolve-issue/agents/implementer.md` line 23 reads each section that its unit needs with `cstack plan section`.
* **The plain way already in use**: Line 28 of `executor.md` already reads the plan without a command. `grep -n '^## History' <plan file>` gives the line of a heading, and the Read tool reads up to that line with a limit. The same pattern, with an offset and a limit, reads any section.
* **The README**: `README.md` line 80 counts the commands. Lines 89 and 90 describe the two commands, and lines 93 and 95 name them.
* **Tests that only cover these commands**: `cstack/test/plan-status.test.ts` and `cstack/test/plan-section.test.ts` test nothing else.
* **Other tests that name them**: In `cstack/test/`, these parts change: `marker-warning.test.ts` (lines 7 and 8, lines 75 to 81 and lines 89 to 102), `cli.test.ts` (lines 288 to 298, and the case at line 328 that "still answers cstack plan status") and `manifest.test.ts` (line 114, the count of built commands). In `cstack/test/guides/`, these parts change too: `build-helpers.test.ts` (lines 24 to 28 and 77 to 81), `review-negative-criteria.test.ts` (line 18) and `executor-bookkeeping.test.ts` (line 22). `hook.test.ts` (lines 861, 862 and 868) and `temporary-patch.test.ts` (lines 193 and 196) use the names only as sample text, so they keep passing.
* **The scan of command mentions**: `cstack/test/manifest.test.ts` (lines 36 to 41) scans every guide and every prompt. It fails on any mention of a `cstack` command that the manifest no longer holds. `node cstack/scripts/check-wording.ts <draft> <place>` runs the same scan on a draft sentence.
* **Order with the other tickets of A0**: The block of mandatory steps of `build.md` (line 7) and the fixture `cstack/test/fixtures/steps-block/guides/resolve-issue/build.md` (line 3) name `cstack plan status`. `cstack/test/manifest.test.ts` (lines 177 to 184) refuses a block step that names a command that does not exist. The fake guides of `cstack/test/audit.test.ts` expect lines about `cstack plan status`. #249 deletes all of these. `cstack/test/e2e/resolve-issue.test.ts` runs both commands (lines 385 and 395), and #248 deletes it.
* **Specification**: US-11 of `docs/projects/agents-run-the-ticket.md`, AC5 and AC (negative). AC5 gives the last ticket of A2 every command that exists only for the plan file. The maintainer decided on 2026-12-15 to remove these two earlier, in milestone A0.

### Scope

1. Delete `cstack/src/commands/plan-status.ts` and `cstack/src/commands/plan-section.ts`. Delete their two entries in `cstack/src/manifest.ts`, and the `plan` group with its two imports in `cstack/src/cli.ts`.
2. Rewrite step 5 of `build.md` (line 31). After each unit, the executor checks with `git log` that the branch has a commit whose message holds the line `Cstack-Unit: <n>` of that unit. Keep the rest of the step.
3. Rewrite line 33 of `review.md`, line 28 of `executor.md` and line 23 of `implementer.md`. Each one tells the agent to find the line of the heading with `grep -n`, then to read the section with the Read tool, with an offset and a limit. Rewrite line 36 of `executor.md` so that it checks the commits with `git log`.
4. Check each new sentence with `node cstack/scripts/check-wording.ts <draft> <place>` before you fix its words, as the conventions file says.
5. Update `README.md`. Delete lines 89 and 90, change the count of commands at line 80, and remove the two names at lines 93 and 95.
6. Delete `plan-status.test.ts` and `plan-section.test.ts`. Update the cases of the other tests listed above. Change the sample text of `hook.test.ts` and `temporary-patch.test.ts` to a command that still exists, so that no test names a removed command.

### Acceptance (TDD)

* `cstack/test/cli.test.ts`: the case at line 328 now expects `cstack plan status` and `cstack plan section` to exit with 2, with the words `unknown command "plan"`. It fails before the removal.
* `cstack/test/manifest.test.ts`: the command list holds thirteen built commands, which is two fewer than after #249. It fails first. The mention scan of the skills and guides passes.
* `cstack/test/guides/build-helpers.test.ts`: the build guide asks for a check with `git log` of the line `Cstack-Unit: <n>` after each unit. It names no `cstack plan` command.
* `cstack/test/guides/review-negative-criteria.test.ts` and `cstack/test/guides/executor-bookkeeping.test.ts`: the new sentences read the section with the Read tool.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: no file under `cstack/guides/` or `cstack/skills/`, and no line of `README.md`, names `cstack plan status` or `cstack plan section`.

**Size: S** · Blocked by: #249 · Feeds: #252

---

### CTO review — this ticket runs after #249, and nothing replaces the two commands (2026-12-15)

1. This ticket starts after #249 and #248 have merged. Before that, the removal of the manifest entry breaks the check of the blocks of mandatory steps, the audit tests and the end-to-end test of a whole run. Those two tickets delete all three.
2. No new `cstack` command and no new script replaces the two commands. The agents use the Read tool and git, which they already have.


### Decisions already taken upstream

These decisions come from the body of epic #245, "Agents run the ticket" (https://github.com/gambitl/claude-code-stack/issues/245).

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

**ADRs that the epic names.**

- ADR-MFR-A, "Results of the baseline measure": `docs/decisions/ADR-MFR-A-results-of-the-baseline-measure.md`.
- ADR-PTP-B, "Plan format version 4": `docs/decisions/ADR-PTP-B-plan-format-version-4.md`. ADR-ART-A will replace it.
- ADR-SIC-B, "Where the run state lives and how its formats are versioned": `docs/decisions/ADR-SIC-B-run-state.md`. ADR-ART-B will amend it.
- ADR-ART-A, "The page replaces the plan file", to be written in A1 (#253).
- ADR-ART-B, "What the run state holds", to be written in A1 (#252).
- ADR-ART-C, "When a run stops for the maintainer", to be written in A1 (#251).
- ADR-ART-D, "The shape of a run", to be written in A1 (#251).
- ADR-ART-E, "Results of step 3", to be written in A3 (#266).

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. `cstack/test/cli.test.ts`: the case at line 328 now expects `cstack plan status` and `cstack plan section` to exit with 2, with the words `unknown command "plan"`. It fails before the removal.
2. `cstack/test/guides/build-helpers.test.ts`: the build guide asks for a check with `git log` of the line `Cstack-Unit: <n>` after each unit. It names no `cstack plan` command.
3. Negative: no file under `cstack/guides/` or `cstack/skills/`, and no line of `README.md`, names `cstack plan status` or `cstack plan section`.

## Dependencies

clear

## Code mapping

The line numbers below are those of `main` at commit `fac08402`, after #248 and #249 merged. Many of them differ from the ticket.

**Entry points of the two commands.** `cstack/src/commands/plan-status.ts` holds `planStatus()` and the exported constant `PLAN_STATUS_USAGE`, which no other file uses. `cstack/src/commands/plan-section.ts` holds `planSection()`. `cstack/src/cli.ts` imports both at lines 12 and 13, and the `plan` entry of `HANDLERS` sits at lines 62 to 66. `cstack/src/manifest.ts` holds the two entries at lines 100 to 108 and 109 to 116. Both use `planCommand()`, which other entries still use, so `planCommand()` stays.

**How an unknown command answers.** `run()` in `cstack/src/cli.ts` calls `unbuiltRefusal()` first, then the handler of a built command. A first word with no handler gets `unknown command "<word>"` and exit code 2, followed by the usage text. So `cstack plan status` and `cstack plan section` answer `unknown command "plan"` once the entries and the handler are gone.

**What stays.** `listUnitCommits()` has four other callers: `cstack publish`, `publish/old-tests.ts`, `report/reports.ts` and `run-progress.ts`. `locatePlan()` and `readPlan()` have many other callers. `warnForMarkers()` stays, because `warnForRun()` calls it and `temporary-patch.test.ts` tests it. `warnForRun()` stays, because `cstack next`, `cstack measure` and `cstack report submit` call it. The field `headings` of `PlanRead` in `cstack/src/plan/read.ts` has no reader in `src/` once `plan-section.ts` goes, but `cstack/test/plan/read.test.ts` (line 238) tests it. The plan reader goes in the last ticket of A2, #263, so this ticket leaves it.

**The catch of `warnForRun()`.** `warnForRun()` in `cstack/src/temporary-patch.ts` (line 205) catches the error of `runFolder()` for a plan file name that has no run folder, such as `_draft.md`. Commit `7d7e6981` added that catch for `cstack plan section`. The case "cstack plan section still works for a plan file name that has no run folder" of `cstack/test/marker-warning.test.ts` (line 89) is its only test. `cstack measure` still reads any plan file by its path and calls `warnForRun()`, so the catch still matters there.

**Guides and prompts.** Step 5 of `cstack/guides/resolve-issue/build.md` is now line 20. The sentence about the negative criteria of `cstack/guides/resolve-issue/review.md` is now line 22. In `cstack/skills/resolve-issue/agents/executor.md`, the reading rule is line 28 and the resume paragraph is line 36. In `cstack/skills/resolve-issue/agents/implementer.md`, the reading rule is in step 1, line 23. `implementer-escalation.md` points to `implementer.md` and names neither command. The plain way already in use is line 28 of `executor.md`: `grep -n '^## History' <plan file>` finds the line of a heading, and the Read tool reads with a limit.

**README.** `README.md` line 81 counts fifteen commands. Lines 88 and 89 describe the two commands. Line 92 says that `cstack plan status` reads the trailer line, and line 94 lists `plan status` and `plan section` among the commands that warn about a marker.

**Tests that name the commands.** `cstack/test/plan-status.test.ts` and `cstack/test/plan-section.test.ts` test only these commands. `cstack/test/marker-warning.test.ts` imports both (lines 7 and 8) and has three cases about them (lines 75, 79 and 89). `cstack/test/cli.test.ts` names the `plan` group in "the plan and report groups" (line 302), uses `plan` and `status` as sample words in the two cases of `dispatchSubcommand` (lines 320 and 329), and runs `cstack plan status` in "the removed unit commands" (lines 339 to 347). `cstack/test/manifest.test.ts` counts fifteen built commands (lines 112 and 113), and uses `cstack plan status --json` as sample text for `extractMentions()` (line 55). `cstack/test/guides/build-helpers.test.ts` expects the old step 5 (lines 24 to 28 and 77 to 81). `cstack/test/guides/review-negative-criteria.test.ts` expects the old command (line 18). `cstack/test/guides/executor-bookkeeping.test.ts` expects the old sentence (line 22). `cstack/test/prompts.test.ts` (line 126) checks only that the resume paragraph of the executor names `git status`.

**Sample text.** `cstack/test/hook.test.ts` uses the two commands as sample text at lines 861, 862 and 868. `cstack/test/temporary-patch.test.ts` uses `cstack plan status: ` as a sample prefix at lines 193 and 196. `cstack/test/hook-shell.test.ts` uses `cstack plan section Decisions` as sample text at line 33. #249 created that file from the old `audit-shell.test.ts`, so the ticket did not list it.

**Scan of command mentions.** `cstack/test/manifest.test.ts` (lines 35 to 40) scans every file under `cstack/skills/` and `cstack/guides/`. It fails on a mention of a command that the manifest no longer holds. So the removal of the entries and the rewrite of the guide and prompt sentences must land in the same commit.

**Files that other runs change at the same time.** #242 changes `cstack/src/temporary-patch.ts`, its tests and the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md`. It may also change the text of code 5 of `cstack publish` in `cstack/src/manifest.ts`. This ticket touches only lines 193 and 196 of `cstack/test/temporary-patch.test.ts`, and only the two entries of `cstack/src/manifest.ts`.

**Risks.** `cstack/src/manifest.ts`, `cstack/src/cli.ts` and `cstack/test/cli.test.ts` changed in each of the last three removals (#226, #248 and #249), so a conflict with a parallel branch is possible there. The guides and prompts changed often too. Each new sentence can break a wording test, so each goes through `node cstack/scripts/check-wording.ts` first. `cstack/node_modules` was missing in this worktree, and `npm ci` installed it.

**Governing decisions.** The section "CTO review" of the ticket says that nothing replaces the two commands. The `WHY:` comment of `warnForRun()` says that "some commands accept any plan file name". The `WHY:` comment at the top of `plan-section.ts` goes with the file. No ADR names the two commands. `docs/projects/` and `docs/releases/` name them as history, and they stay as they are.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- A first word that has no handler gets the message `unknown command "<word>"` and exit code 2. Source: `cstack/src/cli.ts`, line 101: "if (!first.startsWith("-")) return fail(io, `unknown command "${first}"`);"
- The `plan` group of the dispatch holds only the two commands that go. Source: `cstack/src/cli.ts`, line 62: "plan: (args, io) =>"
- The manifest entry of `cstack plan status` is the one with this usage line. Source: `cstack/src/manifest.ts`, line 101: "usage: "cstack plan status [--plan <file>] [--json]","
- The manifest entry of `cstack plan section` is the one with this usage line. Source: `cstack/src/manifest.ts`, line 110: "usage: "cstack plan section <name> [--plan <file>]","
- The manifest test counts fifteen built commands today, so the new count is thirteen. Source: `cstack/test/manifest.test.ts`, line 113: "expect(COMMANDS.filter((c) => c.built)).toHaveLength(15);"
- The mention scan reads every file under `cstack/skills/` and `cstack/guides/`. Source: `cstack/test/manifest.test.ts`, line 36: "expect(scan([join(root, "skills"), join(root, "guides")], root)).toEqual([]);"
- `cstack publish` counts a unit as built through the `Cstack-Unit` trailer, read with this format of `git log`. Source: `cstack/src/plan/commits.ts`, line 77: ""--format=%H%x1f%(trailers:key=Cstack-Unit,valueonly,separator=%x1f)%x1e","
- `cstack` reads the unit commits against the upstream of the target branch when one exists. Source: `cstack/src/plan/commits.ts`, line 33: "return upstream.status === 0 && upstream.stdout.trim() ? upstream.stdout.trim() : targetBranch;"
- The close of the build phase refuses a unit that has neither a commit with its trailer nor a `Blocked` line, so the removal of `cstack plan status` takes away no guard. Source: `cstack/src/phases.ts`, line 168: ".filter((unit) => unit.blocked === undefined && !commits.units[unit.number]?.length)"
- `cstack publish` calls `listUnitCommits()`, so that function stays. Source: `cstack/src/commands/publish.ts`, line 98: "problems.push(...buildDone({ plan, commits: listUnitCommits(root, target) }));"
- `warnForRun()` skips the warning for a plan file name that has no run folder. Source: `cstack/src/temporary-patch.ts`, line 209: "if (!(error instanceof RunStateError)) throw error;"
- `cstack measure` still calls `warnForRun()`, so the catch of `warnForRun()` still matters. Source: `cstack/src/commands/measure.ts`, line 45: "warnForRun(io, "cstack measure: ", moments.root, plan);"
- A plan file name that starts with an underscore, such as `_draft.md`, has no run folder. Source: `cstack/src/run-state.ts`, line 100: "const PLAN_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;"
- The field `headings` of the parsed plan is still tested, so it stays until the plan reader goes. Source: `cstack/test/plan/read.test.ts`, line 238: "const texts = plan.headings.map((heading) => heading.text);"
- The README counts fifteen commands today. Source: `README.md`, line 81: "`cstack` has fifteen commands. Run `cstack` with no argument to see how to call each one."

## Decisions

- Remove `cstack plan status` and `cstack plan section` in milestone A0, before the build of epic #245. The user chose this on 2026-12-15, so do not ask it again. (2026-12-15, from the brief of the run)
- The three first tickets of milestone A0 run in this order: #248, then #249, then #250. #248 and #249 have merged. The user chose this order on 2026-12-15, so do not ask it again. (2026-12-15, from the brief of the run)
- Nothing replaces the two commands. No new `cstack` command and no new script take their place. The agents read the plan file with the Read tool and check the commits with git, which they already have. Do not ask about this again. (2026-12-15, from the brief of the run and the section "CTO review" of the ticket)
- AC5 of US-11 of the specification gives these two commands to the last ticket of A2. The maintainer decided after the specification to remove them in A0 instead, so that criterion does not hold this ticket back. (2026-12-15, from the brief of the run)
- #249 removed `cstack audit`, the blocks of mandatory steps at the top of the guides, `cstack/test/audit.test.ts` and the fixture `steps-block`. #248 removed `cstack/test/e2e/resolve-issue.test.ts`. So the parts of the ticket under "Order with the other tickets of A0" are already done on `main`, and nothing is left to do for them here. (2026-12-15, from the brief of the run and a comment of the maintainer on the ticket)
- The line numbers of the ticket may have moved, because #249 changed many of the same files. Find each place by its content, never by its line number. (2026-12-15, from the brief of the run)
- `README.md` has a line about the commit trailer that says an implementer writes the number of its unit in the command, although the implementer prompt no longer asks for a literal number. Do not change that line without a look at what the implementer prompt says today. (2026-12-15, from a comment of the maintainer on the ticket)
- This ticket adds cases that fail on the old code: `cstack plan status` and `cstack plan section` are unknown commands, and the manifest lists thirteen commands. So `## Implementation units` has no `No new behaviour:` line, and `cstack publish` proves the ticket with these cases at the push. (2026-12-15, from the brief of the run)
- `cstack publish` runs the old version of each changed or deleted test file on the new code. The old tests of the two commands will fail there, because the commands are gone. Such a failure is information for the pull request, and it never blocks the push. The pull request says what `cstack publish` really printed, never a forecast, and explains each failure in one sentence. (2026-12-15, from the brief of the run)
- When `cstack publish` exits with an error, follow the publish guide, and send the problem to the coordinator before you do anything else. Never fix `cstack` in this branch to get past it, and never publish with the build of this branch. (2026-12-15, from the brief of the run)
- Tickets #242, #243 and #251 run at the same time as this one, each in its own worktree. #242 changes `cstack/src/temporary-patch.ts` and its tests, and the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md`. In `cstack/test/temporary-patch.test.ts`, change only the sample text that the ticket names. (2026-12-15, from the brief of the run)
- #242 may change the text of code 5 of `cstack publish` in `cstack/src/manifest.ts`. In that file, change only the two entries that go. (2026-12-15, from the brief of the run)
- The user leads like a CTO, without micromanagement. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. A ticket that reaches its pull request with no question is the normal case. This ticket removes two commands and rewrites the sentences that ran them, so none of these topics should come up unless something appears that the ticket did not foresee. (2026-12-15, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-15, from the brief of the run)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. Never change `.cstack/settings.json` in this branch. (2026-12-15, from the brief of the run)
- Commit the README apart from the code. A commit that changes code, prompts or tests uses its layer label as scope, such as `fix(cli): ...`, and a fix after a review keeps that scope. (2026-12-15, from the brief of the run and the conventions file `CLAUDE.md`)
- A unit that removes a command also removes every mention of it in the guides and the prompts, in the same commit. `cstack/test/manifest.test.ts` scans every guide and prompt for commands that the manifest no longer holds, so the suite fails between two commits that split them. The README is the one exception, because the conventions file asks for it in its own commit. (2026-12-15, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-15, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-15, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer writes its code and tests in the order it likes, runs the tests of its unit, and commits with plain git, with the trailer `Cstack-Unit: <n>`. (2026-12-15, from the brief of the run)
- This branch removes `cstack plan status` and `cstack plan section` from the source, but the installed `cstack` 0.7.0 still has them, and `cstack audit` too. Follow the installed guides as they are, including the steps that run these commands. This branch does not change the tool that runs it. (2026-12-15, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-15, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-15, from the brief of the run)
- The retrospective lists each refusal or question of the hook, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` 0.7.0 did. The retrospective is written before the push, so each refusal of `cstack publish` goes in the `worker_done` message instead. (2026-12-15, from the brief of the run)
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
- Never use `git stash` to see a test fail on the old code, because the hook refuses it and the stash is shared by every worktree. Run the new test before you change the code instead. (2026-12-15, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-15, from the brief of the run)
- Before a helper reports, it waits until each background task that it started has finished, such as a test run. The same holds for the executor before its report. The prompt of each helper that runs tests says this. (2026-12-15, from the brief of the run)
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts`. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-15, from the brief of the run)
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-15, from the brief of the run)
- Four runs share this machine, so their test runs often go at the same time, and a case can pass its five-second timeout of vitest with no bug. When one test file fails during a full run, run it alone before you look for a bug. The full `npm test` takes about 90 seconds, so give it a shell timeout above two minutes. (2026-12-15, from the brief of the run and the conventions file `CLAUDE.md`)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts` on the new sentence, because the script does not cover them. (2026-12-15, from the conventions file `CLAUDE.md`)
- No test names `cstack plan status` or `cstack plan section` as sample text. Change each such sample to a command that still exists, such as `cstack next` or `cstack report submit`. This covers the places that the ticket names, in `cstack/test/hook.test.ts` and `cstack/test/temporary-patch.test.ts`. It also covers three places that the ticket missed: `cstack/test/hook-shell.test.ts` (line 33), the sample of `extractMentions()` in `cstack/test/manifest.test.ts` (line 55), and the sample words `plan` and `status` of the two `dispatchSubcommand` cases in `cstack/test/cli.test.ts`. The case of `cstack/test/cli.test.ts` that checks that the two commands are unknown is the only test that names them in full. A test that checks that a guide or prompt no longer names them looks for the words `cstack plan`. (2026-12-15, an assumption not asked, from scope point 6 of the ticket)
- In `cstack/test/temporary-patch.test.ts`, change only the sample prefix `cstack plan status: ` at lines 193 and 196, and change nothing else in that file, because #242 changes it at the same time. (2026-12-15, from the brief of the run)
- Keep the test of the catch of `warnForRun()` for a plan file name that has no run folder. Rewrite the case "cstack plan section still works for a plan file name that has no run folder" of `cstack/test/marker-warning.test.ts` so that it runs `cstack measure` on `docs/plans/_draft.md`, because `cstack measure` still calls `warnForRun()` with any plan file name. The case checks that the command prints no marker warning and does not fail on the name. Do not change `cstack/src/temporary-patch.ts`. (2026-12-15, an assumption not asked)
- Delete the two cases "cstack plan status prints the warning and goes on" and "cstack plan section prints the warning and goes on" of `cstack/test/marker-warning.test.ts`, with the two imports. (2026-12-15, an assumption not asked, from scope point 6 of the ticket)
- In "the plan and report groups" of `cstack/test/cli.test.ts`, remove the row of the `plan` group, keep the row of the `report` group, and name the block after the report group only. (2026-12-15, an assumption not asked)
- In "the removed unit commands" of `cstack/test/cli.test.ts`, the case runs `cstack plan status` and `cstack plan section` and expects exit code 2 with the words `unknown command "plan"`, beside the five unit commands. Its title no longer says that it "still answers cstack plan status". (2026-12-15, from the acceptance of the ticket)
- Leave the field `headings` of `PlanRead` and the type `PlanHeading` in `cstack/src/plan/read.ts`. `cstack/test/plan/read.test.ts` tests them, and the last ticket of A2 (#263) removes the plan reader. (2026-12-15, an assumption not asked)
- Step 5 of the build guide checks the unit with the same `git log` format that `cstack publish` reads, the trailer `Cstack-Unit` of each commit between the remote copy of the target branch and `HEAD`. The command is `git log --format='%h %(trailers:key=Cstack-Unit,valueonly,separator=%x2C)' origin/<target branch>..HEAD`, which lists each commit of the branch with the number of its unit, one line per commit. It compares with `origin/<target branch>` and never with the local target branch, because `cstack` compares with the upstream of the target branch too, and a stale local `main` would show the unit commits of older tickets. The resume paragraph of `executor.md` uses the same command. (2026-12-15, the user, through the coordinator)
- The guides and prompts ship to every repository that uses `cstack`, and the target branch is not always `main`. So each new sentence names the remote copy of the target branch of the plan, written `origin/<target branch>`, and never `main` written out. A test that checks such a sentence follows the same rule. (2026-12-15, from the coordinator)
- The three negative criteria under `## Negative criteria` stay as the ticket writes them. (2026-12-15, the user, through the coordinator)
- Delete the sentence "Every `cstack` command below takes `--plan <plan file>`, with the plan file path you received." of `cstack/skills/resolve-issue/agents/implementer.md`. Once step 1 reads the sections with the Read tool, the implementer runs no `cstack` command, and the prompt names only `cstack publish` as the command that counts the unit. (2026-12-15, an assumption not asked)
- The sentences of `review.md`, `executor.md` and `implementer.md` that printed a section tell the agent to find the line of each heading with `grep -n '^##' <plan file>`, then to read the section with the Read tool, with an offset and a limit. The pattern `^##` finds the level-2 headings and the level-3 headings, such as `### Unit <n>: <name>` and `### Scope`. (2026-12-15, an assumption not asked, from scope point 3 of the ticket)
- In `README.md`, rewrite the line about the commit of an implementer in two ways. Replace "with the number of its unit written in the command" by words that say the number of its unit takes the place of `<n>`, because the implementer prompt no longer asks for a literal number. Replace the sentence "`cstack plan status` reads that line to know which unit a commit belongs to." with the same sentence about `cstack publish`, which reads that line now. The maintainer asked for a look at that line before any change. (2026-12-15, an assumption not asked, from a comment of the maintainer on the ticket)
- In `README.md`, the count of commands becomes thirteen, the two lines that describe the commands go, and the list of the commands that warn about a marker becomes "`cstack next`, `measure` and `report submit`". Add no sentence that says the two commands left. #249 added none for `cstack audit`. (2026-12-15, an assumption not asked)
- `docs/projects/`, `docs/releases/`, `docs/decisions/` and the older plans and retrospectives keep their mentions of the two commands, because they record history. (2026-12-15, an assumption not asked)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Give the pull request with its link and the state of its checks, or the reason the run stopped, and the path of the retrospective. If the user still has something to do, such as reviewing or merging, say so. Stay available after it, because the coordinator may ask to update the branch after another pull request merges. (2026-12-15, from the brief of the run)

## Architecture

The approach is locked and the change is small. The ticket and its section "CTO review" fix what goes and what replaces nothing, so no architecture choice remains.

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

### Unit 1: Remove the two commands and read the plan with the Read tool and git

- Minimum code: Delete `cstack/src/commands/plan-status.ts`, `cstack/src/commands/plan-section.ts`, `cstack/test/plan-status.test.ts` and `cstack/test/plan-section.test.ts`. Delete the two entries of `cstack/src/manifest.ts` whose usage lines start with `cstack plan status` and `cstack plan section`, and change nothing else in that file. Delete the `plan` entry of `HANDLERS` in `cstack/src/cli.ts`, with the imports of `planSection` and `planStatus`. In the same commit, rewrite the five places of the guides and prompts with the exact text of the notes below, and delete the sentence of `implementer.md` that the notes name. Update the tests as the notes say. The tests check that `cstack plan status` and `cstack plan section` answer `unknown command "plan"` with exit code 2, that the manifest holds thirteen built commands, that each new sentence is in its guide or prompt, and that no guide or prompt names `cstack plan`.
- Refactor: none
- Commit message: feat(cli): remove cstack plan status and cstack plan section, and read the plan with the Read tool and git
- Depends on: none

The removal and the new sentences must be in the same commit, because `cstack/test/manifest.test.ts` fails on a guide or prompt that names a command that the manifest no longer holds.

**The five places of the guides and prompts.** Find each place by its content. Replace only the words named here, and keep every other sentence of the paragraph or step as it is.

In `cstack/guides/resolve-issue/build.md`, step 5 of "Build the units" becomes this whole step:

```text
5. After each unit, run `git log --format='%h %(trailers:key=Cstack-Unit,valueonly,separator=%x2C)' origin/<target branch>..HEAD` before you start the next unit. `<target branch>` is the `Target branch` of the plan header. The command lists each commit of the branch with the unit number of its line `Cstack-Unit`. Check that the unit is done, with a commit that carries its line `Cstack-Unit: <n>`. When it is not done, treat the report as stuck and escalate the unit. An implementer may change files that its unit does not name.
```

In `cstack/guides/resolve-issue/review.md`, the sentence "Read them with `cstack plan section "Negative criteria" --plan <plan file>`, and paste the lines of the section, word for word, into the brief of each of them." becomes these two sentences:

```text
Find the line of the heading `## Negative criteria` with `grep -n '^##' <plan file>`. Read the section with the Read tool, with an offset and a limit, and paste the lines of the section, word for word, into the brief of each of them.
```

In `cstack/skills/resolve-issue/agents/executor.md`, the sentence "When you need a section again, or a section of the History part that a guide asks for, print it with `cstack plan section <name> --plan <plan file>`." becomes these two sentences:

```text
When you need a section again, or a section of the History part that a guide asks for, find the line of its heading with `grep -n '^##' <plan file>`. Then read only that section with the Read tool, with an offset and a limit.
```

In the same file, the sentence "`cstack plan status --plan <plan file>` shows which units have a commit with their line `Cstack-Unit: <n>`." at the end of the paragraph that starts "To resume after an interruption" becomes this sentence:

```text
`git log --format='%h %(trailers:key=Cstack-Unit,valueonly,separator=%x2C)' origin/<target branch>..HEAD` shows which units have a commit with their line `Cstack-Unit: <n>`.
```

In `cstack/skills/resolve-issue/agents/implementer.md`, step 1 of "How you work", the sentence "Then read only these sections of the plan, each with `cstack plan section <name> --plan <plan file>`: `Unit <n>`, `Decisions`, `Architecture`, `Code mapping`, `Where things are today`, `Scope`, `Acceptance`, and the CTO review block when the ticket has one." becomes these two sentences:

```text
Then read only these sections of the plan: `Unit <n>`, `Decisions`, `Architecture`, `Code mapping`, `Where things are today`, `Scope`, `Acceptance`, and the CTO review block when the ticket has one. Find the line of each heading with `grep -n '^##' <plan file>`, and read each section with the Read tool, with an offset and a limit.
```

In the same file, delete the paragraph "Every `cstack` command below takes `--plan <plan file>`, with the plan file path you received." with one of the empty lines around it.

`node cstack/scripts/check-wording.ts` found no problem in any of these sentences on 2026-12-15.

**The tests.**

- `cstack/test/cli.test.ts`: in "the removed unit commands", the case keeps the five unit commands and also runs `["plan", "status", "--cstack-unknown-flag"]` and `["plan", "section", "--cstack-unknown-flag"]`. It expects exit code 2 and the words `unknown command "plan"` for each. The unknown flag keeps the old code from running the real command when `cstack publish` runs this case on it. Its title no longer says that it "still answers cstack plan status". In "the plan and report groups", remove the row of `plan` and name the block after the report group only. In the two cases of `dispatchSubcommand`, use the group `report` and the word `submit` in place of `plan` and `status`.
- `cstack/test/manifest.test.ts`: the count of built commands becomes 13, and the title says thirteen. The sample of "stops a mention at a pipe" names a command that still exists, such as `cstack tracker read 12 | jq --raw-output`, with the expected mention that `extractMentions()` returns for it.
- `cstack/test/marker-warning.test.ts`: delete the imports of `planSection` and `planStatus` and the two cases "cstack plan status prints the warning and goes on" and "cstack plan section prints the warning and goes on". Rewrite the case "cstack plan section still works for a plan file name that has no run folder" so that it runs `cstack measure` on `docs/plans/_draft.md`, as the case "cstack measure prints the warning and goes on" runs it. It checks that the command prints no marker warning and that the name does not make it fail with the error of the run folder.
- `cstack/test/guides/build-helpers.test.ts`: the case "checks the plan status after each unit" becomes a check of the first sentence of the new step 5, word for word. The case "names no cstack unit command and still names cstack plan status" becomes a check that the build guide names neither `cstack unit` nor `cstack plan`, that the part "Build the units" holds `origin/<target branch>..HEAD`, and that it does not hold `origin/main`.
- `cstack/test/guides/review-negative-criteria.test.ts`: the expectation of the old command becomes an expectation of the two new sentences, word for word.
- `cstack/test/guides/executor-bookkeeping.test.ts`: the old sentence of the list `SENTENCES` becomes the two new sentences.
- `cstack/test/prompts.test.ts`: the case "runs git status when it resumes" also checks that the resume paragraph holds `origin/<target branch>..HEAD` and does not hold `cstack plan`. A new case of the implementer prompt checks the two new sentences of step 1, word for word, and checks that the prompt names no `cstack plan` command and no longer holds "Every `cstack` command below takes".
- `cstack/test/hook.test.ts`: at lines 861, 862 and 868, replace `cstack plan status` and `cstack plan section Decisions` with commands that still exist, such as `cstack next` and `cstack report submit done`, and keep the rest of each command and the expectations as they are.
- `cstack/test/temporary-patch.test.ts`: at lines 193 and 196 only, replace the prefix `cstack plan status: ` with `cstack next: `.
- `cstack/test/hook-shell.test.ts`: at line 33, replace `P=$(cstack plan section Decisions)` with a command that still exists, such as `P=$(cstack guide plan)`, and expect its words.

Run `npm run typecheck` in `cstack/`, then every test file that this unit changes, then `cstack/test/manifest-implemented.test.ts`, `cstack/test/skill-size.test.ts`, `cstack/test/e2e/no-orca.test.ts` and every file under `cstack/test/guides/`. Before the commit, `git grep -n -E 'plan status|plan section|planStatus|planSection' -- cstack/src cstack/guides cstack/skills cstack/test` finds only the case of `cstack/test/cli.test.ts` that checks that the two commands are unknown.

### Unit 2: Remove the two commands from the README

- Minimum code: In `README.md`, change "`cstack` has fifteen commands." to "`cstack` has thirteen commands.". Delete the two lines that start "- `cstack plan status` prints" and "- `cstack plan section <name>` prints". In the line that starts "- An implementer commits its own unit.", replace "with the number of its unit written in the command. `cstack plan status` reads that line to know which unit a commit belongs to. `cstack publish` checks the tests of the whole ticket at the push." with "with the number of its unit in place of `<n>`. `cstack publish` reads that line to know which unit a commit belongs to. It also checks the tests of the whole ticket at the push.". In the line that starts "- `cstack next`, `measure`, `plan status`", replace "`cstack next`, `measure`, `plan status`, `plan section` and `report submit` only warn" with "`cstack next`, `measure` and `report submit` only warn". No test reads these lines.
- Refactor: none
- Commit message: docs: remove cstack plan status and cstack plan section from the README
- Depends on: 1

Before the commit, `grep -n -E 'plan status|plan section' README.md` finds nothing.

## Documentation duties

- README: applies, written to `README.md` by unit 2.
- Decision record: does not apply. The ticket follows AC4 of US-13 and its section "CTO review", and it makes no new technical choice.
- Specification page: does not apply. AC4 of US-13 in `docs/projects/agents-run-the-ticket.md` already says that the two commands go.
- Comment on the ticket: applies, written to #250 in the document phase.
- Comment on the dependent ticket: applies, written to #252, which adds the option `--run`, in the document phase.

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

**Impact notes.** `listUnitCommits()`, `locatePlan()`, `readPlan()`, `warnForRun()` and `warnForMarkers()` still have callers, so they stay. The `headings` field of the plan reader stays because `cstack/test/plan/read.test.ts` tests it. A search for the removed names in `cstack/src`, `cstack/guides`, `cstack/skills` and `cstack/test` finds only the case of `cstack/test/cli.test.ts` that checks that both commands are unknown. `docs/` keeps its mentions as history.

**Findings.**
- Correctness and security reviewers, confidence 85: no test fails when the README names the two removed commands again, so the README half of negative criterion 3 had no test. Fixed in commit 364d142a with `cstack/test/readme-removed-commands.test.ts`, which also checks the count of thirteen commands.
- Conventions and simplicity reviewers: no finding.
- Below the threshold, declined: the new `git log` command uses `origin/<target branch>` and fails without a remote. The user chose this on 2026-12-15 (see Decisions). The pattern `^##` also matches `###` headings. This is also a recorded decision.
- Below the threshold, declined: the target branch sits unquoted in the `git log` command of the guides. The plan header is written inside the same workflow, so the trust level does not change.


Independent review: none. The reviewer changed nothing and found no bug. It raised two judgment calls for the pull request. First, commit 3cbb4ade deletes the two command files while `cli.ts` still imports them, so that commit alone does not compile and a `git bisect` can stop on it. Second, the new guide sentences compare against `origin/<target branch>`, so they fail in a repository with no remote called `origin`. The user chose this on 2026-12-15.

## Briefing

### What you should know about what was built

The two commands are gone, with their code, their manifest entries, their tests and every mention in the guides, the prompts and the README. The agents now find a section of the plan with `grep -n`, read it with the Read tool, and check the commits of a unit with `git log`. This does what the ticket asked. The type check and the 30 test files that this branch touches pass, and the only remaining mentions of the two names are the tests that check they are gone.

**What you need to do.**

- Tickets #243 and #251 run beside this one and may change the same guides. Whichever pull request merges second, update it with `main` and run the tests before you merge it. A new mention of one of the two commands would only fail on a branch that holds both changes, and git shows no conflict for it.

**What to watch.**

- The installed `cstack` 0.7.0 keeps the old guides and the two commands until the next release, after A3. So no real run uses the new `git log` and `grep` sentences before then. On the first run with them, check that the step after each unit lists the units correctly. In a repository without a remote called `origin`, that step fails, as you accepted. The close of the build phase still checks every unit, so nothing gets through.
- At the push, `cstack publish` runs the old versions of the changed and deleted tests on the new code. Several will fail, such as the tests of the two commands and the old count of fifteen commands. That is expected. The pull request must say what was really printed and explain each failure.

**What changed since the plan.**

- Unit 1 landed in two commits instead of one. The first, `3cbb4ade`, only deletes the two command files while `cli.ts` still imports them, so it does not compile on its own, and its message describes work it does not hold. The branch is not pushed yet. By default I leave it as it is, because the repository merges with a merge commit and `git bisect --first-parent` skips it. Say so before the push if you want one commit.
- The review added `cstack/test/readme-removed-commands.test.ts`, because no test covered the README half of the third negative criterion.

#### Details

The build matches the scope of the ticket. `git diff --stat origin/main..HEAD` shows the two command files and their two test files deleted, the two manifest entries and the `plan` dispatch group gone from `cstack/src/manifest.ts` and `cstack/src/cli.ts`, and the five sentences of `build.md`, `review.md`, `executor.md` and `implementer.md` rewritten with the exact text of unit 1. `git grep -n -E 'plan status|plan section|planStatus|planSection' -- cstack/src cstack/guides cstack/skills cstack/test README.md` finds only the title of the case at line 338 of `cstack/test/cli.test.ts` and the three lines of `cstack/test/readme-removed-commands.test.ts` that check the README. On 2026-12-15 I ran `npm run typecheck` and `npx vitest run` on `cli.test.ts`, `manifest.test.ts`, `marker-warning.test.ts`, `readme-removed-commands.test.ts`, `prompts.test.ts`, every file under `test/guides`, `hook-shell.test.ts`, `temporary-patch.test.ts`, `skill-size.test.ts` and `manifest-implemented.test.ts`. All 30 files and 350 cases passed. I did not run the full suite, because the executor and the reviewers already did and four runs share the machine.

I checked that the rewritten case "cstack measure still works for a plan file name that has no run folder" of `cstack/test/marker-warning.test.ts` (line 79) really guards the catch of `warnForRun()`. The case asserts neither the exit code nor the output, so it could pass without reaching `warnForRun()`. In a copy of `cstack/` outside the worktree, I removed the `try` and `catch` of `warnForRun()` in `src/temporary-patch.ts` (lines 205 to 209) and ran the file. The case failed, and the three others passed. So the plan file `_draft.md` reaches `warnForRun()` through `readMoments()`, and the test holds. A later change that makes `readMoments()` refuse that fixture would make the case pass without reaching the catch. An assertion on the exit code would close that gap, but it is not worth a change now, since #263 removes the plan reader.

Tickets #243 and #251 may add a sentence that names `cstack plan status` or `cstack plan section`. The mention scan of `cstack/test/manifest.test.ts` (line 36) fails only on a branch that holds both changes. Their branches were still not visible from this worktree (`git branch -r` lists none of them), so I could not check them. The action falls to the person who merges, because only they see the order of the merges. #242 also changes `cstack/test/temporary-patch.test.ts`. This branch touches only the sample prefix at lines 193 and 196, so a conflict there, if any, is textual and git shows it. Without this step, a stale mention would break `npm test` on `main` after both merges, and the next ticket would find it.

Step 5 of `cstack/guides/resolve-issue/build.md` and the resume paragraph of `cstack/skills/resolve-issue/agents/executor.md` now run `git log --format='%h %(trailers:key=Cstack-Unit,valueonly,separator=%x2C)' origin/<target branch>..HEAD`. `cstack guide` prints the guides of the installed version, and decision 9 of epic #245 releases nothing before A3. So the first real use of these sentences comes after that release. In a repository whose remote is not called `origin`, the command fails with an unknown revision. The user accepted that on 2026-12-15, and `buildDone()` in `cstack/src/phases.ts` (line 168) still refuses a unit without a commit at the close of the build phase. So a wrong reading by the executor costs a retry, never a missing unit.

`cstack publish` runs the old version of each changed or deleted test file on the new code. The old `plan-status.test.ts` and `plan-section.test.ts` import files that no longer exist. The old `manifest.test.ts` expects fifteen built commands. The old `cli.test.ts`, `marker-warning.test.ts`, `build-helpers.test.ts`, `review-negative-criteria.test.ts` and `executor-bookkeeping.test.ts` expect the commands or the old sentences. All of these are expected to fail. The decisions of the run say that such failures never block the push, and that the pull request reports what `cstack publish` printed and explains each failure in one sentence.

Unit 1 was planned as one commit, because `cstack/test/manifest.test.ts` fails between two commits that split the removal of the entries from the rewrite of the mentions. The implementer made two commits that both carry `Cstack-Unit: 1`. `3cbb4ade` deletes only the two command files and their two test files, and `92ae1737` holds the rest (see the executor notes). The order is the safe one for the mention scan, because the entries and the mentions go together in `92ae1737`. But `3cbb4ade` does not compile, since `cstack/src/cli.ts` still imports both files. Its message, "remove cstack plan status and cstack plan section, and read the plan with the Read tool and git", also describes work that it does not hold. `git log --merges origin/main` shows that pull requests merge with a merge commit, so the commit stays in the history of `main`. I rejected a rewrite of the branch as the default. It needs a non-interactive rebuild with `git cherry-pick`, a second update of the commit hashes in the plan file, and care to keep the author dates. The gain is small: `git bisect --first-parent` or `git bisect skip` gets past it. The branch is not pushed, because `git ls-remote --heads origin gambitl/remove-plan-status-and-section` prints nothing. So a rewrite stays cheap until the push. This is non-blocking: the work is complete and correct either way.

The earlier questions are resolved. The base of the unit check is `origin/<target branch>`, as the user chose. `cstack/test/guides/build-helpers.test.ts` checks that the build guide holds `origin/<target branch>..HEAD` and not `origin/main`, and `cstack/test/prompts.test.ts` checks the same for the resume paragraph. The three negative criteria stayed as the ticket writes them. The first is enforced by the case at line 338 of `cstack/test/cli.test.ts`. The second is enforced by `build-helpers.test.ts`. The third is enforced by the mention scan of `manifest.test.ts`, the checks of `prompts.test.ts` and, since commit `364d142a`, `readme-removed-commands.test.ts`. The note on `grep -n '^##'` matching lines that only look like headings stays a known limit, and no reviewer found a case where it changed what an agent reads. The build raised no new question for anyone outside the conversation.

I checked security and authorization, data model lock-in, scale and performance, edge cases of the user experience, operations and cost, and reversibility beyond the locked decision, and found nothing in them for this ticket.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): remove cstack plan status and cstack plan section

````markdown
## What this changes

`cstack plan status` and `cstack plan section` are removed. Both only read the plan file, and epic #245 removes that file. They now answer `unknown command "plan"` with exit code 2.

The agents do the same work with tools they already have. To read one section of the plan, they find its heading with `grep -n '^##' <plan file>` and read it with the Read tool, with an offset and a limit. To check that a unit has a commit, they run `git log --format='%h %(trailers:key=Cstack-Unit,valueonly,separator=%x2C)' origin/<target branch>..HEAD`. Nothing replaces the two commands, as the CTO review of the ticket asked.

## Files touched

- Code: the two command files, their entries in `cstack/src/manifest.ts`, and the `plan` group of `cstack/src/cli.ts`.
- Guides and prompts: `build.md`, `review.md`, `executor.md` and `implementer.md`. Each sentence that ran a removed command now names the Read tool or `git log`.
- Tests: the two test files of the commands are deleted. The other tests that named them are updated. A new test, `cstack/test/readme-removed-commands.test.ts`, checks that the README names neither command and counts thirteen commands.
- `README.md`: the count of commands, and the lines that described the two commands. The line about the commit of an implementer now says that `cstack publish` reads the `Cstack-Unit` line.

## Decisions and judgment calls

- The new sentences compare with `origin/<target branch>`, so they need a remote called `origin`. The maintainer chose this, because a stale local target branch would show the unit commits of older tickets.
- The plan reader keeps its `headings` field, because its own test still reads it. The last ticket of A2 removes the reader.
- Unit 1 landed as two commits. The first one, which deletes the two command files, does not compile alone, because `cli.ts` still imports them. The next commit fixes this. The repository merges with a merge commit, so `git bisect --first-parent` skips it.
- The independent review changed nothing. The review of correctness found that no test protected the README, and that is the new test above.

## Tests

`npm run typecheck` and the full `npm test` passed in `cstack/` before the branch was updated on `main`. After the update, the files that this change touches passed again. `cstack publish` runs the old versions of the changed and deleted tests on the new code. Some of them are expected to fail, because the two commands are gone. This body does not forecast them. The pipeline result is in the checks of this pull request.

Plan file: `docs/plans/2026-12-15-250-remove-plan-status-and-section.md`.

Fixes #250
````

## Documentation

- Comment on #250: saved as a waiting comment with `--after-publish`. `cstack publish` posts it once the checks are green.
- Comment on #252: saved the same way.
- README: `README.md`, in commit 30c86e0e.
- Decision record and specification page: none, as the "Documentation duties" say.

## Executor notes

- The implementer of unit 1 made two commits that both carry `Cstack-Unit: 1` (3cbb4ade holds only the four file deletions, 92ae1737 the rest), because its first commit command picked up only the deletions. The first commit alone does not pass the tests.

## Hand-off log

- 2026-12-15, executor run 1: moved #250 to "in progress" with `cstack tracker move` (exit 0), committed the plan file, built units 1 and 2 with fresh implementers, and filled the executor notes. Next: the phases after the build.
- 2026-12-15, executor run 1, later: ran four reviewers and an independent review, rebased the branch onto `main`, saved the comments on #250 and #252 for after the publish, and drafted the pull request. Returned the done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

Nothing here needs your answer. The removal, the order of the tickets and the choice to replace nothing are already decided, and the rest of the work follows from them.

**I will do this unless you say no.**

- The new check of a unit after each build step will compare the branch with the remote copy of the target branch, such as `origin/main`, and not with the local `main`. That is what `cstack` itself does. The local `main` already holds unit commits of earlier tickets, numbered 1 to 4. If it falls behind after an update of the branch, those commits would look like units of this ticket.

**I checked it myself.**

- The `git log` format of the plan prints each commit of the branch with its unit number. I ran it on the last commits of `main`.
- The close of the build phase still checks every unit commit against the right base, so the removal of `cstack plan status` takes away no guard.
- No code under `cstack/src/`, no hook rule and no other local branch names the two commands, apart from the places that the code mapping already lists.

**Good to know.**

- `grep -n '^##'` also finds lines that only look like headings. One is `### Question <n>` inside the comment of the blocking questions section. The others are the headings of the pull request body inside its code block. The plan reader of `cstack` skips both. The sections that the implementer and the reviewers read are not affected.
- The tickets that run beside this one could add a sentence that names one of the two commands. The test that scans the guides catches it only when a branch holds both changes. So whichever pull request merges second should be updated with `main` first.

#### Details

Nothing in this ticket needs the user. The removal of the two commands in milestone A0, the order #248, #249, #250, and the choice that nothing replaces them are locked by the section "CTO review" of the ticket and by the brief of the run, recorded under `## Decisions`. The removal of a command is a change to a public interface, but it is one of those locked decisions, and the way back is to install 0.7.0 again (decision 8 of epic #245). No version is released before A3, so no user of a release sees the commands disappear before then.

The base of the unit check is the one point where I add something to the draft assumptions. The draft example under `## Decisions` writes `<target branch>..HEAD`. `cstack` does not use the local target branch when it has an upstream: `targetRef()` in `cstack/src/plan/commits.ts` returns the upstream at line 33, and `listUnitCommits()` reads `${base}..HEAD` at line 79. The history of `main` holds unit commits of earlier tickets, such as `1699a97d` with `Cstack-Unit: 4`, `29e16556` with 3, `c95e7f8c` with 2 and `acba8405` with 1. Today the local `main`, `origin/main` and `HEAD` are all `fac08402`, so nothing differs yet. The risk comes when the coordinator asks to update the branch after another pull request merges. The executor then fetches and merges `origin/main`, but the local `main` stays behind. `main..HEAD` then lists the merged commits of other tickets with their trailers. Step 5 of the build guide or the resume paragraph of `executor.md` would then call a unit done when it has no commit. The damage is bounded, because `buildDone()` in `cstack/src/phases.ts` (lines 166 to 168) checks every unit with the upstream base, so `cstack next --done build` refuses. I recommend that the new sentences name the remote copy of the target branch, for example `git log --format='%h %(trailers:key=Cstack-Unit,valueonly,separator=%x2C)' origin/<target branch>..HEAD`. I rejected the literal `<target branch>..HEAD` for the reason above. I also rejected `<target branch>@{upstream}..HEAD`. It matches `targetRef()` exactly and works in this worktree. But it fails with an error when the target has no upstream, and it is harder to read in a guide. The separator `%x2C` keeps one line per commit; without it, each value is followed by a newline and the output gets blank lines. This point is non-blocking, because the work is correct either way and the close of the build phase catches a wrong answer. By default the plan uses `origin/<target branch>`.

I checked the format with `git log --format='%h %(trailers:key=Cstack-Unit,valueonly)' fac08402~12..fac08402`. It printed one line per commit, such as `1699a97d 4`, and a bare hash for a commit without the trailer. `git rev-parse --abbrev-ref --symbolic-full-name 'main@{upstream}'` printed `origin/main` in this worktree.

The removal of `cstack plan status` removes no guard. The build guide used it only as a check by the executor. The phase close runs `buildDone()` on the same `listUnitCommits()`, through `phaseContext()` in `cstack/src/run-progress.ts` (line 43), and a unit passes only with a commit or a `Blocked` line. A unit with a `Blocked` line has no commit, so the rewritten step 5 keeps "treat the report as stuck" only for a unit that has neither.

I searched `cstack/src`, `cstack/guides`, `cstack/skills`, `cstack/scripts`, `cstack/test`, `scripts`, `.claude`, `.cstack`, `orca.yaml`, `.github` and the frozen `skills/` folder for both command names. Every match is one of the places that `## Code mapping` lists, and no hook rule, settings file or message printed by `cstack/src` names them outside the two command files, `cli.ts` and `manifest.ts`. The two local branches that are not merged, `gambitl/merge-base-git-failure` and `gambitl/retro-249-tags`, add no mention in `cstack/guides`, `cstack/skills` or `cstack/src`. The branches of #242, #243 and #251 are not visible from this worktree, so I could not check them.

The pattern `grep -n '^##'` matches any line that starts with two hashes, including lines that the plan reader skips. `scan()` in `cstack/src/plan/read.ts` (lines 211 to 236) skips code fences and HTML comments before it looks for a heading. The template `cstack/skills/resolve-issue/templates/plan.md` has `### Question <n>: <a few words>` at the start of a line inside a comment (line 77), and the body under `## Pull request` sits in a fence with its own headings. The sections that the implementer reads (`Unit <n>`, `Decisions`, `Architecture`, `Code mapping`, `Where things are today`, `Scope`, `Acceptance`, the CTO review block) and the section `Negative criteria` that the review guide reads are not next to either, so they read correctly. I would not add a sentence about this to every prompt, because the case is rare, an agent sees the false heading when it reads, and A2 removes the plan file anyway. This point is non-blocking.

Tickets #243 and #251 run at the same time and may change guides or prompts. If one of them adds a sentence that names `cstack plan status` or `cstack plan section`, the scan of `cstack/test/manifest.test.ts` (line 36) fails only on a branch that holds both changes. That is a conflict that git does not see. The pull request that merges second should be updated with `main` and tested before it merges. This point is non-blocking.

I checked security and authorization, data model lock-in, scale and performance, edge cases of the user experience, operations and cost, and reversibility beyond the locked decision, and found nothing in them for this ticket.

### Open questions and answers

The round has no open question. The ticket, its section "CTO review" and the brief of the run decide the removal, the order of the tickets and the fact that nothing replaces the two commands. Every point that the code raised has an obvious default, written under `## Decisions` as an assumption not asked. These points are the sample text that the ticket missed, the test of the catch of `warnForRun()`, the field `headings` of the parsed plan, the `git log` format of the check of a unit, the `grep` pattern for the headings, and the README line about the commit of an implementer.

The round sent two questions to the user, through the coordinator, on 2026-12-15.

1. Non-blocking, recommended answer: compare the branch with `origin/<target branch>` in the new check of a unit. The user picked "Oui, compare avec `origin/main` (recommandé)". The coordinator added that the sentence names `origin/<target branch>` and never `main` written out.
2. Non-blocking, recommended answer: keep the three negative criteria as the ticket writes them. The user picked "Ils me conviennent (recommandé)".

### Architecture options

There was no real choice, so no blueprint was drawn. No new decision since the question round.
