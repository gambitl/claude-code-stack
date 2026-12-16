# Plan: #260 — A2-5: Let cstack measure and the retrospective read the run state

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-16
Ticket: https://github.com/gambitl/claude-code-stack/issues/260
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/measure-run-state
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-16T15:10:44+01:00
Ready for review at: 2026-12-16T15:41:32+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Make the command that measures a run, and the retrospective written at the end of a run, take their facts from the run state and the page instead of the plan file.

- **What the title means**: `cstack` is the command-line tool that guides and checks a run. `cstack measure` is its command that counts the tokens and the minutes of one run. A token is the unit in which Claude counts the text it reads and writes. The retrospective is the short file in `docs/retros/` where a run writes down what it learned. The run state is the file `state.json` that `cstack` keeps for each run, and only `cstack` writes it. The page is the short text that replaces the plan file.
- **Why we are doing it**: Today the measure reads the approval time, the ready time and some folders from the plan file. The retrospective takes its evidence from sections of the plan. The plan file goes in this epic.
- **For the user**: The two comparison runs at the end of this epic can be measured, with their stops counted. The minutes leave out the time the run waited for the maintainer. Each retrospective still points to evidence that exists.

**Goal.** `cstack measure` reads the phase times, the stops and the answers from the run state, and it prints the number of stops. The retrospective template and its guide name the page and the run state as their sources. No part of them reads the plan file.

### Where things are today (read first)

* **The command**: `cstack/src/commands/measure.ts` → `measure()` takes one plan file (`MEASURE_USAGE`, line 8) and reads its moments with `readMoments()` (line 39). It warns about the markers of the run of that plan (line 45). It counts the sessions between the approval and the ready moment, or now when the run is not ready (lines 53-54). It prints "minutes from approval to ready for review" (lines 63-66). It exits with 1 and a fixed sentence when the ready moment is missing or the history looks rewritten (lines 70-76).
* **The two ways to read the moments**: `readMoments()` in `cstack/src/measure/moments.ts` (lines 67-134) has two ways. A plan with a `Format:` line gives `Approved at`, `Ready for review at` and the `Worktree` lines of its units (lines 84-104). A plan of the older prose skill gives its moments from the git history of the file (lines 105-133). `headerValue()` (lines 59-65) serves both ways. `cstack/src/plan/approved.ts` also imports it (line 2), and #259 removes that file.
* **The worktrees of the units**: `worktreeFolders()` (lines 138-141) expands the `~/` of the `Worktree` lines that the plan names. `findRunFiles()` in `cstack/src/measure/sessions.ts` takes them as `planned` (line 92) and counts a session there (lines 100-109 and 116-121). Only versions of `cstack` before 0.4.0 wrote these lines. `parseWorktreeList()` (lines 16-28) and the rule that a session in another worktree never counts do not depend on the plan.
* **The run state**: `RunState.phases` in `cstack/src/run-state.ts` (line 30) holds a start time and an end time for each phase. #252 moves the run state to `cstack-run/2` and adds a lookup of the run by `--run <name>`. #254 adds the list `stops`. Each stop has its time and its topic, and its answer has a time too. A missed stop is a stop that the kind `stop` with `--moment after-build` opens, so it sits in the same list. #262 gives the run its four phases, which are understand, check, build and deliver. This ticket comes before #262, so its tests write a run state with these phases themselves.
* **The command list and the README**: The entry of `cstack measure` in `cstack/src/manifest.ts` (lines 68-75) gives the usage line (line 69) and the exit code 1 (line 72). `README.md` describes the command at line 85 and in the section "Measure a run" (lines 186-202).
* **The retrospective template**: `cstack/skills/resolve-issue/templates/retro.md` has the header line `Plan file:` (line 4). Its `Outcome:` line (line 5) lists the report kinds of the executor. Its `## Improve` placeholder (line 21) names "a line of the plan file" as evidence. #249 removes the `## Steps` section (lines 7-13) and the audit part of the closing comment.
* **The retrospective guide**: In `cstack/guides/resolve-issue/retro.md`, the part "Write the retrospective" (lines 35-44) lists five sources. The first is the plan file, with its "Executor notes", "Review log", "Hand-off log" and History part (line 37). Line 40 asks each item to name "a phase, a commit or a line of the plan file". #249 removes the audit from this guide. #262 later carries the part "Write the retrospective" into the deliver guide.
* **The comparison**: ADR-MFR-A publishes "Minutes from approval to ready for review" for runs 1 to 6 (line 51). Line 202 of `README.md` already warns that two ways of measuring do not start at the same moment.
* **Tests**: `cstack/test/measure.test.ts` (617 lines) commits a small plan through its `commitPlan()` helper (lines 70-75). Its block "the moments, the refusals and the usage errors" (from line 293) tests the plan ways from line 313 to line 514. Its block "nothing private leaves the command" (from line 530) stays. In `cstack/test/measure-worktrees.test.ts`, the cases of lines 90-131 test the worktrees that a plan names. `cstack/test/retro-template.test.ts` checks the header lines `Date:`, `Plan file:` and `Outcome:` (lines 27-35).
* **Specification**: US-11 AC2, AC3, AC4 and AC (negative), US-12 AC4, and success measure 1 in `docs/projects/agents-run-the-ticket.md`. On 2026-12-15, after the specification, the maintainer also decided that `--plan <file>` becomes `--run <name>`, and that each ticket removes the plan code that it replaces.

### Scope

1. Change the command line to `cstack measure --run <name> [--home <folder>]`. Find the run with the lookup that #252 adds. Refuse a run that does not exist with exit code 1 and a fixed sentence. Update the entry in `cstack/src/manifest.ts`.
2. Read the moments from the run state. The minutes start when the check phase ends and stop when the deliver phase ends. Leave out the time from each stop to its answer inside that window. A stop with no answer counts until the end of the window.
3. Print `minutes from the end of the check to the delivery, without the waits: <n>` in place of the line about the approval. Print `stops: <n>` after it. The count holds every stop of the list `stops`, missed stops included.
4. Choose the sessions over the whole run, from the start of the understand phase to the end of the deliver phase, or to now when the run is not delivered.
5. Exit with 1 and a fixed sentence in three cases. The first is a check phase that never ended. The second is a run that never reached the end of the deliver phase. The third is an end of the deliver phase that comes before the end of the check phase. Print the token counts in all three cases, as the command does today for a missing ready moment.
6. Remove the two plan ways of `readMoments()` and the check that the history looks rewritten. Remove the fixed sentences of `MomentsError` that name the plan file. Remove `headerValue()` once nothing imports it. Remove `planned` from `worktreeFolders()`, `findRunFiles()` and `measureSessions()`. Keep `parseWorktreeList()` and the rule that a session in another worktree never counts.
7. In `templates/retro.md`, replace `Plan file:` with `Run: <run name>`. Give `Outcome:` the outcomes of the new run: delivered, blocked, failed, or stopped in a named phase. Ask that the evidence of an item names a phase, a commit or a place on the page.
8. In the part "Write the retrospective" of the retrospective guide, name five sources. The first two are the page and the run state, with its stops, verdicts, answers and phase times. The other three are the git log of the branch, the saved report of the independent reviewer, and what you saw of the user in the conversation.
9. Rewrite the section "Measure a run" and line 85 of `README.md`. Say there that `cstack measure` no longer reads a plan file, and that a run of 0.7.0 or older is measured with `cstack` 0.7.0.

### Acceptance (TDD)

* `cstack/test/measure.test.ts`, written first: the check phase of a run state ended at 10:00, and its deliver phase ended at 11:20. A stop came at 10:30, and its answer at 10:50. The command prints `minutes from the end of the check to the delivery, without the waits: 60` and `stops: 1`, and it exits with 0.
* `measure.test.ts`: a stop before the end of the check phase changes neither figure of the minutes, and still counts in `stops`. A stop with no answer counts until the end of the deliver phase.
* `measure.test.ts`: a run that never reached the end of the deliver phase prints its token counts but no minutes, and exits with 1 with a fixed sentence. A run whose check phase never ended does the same.
* `measure.test.ts`: a session that ended before the end of the check phase, inside the run, is counted.
* `measure.test.ts`: `--run` with an unknown name exits with 1, and a missing `--run` exits with 2 and the usage line. The cases that measured a plan file, from line 313 to line 514, go.
* `cstack/test/measure-worktrees.test.ts`: a session in another worktree of the repository is never counted. The cases about the worktrees that a plan names (lines 90-131) go. The test of `parseWorktreeList()` stays.
* `cstack/test/retro-template.test.ts`: the template has the header lines `Date:`, `Run:` and `Outcome:`, and no text of the template names the plan file.
* The guide test that covers the retrospective names the page and the run state among the sources, and never the plan file.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: `cstack measure` prints only fixed labels and digits. It never prints the run name, a path, or the text of a stop or an answer. The block "nothing private leaves the command" covers this.
* Negative: a repository that holds a plan in `docs/plans/` and no run state gives no measure. The command never opens the plan file.

**Size: M** · Blocked by: #249, #254 · Feeds: #262

---

### CTO review — the window of the minutes changes, so the comparison must say how (2026-12-15)

1. The minutes start at the end of the check phase, which plays the part of the old approval. They stop at the end of the deliver phase, and the waits for the maintainer are left out. This window also holds the retrospective and the push, which the window of runs 1 to 8 left out. The line of the output names both moments, so #265 and #266 can say in ADR-ART-E which moments bound the time of each version.
2. The sessions are chosen over the whole run. So a session that ended at a stop before the code still counts.
3. `cstack measure` reads no plan file any more. A run of 0.7.0 or older is measured with `cstack` 0.7.0, which stays available.


### Decisions already taken upstream

The decisions block of epic #245, "Agents run the ticket" (https://github.com/gambitl/claude-code-stack/issues/245), copied word for word:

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

The ADRs that the epic names:

- ADR-ART-A, "The page replaces the plan file": [`docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md`](../decisions/ADR-ART-A-the-page-replaces-the-plan-file.md), written by #253.
- ADR-ART-B, "What the run state holds": [`docs/decisions/ADR-ART-B-what-the-run-state-holds.md`](../decisions/ADR-ART-B-what-the-run-state-holds.md), written by #252 and extended by #254. It gives the records that this ticket counts.
- ADR-ART-C, "When a run stops for the maintainer": [`docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`](../decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md), written by #251.
- ADR-ART-D, "The shape of a run": [`docs/decisions/ADR-ART-D-the-shape-of-a-run.md`](../decisions/ADR-ART-D-the-shape-of-a-run.md), written by #251.
- ADR-ART-E, "Results of step 3", which #266 writes in A3.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. a stop before the end of the check phase changes neither figure of the minutes, and still counts in `stops`.
2. a run that never reached the end of the deliver phase prints its token counts but no minutes, and exits with 1 with a fixed sentence. A run whose check phase never ended does the same.
3. `--run` with an unknown name exits with 1, and a missing `--run` exits with 2 and the usage line.
4. a session in another worktree of the repository is never counted.
5. the template has the header lines `Date:`, `Run:` and `Outcome:`, and no text of the template names the plan file.
6. The guide test that covers the retrospective names the page and the run state among the sources, and never the plan file.
7. Negative: `cstack measure` prints only fixed labels and digits. It never prints the run name, a path, or the text of a stop or an answer. The block "nothing private leaves the command" covers this.
8. Negative: a repository that holds a plan in `docs/plans/` and no run state gives no measure. The command never opens the plan file.

## Dependencies

clear

## Code mapping

**Entry point.** `cstack/src/commands/measure.ts` holds `measure(args, io)`. `cstack/src/cli.ts` calls it as `measure: (args, io) => measure(args, io)`, with no folder. The command parses its options with `parseArgs`, takes one positional plan file, and calls `readMoments()` and `worktreeFolders()` from `cstack/src/measure/moments.ts`. It then calls `measureSessions()` from `cstack/src/measure/sessions.ts` with the root, the approval, the end, the listed worktrees and the planned worktrees. It prints the counts, then `minutes from approval to ready for review: <n>`, then the skipped lines and the unreadable files. It sets exit code 1 for a missing ready moment, a history that looks rewritten, an unreadable file, or no main session.

**The pattern of a command that finds its run.** `cstack page save` and `cstack marker fix` take a `cwd` argument with `process.cwd()` as its default, call `locateRun(cwd, run)` from `cstack/src/run-locate.ts`, and pass any error to `failWith()` in `cstack/src/commands/errors.ts`. `locateRun()` throws `RunLocationError` with exit code 2 when there is no `--run` and no current run, and exit code 3 when the run has no state. Its messages hold the run name and sometimes a path. `readState()` in `cstack/src/run-state.ts` throws `RunStateError` (exit code 3) for a state of format `cstack-run/1`, an unreadable file or bad JSON, and these messages hold the path of the state file. `runName()` throws `RunStateError` for a name that is not usable. So `cstack measure` cannot use `failWith()`, because the ticket wants exit code 1 and a fixed sentence with no name and no path.

**The run state.** `RunState.phases` has the type `Partial<Record<PhaseName, PhaseTimes>>`. `PhaseName` in `cstack/src/phases.ts` lists today's fifteen phases, and it has no `understand`, `check` or `deliver`. #262 adds those. `readState()` does not check the phase names, so a test can write any of them through `writeState()`. `PhaseTimes` holds an optional `startedAt` and `doneAt`, both ISO times. `StopRecord` holds `number`, `time`, `topic`, `question`, an optional `moment` and an optional `answer` with `time` and `text`.

**When phase times are written.** `cstack next` calls `markStarted()` when it prints the guide of a phase, and `markDone()` when it closes one (`cstack/src/run-progress.ts`). The first phase of a run is done by the command that creates the run, so today that phase has a `doneAt` and no `startedAt`. If #262 keeps this, the understand phase of a real run has no start time. The sessions window then needs another start.

**The session finder.** `findRunFiles()` keeps a session when its first and last time overlap the window, and when one of its working folders is inside the root or inside a planned worktree. The deepest listed worktree that holds a folder decides. `planned` serves only the `Worktree` lines of plans from before `cstack` 0.4.0. Without it, a session counts only when the deepest listed worktree holding its folder is the root. `parseWorktreeList()`, `projectFolderName()`, `readLines()` and the rule that a session in another worktree never counts stay.

**What else imports the measure helpers.** `cstack/src/plan/approved.ts` imports `GIT_OPTIONS` and `headerValue` from `cstack/src/measure/moments.ts`. `cstack publish` uses that file, and #259 removes it. So `headerValue()` and `GIT_OPTIONS` stay in this ticket. Nothing else imports `readMoments`, `MomentsError` or `worktreeFolders`. The tests import `projectFolderName` from `sessions.ts` and `parseWorktreeList` from `moments.ts`.

**The plan reader option.** `readPlan(text, { acceptOlderFormats: true })` in `cstack/src/plan/read.ts` exists only for `cstack measure`, and after this ticket only `cstack/test/plan/read.test.ts` uses it. The ticket does not name it, and #263 removes the whole plan reader, so it stays.

**The command list and the README.** The entry of `cstack measure` in `cstack/src/manifest.ts` gives the usage `cstack measure <plan file> [--home <folder>]`, the flag `--home`, and exit code 1 "The plan file cannot be used, a moment is missing or the numbers are incomplete." `cstack/test/cli.test.ts` and `cstack/test/manifest-implemented.test.ts` run each command with an unknown flag and expect the usage line exactly as the manifest writes it. `cstack/test/manifest.test.ts` refuses a mention of an option that the command does not have. `README.md` names the command in its list of commands and in the section "Measure a run". That section explains the two plan ways, the `Worktree` lines, the window between two commit dates, and the exit codes. The line of the README about markers already says that `measure` prints nothing about markers, and it stays true.

**The retrospective.** `cstack/skills/resolve-issue/templates/retro.md` has the header lines `Date:`, `Plan file:` and `Outcome: done | needs-decision | failed | stopped at phase <N>`. Its `## Improve` placeholder names "a line of the plan file". #249 already removed `## Steps`. The guide `cstack/guides/resolve-issue/retro.md` now lists four sources in "Write the retrospective": the plan file with its sections, the git log, the executor's reports, and what you saw of the user. Its next bullet asks each item to name "a phase, a commit or a line of the plan file". Its part "Hand over" still names the plan file, and the ticket does not change that part. `cstack/test/retro-template.test.ts` checks only the three level-2 headings today, not the header lines. No guide test reads the sources of the retro guide yet. `cstack/test/guides/executor-launch.test.ts` reads the part "Hand over" of `retro.md`. No guide or prompt names the run state or `state.json` yet.

**Tests to change.** `cstack/test/measure.test.ts` commits a plan through `commitPlan()` and calls `run(["measure", <plan>, "--home", home])`. Its fixtures in `cstack/test/fixtures/measure/` hold sessions between 10:05 and 11:20 on 2026-03-01, with `{{REPO}}` as the working folder. The block "the moments, the refusals and the usage errors" holds the plan cases, from "reads a plan file name with wildcard characters literally" to "prints one fixed sentence and no count for a missing, outside or uncommitted plan", and the usage case. The block "nothing private leaves the command" checks every output line against a list of allowed patterns that names the old minutes line. `cstack/test/measure-worktrees.test.ts` writes a version 4 plan with a `Worktree` line. Its cases about a named child worktree go. The case about a nested worktree, the case about printing no path, the case about `git worktree list` failing, and the test of `parseWorktreeList()` stay, adapted to a run state.

**Writing test code.** A test writes a run state with `writeState()` from `cstack/src/run-state.ts`, which builds the folder under the common git folder. Write that code with the Edit or Write tool, never with a shell heredoc.

**Recent history.** `measure.ts` changed fourteen times, most recently in #252, which removed the marker warning. `moments.ts` and `sessions.ts` change together with `measure.test.ts` and `measure-worktrees.test.ts`. No file here shows a series of fixes for the same bug.

**Governing decisions.** ADR-ART-B, section "The measure command", says that the ticket that moves `cstack measure` to the run state brings the marker warning back, and this ticket does that. `warnForRun()` in `cstack/src/temporary-patch.ts` prints that warning for `cstack next` and `cstack report submit`. Its text names the marker folder and the files that differ. ADR-ART-D names the four phases understand, check, build and deliver, and says that the deliver phase ends when `cstack publish` exits with 0. The WHY comment in `moments.ts` about ADR-SIC-B goes with the plan ways. The WHY comment about project folder names in `sessions.ts` stays.

**Risks.** The phase names are not in `PhaseName` yet, so the code reads them as plain keys, and #262 must keep the names `understand`, `check` and `deliver`. A missing start of the understand phase would make the window of sessions start too late. Four tickets run at once, and `cstack/src/manifest.ts` is shared, so the change there stays inside the entry of `cstack measure`.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `cstack publish` still reaches `headerValue()` and `GIT_OPTIONS` through `approved.ts`, so both stay in `moments.ts` until #259 removes that file. Source: `cstack/src/plan/approved.ts`, line 2: "import { GIT_OPTIONS, headerValue } from "../measure/moments.js";"
- The phases of the run state are keyed by today's phase names, which do not include `understand`, `check` or `deliver`. Source: `cstack/src/run-state.ts`, line 73: "  phases: Partial<Record<PhaseName, PhaseTimes>>;"
- `cstack next` writes the start of a phase only when it prints the guide of that phase. Source: `cstack/src/commands/next.ts`, line 216: "    if (code === 0) markStarted(located.root, located.run, name, now());"
- `cstack next` creates the run while it closes the first phase, so the first phase gets an end time and no start time. Source: `cstack/src/commands/next.ts`, line 143: "      createRun(root, name, values.run, given.relative, readPlan(readFileSync(given.path, "utf8")));"
- `cli.ts` calls `cstack measure` with no folder, so the command needs a `cwd` argument with a default to find its run. Source: `cstack/src/cli.ts`, line 58: "  measure: (args, io) => measure(args, io),"
- The message of `locateRun()` for a run that does not exist holds the run name, so `cstack measure` must print its own fixed sentence. Source: `cstack/src/run-locate.ts`, line 60: "        ? `The run "${run}" does not exist. Start it with cstack next --done ticket --run '<key>' --plan <plan file>.`"
- The message of `readState()` for a state of format `cstack-run/1` holds the path of the state file. Source: `cstack/src/run-state.ts`, line 247: "      `The run state file ${path} has the format cstack-run/1, which cstack ${version} wrote. This cstack reads only ${RUN_FORMAT}, and it never changes a run of the format cstack-run/1. Finish that run with cstack ${version}.`,"
- The manifest gives the usage line that the command must print word for word. Source: `cstack/src/manifest.ts`, line 69: "    usage: "cstack measure <plan file> [--home <folder>]","
- Without the planned worktrees, a session counts only when the deepest listed worktree that holds its folder is the root. Source: `cstack/src/measure/sessions.ts`, line 97: "    if (deepest !== undefined) return deepest === root || plannedPaths.has(deepest);"
- A session counts when its first and last times overlap the window. Source: `cstack/src/measure/sessions.ts`, line 134: "      if (first > windowEnd.getTime() || last < windowStart.getTime()) continue;"
- The retrospective template names the plan file in its header. Source: `cstack/skills/resolve-issue/templates/retro.md`, line 4: "Plan file: <path, or "none" when the run stopped before the plan file existed>"
- The retrospective guide lists four sources today, and the first is the plan file. Source: `cstack/guides/resolve-issue/retro.md`, line 7: "Write `docs/retros/<YYYY-MM-DD>-<ticket id>.md` from `templates/retro.md`. Use four sources and no other. The first is the plan file, in particular its "Executor notes", "Review log" and "Hand-off log" sections and its History part. The second is the git log of the branch, where a fix commit after a review means a unit missed something. The third is the executor's reports. The fourth is what you saw of the user in this conversation: a correction, a question that had to be asked twice, a recommendation the user rejected, or a place where the user needed an explanation."
- `cstack next` overwrites the start time of a phase each time it prints its guide, so a start time can move later. Source: `cstack/src/run-progress.ts`, line 74: "  state.phases[name] = { ...state.phases[name], [key]: now.toISOString() };"
- `parseWorktreeList()` already reads the branch of each worktree, so the command can find the worktree of the branch of the run. Source: `cstack/src/measure/moments.ts`, line 22: "      else if (line.startsWith("branch ")) entry.branch = line.slice("branch ".length).replace(/^refs\/heads\//, "");"
- The run state has an optional branch. Source: `cstack/src/run-state.ts`, line 81: "  branch?: string;"
- The warning about leftover markers lists the markers whose files may not be back, and it changes nothing. Source: `cstack/src/temporary-patch.ts`, line 196: "  for (const marker of reviewMarkers(root, runDir, false).others) {"
- The text of the warning for files that differ names the marker folder. Source: `cstack/src/temporary-patch.ts`, line 149: "        `An earlier ${w.what} did not finish, and these ${w.files} differ from ${w.reference}:\n${fileList(state.files)}Its patch may still be on disk. Run \`cstack marker fix\`, which puts the files back and removes the marker ${folder}.`,"
- The README now says that `cstack measure` warns about markers too. Source: `README.md`, line 93: "- `cstack next` and `report submit` only warn while a marker of the run is left. They print the marker message, never remove the marker, and go on. `cstack measure` warns too, with one fixed sentence, and goes on. `cstack doctor`, `guide`, `version`, `skills install` and the `tracker` commands print nothing about markers."
- The deliver phase ends when `cstack publish` exits with 0, so the window of the minutes holds the retrospective and the push. Source: `docs/decisions/ADR-ART-D-the-shape-of-a-run.md`, line 38: "In the deliver phase, the lead session completes the page. It writes the decisions taken alone first, then the real complexity, the scalability and the link to the pull request. It writes the documentation and the comments on the dependent tickets, and then the retrospective. Then it runs `cstack publish`, which makes the single push of the run and opens the pull request. The phase ends when `cstack publish` exits with 0."
- `cstack measure` starts from the folder of the call as the root of the session finder, and only a listed worktree on the branch of the run replaces it. Source: `cstack/src/commands/measure.ts`, line 101: "  let root = located.root;"
- A delivered run should hold no waiting stop, because `cstack publish` is meant to refuse the push while a stop waits. Source: `docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`, line 72: "A missed stop comes first on the page. The run does not push before the maintainer answers, because `cstack publish` refuses the push while a stop waits."

## Decisions

- The decisions of this ticket are already made, in its body and its section "CTO review". `cstack measure` reads no plan file any more. Its minutes start at the end of the check phase and stop at the end of the deliver phase, without the waits for the maintainer. Its sessions are chosen over the whole run. A run of 0.7.0 or older is measured with `cstack` 0.7.0. The maintainer took these decisions on 2026-12-15, so do not ask about them again. (2026-12-16, from the brief of the run)
- The user leads like a CTO, without micromanagement. A ticket that reaches its pull request with no question is the normal case. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. The way `cstack measure` counts time feeds the comparison of the epic, but the ticket already decides it. So ask only when you find something that the ticket did not foresee. (2026-12-16, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-16, from the brief of the run)
- This ticket adds cases that fail on the old code, so `## Implementation units` has no `No new behaviour:` line. The first is a case in `cstack/test/measure.test.ts`. Its run state has a check phase that ended at 10:00, a deliver phase that ended at 11:20, and a stop answered after 20 minutes. The command prints 60 minutes and `stops: 1`. `cstack publish` 0.7.0 proves the ticket with it at the push. (2026-12-16, from the brief of the run)
- `cstack publish` runs the old version of each changed or deleted test file on the new code. A failure there is information for the pull request, and it never blocks the push. The pull request says what `cstack publish` really printed, never a forecast, and explains each kind of failure in one sentence. (2026-12-16, from the brief of the run)
- When `cstack publish` exits with an error, follow the publish guide, and send the problem to the coordinator before you do anything else. Never fix `cstack` in this branch to get past it, and never publish with the build of this branch. (2026-12-16, from the brief of the run)
- Ticket #260 belongs to epic #245, "Agents run the ticket", in milestone A2, "The new resolve-issue". The specification is `docs/projects/agents-run-the-ticket.md`. Read the epic, user stories US-11 and US-12, and every comment on #260 before you plan. The first comment, from #249, describes the guides and the old-tests code. The second, from #254, gives the records of the run state that this ticket counts. (2026-12-16, from the brief of the run)
- #252, #275, #253 and #254 have merged. #252 added `locateRun()` in `cstack/src/run-locate.ts`, `runName()` in `cstack/src/run-state.ts`, and the option `--run <name>` on every command. #275 split the tests of `cstack publish` into six files named `cstack/test/publish-<topic>.test.ts`. #253 added `cstack page save` and the page reader `readPage()`. #254 added the stops, the verdicts and the answers to the run state, and new kinds of `cstack report submit`. (2026-12-16, from the brief of the run)
- A stop of the run state holds `number`, `time`, `topic`, `question`, an optional `moment` and an optional `answer` with `time` and `text`. Count the entries of `stops`. An entry with no `answer` is still waiting. The state has no lock, so a command that writes it reads it fresh and writes it back at once. `cstack measure` only reads it. (2026-12-16, from the second comment on the ticket)
- The line numbers of the ticket have moved since it was written, because these merges changed many of the files that it names. Find each place by its content, never by its line number. (2026-12-16, from the brief of the run)
- Four tickets run at the same time, each in its own worktree: #255, #256, #257 and #260. They share a few files, such as `cstack/src/manifest.ts`, `cstack/src/run-state.ts` and `cstack/test/prompts.test.ts`. In these shared files, change only what this ticket needs, and never reorder or reformat what is already there. None of the other three tickets changes `cstack measure` or the retrospective. (2026-12-16, from the brief of the run)
- When another of these tickets merges first, `cstack publish` brings this branch up to date with `main`. When the update meets a conflict in a shared file, keep both sides, because each side is the work of one ticket. Then run `npm run typecheck` in `cstack/` before the tests. If a conflict touches more than such additions, stop and tell the coordinator. (2026-12-16, from the brief of the run)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. Never change `.cstack/settings.json` in this branch. (2026-12-16, from the brief of the run)
- A commit that changes code, prompts or tests uses its layer label as scope, such as `feat(cli): ...`, and a fix after a review keeps that scope. Commit code and documentation separately. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-16, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-16, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer writes its code and tests in the order it likes, runs the tests of its unit, and commits with plain git, with the trailer `Cstack-Unit: <n>`. (2026-12-16, from the brief of the run)
- Since #252 merged, `main` uses `--run <name>` in place of `--plan <file>`, and its run state is `cstack-run/2`. The installed `cstack` 0.7.0 still takes `--plan`, still writes `cstack-run/1`, and still has `cstack audit`, `cstack plan status` and `cstack plan section`. Follow the installed guides as they are, with `--plan`, including the steps that run these commands. This branch does not change the tool that runs it. Never install a build of `main` while this run is open. (2026-12-16, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-16, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-16, from the brief of the run)
- The retrospective lists each refusal or question of the hook, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` 0.7.0 did. The retrospective is written before the push, so each refusal of `cstack publish` goes in the `worker_done` message instead. (2026-12-16, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-16, from the brief of the run)
- Never use `git commit -a` for a fix. Run one action per shell call when an action changes files or commits. (2026-12-16, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-16, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-16, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable. (2026-12-16, from the brief of the run)
- Never delete a folder with a path that a command substitution builds. Write the literal path instead. (2026-12-16, from the brief of the run)
- Never name the folder of the run records, `<git dir>/cstack`, in a shell command, not even to read it or to wait on it. Use the `cstack` commands that the guides give. (2026-12-16, from the brief of the run)
- Write test code that quotes a path inside the `.git` folder of a temporary test repository with the Edit or Write tool, never with a shell heredoc, because the hook takes such a path for the run records. (2026-12-16, from the brief of the run)
- Never use `git stash` to see a test fail on the old code. Run the new test before you change the code instead. (2026-12-16, from the brief of the run)
- Before a helper reports, it waits until each background task that it started has finished, such as a test run. The same holds for the executor before its report. (2026-12-16, from the brief of the run)
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts`. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-16, from the brief of the run)
- If the run stops on a usage limit, resume the same executor with its context when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-16, from the brief of the run)
- A unit that changes an option also changes every mention of it in the guides, the prompts and the README, in the same commit. `cstack/test/manifest.test.ts` refuses a mention whose option the command does not have. (2026-12-16, from the brief of the run)
- The machine is busy with four runs. If a case passes its five-second timeout of vitest during a full run, run its file alone before you look for a bug. Never count such a timeout as a failure of the code before that. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- `cstack tracker move` once exited with 1 although it printed "Moved" and the label was set. If it happens again, check the label on GitHub and go on. Keep its full standard error output for the retrospective, with the tag `[cli]`. (2026-12-16, from the brief of the run)
- If GitHub refuses the pull request because its body is over 65,536 characters, stop and tell the coordinator. Never shorten the section of the checks by hand. (2026-12-16, from the brief of the run)
- `cstack publish` may list test cases whose titles a loop builds as new cases that prove nothing. This is a known bug of `cstack`. Mention it in the pull request if it happens, and go on. (2026-12-16, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says, and never answer a question yourself. Questions after the build that can wait are not a stop. Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-16, from the brief of the run)
- When the run needs to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of the preamble of Orca. (2026-12-16, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-16, from the brief of the run)
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-16, from the brief of the run)
- Never merge the pull request, because the user merges it. Never push a tag that starts with `v`. Never edit anything under the top-level `skills/` folder, which is frozen. (2026-12-16, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-16, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-16, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-16, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-16, from the brief of the run)
- This branch changes the source of the `cstack` that the user and the other runs use. Never run `npm install -g`, `npm link` or `cstack skills install`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-16, from the brief of the run)
- The repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, the plan file and the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-16, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, and `python3 -B scripts/private_names.py check <that file>` exits with 0. Never print the private list. (2026-12-16, from the brief of the run)
- If the `cstack` check on GitHub is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. After two reruns that get no machine, stop waiting and tell the coordinator with `orca orchestration ask`. (2026-12-16, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-16, from the brief of the run)
- Report with `worker_done` once the run ends, whatever the ending. Say the outcome in one sentence, give the path of the retrospective file, and say what the user still has to do. Stay available after `worker_done`, because the coordinator may ask to update the branch after another pull request merges. (2026-12-16, from the brief of the run)
- The command line is `cstack measure --run <name> [--home <folder>]`. `--run` is required, and the command never falls back to the current run of the worktree. A missing `--run`, a positional argument or an unknown option exits with 2 and prints the usage line `Usage: cstack measure --run <name> [--home <folder>]`. The command checks its arguments before it reads git. The entry in `cstack/src/manifest.ts` gives the same usage line, the flags `--run` and `--home`, and an exit code 1 that names the run instead of the plan file. (2026-12-16, an assumption not asked, from scope point 1 and the acceptance)
- `measure()` takes a `cwd` argument with `process.cwd()` as its default, as `cstack page save` does, and finds the run with `locateRun()`. It never passes an error to `failWith()`. Each failure to find or read the run exits with 1, prints no count, and prints one fixed sentence that holds no name and no path. A folder outside a git repository prints `cstack measure: this folder is not inside a git repository.` An unusable run name or a run with no state prints `cstack measure: the run does not exist in this repository. A run of cstack 0.7.0 or older is measured with cstack 0.7.0.` A state that cannot be read, such as one of format `cstack-run/1`, prints `cstack measure: the run state cannot be read. A run of cstack 0.7.0 or older is measured with cstack 0.7.0.` (2026-12-16, an assumption not asked, from scope point 1 and the negative criteria)
- The command reads the phases `understand`, `check` and `deliver` as plain keys of `phases` in the run state, because `PhaseName` lacks them until #262. This ticket does not change `PhaseName`, the phase table or `cstack next`. (2026-12-16, an assumption not asked, from the ticket "Where things are today")
- The window of the minutes starts at the `doneAt` of the `check` phase and ends at the `doneAt` of the `deliver` phase. Each stop waits from its `time` to the `time` of its answer, or to the end of the window when it has no answer. Each wait is clipped to the window. Waits that overlap count once, so the command sorts them by start and merges them, in O(n log n) for n stops. The minutes are the window minus the merged waits, rounded to the nearest minute with `Math.round`. (2026-12-16, an assumption not asked, from scope point 2)
- The output keeps today's order. After the token lines, it prints `minutes from the end of the check to the delivery, without the waits: <n>`, then `stops: <n>`, then the skipped lines and the unreadable files. `stops` counts every entry of the list `stops`, answered or not, whatever its moment. When the minutes are missing, `stops: <n>` still prints, in the same place. (2026-12-16, an assumption not asked, from scope point 3)
- The window of the sessions always starts at the earliest `startedAt` or `doneAt` of any phase in the run state. It does not read the start of the `understand` phase first, because `cstack next` writes that start again each time it prints the guide, so it can move later. When the run state holds no phase time at all, the command counts no session. The window ends at the `doneAt` of the `deliver` phase, or now when that time is missing. (2026-12-16, the user, through the coordinator)
- The command counts the sessions of the worktree where the run worked, not of the folder of the call. When the run state has a `branch` and `git worktree list` shows a worktree on that branch, the real path of that worktree is the root of the session finder. Otherwise the root of the folder of the call stays. A session in any other worktree never counts. Nothing records the branch until #262, so until then the folder of the call decides. A test writes a run state with a `branch`, adds a second worktree on that branch, and calls the command from the main worktree. (2026-12-16, the user, through the coordinator)
- The three cases with no minutes exit with 1, print every count and the `stops` line, and print one fixed sentence. The command checks them in this order and prints only the first that applies. A check phase with no end prints `cstack measure: the check phase of the run never ended, so the minutes are missing.` A deliver phase with no end prints `cstack measure: the run never reached the end of the deliver phase, so the minutes are missing.` A deliver phase that ended before the check phase prints `cstack measure: the deliver phase ended before the check phase, so the minutes are missing.` The sentences about unreadable files and about no main session stay as they are. (2026-12-16, an assumption not asked, from scope point 5)
- Only `cstack` writes the run state, so the command does not check its times further. A time that does not parse counts as missing. A stop whose own time does not parse adds no wait, and still counts in `stops`. (2026-12-16, an assumption not asked)
- Remove both plan ways of `readMoments()`, the check that the history looks rewritten, `MomentsError` and its sentences about the plan file, the `Moments` type, the import of the plan reader in `moments.ts`, and the WHY comment about ADR-SIC-B. Remove `planned` from `worktreeFolders()`, `findRunFiles()` and `measureSessions()`. `worktreeFolders()` then only lists the worktrees. Keep `parseWorktreeList()`, `git()`, `GIT_OPTIONS` and `headerValue()`, because `cstack/src/plan/approved.ts` imports the last two until #259. Keep the option `acceptOlderFormats` of the plan reader, because the ticket does not name it and #263 removes the whole plan reader. (2026-12-16, an assumption not asked, from scope point 6 and the code mapping)
- `cstack measure` warns again about the leftover markers of the run that `--run` names, as ADR-ART-B says. It prints the warning after it found the run and before the counts, on standard error. The warning changes neither the exit code nor any file, and the command goes on. It warns in the same cases as `warnForRun()`, which are the markers in `reviewMarkers(root, runDir, false).others`, with the root of the folder of the call. It prints one fixed sentence once, whatever the number of markers, and that sentence holds no path, no file name and no run name: `cstack measure: Warning: a temporary patch of this run did not finish, and its files may not be back. Run cstack marker fix with the same --run to put them back.` Do not amend ADR-ART-B on this point. (2026-12-16, the user, through the coordinator)
- In `cstack/test/measure.test.ts`, each case writes a run state with `writeState()` and calls `measure()` with the repository as its folder. Keep the fixtures of `cstack/test/fixtures/measure/` as they are, and give the run phase times around their sessions, such as an understand phase from 10:00 and a deliver phase that ends at 11:35 on 2026-03-01. The block "nothing private leaves the command" allows the new minutes line and `stops: <n>`, and drops the old minutes line. Its run state holds a stop whose question and answer carry the private marker. Its source check also refuses any import from `../plan/` in the sources of the measure. The negative case about a plan in `docs/plans/` commits a plan there, writes no run state, and expects exit code 1, the fixed sentence of a run that does not exist, and an empty standard output. (2026-12-16, an assumption not asked, from the acceptance)
- In `cstack/test/measure-worktrees.test.ts`, remove the four cases about a child worktree that a plan names. Keep and adapt to a run state the case of a worktree nested inside the repository, the case that prints no path, and the case where `git worktree list` fails. Add a case where a session in another worktree of the repository, such as the fixture sessions of `other` and `sibling`, is never counted. Keep the test of `parseWorktreeList()`. (2026-12-16, an assumption not asked, from the acceptance)
- In `cstack/skills/resolve-issue/templates/retro.md`, the header lines become `Date: <YYYY-MM-DD>`, `Run: <run name, or "none" when the run stopped before it existed>` and `Outcome: delivered | blocked | failed | stopped in phase <name>`. The `## Improve` placeholder asks for the evidence as "a phase, a commit or a place on the page, never a quote of a person". `cstack/test/retro-template.test.ts` checks the three header lines in this order and that no text of the template contains "plan file", in any case. (2026-12-16, an assumption not asked, from scope point 7)
- In `cstack/guides/resolve-issue/retro.md`, the part "Write the retrospective" names five sources and no other. The first is the page of the run. The second is the run state, the file `state.json` of the run, with its stops, verdicts, answers and phase times. The third is the git log of the branch. The fourth is the saved report of the independent reviewer. The fifth is what you saw of the user in the conversation. The bullet about evidence asks each item to name a phase, a commit or a place on the page, and to quote the page or a commit, never a person. The part also tells the agent to open `state.json` and the newest saved report of the kind `independent-review` with the Read tool. Both live in the folder `cstack/runs/<run name>/` of the common git folder, and `git rev-parse --git-common-dir` gives that common git folder. Keep that sentence out of a fenced shell block, because the hook refuses a shell command that names the folder of the run records. The part "Hand over" does not change. A new test, `cstack/test/guides/retro-sources.test.ts`, reads the part "Write the retrospective" and checks that it names the page and the run state, and never the plan file. Check each new sentence with `node cstack/scripts/check-wording.ts` before it goes in. (2026-12-16, an assumption not asked, from scope point 8)
- In `README.md`, rewrite the line of the command list and the section "Measure a run" for `--run <name>`, the new window of the minutes, the waits, the `stops` line and the window of the sessions. Remove the paragraphs about the two plan ways and about the `Worktree` lines. Say that `cstack measure` no longer reads a plan file, and that a run of `cstack` 0.7.0 or older is measured with `cstack` 0.7.0. Change the line about markers, so it says that `cstack measure` warns too, with one fixed sentence, and goes on. Remove `measure` from the commands that print nothing about markers. (2026-12-16, an assumption not asked, from scope point 9 and the answer of the user at the approval gate)
- In the document phase, leave a comment on #262. It says that `cstack measure` reads the phase names `understand`, `check` and `deliver`, the `branch` of the run state, and the earliest phase time. It asks #262 to keep these names, to write a phase start time only when it is missing, and to write the end of the deliver phase once, at the first `cstack publish` that exits with 0. A later publish after an update of the branch must not move that end. (2026-12-16, the user, through the coordinator)
- The user confirmed the eight negative criteria as they are. (2026-12-16, the user, through the coordinator)

## Architecture

The approach is locked by the ticket and the answers of the question round, so no blueprint was needed. `cstack measure` finds its run with `locateRun()`, computes its moments from the run state with a pure function in `cstack/src/measure/moments.ts`, and keeps the session finder of `cstack/src/measure/sessions.ts` without the planned worktrees. It warns about leftover markers with the existing `reviewMarkers()`. No new structural decision since the question round, because the warning comes from ADR-ART-B and the answer of the user at the first approval gate.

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

### Unit 1: Measure a run from its run state with --run

- Minimum code: `measure(args, io, cwd = process.cwd())` in `cstack/src/commands/measure.ts` takes `--run <name>` and `--home <folder>`, and no positional argument. Its usage line is `Usage: cstack measure --run <name> [--home <folder>]`. A missing `--run` prints `cstack measure: give the run with --run <name>.` and the usage line, and exits with 2. It finds the run and refuses with the fixed sentences of `## Decisions`. A pure function in `cstack/src/measure/moments.ts` takes the run state and the current time, and gives the window of the sessions, the minutes or the reason they are missing, and the number of stops, as `## Decisions` says. The command prints the lines and the fixed sentences of `## Decisions`. Remove the plan code that scope point 6 and `## Decisions` name, including `planned` in `cstack/src/measure/sessions.ts`. Change the entry of `cstack measure` in `cstack/src/manifest.ts` to the usage `cstack measure --run <name> [--home <folder>]`, the flags `--run` and `--home`, and the exit code 1 "The run cannot be found or read, a phase end is missing or the numbers are incomplete.". `measure.ts` opens with a `WHY:` comment that names ADR-ART-B (`docs/decisions/ADR-ART-B-what-the-run-state-holds.md`) as the source of the records it reads. Write the new case of the acceptance first in `cstack/test/measure.test.ts`, and run it on the old code to see it fail: a check phase that ended at 10:00, a deliver phase that ended at 11:20, and a stop at 10:30 answered at 10:50 print `minutes from the end of the check to the delivery, without the waits: 60` and `stops: 1`, and exit with 0. Its tests also check each other case of the acceptance of the ticket that names `measure.test.ts`, each negative criterion about `cstack measure`, two waits that overlap, a stop with an answer after the end of the window, and the three refusals of a run that cannot be found or read. Rewrite `cstack/test/measure-worktrees.test.ts` as `## Decisions` says, with a case where a session in another worktree is never counted.
- Refactor: none
- Commit message: feat(cli): measure a run from its run state with --run instead of a plan file
- Depends on: none

Run `cstack/test/measure.test.ts`, `cstack/test/measure-worktrees.test.ts`, `cstack/test/cli.test.ts`, `cstack/test/manifest.test.ts` and `cstack/test/manifest-implemented.test.ts` before the commit, and `npm run typecheck` in `cstack/`.

### Unit 2: Count the sessions of the worktree that holds the branch of the run

- Minimum code: when the run state has a `branch` and `git worktree list` shows a worktree that is not bare on that branch, the real path of that worktree becomes the root of the session finder. Otherwise the root of the folder of the call stays. Its tests in `cstack/test/measure-worktrees.test.ts` check three cases. A run state whose `branch` is the branch of a second worktree, measured from the main worktree, counts only the sessions of that second worktree. A `branch` that no worktree holds falls back to the folder of the call. A run state with no `branch` keeps the folder of the call.
- Refactor: none
- Commit message: feat(cli): count the sessions of the worktree that holds the branch of the run
- Depends on: 1

### Unit 3: Warn about the leftover markers of the run in cstack measure

- Minimum code: `cstack measure` warns about the leftover markers of the run that `--run` names, as `## Decisions` says, with the fixed sentence given there. Its tests go in `cstack/test/marker-warning.test.ts`, next to the cases of `cstack next` and `cstack report submit`, and use the helper `leaveMarker()` there. A run with a marker whose file differs prints the fixed sentence once on standard error, prints the counts, and keeps the exit code it would have without the marker. The output holds neither the marker folder, nor the name of the file, nor the run name. A run with no marker prints no warning.
- Refactor: none
- Commit message: feat(cli): warn about the leftover markers of the run in cstack measure
- Depends on: 1

### Unit 4: Name the run, the page and the run state in the retrospective template and guide

- Minimum code: replace the three header lines and the `## Improve` placeholder of `cstack/skills/resolve-issue/templates/retro.md`, so the file reads as the block below the units. In the part "Write the retrospective" of `cstack/guides/resolve-issue/retro.md`, replace the paragraph of the sources and the bullet about evidence with the second block below the units. Keep the other bullets and the other parts as they are. `cstack/test/retro-template.test.ts` checks the header lines `Date:`, `Run:` and `Outcome:` in this order, and that no text of the template contains "plan file" in any case. The new test `cstack/test/guides/retro-sources.test.ts` reads the part "Write the retrospective" of the guide and checks that it names the page and the run state, and never the plan file.
- Refactor: none
- Commit message: feat(skill): name the run, the page and the run state in the retrospective template and guide
- Depends on: none

The template, which passed `node cstack/scripts/check-wording.ts` on 2026-12-16:

````markdown
# Retrospective: <ticket id> — <ticket title>

Date: <YYYY-MM-DD>
Run: <run name, or "none" when the run stopped before it existed>
Outcome: delivered | blocked | failed | stopped in phase <name>

## Protect

<At most three behaviours that visibly helped this run, each with its evidence, or "nothing this time".>

## Improve

<One item per thing to change. Each item says what happened, gives the evidence (a phase, a commit or a place on the page, never a quote of a person) and ends with one tag: [skill], [agent prompt], [conventions file], [ticket template] or [one-off]. Or "nothing this time".>

## Trap hit

<A gotcha of this repository that the conventions file does not mention, with what it cost, or "nothing this time".>

<!-- Keep the file under fifteen lines of prose, in full sentences. Empty headings are normal: never invent an item to fill one. -->
````

The new text of the part "Write the retrospective", which passed `node cstack/scripts/check-wording.ts` on 2026-12-16. It replaces the first paragraph of the part and its second bullet, and the other bullets stay between them and after them as they are:

````markdown
Write `docs/retros/<YYYY-MM-DD>-<ticket id>.md` from `templates/retro.md`. Use five sources and no other. The first is the page of the run. The second is the run state, with its stops, its verdicts, its answers and the times of its phases. The third is the git log of the branch, where a fix commit after a review means the build missed something. The fourth is the saved report of the independent reviewer. The fifth is what you saw of the user in this conversation: a correction, a question that had to be asked twice, a recommendation the user rejected, or a place where the user needed an explanation.

The page, the run state and the report live in the run folder, which is `cstack/runs/<run name>/` inside the common git folder. The command `git rev-parse --git-common-dir` prints the common git folder. The page is `page/page.md` there, and the run state is `state.json`. The report of the independent reviewer is the newest file in `reports/` whose name ends with `-independent-review.json`. Open these files with the Read tool, because the hook refuses a shell command that names the run folder.

- Every item names a phase, a commit or a place on the page. Quote the page or a commit, never a person. Describe a correction without saying who made it.
````

### Unit 5: Describe cstack measure with --run and the run state in the README

- Minimum code: in `README.md`, rewrite the line of `cstack measure` in the list of commands and the section "Measure a run", as `## Decisions` says. The section says that you run the command from the repository of the run with `--run <name>`, which window the minutes cover, that the waits for the maintainer are left out, what `stops` counts, which window the sessions cover, and which worktree counts. It says that `cstack measure` no longer reads a plan file, and that a run of `cstack` 0.7.0 or older is measured with `cstack` 0.7.0. It keeps the explanation of the project folders, the advice to measure before you remove the folder of the run and before a squash merge, and the meaning of the exit codes. It also changes the line about markers, as `## Decisions` says. This unit changes no code and no test.
- Refactor: none
- Commit message: docs: describe cstack measure with --run and the run state in the README
- Depends on: 1, 2, 3

## Documentation duties

- The README section "Measure a run" and the list of commands: applies, written to `README.md` by unit 5.
- The comment on the ticket that brings the four phases (#262), about the phase names, the start times, the end of the deliver phase and the branch that `cstack measure` reads: applies, written to issue #262 in the document phase.
- The closing comment on this ticket: applies, written to issue #260 in the document phase.
- A new decision record: does not apply, because the ticket and ADR-ART-B already hold the decisions.
- The specification page `docs/projects/agents-run-the-ticket.md`: does not apply, because its user stories already describe this behaviour.
- Release notes: does not apply, because no version is released before A3.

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

Impact notes: the removed symbols (readMoments, MomentsError, the Moments type, planned) have no caller left outside old plans in docs/plans. headerValue and GIT_OPTIONS stay for cstack/src/plan/approved.ts until #259. The plan reader option acceptOlderFormats stays until #263. The companions (manifest.ts, README.md, the cli and manifest tests, the retro template and its tests) all changed with the code.

Correctness reviewer: one finding, fixed in commit dcb7e307. The README said the command computes the project folder name for every worktree, but it does so for one. Declined with the line of `## Decisions` that says so: an unanswered stop opened before the end of the check phase waits until the end of the window, because each wait is clipped to the window and a stop with no answer counts until the end. The reviewer agreed that the code follows the decision.
Security reviewer: two findings, fixed in commit b1819fde. First, no test showed that the command ignores the `plan` field of a run state, and the source scan did not refuse `planOfRun`, `readPlan` or `.state.plan`. Both are added. Second, an unreadable file listed by a marker could make `reviewMarkers` throw and print a path, so the call is in a try/catch that prints the fixed warning. The observation that the retrospective now reads private sources stays covered by the rule to quote the page or a commit, never a person.
Conventions reviewer: no finding.
Simplicity reviewer: three small cuts of about 15 lines (the separate runName and repositoryRoot checks, and the sentinel start date). Declined: the first two keep the fixed sentences apart for the tests, and the third is a documented choice that gives an empty window.
Tests: `npm run typecheck` passes, and the full `npm test` passes with 118 files and 2040 cases.

Independent review: one fix, commit 32c043ae. The README said that the command lists the folders it searched when it finds no session, but it prints one fixed sentence and exits with 1. The sentence now says that. Judgment calls for the pull request body: the comment above `readPlan` in `cstack/src/plan/read.ts` still says that `acceptOlderFormats` serves `cstack measure`, and the option stays until #263 removes the plan reader. When git lists the worktree of the run's branch but its folder is gone, the command counts the sessions of the folder of the call and gives no warning.

## Briefing

### What you should know about what was built

`cstack measure` now takes `--run <name>` and reads everything from the run state (`state.json`): the phase ends, the stops and their answers. It prints the minutes from the end of the check to the delivery, without the waits, then `stops: <n>`, and it never reads a plan file. The retrospective template and its guide name the page and the run state as their sources. It does what the ticket asked: the 2040 tests pass, and the reviews left only README fixes and two security hardenings.

**What you need to do**

- Nothing to decide. In the pull request, the part that runs the old tests on the new code should show failures in `measure.test.ts` and `measure-worktrees.test.ts`. That is expected, because those cases measured a plan file, which the command no longer reads on purpose.

**What to watch**

- No real measure gives minutes before the ticket that brings the four phases (#262). Today no run writes the phases `check` and `deliver` or the branch, so the command exits with 1. The comment on #262 asks it to keep those names, record the branch, and write the end of the delivery only once. Check these three points when you review #262, or runs 9 and 10 get wrong minutes.
- Measure runs 9 and 10 from their own worktree, before you remove it and before any update of the branch. If the worktree of the branch is gone, the command silently counts the sessions of the folder you call it from, such as the coordinator's, and it can still exit with 0.

**What changed since the plan**

- The first unit already built the choice of the worktree of the branch and the marker warning. So the second unit is an empty commit that only carries its `Cstack-Unit` line, and the third unit only adds tests.
- After the security review, an unreadable marker prints the fixed warning instead of making the command crash with a path.

#### Details

What was built, against the ticket. `measure()` in `cstack/src/commands/measure.ts` parses `--run` and `--home` (lines 30-50), finds the run with `locateRun()` and maps every failure to a fixed sentence with no name and no path (lines 51-80). The pure function `runMoments()` in `cstack/src/measure/moments.ts` (lines 72-107) gives the window of the sessions from the earliest phase time, the minutes from the `doneAt` of `check` to the `doneAt` of `deliver` minus the merged waits, and the count of stops. The output order and the three refusals follow `## Decisions`. The plan code of `readMoments()`, `MomentsError` and `planned` is gone, and `headerValue()` and `GIT_OPTIONS` stay for `cstack/src/plan/approved.ts`. The retrospective template and guide match the two blocks of unit 4. The review log records a full `npm test` with 118 files and 2040 cases, and a clean `npm run typecheck`.

The earlier questions, and how they were resolved. The worktree of the run is resolved: `measure.ts` takes the worktree that `git worktree list` gives for the `branch` of the run state, and falls back to the folder of the call (lines 100-110), with three tests in `cstack/test/measure-worktrees.test.ts`. The start of the window of the sessions is resolved: it is always the earliest `startedAt` or `doneAt` of any phase (`moments.ts`, lines 74-76). The way the retrospective reaches the run state is resolved: the guide now tells the agent to open `state.json`, `page/page.md` and the newest `-independent-review.json` report with the Read tool, which matches the refusal text of the hook (`cstack/src/hook/run-records.ts`, line 11), the page file name (`cstack/src/page/store.ts`, line 7) and the report file names (`cstack/src/report/reports.ts`, line 131). The comment on #262 is posted, as `## Documentation` says. The marker warning that the user asked for at the first approval gate is back, with one fixed sentence (`measure.ts`, lines 81-91).

The old tests in the pull request. `cstack publish` runs the old version of each changed or deleted test file on the new code, and a failure there never blocks the push, as `## Decisions` says. The old cases of `cstack/test/measure.test.ts` call `run(["measure", <plan>, ...])`, which the new command refuses with exit code 2 and its usage line. So these failures are expected, and the pull request should explain them in one sentence. Nothing in the code needs a person here.

The minutes need #262. `runMoments()` reads `check`, `deliver` and `branch` as plain keys, because `PhaseName` does not list them yet. Until #262 writes them, any real run state gives the refusal "the check phase of the run never ended", and the measure falls back to the folder of the call. The comment on #262 asks for the three names, a start time written only when it is missing, and an end of the deliver phase written once at the first `cstack publish` that exits with 0. If #262 writes the end of the deliver phase again at a later publish, the minutes of a run updated days later hold those days. Nothing in this branch can enforce that, so the review of #262 is where it is caught.

The silent fallback when the worktree is gone. When the run state names a branch and no listed worktree holds it, `measure.ts` keeps the root of the folder of the call (line 103), and so does a worktree whose folder is gone (line 108). The run state lives in the common git folder, so it survives the removal of the worktree. A measure called from the main checkout after the removal counts the session of the coordinator, which overlaps the whole window, and drops the sessions of the worker. It exits with 0 when it finds that main session. Before the plan, I rejected a refusal in this case, because a run may work in the checkout itself and go back to the target branch after the push. A fixed warning would cost a few lines, but the branch is not recorded before #262, so it changes nothing today. This question is non-blocking, for the maintainer, in English because it would go in the repository: "When the run state names a branch that no worktree holds any more, should `cstack measure` print a fixed warning that it counts the sessions of the folder of the call instead? Today it falls back silently."

Unanswered stops at delivery. A stop with no answer waits until the end of the window, as scope point 2 of the ticket says. ADR-ART-C says that `cstack publish` refuses the push while a stop waits (`docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`, line 72), so a delivered run should hold no waiting stop. Today only `cstack report submit` reads `waitingStop()` (`cstack/src/report/records.ts`, line 64), so that refusal of `cstack publish` is still to be built by a later ticket. Until it exists, a run that delivers with a waiting stop loses that time from its minutes. This follows the locked decision of the ticket, so I did not reopen it.

What changed since the plan. The implementer of unit 1 built the root from the branch of the run and the marker warning together with the rest of the command. Unit 2 is therefore an empty commit with its trailer (82866525), and unit 3 only adds cases to `cstack/test/marker-warning.test.ts` (d7206983). Unit 3 did not reuse `leaveMarker()`, because its text names the marker folder. The security review added a test that the command ignores the `plan` field of a run state, a source scan that refuses `planOfRun`, `readPlan` and `.state.plan`, and a try/catch around `reviewMarkers()` that prints the fixed warning instead of a path (b1819fde). The simplicity reviewer's three small cuts were declined with reasons in the review log. The plan said to ignore a bare worktree when it matches the branch, and the code does not check `bare`. This is harmless, because `git worktree list --porcelain` gives a bare entry no `branch` line.

I checked security and authorization, data model lock-in, scale, the UX of the refusals, operations and cost, reversibility and hidden coupling with the parallel tickets, and found nothing more there.

## Non-blocking questions

For the maintainer: When the run state names a branch that no worktree holds any more, should `cstack measure` print a fixed warning that it counts the sessions of the folder of the call instead? Today it falls back silently.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): measure a run from its run state with --run

````markdown
## What this builds

`cstack measure` now reads the run state instead of a plan file. You call it with `cstack measure --run <name> [--home <folder>]`. The option `--run` is required, and the command never falls back to the current run.

The minutes start when the check phase ends and stop when the deliver phase ends. The time from each stop to its answer is left out. The command prints `stops: <n>` after the minutes, and `stops` counts every stop of the run. The sessions are chosen over the whole run, in the worktree that holds the branch of the run state, or in the folder of the call when no branch is recorded. A session in another worktree never counts.

The retrospective template now has the header lines `Date:`, `Run:` and `Outcome:`. Its guide names five sources: the page, the run state, the git log, the saved report of the independent reviewer and what you saw of the user. The README describes the new command and says that a run of 0.7.0 or older is measured with `cstack` 0.7.0.

## Decisions and why

The ticket and its CTO review already fixed the window of the minutes. The command exits with 1 and one fixed sentence when the check phase or the deliver phase never ended, or when the deliver phase ended first. It always prints the token counts and the `stops` line. It never prints the run name, a path or the text of a stop. It warns once on standard error about a leftover temporary patch, as ADR-ART-B says, and it never opens a plan file.

The plan code is removed: the two plan ways of `readMoments()`, the check of a rewritten history and the planned worktrees. `headerValue()` and `GIT_OPTIONS` stay, because `cstack publish` still imports them until #259. The plan reader option `acceptOlderFormats` stays until #263.

## Files touched

The command is in `cstack/src/commands/measure.ts`, `cstack/src/measure/moments.ts`, `cstack/src/measure/sessions.ts` and `cstack/src/manifest.ts`. The retrospective changes are in `cstack/skills/resolve-issue/templates/retro.md` and `cstack/guides/resolve-issue/retro.md`. The tests are in `measure.test.ts`, `measure-worktrees.test.ts`, `marker-warning.test.ts`, `retro-template.test.ts` and the new `guides/retro-sources.test.ts`. The README changed too.

## Reviews

The reviewers found three things, and all three are fixed. The README named the wrong set of worktrees. No test showed that the command ignores the `plan` field of a run state. An unreadable file listed by a marker could make the command print a path. The independent review fixed one more README sentence.

Judgment calls: the comment above `readPlan` in `cstack/src/plan/read.ts` still says that `acceptOlderFormats` serves `cstack measure`. It stays until #263 removes the plan reader. When git lists the worktree of the run's branch but its folder is gone, the command counts the sessions of the folder of the call and gives no warning.

The old tests of `measure.test.ts` and `measure-worktrees.test.ts` measured a plan file, so they are expected to fail on the new code in the replay of `cstack publish`.

The plan file is `docs/plans/2026-12-16-260-let-cstack-measure-and-the-retrospective-read-the-run-state.md`.

## Open questions, not needed for this pull request

This pull request can be merged without the answer.

For the maintainer: When the run state names a branch that no worktree holds any more, should `cstack measure` print a fixed warning that it counts the sessions of the folder of the call instead? Today it falls back silently.

Fixes #260
````

## Documentation

- README section "Measure a run" and the list of commands: `README.md`, commit e9558a3b, corrected in dcb7e307 and 32c043ae.
- Comment on #262 about the phase names, the start times, the end of the deliver phase and the branch: https://github.com/gambitl/claude-code-stack/issues/262 (posted).
- Closing comment on #260: saved as a waiting comment, which `cstack publish` posts with the link of the pull request once the checks are green.
- No decision record, because ticket #260 and ADR-ART-B already hold the decisions.

## Executor notes

- Unit 1 implementer: the full `npm test` showed one 5-second timeout in `test/next.test.ts` on a busy machine. The file passed alone (60 of 60).
- Units 2 and 3 needed no new source code, because unit 1 already built the branch-worktree root and the marker warning. Unit 2 became an empty commit with its trailer.
- Unit 3 did not reuse `leaveMarker()`, because its warning text names the marker folder and the measure sentence must not.
- Unit 1 left `README.md` alone, as its text named no README. Unit 5 did it.
- The briefing advisor noted that the old fact about README line 93 would fail a check of quotes, so I updated that line of `## Facts`.

## Hand-off log

- 2026-12-16, executor run 1: moved ticket #260 to "in progress" with `cstack tracker move`. Built units 1 to 5 with fresh implementers, reviewed the branch with four reviewers and fixed their findings (commits dcb7e307 and b1819fde), ran the independent review (fix 32c043ae), posted the comment on #262, saved the closing comment on #260 for `cstack publish`, and wrote the briefing. The run returns a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

Nothing needs your answer before the plan. One assumption of the draft is incomplete, about where the window of the sessions starts. I fix it below.

**I will do this unless you say no.**

- The command counts the sessions of the worktree where the run worked, not of the folder where you call it. Today the path of the plan file chooses that worktree. With `--run`, the run is found from any worktree. So a measure called from the main checkout would count the coordinator's own session and drop the worker's sessions. I take the worktree that `git worktree list` gives for the `branch` of the run state, and I fall back to the folder of the call.
- The window of the sessions starts at the earliest phase time of the run, always. The draft takes the start of the understand phase first. But `cstack next` writes that start again each time it prints the guide, for example on a resume or with `--phase`. So that time can move late, and sessions would silently drop out. I also add two requests to the comment for the ticket that brings the four phases (#262). It should write a start time only once, and keep the first end of the deliver phase.
- The retrospective guide says to open `state.json` and the saved report of the reviewer with the Read tool. It also says how to find their folder, with `git rev-parse --git-common-dir`. The hook refuses any shell command that names that folder, and no guide names `state.json` yet.

**I checked it myself.** No code and no skill reads the header lines of a retrospective. So the change of `Plan file:` and `Outcome:` only touches the template test.

**Good to know.**

- Nothing calls `recordBranches()` yet. Until #262 records the branch, the measure always falls back to the folder of the call.
- Measure runs 9 and 10 right after the delivery. The lead session stays open and may update the branch later, and that work adds tokens but no minutes.

#### Details

The worktree of the run. The old command took the repository root from the folder of the plan file, with `git rev-parse --show-toplevel` run in `dirname(plan)` (`cstack/src/measure/moments.ts`, line 78). The README told the user to run it "from the repository of the run, on the plan file that the run committed" (`README.md`, line 186). The new command finds the run with `locateRun(cwd, run)`, whose `root` is the top level of the folder of the call (`cstack/src/run-locate.ts`, `repositoryRoot()`). The run folder sits under the common git folder, so every worktree finds the same run. The session finder counts a session only when the deepest listed worktree that holds its folder is `root` (`cstack/src/measure/sessions.ts`, line 97). Take a run that an Orca worker built in its own worktree, and measure it from the main checkout. The command would count the session of the coordinator, which overlaps the whole window. It would also drop every session of the worker, and nothing would warn. The run state has an optional `branch` (`cstack/src/run-state.ts`, line 81), and `parseWorktreeList()` already reads the branch of each worktree (`cstack/src/measure/moments.ts`, line 22). So the fix costs a few lines: when the state has a branch and git lists a worktree on it, that worktree becomes the root of the session finder. Otherwise the root of the folder of the call stays. I rejected a refusal when no worktree holds the branch. A run may work in the checkout itself and go back to the target branch after the push. Such a run is measured correctly from that checkout. I also rejected a README sentence alone, because the mistake is silent. The rule that a session in another worktree never counts stays true, relative to the worktree of the run. If nobody decides, the folder of the call decides, as the draft says. A test needs a run state with a `branch` and a second worktree on that branch, called from the main worktree. This label is non-blocking: the acceptance holds either way, and only the correctness of a measure called from another worktree changes.

The start of the window of the sessions. `markStarted()` writes `startedAt` unconditionally (`cstack/src/run-progress.ts`, line 74). `cstack next` calls it after every guide it prints (`cstack/src/commands/next.ts`, line 216), and the phase it prints is `values.phase` or the next phase that is not done (`cstack/src/commands/next.ts`, line 188). So a resume during the understand phase, or a later `cstack next --phase understand`, moves `phases.understand.startedAt` to that moment. The draft assumption in `## Decisions` reads that time first and falls back to the earliest phase time only when it is missing. With a moved start, a session that ended before the move, such as a session that crashed early, drops out of the counts silently. The end times are safer: `cstack next` never writes the end of a phase twice, except `retro` (`cstack/src/commands/next.ts`, line 167). So the window should start at the minimum of every `startedAt` and `doneAt` in `phases`, always. The comment on #262, already planned in `## Decisions`, should add two requests. A phase start time is written only when it is missing. The end of the deliver phase is written once, at the first `cstack publish` that exits with 0, and a later publish after an update of the branch does not move it. Otherwise the minutes of a run that was updated days later would hold those days. This label is non-blocking.

How the retrospective reaches the run state. The hook refuses a shell command that names the folder of the run records, and it tells the agent to use the Read tool (`cstack/src/hook/run-records.ts`, line 11). No guide or prompt names `state.json` yet, as the code mapping says. An agent that follows a guide saying only "read the run state" would likely `cat` the file, meet the refusal, and stop, as the brief tells it to. So the new sentence of the part "Write the retrospective" tells the agent to open two files with the Read tool. They are `state.json` and the newest report of the kind `independent-review` under `reports/`. Both live in `<common git folder>/cstack/runs/<run name>/`. The command `git rev-parse --git-common-dir` gives the common git folder. Keep this sentence out of a fenced shell block, and run it through `node cstack/scripts/check-wording.ts` as the conventions file asks. The parallel tickets that write the builder and CTO advisor prompts also send agents to the run state, so the merge of the four tickets may show two wordings of the same instruction. This label is non-blocking.

The header lines of the retrospective. A search of `cstack/src`, `cstack/skills`, the top-level `skills/digest-retros` and the installed digest skill found no reader of `Plan file:` or `Outcome:`. `digestNotice()` only counts the files of `docs/retros/` (`cstack/src/commands/next.ts`, `digestNotice()`). So the new header lines break only `cstack/test/retro-template.test.ts`, which the plan already changes.

The branch of the run is not recorded yet. `recordBranches()` exists in `cstack/src/run-state.ts` and has no caller in `cstack/src`. ADR-ART-D says that `cstack` records `branch` and `targetBranch` when the check phase closes, which #262 builds. Until then a real run state has no branch, and the measure uses the folder of the call.

Tokens after the delivery. The session finder keeps a whole session when its first and last times overlap the window (`cstack/src/measure/sessions.ts`, line 134), and it counts every line of it. The README already warns about it (`README.md`, line 192). The brief keeps a worker available after `worker_done`, for an update of the branch. That later work lands in the same session, so it adds tokens to a run whose minutes stopped at the delivery. Measure runs 9 and 10 before such an update.

The other draft points stand. The fixed sentences with no name and no path are sound. So are the merge of overlapping waits, the clipping to the window, and the `stops` line printed even when the minutes are missing. Following the brief over ADR-ART-B on the marker warning is right, and so is keeping `acceptOlderFormats`. All these points are non-blocking. The merge of waits is O(n log n) for n stops, and n stays small. The decisions of the ticket body and of its section "CTO review" are locked: no plan file, the window from the end of the check to the end of the deliver phase without the waits, the sessions over the whole run, and 0.7.0 for older runs. I did not reopen them. The upstream decision that the way back is to install 0.7.0 again covers reversibility. The output stays fixed labels and digits, and `runName()` keeps the name inside `runs/`. The command only reads the state. I checked security and authorization, data model lock-in, scale, the UX of the refusals, and operations and cost, and found nothing more there.

### Open questions and answers

The ticket, its section "CTO review", the brief of the run and the two comments on the ticket settle what to build. No question needs the user before the plan. The details below have an obvious default, so they are written under `## Decisions` as assumptions not asked.

- Non-blocking: which fixed sentences the refusals print. Recommended answer: one sentence per case, with no name and no path, as `## Decisions` gives them. The two sentences about a run that cannot be found also say that a run of `cstack` 0.7.0 or older is measured with `cstack` 0.7.0, because runs 1 to 8 are such runs.
- Non-blocking: where the window of the sessions starts when the understand phase has no start time. Recommended answer: at the earliest phase time of the run state. Today `cstack next` creates the run while it closes the first phase, so that phase has no start time (`cstack/src/commands/next.ts`, line 143). A comment on #262 asks it to record that start. The advice before the plan widened this: the window always starts at the earliest phase time, as the second item of "Questions you may not be asking" says.

The user answered the round through the coordinator on 2026-12-16. They accepted the three items of "I will do this unless you say no" with the recommended options. The first is the worktree of the branch of the run, or else the folder of the call. The second is the earliest phase time of the run, with the comment on #262. The third is a retrospective guide that says how to read the files with the Read tool and the git command. They also confirmed the eight negative criteria as they are. Each answer is a rule under `## Decisions`.

At the first approval gate, on 2026-12-16, the user asked through the coordinator to change the plan first. They picked "Changer le plan : remettre l'avertissement sur les marqueurs, comme ADR-ART-B le prévoit (recommandé)". The coordinator added that the line of the brief that said not to bring the warning back was its mistake, and that ADR-ART-B must not be amended on this point. The plan now brings the warning back in unit 3, and the README line about markers changes in unit 5. The text of the other commands names the marker folder and the files, so the second approval gate asked which form the warning of `cstack measure` takes. At that gate, on 2026-12-16, the user picked "Une phrase fixe sans chemin, qui garde le critère 7 (recommandé)" and "J'approuve le plan", through the coordinator.
- Non-blocking: whether two waits that overlap count twice. Recommended answer: they count once, because the run waited only once in that time.
- Non-blocking: whether `stops: <n>` prints when the minutes are missing. Recommended answer: yes, because the count does not depend on the window.
- Non-blocking: ADR-ART-B says that this ticket brings the marker warning back. At the first approval gate, the user asked to bring it back, and the coordinator withdrew the line of the brief that said not to. The warning of the other commands names the marker folder and the files, which negative criterion 7 forbids for `cstack measure`. Recommended answer: one fixed sentence with no path, asked again at the approval gate.
- Non-blocking: whether to remove the option `acceptOlderFormats` of the plan reader, which only `cstack measure` used. Recommended answer: keep it, because the ticket does not name it and #263 removes the whole plan reader.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>

- 2026-12-16, executor run 1, phase build: moved ticket #260 to "in progress" with `cstack tracker move`. It printed "Moved" and exited with 0.
- 2026-12-16, executor run 1, phase build: built units 1 to 5 with fresh implementers, one at a time. Each has a commit with its `Cstack-Unit` trailer.
