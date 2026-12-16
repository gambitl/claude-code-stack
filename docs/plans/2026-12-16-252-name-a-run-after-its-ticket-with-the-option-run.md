# Plan: #252 — A1-2: Name a run after its ticket, with the option --run

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-16
Ticket: https://github.com/gambitl/claude-code-stack/issues/252
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/run-named-after-ticket
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-16T09:47:34+01:00
Ready for review at: 2026-12-16T10:47:36+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Let our command-line tool find each run by the key of its ticket, instead of by the name of a plan file.

- **What the title means**: A run is one trip of a ticket from its start to its pull request, which is the request to merge its code. `cstack`, the command-line tool that this repository builds, keeps a small folder for each run. Today that folder takes the name of the plan file, the long file that this project removes. After this ticket, the run of ticket 245 lives in a folder named `245`. An option is a word that a person or an agent adds to a command. Every command that needs a run will take `--run 245` instead of the path of a plan file.
- **Why we are doing it**: Without the plan file, the tool needs another name for each run. The run state is the file where the tool keeps the facts of a run. The later tickets need one written contract for what it holds, and this ticket writes that contract.
- **For the user**: A run is easy to find, because its folder carries the key of its ticket. The tickets that come after this one build against the same written contract.

**Goal.** This ticket names each run after its ticket key, and the commands take `--run <name>` instead of `--plan <file>`. The run state moves to version 2, which holds the run name and the ticket key. The ticket also writes ADR-ART-B, the contract for everything that the run state holds. The current run of 15 phases keeps working.

### Where things are today (read first)

* **The run state**: `cstack/src/run-state.ts` → `RUN_FORMAT` is `cstack-run/1` (line 8). `RunState` (24-31) holds `format`, `writtenBy`, `plan` and `phases`. `runFolder()` (135-138) names the folder after the plan file, through `planFileName()` (107-116) and the rule `PLAN_NAME` (100). `currentRunPath()` (140-143) and `readCurrentRun()` (157-165) keep the plan file name of the run of each worktree. `readState()` refuses another format with exit code 3 (183-188). `writeState()` (192-194) writes the file whole, and `createRun()` (200-211) starts a run from a plan.
* **The phase times**: `cstack/src/run-progress.ts` → `markStarted()` and `markDone()` (77-81) write the times through `update()` (70-75). `phaseContext()` (29-54) uses the plan file as the key of the run.
* **Finding the run**: `cstack/src/plan/locate.ts` → `locatePlan()` (43-77) finds the plan file. Without `--plan`, it reads the current run and takes the plan path from `state.plan` (54-62). Five commands call it once A0 is merged: `publish.ts` (210), `next.ts` (140), `marker-fix.ts` (140), `report-submit.ts` (73) and `tracker-comment.ts` (79). #250 removes the two other callers, `plan-section.ts` and `plan-status.ts`.
* **The option**: `cstack/src/manifest.ts` → `planCommand()` (43-47) adds `--plan` to `next` (106-114), `report submit` (144-151), `marker fix` (152-164) and `publish` (165-183). `tracker comment` declares it itself (211-219). `cstack next` refuses `--done ticket` without `--plan` (`next.ts` lines 121-123). Then it creates the run and writes the current run (145-148). `cstack/test/next.test.ts` checks that refusal at line 190.
* **The hook**: `cstack/src/commands/hook-pre-tool-use.ts` → it reads the current run (line 47) and its folder (49). It asks the user when the run file names no usable plan file (52). `cstack/test/hook.test.ts` (260-264) checks that message.
* **The ticket key**: `cstack/src/tracker/keys.ts` → a key is `#12` on GitHub and GitLab, and `ABC-12` on Jira and Linear (lines 5-6). It has at most 32 characters (4).
* **What else lives in the run folder**: the pull request lives in `publish.json`, whose shape is `PublishRecord` (`run-state.ts` lines 85-98). The reports, the record of the independent review among them, live in `reports/`, which `saveReport()` writes (`cstack/src/report/reports.ts` lines 160-168). #254 adds the stops, the verdicts, the answers, the line "no new behaviour" and the branches to `state.json`.
* **The guides and prompts**: 54 lines name `--plan` today. #249 removes the 15 that sit in the blocks of mandatory steps, so about 39 stay. They are in the guides of `cstack/guides/resolve-issue/`, in the prompts `executor.md`, `implementer.md` and `pr-reviewer.md`, and in `cstack/skills/resolve-issue/evals/hook-in-trial/setup.sh`. `cstack/test/manifest.test.ts` (36-42) refuses a mention whose option the command does not have.
* **The size test**: `cstack/test/skill-size.test.ts` (44-47) counts the words of `SKILL.md` and of `cstack/guides/resolve-issue/ticket.md` together. Today they hold 1,449 words, and the sum must stay under 1,451.8. So line 54 of `ticket.md`, which starts the run, can grow by two words at most.
* **The record**: `docs/decisions/ADR-SIC-B-run-state.md` → the run folder takes the name of the plan file (line 25), and `state.json` carries `cstack-run/1` (30). An unknown format is refused with exit code 3 (31). A change of the format needs a new version and a decision (47). Line 3 shows how a record that another one changes in part is marked.
* **Specification**: US-3 of `docs/projects/agents-run-the-ticket.md`, AC1 to AC3 and the negative criterion. US-5 AC4. After the specification, the maintainer took four decisions that this ticket and #254 follow. A run takes the name of its ticket key. The option `--plan <file>` becomes `--run <name>`. The builder records the line "no new behaviour" through a `cstack` command. The verdicts go through `cstack report submit`, unless a strong reason speaks against it.

### Scope

1. Name a run after its ticket. Add `runName()` to `run-state.ts`. It removes a leading `#`, then refuses a name that breaks the rule `PLAN_NAME`, that ends with `.md`, or that is longer than 32 characters. So `'#245'` and `245` name the same run, and `ABC-12` stays as it is. The run folder becomes `<common git folder>/cstack/runs/<run name>/`, and the `current-run` file holds the run name.
2. Replace `--plan <file>` with `--run <name>` on `report submit`, `marker fix`, `publish` and `tracker comment`. Replace `planCommand()` with a function that adds `--run`, and update each usage line. Replace `locatePlan()` with a lookup of the run. It returns the repository root, the run name, the run folder and the state. Without `--run`, it reads the current run of the worktree, as today. #253 and #254 use this lookup.
3. Keep the current run of 15 phases working. `cstack next --done ticket` needs both `--run <name>` and `--plan <file>`, and it records the plan path in the run state. Every other command takes the plan path from the run state when it needs the plan, as `locatePlan()` already does without `--plan`. `cstack next` is the only command that keeps `--plan`. #262 removes it there, and #263 removes the plan path from the run state.
4. Move the run state to `cstack-run/2`. Add `run`, the run name, and `ticket`, the key as it was given. Make `plan` optional. #254 adds the records to the same version 2. No release lies between the two tickets, so the version does not move again.
5. Refuse a run of version 1. `readState()` refuses `cstack-run/1` with exit code 3. The message names the version in `writtenBy`, or 0.7.0 as the last version that reads that format. It tells the user to finish the run with that version. A `current-run` file that names a plan file, as 0.7.0 writes it, counts as a run of version 1. The hook then asks the user, as it does today for an unusable run file. cstack never changes or deletes the folder of an old run.
6. Update every mention of `--plan` in the guides, the prompts and the eval script. In `ticket.md`, write the start of the run as `cstack next --done ticket --run <key> --plan <plan file>`. That adds exactly two words, which is the whole margin of `skill-size.test.ts`. Check the word count of `SKILL.md` and `ticket.md` after the change, and add no other word to either file.
7. Write ADR-ART-B, "What the run state holds", in `docs/decisions/ADR-ART-B-what-the-run-state-holds.md`. It is the contract that #253, #254 and the tickets of A2 code against. It records the run name, the option `--run`, version 2 and the refusal of version 1.
8. In ADR-ART-B, also record the records that #254 builds. Each stop has its number, its time, its topic and its question. A stop that comes from a verdict of the CTO advisor also has the moment of that verdict. Once the maintainer answers, the stop holds the answer with its time and its text. Each verdict has its moment, its value, its time and its text. The line "no new behaviour" has its reason and its time. The fields `branch` and `targetBranch` hold the branch of the run and the branch that its pull request goes into.
9. In ADR-ART-B, record how the agents write these records. They use `cstack report submit` with the new kinds `go`, `stop`, `send-back`, `question`, `answer` and `no-new-behaviour`, and the options `--moment` and `--topic`. Nothing in the code speaks for a new command. The report command already reads a checked text from standard input, and the hook lets a single `cstack` command through. Use the words that #251 also uses. The moments are `before-code` and `after-build`. The verdicts are `go`, `stop` and `send-back`. The topics are `architecture`, `shared-structure`, `complexity`, `security`, `blocked` and `advisor-failed`. The word `advisor-failed` serves only the stop that the lead session opens after a failed CTO advisor, as ADR-ART-C says.
10. In ADR-ART-B, record that the pull request stays in `publish.json` and the review in `reports/`. The run state of US-3 is the whole run folder, and `state.json` is the file that holds the times and the new records.
11. Change line 3 of ADR-SIC-B to say that ADR-ART-B changed it in part. Add ADR-ART-B to the comment at line 1 of `run-state.ts`.

### Acceptance (TDD)

* `cstack/test/run-state.test.ts`: `runName('#245')` gives `245`, and a key that holds `/`, `..` or a space is refused. This case fails first. The run `245` has the folder `<common git folder>/cstack/runs/245` in every worktree. A new state file carries `cstack-run/2`, the run name and the ticket key. A state file of `cstack-run/1` is refused with exit code 3, and the message names 0.7.0. A `current-run` file that names `x.md` is refused as a run of version 1.
* `cstack/test/next.test.ts`: `--done ticket` with `--run` and `--plan` starts a run named after the key, with the plan path in its state. `--done ticket` without `--run` exits with 2.
* `cstack/test/hook.test.ts`: a `current-run` file that names a plan file gives the answer "ask".
* The tests that pass `--plan` to `report submit`, `marker fix`, `publish` and `tracker comment` pass `--run` instead, and they still pass.
* `cstack/test/manifest.test.ts` passes on the changed guides and prompts.
* `cstack/test/skill-size.test.ts` passes. Its margin is two words, so check the count of `SKILL.md` and `ticket.md` after the change.
* `docs/decisions/ADR-ART-B-what-the-run-state-holds.md` exists and records each point of Scope items 7 to 10.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: `--plan` on any command other than `cstack next` exits with 2.
* Negative: a run name that could leave the folder `runs/`, such as `../hooks`, is refused, and cstack writes no file.

**Size: M** · Blocked by: #230, #250 · Feeds: #253, #254, #275

---

### CTO review — Version 2 of the run state is a contract for the later tickets (2026-12-15)

1. The run state moves to `cstack-run/2`, and a run of version 1 is refused, never migrated. A migration would need the ticket key, and a run of version 1 does not hold it. US-12 AC1 already asks the release notes of 0.8.0 to say that a run started with 0.7.0 cannot finish with 0.8.0.
2. ADR-ART-B places the records of #254 in `state.json`, which cstack writes whole through a temporary file and a rename. The pull request stays in `publish.json` and the review in `reports/`. `cstack publish` already reads them there, and moving them would change it with no gain for any reader.
3. ADR-ART-B gives the words for a topic, a moment and a verdict as fixed lists, and #254 makes cstack refuse any other word. The measure of runs 9 and 10 counts the stops by topic, and a free word would make that count unreliable.

### Decisions already taken upstream

From epic #245, "Agents run the ticket", section "Open questions and decisions":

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

- [ADR-SIC-B, "Where the run state lives and how its formats are versioned"](../decisions/ADR-SIC-B-run-state.md). ADR-ART-B amends it, and this ticket writes ADR-ART-B.
- [ADR-PTP-B, "Plan format version 4"](../decisions/ADR-PTP-B-plan-format-version-4.md). ADR-ART-A replaces it in #253.
- [ADR-ART-C, "When a run stops for the maintainer"](../decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md), written in #251.
- [ADR-ART-D, "The shape of a run"](../decisions/ADR-ART-D-the-shape-of-a-run.md), written in #251.
- ADR-ART-A, "The page replaces the plan file", is still to write in #253.
- ADR-ART-B, "What the run state holds", is written by this ticket.
- ADR-ART-E, "Results of step 3", is still to write in #266.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. `runName('#245')` gives `245`, and a key that holds `/`, `..` or a space is refused.
2. A state file of `cstack-run/1` is refused with exit code 3, and the message names 0.7.0.
3. A `current-run` file that names `x.md` is refused as a run of version 1.
4. `--done ticket` without `--run` exits with 2.
5. Negative: `--plan` on any command other than `cstack next` exits with 2.
6. Negative: a run name that could leave the folder `runs/`, such as `../hooks`, is refused, and cstack writes no file.

## Dependencies

clear

## Code mapping

The line numbers of the ticket moved after the merges of A0. This map gives the places as they are on `main` at commit `2296d995`.

**The run state.** `cstack/src/run-state.ts` holds `RUN_FORMAT = "cstack-run/1"` (line 8) and `RunState` (lines 24 to 31). `planFileName()` (lines 108 to 116) checks a plan file name against `PLAN_NAME` (line 100). `runFolder(cwd, planFile, folders?)` (lines 136 to 138) builds `<common git folder>/cstack/runs/<plan file name without .md>`. `writeCurrentRun()` (line 153) writes the plan file name into `current-run`, and `readCurrentRun()` (lines 158 to 165) reads it back through `planFileName()`, so a bad name throws `RunStateError`. `readState()` (lines 168 to 190) refuses any other format with exit code 3, and its message names `writtenBy` when the file has one. `writeState()` (line 192) and `createRun(cwd, planFile, plan)` (lines 200 to 211) write the whole file through `writeFileAtomic()`. `createRun()` keeps a run that already exists.

**The phase times.** `cstack/src/run-progress.ts` takes a plan file as the key of the run in `phaseContext()` (line 29), `update()` (line 70), `markStarted()` and `markDone()` (lines 77 to 81). `phaseContext()` also passes the plan file to `newestReviewerReport()`, `lastAcceptedDoneReportAt()` and `traceExists(runFolder(...))`.

**The lookup.** `cstack/src/plan/locate.ts` holds `locatePlan(cwd, planFlag)` (line 43) and `PlanLocationError` (line 16, exit code 2 or 3). Without `--plan`, it reads the current run and takes `state.plan` (lines 54 to 62). Five commands call it: `next.ts` (line 134), `publish.ts` (line 211), `marker-fix.ts` (line 103), `report-submit.ts` (line 73) and `tracker-comment.ts` (line 79). `cstack/src/commands/errors.ts` (line 11) maps `PlanLocationError` and `RunStateError` to their exit codes. Its tests are `cstack/test/plan/locate.test.ts` and `cstack/test/plan/locate-from-16.test.ts`.

**What each caller needs.** `marker fix` and `tracker comment --after-publish` need only the run folder. `report submit` needs the run folder and, for the executor kinds, the plan file, because `checkReport()` reads the plan and `changedWithoutPlan()` leaves the plan file out. `publish` needs the run folder and the plan file. `next` needs both, and it is the only command that creates a run.

**The reports.** `cstack/src/report/reports.ts` keys every function on `Where { root, planFile }` (line 20). The plan file serves two purposes there: it names the run folder (lines 99 and 129) and it is the file that the change checks leave out (lines 48 and 222).

**The option.** `cstack/src/manifest.ts` defines `PLAN = "--plan"` (line 41) and `planCommand()` (lines 43 to 47). It wraps `next` (line 91), `report submit` (line 112), `marker fix` (line 120) and `publish` (line 133). `tracker comment` declares `--plan` itself (lines 180 to 182). The usage lines of `marker fix` and `publish` in the manifest do not show `[--plan <file>]`, but the commands print it in their own usage (`marker-fix.ts` line 14, `publish.ts` line 46). `next.ts` refuses `--done ticket` without `--plan` (lines 115 to 117). `tracker-comment.ts` refuses `--plan` without `--after-publish` (line 108). `cstack/src/phases.ts` (line 98) builds a message with `cstack report submit independent-review --plan <plan file>`. `next.ts` prints `cstack report submit published --plan <plan file>` (line 187).

**The hook.** `cstack/src/commands/hook-pre-tool-use.ts` reads the current run (line 47) and its folder (line 49). On a `RunStateError` it asks with "The run file of this worktree does not name a usable plan file." (line 52). It passes `planFile` in `RunContext` (`cstack/src/hook/rule.ts` line 17), but no rule reads that field. The guard of `hooks.json` only checks that `current-run` exists.

**Readers that the ticket does not name.**
- `cstack measure <plan file>` (`cstack/src/commands/measure.ts` line 45) calls `warnForRun(io, prefix, root, plan)` with the plan file. `warnForRun()` (`cstack/src/temporary-patch.ts` line 205) turns the plan file into a run folder through `runFolder()`. Once a run takes the name of its ticket, a plan file no longer names a run folder. `cstack/test/marker-warning.test.ts` has two cases for `cstack measure`.
- The eval case `cstack/skills/resolve-issue/evals/hook-in-trial/` starts its run with `cstack next --done ticket --plan docs/plans/hook.md` (`setup.sh` line 111). Its three graders read `.git/cstack/runs/hook/`. `cstack/test/eval-case.test.ts` checks that `current-run` holds `hook.md` (line 98) and uses the run folder `.git/cstack/runs/hook` (line 71). The plan of the case has `Ticket: #1`.

**The guides and the prompts.** About 37 lines name `--plan`. They are in `independent-review.md`, `update-branch.md`, `document.md`, `ready.md`, `briefing.md`, `publish.md`, `retro.md`, `ticket.md`, `build.md`, `review.md` and `after-build-questions.md` of `cstack/guides/resolve-issue/`, and in the prompts `executor.md` and `pr-reviewer.md`. The executor and the reviewer receive the plan file path, but not a run name (`plan.md` line 60, `independent-review.md` line 18). Many guide tests check these sentences word for word: `executor-bookkeeping.test.ts`, `executor-launch.test.ts`, `independent-review-entry.test.ts`, `publish-guards.test.ts` and `prompts.test.ts`. `cstack/test/manifest.test.ts` scans `cstack/skills` and `cstack/guides` for a mention whose option the command lacks, and its case at line 66 checks the usage of `report submit`.

**The size test.** `SKILL.md` and `ticket.md` hold 1,449 words together today. The limit is under 1,451.8 words.

**The tests that pass `--plan`.** They are in `next.test.ts` (33 lines), `tracker/comment-after-publish.test.ts` (11), `publish.test.ts` (6), `report.test.ts` (4), `next-settings.test.ts` (4), `marker-fix.test.ts` (3), `marker-warning.test.ts` (2), `hook.test.ts` (2) and `publish-gone-commits.test.ts` (1). Many other tests build run folders through `runFolder()`, `createRun()` or `writeCurrentRun()`.

**Risks.** `run-state.ts` changed in 15 of its last 30 commits, mostly together with `publish.test.ts`, `old-tests.ts` and `manifest.ts`. `next.ts` had a fix for a plan file name without a run folder (commit `7d7e6981`). The change of `runFolder()` reaches every caller at once, so the code, the tests, the guides and the prompts move in one commit.

**Governing decisions.** ADR-SIC-B (`docs/decisions/ADR-SIC-B-run-state.md`) sets the run folder after the plan file name (line 25) and the format `cstack-run/1` (line 30). Its line 3 already shows how a record that another one changes in part is marked. ADR-ART-C fixes the words for the moments, the verdicts and the topics. `cstack/src/run-state.ts` line 1 holds the `WHY:` comment that names ADR-SIC-B.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The run state carries the format `cstack-run/1` today. Source: `cstack/src/run-state.ts`, line 8: "export const RUN_FORMAT = "cstack-run/1";"
- A run name and a plan file name follow the same rule of safe characters. Source: `cstack/src/run-state.ts`, line 100: "const PLAN_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;"
- The run folder takes the name of the plan file without `.md`. Source: `cstack/src/run-state.ts`, line 137: "return join(folders.commonDir, "cstack", "runs", planFileName(planFile).slice(0, -3));"
- The `current-run` file is read through the check of a plan file name, so a bad name throws `RunStateError`. Source: `cstack/src/run-state.ts`, line 160: "return planFileName(readFileSync(currentRunPath(cwd, folders), "utf8").trim());"
- The refusal of another format names the cstack version that wrote the file. Source: `cstack/src/run-state.ts`, line 184: "wrote it and can read it."
- `createRun()` keeps a run that already exists, whatever plan file it was given. Source: `cstack/src/run-state.ts`, line 202: "if (existing) return existing;"
- Without `--plan`, the lookup takes the plan path from the state of the current run. Source: `cstack/src/plan/locate.ts`, line 62: "candidate = join(root, state.plan);"
- `cstack next` refuses `--done ticket` without `--plan` with exit code 2. Source: `cstack/src/commands/next.ts`, line 116: "return usageError(io, "--done ticket needs --plan <file>");"
- `cstack tracker comment` accepts the selector of the run only with `--after-publish`. Source: `cstack/src/commands/tracker-comment.ts`, line 108: "--plan works only with --after-publish."
- `cstack measure` warns for the markers of the run of the plan file that it measures. Source: `cstack/src/commands/measure.ts`, line 45: "warnForRun(io, "cstack measure: ", moments.root, plan);"
- `warnForRun()` turns a plan file into a run folder. Source: `cstack/src/temporary-patch.ts`, line 207: "warnForMarkers(io, prefix, root, runFolder(root, planFile));"
- The hook asks the user when the run file of the worktree names no usable plan file. Source: `cstack/src/commands/hook-pre-tool-use.ts`, line 52: "The run file of this worktree does not name a usable plan file."
- A ticket key has at most 32 characters. Source: `cstack/src/tracker/keys.ts`, line 4: "const MAX_KEY_LENGTH = 32;"
- The ticket guide starts the run with `--plan` only. Source: `cstack/guides/resolve-issue/ticket.md`, line 48: "When the plan file is ready, run `cstack next --done ticket --plan <plan file>`."
- The executor receives four inputs, and none of them is a run name. Source: `cstack/guides/resolve-issue/plan.md`, line 60: "Give it these four inputs and nothing from the conversation"
- The reviewer receives the plan file path, but no run name. Source: `cstack/guides/resolve-issue/independent-review.md`, line 18: "Give the reviewer only the repository path, the branch name, the plan file path and the conventions file path."
- The eval case of the hook starts its run with `--plan` only. Source: `cstack/skills/resolve-issue/evals/hook-in-trial/setup.sh`, line 111: "cstack next --done ticket --plan docs/plans/hook.md >/dev/null"
- The plan of the eval case names the ticket `#1`. Source: `cstack/skills/resolve-issue/evals/hook-in-trial/setup.sh`, line 17: "Ticket: #1"
- ADR-SIC-B names the run folder after the plan file. Source: `docs/decisions/ADR-SIC-B-run-state.md`, line 25: "in `<common git folder>/cstack/runs/<plan file name>/`"

## Decisions

- A run takes the name of its ticket key. The option `--plan <file>` becomes `--run <name>` on every command but `cstack next`. The maintainer took this decision on 2026-12-15, so do not ask about it again. (2026-12-16, from the brief of the run and the section "CTO review" of the ticket)
- The run state moves to `cstack-run/2`. A run of version 1 is refused, never migrated. The maintainer took this decision on 2026-12-15, so do not ask about it again. (2026-12-16, from the brief of the run and the section "CTO review" of the ticket)
- The agents write the new records with `cstack report submit` and the fixed lists of words of ADR-ART-C. The moments are `before-code` and `after-build`. The verdicts are `go`, `stop` and `send-back`. The topics are `architecture`, `shared-structure`, `complexity`, `security`, `blocked` and `advisor-failed`. The maintainer took this decision on 2026-12-15, so do not ask about it again. (2026-12-16, from the brief of the run and the first comment on the ticket)
- `cstack plan status` and `cstack plan section` are gone, together with the whole `plan` group of `cstack/src/cli.ts`. Do not keep them working. `locatePlan()` has five callers left. (2026-12-16, from the brief of the run and the second comment on the ticket)
- The agents read a section of the plan file with `grep -n '^##' <plan file>` and the Read tool. They check unit commits with `git log --format='%h %(trailers:key=Cstack-Unit,valueonly,separator=%x2C)' origin/<target branch>..HEAD`. These sentences sit in `cstack/guides/resolve-issue/build.md`, `cstack/guides/resolve-issue/review.md`, `cstack/skills/resolve-issue/agents/executor.md` and `cstack/skills/resolve-issue/agents/implementer.md`. They are this ticket's to change when the run state replaces the plan file. (2026-12-16, from the second comment on the ticket)
- Every ticket of milestone A0 has merged: #248, #249, #250, #242 and #243. #251 has merged too, with ADR-ART-C and ADR-ART-D in `docs/decisions/`. ADR-ART-B does not exist yet, and this ticket writes it. (2026-12-16, from the brief of the run)
- The line numbers of the ticket have moved, because the merges of A0 and #251 changed many of the same files. Find each place by its content, never by its line number. (2026-12-16, from the brief of the run)
- No other ticket runs at the same time as this one. #253 and #254 build on the lookup of the run and on ADR-ART-B. #275 splits `cstack/test/publish.test.ts` into several files after this ticket merges. So in `cstack/test/publish.test.ts`, change only what `--run` needs, such as the helper `run()` near the top, and move no case. (2026-12-16, from the brief of the run)
- This ticket adds cases that fail on the old code, starting with `runName('#245')` in `cstack/test/run-state.test.ts`. So `## Implementation units` has no `No new behaviour:` line, and `cstack publish` proves the ticket with these cases at the push. (2026-12-16, from the brief of the run)
- `cstack publish` runs the old version of each changed or deleted test file on the new code. The old tests that pass `--plan` will fail there, because the commands no longer take it. Such a failure is information for the pull request, and it never blocks the push. The pull request says what `cstack publish` really printed, never a forecast, and explains each kind of failure in one sentence. (2026-12-16, from the brief of the run)
- When `cstack publish` exits with an error, follow the publish guide, and send the problem to the coordinator before you do anything else. Never fix `cstack` in this branch to get past it, and never publish with the build of this branch. (2026-12-16, from the brief of the run)
- The user leads like a CTO, without micromanagement. A ticket that reaches its pull request with no question is the normal case. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. The run state is a shared structure, but the ticket already decides its shape. So ask only when something appears that the ticket did not foresee, such as a reader of the run state that it does not name. (2026-12-16, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-16, from the brief of the run)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. Never change `.cstack/settings.json` in this branch. (2026-12-16, from the brief of the run)
- Commit the decision record apart from the code. A commit that changes code, prompts or tests uses its layer label as scope, such as `feat(cli): ...`, and a fix after a review keeps that scope. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- A unit that changes an option also changes every mention of it in the guides, the prompts and the README, in the same commit. `cstack/test/manifest.test.ts` refuses a mention whose option the command does not have, so the suite fails between two commits that split them. (2026-12-16, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-16, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-16, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer writes its code and tests in the order it likes, runs the tests of its unit, and commits with plain git, with the trailer `Cstack-Unit: <n>`. (2026-12-16, from the brief of the run)
- This branch replaces `--plan <file>` with `--run <name>` and moves the run state to `cstack-run/2` in the source. The installed `cstack` 0.7.0 still takes `--plan`, still writes `cstack-run/1`, and still has `cstack audit`, `cstack plan status` and `cstack plan section`. Follow the installed guides as they are, with `--plan`, including the steps that run these commands. This branch does not change the tool that runs it, and the run folder keeps its 0.7.0 name. (2026-12-16, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-16, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-16, from the brief of the run)
- The retrospective lists each refusal or question of the hook, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` 0.7.0 did. The retrospective is written before the push, so each refusal of `cstack publish` goes in the `worker_done` message instead. (2026-12-16, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-16, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says, and never answer a question yourself. Questions after the build that can wait are not a stop. Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-16, from the brief of the run)
- When the run needs to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of the preamble of Orca. (2026-12-16, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-16, from the brief of the run)
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-16, from the brief of the run)
- Never merge the pull request, because the user merges it. Never push a tag that starts with `v`. (2026-12-16, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-16, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-16, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-16, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-16, from the brief of the run)
- This branch changes the source of the `cstack` that the user and the other runs use. Never run `npm install -g`, `npm link` or `cstack skills install`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-16, from the brief of the run)
- The repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, the plan file and the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-16, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, and `python3 -B scripts/private_names.py check <that file>` exits with 0. Never print the private list. (2026-12-16, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. (2026-12-16, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. After two reruns that get no machine, stop waiting and tell the coordinator with `orca orchestration ask`. (2026-12-16, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-16, from the brief of the run)
- Never use `git commit -a` for a fix. Run one action per shell call when an action changes files or commits. (2026-12-16, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-16, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-16, from the brief of the run)
- In the run of #248, `cstack tracker move` exited with 1 although it printed "Moved" and the label was set. If it happens again, check the label on GitHub and go on. Keep the full standard error output, and copy it into the retrospective with the tag `[cli]`. (2026-12-16, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. (2026-12-16, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-16, from the brief of the run)
- Never name the folder of the run records, `<git dir>/cstack`, in a shell command, not even to read it or to wait on it. The hook refuses such a command. Use the `cstack` commands that the guides give. (2026-12-16, from the brief of the run)
- Write test code that quotes a path inside the `.git` folder of a temporary test repository with the Edit or Write tool, never with a shell heredoc. The hook takes such a path for the run records and refuses the call. (2026-12-16, from the brief of the run)
- Never use `git stash` to see a test fail on the old code, because the hook refuses it and the stash is shared by every worktree. Run the new test before you change the code instead. (2026-12-16, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-16, from the brief of the run)
- Before a helper reports, it waits until each background task that it started has finished, such as a test run. The same holds for the executor before its report. The prompt of each helper that runs tests says this. (2026-12-16, from the brief of the run)
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts`. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-16, from the brief of the run)
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-16, from the brief of the run)
- This run is the only ticket that runs on this machine now. If a case still passes its five-second timeout of vitest during a full run, run its file alone before you look for a bug. The full `npm test` takes about 90 seconds, so give it a shell timeout above two minutes. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- In the run of #243, `cstack publish` listed test cases whose titles a loop builds as new cases that prove nothing. This is a known bug of `cstack`. If it happens, mention it in the pull request and go on. (2026-12-16, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts` on the new sentence, because the script does not cover them. (2026-12-16, from the conventions file `CLAUDE.md`)
- On `cstack next`, `--plan` works only with `--done ticket`. Any other call of `cstack next` with `--plan` exits with 2, and its message says that `--plan` works only with `--done ticket`. The run state holds the plan path, so no later call needs it. (2026-12-16, an assumption not asked, from scope point 3 of the ticket)
- `cstack next --done ticket` exits with 2 when `--run` or `--plan` is missing. (2026-12-16, an assumption not asked, from scope point 3 of the ticket)
- Every command that takes `--run` passes its value through `runName()`. So `--run '#252'` and `--run 252` name the same run on every command. (2026-12-16, an assumption not asked, from scope point 1 of the ticket)
- `runName()` throws `RunStateError`, with exit code 3, for a name that it refuses, as `planFileName()` does today. Besides the rule `PLAN_NAME`, the end `.md` and the limit of 32 characters, it also refuses a name that holds `..` anywhere, because the acceptance of the ticket refuses a key that holds `..`. Every command checks the name before it writes any file. (2026-12-16, an assumption not asked, from the acceptance of the ticket)
- The lookup of the run is `locateRun(cwd, runFlag)`. It returns the real path of the repository root, the run name, the run folder and the state. Without `--run`, it reads the current run of the worktree. It exits with 2 when there is no `--run` and no current run, and with 3 when the run has no state file. It replaces `locatePlan()`, whose file and tests go. (2026-12-16, an assumption not asked, from scope point 2 of the ticket)
- A command that needs the plan file takes its path from `state.plan` and checks it as `locatePlan()` does today: the file is inside the repository and can be read, or the command exits with 3. When `state.plan` is missing, the command exits with 3 and says that the run has no plan file. `marker fix` and `tracker comment --after-publish` need only the run folder, so they never read the plan. (2026-12-16, an assumption not asked, from scope point 3 of the ticket)
- `cstack next` with `--run` writes the run name into `current-run`, as `cstack next --plan` writes the plan file name today. So `cstack next --run <run name>` points the worktree at that run. (2026-12-16, an assumption not asked)
- A new state file holds `format`, `writtenBy`, `run`, `ticket`, `plan` and `phases`. `run` is the run name, and `ticket` is the value of `--run` as it was given, such as `#252`. (2026-12-16, an assumption not asked, from scope point 4 of the ticket)
- The refusal of a state file of version 1 says that it is a run of `cstack-run/1`. It names the version in `writtenBy`, or 0.7.0 when the file names none, and it tells the user to finish that run with that version. A state file of any other unknown format keeps the message of today. (2026-12-16, an assumption not asked, from scope point 5 of the ticket)
- A `current-run` file whose text ends with `.md` is a run of version 1. `readCurrentRun()` throws `RunStateError` for it, with a message that tells the user to finish that run with cstack 0.7.0. The hook asks with fixed sentences that hold only cstack's own words: "The run file of this worktree does not name a usable run. A run file that names a plan file comes from cstack 0.7.0 or earlier. Finish that run with cstack 0.7.0, or delete the file cstack/current-run in the git folder of this worktree." `cstack/test/hook.test.ts` checks these words. (2026-12-16, the user, through the coordinator)
- The field `planFile` of the hook's `RunContext` becomes `run`, the run name. No rule reads it today. (2026-12-16, an assumption not asked)
- The run line of `cstack next` keeps the plan file path, as in `Run: docs/plans/x.md. Phase 2 of 15: ...`. The entry skill tells the agent to compare that line with its ticket, and its words cannot grow. (2026-12-16, an assumption not asked)
- In the guides and the prompts, `--plan <plan file>` becomes `--run <run name>` on every command, except in `ticket.md`. `ticket.md` starts the run with `cstack next --done ticket --run '<key>' --plan <plan file>`, with the key in single quotes, because an unquoted `#252` starts a shell comment. This adds exactly two words, and nothing else changes in `ticket.md` or `SKILL.md`. (2026-12-16, the user, through the coordinator, and scope point 6 of the ticket)
- `runName()` refuses a link, because of its `/`. Its message names the accepted forms `'#12'`, `12` and `ABC-12`. (2026-12-16, the user, through the coordinator)
- `cstack measure` no longer warns about the leftover markers of a run. Remove its call to `warnForRun()`, and remove `warnForRun()` too when no other caller is left. Remove the two `cstack measure` cases of `cstack/test/marker-warning.test.ts`. A ticket of A2 (US-11) moves `cstack measure` to the run state. (2026-12-16, the user, through the coordinator)
- `cstack next --done ticket --run <key> --plan <plan file>` refuses with exit code 1, and writes no file, when a run of that name exists and its state names another plan file. The message names the plan file that the run holds and the path of the run folder. It tells the user to resume that run with `cstack next --run <run name>`, or to delete the run folder by hand to start again. It suggests no other run name. When the state names the same plan file, the command keeps the run, as `createRun()` does today. (2026-12-16, the user, through the coordinator)
- The lead session gives the run name to the executor and to the independent reviewer, next to the plan file path. In `plan.md`, the hand-off sentence becomes: "Give it these five inputs and nothing from the conversation: the repository path, the run name, the plan file path, the conventions file path, and the path of `writing.md` in the skill folder. The run name is the ticket key without its leading `#`, such as `252` for the ticket `#252`." Every "same four inputs" of `plan.md` becomes "same five inputs". The four inputs of an implementer in `build.md` do not change. (2026-12-16, an assumption not asked)
- The prompt `executor.md` lists a new input after the repository path: "- The run name. Every `cstack next`, `cstack report submit` and `cstack publish` command of the run takes it with `--run <run name>`." The prompt `pr-reviewer.md` lists a new input after the plan file path: "- The run name. `cstack report submit` takes it with `--run <run name>`." In `independent-review.md`, the reviewer receives "the repository path, the branch name, the run name, the plan file path and the conventions file path". (2026-12-16, an assumption not asked)
- The sentences that read a section of the plan file with `grep -n '^##' <plan file>`, and the check of the unit commits with `git log`, keep the words `<plan file>`. The plan file still exists after this ticket, and the run state replaces it only in A2. (2026-12-16, an assumption not asked, from the second comment on the ticket)
- The messages of the code that name `--plan <plan file>` name `--run <run name>` instead. `reviewerRunPassed()` in `cstack/src/phases.ts` names `cstack report submit independent-review --run <the run name>`, or `<run name>` when the context has none. At the end of a run, `cstack next` prints "The run is finished. Submit your published report with cstack report submit published --run <run name>.". When the executor comes next, it prints "The next phase, <phase>, runs in the executor. Launch the executor with the run name and the plan file path.". (2026-12-16, an assumption not asked)
- The messages of the new refusals are these, word for word, with the values in angle brackets filled in. Tests check them. (2026-12-16, an assumption not asked)
- A refused run name, from `runName()`, with exit code 3: `"<value>" is not a usable run name. Give the ticket key, such as '#12', 12 or ABC-12. A run name has at most 32 characters and uses only letters, digits, dots, dashes and underscores, without "..".` (2026-12-16, an assumption not asked)
- A state file of version 1, from `readState()`, with exit code 3: `The run state file <path> has the format cstack-run/1, which cstack <version> wrote. This cstack reads only cstack-run/2, and it never changes a run of the format cstack-run/1. Finish that run with cstack <version>.` The version is the value of `writtenBy`, or 0.7.0 when the file has none. (2026-12-16, an assumption not asked)
- A `current-run` file that names a plan file, from `readCurrentRun()`, with exit code 3: `The run file <path> names the plan file "<name>", so its run comes from cstack 0.7.0 or earlier. This cstack cannot read that run. Finish it with cstack 0.7.0, or run cstack next --new to leave it.` (2026-12-16, an assumption not asked)
- A second start of a run with another plan file, from `cstack next`, with exit code 1: `cstack: the run <name> already exists, and its state names the plan file <plan in the state>, not <plan given>. Nothing was written. Resume that run with cstack next --run <name>, or delete its folder <run folder> yourself to start again.` (2026-12-16, the user, through the coordinator)
- The lookup of the run, with exit code 2 when there is no `--run` and no current run: `There is no current run in this worktree. Give the run with --run <name>.` With exit code 3 when `--run` names a run that has no state file: `The run "<name>" does not exist. Start it with cstack next --done ticket --run '<key>' --plan <plan file>.` With exit code 3 when the current run has no state file: `The current run "<name>" has no state file. Give the run with --run <name>.` With exit code 3 when a command needs the plan and the state has none: `The run "<name>" has no plan file in its state.` (2026-12-16, an assumption not asked)
- The usage errors of `cstack next`, with exit code 2: `--plan works only with --done ticket` and `--done ticket needs --run <key> and --plan <file>`. The usage error of `cstack tracker comment`, with exit code 2: `--run works only with --after-publish.` (2026-12-16, an assumption not asked)
- The usage lines become, in `cstack/src/manifest.ts` and in the usage that each command prints: `cstack next [--done <phase>] [--phase <phase>] [--run <name>] [--plan <file>] [--new]`, `cstack report submit <kind> [--run <name>]`, `cstack marker fix [--run <name>]`, `cstack publish [--timeout <minutes>] [--poll <seconds>] [--grace <seconds>] [--checks-only] [--run <name>]` and `cstack tracker comment <key> --body-file <path> [--tracker <name>] [--after-publish] [--run <name>]`. `runCommand()` replaces `planCommand()` and adds `--run` to the flags of `next`, `report submit`, `marker fix` and `publish`. `next` also declares `--plan` among its own flags. (2026-12-16, an assumption not asked, from scope point 2 of the ticket)
- `cstack/src/plan/locate.ts`, `cstack/test/plan/locate.test.ts` and `cstack/test/plan/locate-from-16.test.ts` go. The lookup lives in `cstack/src/run-locate.ts`, with its error class `RunLocationError` for the exit codes 2 and 3, and its tests in `cstack/test/run-locate.test.ts`. They keep the cases of the old tests that still apply: the real root through a symbolic link, a subfolder, a plan path outside the repository, a missing plan file, and a state file that cannot be read. `planFileName()` goes when no caller is left. (2026-12-16, an assumption not asked)
- `Where` of `cstack/src/report/reports.ts` holds the run name next to the root and the plan file. The run name names the run folder, and the plan file stays the file that the change checks leave out. (2026-12-16, an assumption not asked)
- The specification page `docs/projects/agents-run-the-ticket.md` links ADR-ART-B in its list of ADR candidates, as it links ADR-ART-C and ADR-ART-D, in the `docs` commit of the decision record. (2026-12-16, an assumption not asked)
- The eval case of the hook starts its run with `cstack next --done ticket --run '#1' --plan docs/plans/hook.md`, because its plan names the ticket `#1`. Its run folder becomes `.git/cstack/runs/1`. Its three graders and `cstack/test/eval-case.test.ts` follow that folder, and the test checks that `current-run` holds `1`. (2026-12-16, an assumption not asked)
- `ADR-ART-B` is written in `docs/decisions/ADR-ART-B-what-the-run-state-holds.md` in its own `docs` commit, apart from the code. The same commit changes line 3 of ADR-SIC-B. The comment at line 1 of `cstack/src/run-state.ts` names ADR-ART-B in the code commit. (2026-12-16, from scope points 7 and 11 of the ticket and the conventions file `CLAUDE.md`)
- `cstack publish` of cstack 0.7.0 could not open the pull request of this ticket. GitHub refuses a body of more than 65,536 characters, and the section of the checks that cstack adds to the body is longer than that. So the pull request is opened by hand with `gh pr create`. It uses the title and the body of `## Pull request`, followed by a much shorter summary of the checks in place of that section. (2026-12-16, the user, through the coordinator)
- After the pull request is open, `cstack publish` runs again, as the publish guide says. It finds the open pull request, waits for the checks and posts the waiting comments. It cannot add its section of the checks, which stays out of date. (2026-12-16, an assumption not asked)

## Architecture

The approach is locked by the ticket, its section "CTO review" and the answers of the question round. `runName()` turns a ticket key into a safe folder name. `runFolder()`, `current-run`, `readState()`, `writeState()` and the phase times take a run name instead of a plan file. `locateRun()` replaces `locatePlan()`, and a command that needs the plan takes its path from the run state. `cstack next --done ticket` is the only place that creates a run and the only call that takes `--plan`. The code switch reaches every caller at once, so it is one unit. The guides, the prompts and the eval case move in that same unit, because the manifest test refuses a mention of an option that a command no longer has.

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

### Unit 1: Turn a ticket key into a run name

- Minimum code: Add `runName(value: string): string` to `cstack/src/run-state.ts` and export it. It removes one leading `#`. Then it throws `RunStateError` (exit code 3) when the rest breaks the rule `PLAN_NAME`, holds `..` anywhere, ends with `.md`, or is longer than 32 characters. The message is the one that `## Decisions` gives for a refused run name. Change nothing else in this unit. The new cases of `cstack/test/run-state.test.ts` check that `runName('#245')` and `runName('245')` give `245`, and that `runName('ABC-12')` gives `ABC-12`. They check that `#1/2`, `../hooks`, `..`, `a..b`, `a b`, `x.md`, `#`, `##5`, an empty string, a link such as `https://github.com/owner/repo/issues/12`, and a name of 33 characters are each refused with exit code 3. They check that the message names `'#12', 12 or ABC-12`. Write these cases first and see them fail, because `runName` does not exist yet.
- Refactor: none
- Commit message: feat(cli): turn a ticket key into a run name with runName()
- Depends on: none

### Unit 2: Name each run after its ticket and take --run instead of --plan

- Minimum code: Switch the run state, its lookup and every command to the run name, in one commit, as `## Decisions` says. The tests check every case of the section "Acceptance (TDD)" of the ticket, and the two answers of the user about `cstack measure` and a second start of a run. The notes below list the places.
- Refactor: Remove `planFileName()`, `cstack/src/plan/locate.ts` and `warnForRun()` when no caller is left.
- Commit message: feat(cli): name each run after its ticket and take --run instead of --plan
- Depends on: 1

**The run state, in `cstack/src/run-state.ts`.** `RUN_FORMAT` becomes `cstack-run/2`. `RunState` holds `format`, `writtenBy`, `run`, `ticket`, an optional `plan` and `phases`. `runFolder(cwd, run, folders?)` builds `<common git folder>/cstack/runs/<runName(run)>`. `writeCurrentRun()` writes the run name, and `readCurrentRun()` returns it. A `current-run` text that ends with `.md` is refused with the message of `## Decisions` for a run file that names a plan file. Any other text goes through `runName()`. `readState(cwd, run)` refuses `cstack-run/1` with the message of `## Decisions`, and any other unknown format with the message of today. `createRun()` takes the run name, the ticket key as it was given, the plan path from the repository root and the read plan. Change the comment at line 1 so that it names ADR-SIC-B and `docs/decisions/ADR-ART-B-what-the-run-state-holds.md`.

**The phase times, in `cstack/src/run-progress.ts`.** `update()`, `markStarted()` and `markDone()` take the run name. `phaseContext()` takes the run name and the plan file path, and it passes the run name to `PhaseContext` for the message of `reviewerRunPassed()` in `cstack/src/phases.ts`.

**The lookup.** Write `locateRun(cwd, runFlag)` and a function that gives the plan of a located run, in `cstack/src/run-locate.ts`, as `## Decisions` says. Map `RunLocationError` to its exit code in `cstack/src/commands/errors.ts`. Write `cstack/test/run-locate.test.ts`. Delete `cstack/src/plan/locate.ts`, `cstack/test/plan/locate.test.ts` and `cstack/test/plan/locate-from-16.test.ts`.

**The commands.** `cstack next` (`cstack/src/commands/next.ts`) checks its options before it reads git. It refuses `--done ticket` without both `--run` and `--plan`, and `--plan` without `--done ticket`, with the usage errors of `## Decisions`. With `--done ticket`, it checks the run name and the plan path before it writes any file. It refuses a second start with another plan file, with exit code 1 and the message of `## Decisions`. It keeps a run whose state names the same plan file. It writes `current-run` whenever `--run` is given. `cstack report submit`, `cstack marker fix`, `cstack publish` and `cstack tracker comment` take `--run` instead of `--plan` and call `locateRun()`. `marker fix` and `tracker comment --after-publish` use only the run folder. `cstack measure` no longer calls `warnForRun()`. `cstack/src/report/reports.ts` keys `Where` on the run name and keeps the plan file for the change checks. `cstack/src/manifest.ts` gets `runCommand()` and the usage lines of `## Decisions`, and each command prints the same usage line. The hook (`cstack/src/commands/hook-pre-tool-use.ts`) only follows the new return value of `readCurrentRun()` in this unit. Unit 3 changes its message and its `RunContext`.

**The guides, the prompts and the eval case.** Replace every `--plan <plan file>` with `--run <run name>` in `cstack/guides/resolve-issue/` and in the prompts `executor.md` and `pr-reviewer.md`. `ticket.md` gets the start line of `## Decisions`, and nothing else in `ticket.md` or `SKILL.md` changes. Add the inputs of `## Decisions` to `plan.md`, `independent-review.md`, `executor.md` and `pr-reviewer.md`. In `cstack/skills/resolve-issue/evals/hook-in-trial/setup.sh`, start the run with `cstack next --done ticket --run '#1' --plan docs/plans/hook.md`. Point the three graders of that case at `.git/cstack/runs/1/`. Leave the sentences that read the plan file with `grep -n '^##' <plan file>` as they are.

**The tests.** The new and changed cases check these points. `cstack/test/run-state.test.ts` checks that the run `245` has the folder `<common git folder>/cstack/runs/245` in the main worktree and in a linked worktree. It checks that a new state file carries `cstack-run/2`, the run name and the ticket key. It checks that a state file of `cstack-run/1` is refused with exit code 3 and that the message names 0.7.0 when it has no `writtenBy`. It checks that a `current-run` file that names `x.md` is refused as a run of version 1. `cstack/test/next.test.ts` checks that `--done ticket --run '#245' --plan <file>` starts the run `245` with the plan path and the ticket key `#245` in its state, and with `245` in `current-run`. It checks that `--done ticket` without `--run` exits with 2, and that `--plan` without `--done ticket` exits with 2. It checks that `--done ticket --run ../hooks --plan <file>` exits with 3 and writes no file, neither `current-run` nor a run folder. It checks that a second start with another plan file exits with 1, prints the message of `## Decisions`, and changes no file. It checks that a second start with the same plan file keeps the run. For each of `report submit`, `marker fix`, `publish` and `tracker comment`, a case checks that `--plan` exits with 2. Every test that passed `--plan` to these four commands passes `--run` instead, and still passes. In `cstack/test/publish.test.ts`, change only what `--run` needs, such as the helper `run()` near the top, and move no case. Remove the two `cstack measure` cases of `cstack/test/marker-warning.test.ts`. Update `cstack/test/eval-case.test.ts`, the guide tests and `cstack/test/prompts.test.ts` to the new words. Run `cstack/test/manifest.test.ts`, `cstack/test/skill-size.test.ts` and `cstack/test/e2e/no-orca.test.ts` before the commit. Then run the whole suite with a shell timeout above two minutes.

**Test-first.** Write the new cases of `next.test.ts` and `run-state.test.ts` first, and see them fail on the code of unit 1, before you change the code. Never use `git stash` for that.

### Unit 3: Ask with a way out when the run file comes from cstack 0.7.0

- Minimum code: In `cstack/src/commands/hook-pre-tool-use.ts`, the hook asks with the fixed sentences of `## Decisions` when `readCurrentRun()` throws `RunStateError`. The field `planFile` of `RunContext` in `cstack/src/hook/rule.ts` becomes `run`, and every test that builds a `RunContext` follows. The case of `cstack/test/hook.test.ts` that checks the answer for an unusable run file checks the new words. A new case checks that a `current-run` file that names a plan file, such as `x.md`, gives the answer "ask" with these words. Write the new case first and see it fail on the old message.
- Refactor: none
- Commit message: feat(cli): tell the user how to leave a run of cstack 0.7.0 when the hook asks
- Depends on: 2

### Unit 4: Write ADR-ART-B, what the run state holds

- Minimum code: Write `docs/decisions/ADR-ART-B-what-the-run-state-holds.md` in the shape of the records of `docs/decisions/`, with the status line, the ticket, the epic and the specification as ADR-ART-C has them. It records every point of scope items 7 to 10 of the ticket. It also records the two answers of the user: a second start of a run with another plan file is refused, and `cstack measure` warns about no marker until A2 moves it to the run state. Change line 3 of `docs/decisions/ADR-SIC-B-run-state.md` so that it also says that ADR-ART-B changed it in part on 2026-12-16, in the same way as it names ADR-RQG-B. Link ADR-ART-B in the list of ADR candidates of `docs/projects/agents-run-the-ticket.md`, as ADR-ART-C and ADR-ART-D are linked. Follow `writing.md`. A test of the repository checks no word of these files, so run `npm test` once before the commit to see that `fixtures-public.test.ts` and the scan of command mentions still pass.
- Refactor: none
- Commit message: docs: write ADR-ART-B, what the run state holds
- Depends on: 2

ADR-ART-B is the contract that #253, #254 and the tickets of A2 code against. It says these points, each in plain sentences. A run takes the name of its ticket key, cleaned by `runName()`, and lives in `<common git folder>/cstack/runs/<run name>/`. The file `current-run` of each worktree holds the run name. Every command but `cstack next` takes `--run <name>`, and without it the command uses the current run of the worktree. `cstack next --done ticket` takes both `--run` and `--plan`, until #262 removes `--plan` and #263 removes the plan path from the state. `state.json` carries `cstack-run/2`, with `writtenBy`, `run`, `ticket`, an optional `plan` and `phases`. cstack refuses a run of `cstack-run/1` and a `current-run` file that names a plan file, with exit code 3, and never changes or deletes the folder of an old run. #254 adds its records to the same version 2, because no release lies between the two tickets. Each stop has its number, its time, its topic and its question, and a stop that comes from a verdict of the CTO advisor also has the moment of that verdict. Once the maintainer answers, the stop holds the answer with its time and its text. Each verdict has its moment, its value, its time and its text. The line "no new behaviour" has its reason and its time. The fields `branch` and `targetBranch` hold the branch of the run and the branch that its pull request goes into. The agents write these records with `cstack report submit` and the new kinds `go`, `stop`, `send-back`, `question`, `answer` and `no-new-behaviour`, with the options `--moment` and `--topic`, because the report command already reads a checked text from standard input and the hook lets a single `cstack` command through. The moments are `before-code` and `after-build`. The verdicts are `go`, `stop` and `send-back`. The topics are `architecture`, `shared-structure`, `complexity`, `security`, `blocked` and `advisor-failed`, and `advisor-failed` serves only the stop that the lead session opens after a failed CTO advisor, as ADR-ART-C says. cstack refuses any other word, so that the measure of runs 9 and 10 can count the stops by topic. The pull request stays in `publish.json` and the review in `reports/`, because `cstack publish` already reads them there. The run state of US-3 is the whole run folder, and `state.json` is the file that holds the times and the new records. cstack writes `state.json` whole, through a temporary file and a rename, and only cstack writes it.

## Documentation duties

- ADR-ART-B, the new decision record: applies, written to `docs/decisions/ADR-ART-B-what-the-run-state-holds.md`.
- ADR-SIC-B, which ADR-ART-B changes in part: applies, written to `docs/decisions/ADR-SIC-B-run-state.md`.
- The specification page: applies, written to `docs/projects/agents-run-the-ticket.md`, where the list of ADR candidates links ADR-ART-B.
- The comment on the ticket and on the tickets that build on it, #253, #254 and #275: applies, written to GitHub issues #252, #253, #254 and #275.
- The README: does not apply, because it names neither `--plan` nor the name of a run folder.
- Release notes: does not apply, because no version is released before A3, and US-12 writes the notes of 0.8.0.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: How cstack measure finds its run

`cstack measure <plan file>` warns about the leftover markers of the run of that plan file. Today it turns the plan file name into the run folder. Once a run takes the name of its ticket, a plan file no longer names a run folder. Should `cstack measure` drop this warning until the ticket of US-11 moves it to the run state, or should it look through the run folders for the run whose state names the plan file?
- For: the user
- Answer: drop the warning until A2 moves `cstack measure` to the run state. The user picked "Le retirer jusqu'à A2 (recommandé)", through the coordinator, on 2026-12-16.

### Question 2: A second run of the same ticket

`cstack next --done ticket --run <key> --plan <plan file>` can meet a run of that name that already exists, with another plan file in its state. This happens when someone starts a ticket again with a new plan file. cstack never deletes a run folder, and the hook refuses a change of the run records by hand. Should cstack refuse that start, write nothing, and tell the user to resume the old run or to delete its folder by hand to start again?
- For: the user
- Answer: refuse with exit code 1, write nothing, and tell the user to resume the old run or to delete its folder by hand. The user picked "Refuser, code 1 (recommandé)", through the coordinator, on 2026-12-16.

### Question 3: Quotes around the key in ticket.md

Scope point 6 of the ticket fixes the start of the run in `ticket.md` as `cstack next --done ticket --run <key> --plan <plan file>`. An unquoted `#252` starts a shell comment, so the shell drops it and everything after it. May `ticket.md` write `--run '<key>'` in single quotes instead, which still adds exactly two words?
- For: the user
- Answer: yes, write `--run '<key>'` in single quotes. The user picked "Oui, avec guillemets (recommandé)", through the coordinator, on 2026-12-16.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- `ticket.md` starts the run with `cstack next --done ticket --run '<key>' --plan <plan file>`, with the key in single quotes, instead of `--run <key>` as scope point 6 writes it. Blocking question: 3

## Review log

**Impact notes.** A search of the whole repository found no remaining use of `locatePlan`, `planFileName`, `planCommand` or `cstack/src/plan/locate`. The only `--plan` mentions left in the guides and skills are the start line of `ticket.md` and the eval script `setup.sh`, as planned. `warnForRun()` stays, because `next` and `report submit` still call it with the run name. `cstack next --done ticket` on an already approved plan now says "ticket is already done", which the unit 2 implementer reported and updated its test for.

**Correctness reviewer.** No finding at confidence 80 or above. All six negative criteria have enforcing code and a test that fails without it. Two notes below the threshold need no action: the conflict message could say "undefined" for a state without `plan`, which no code writes today, and a state of `cstack-run/1` is rarely reached because the `current-run` refusal comes first.

**Security reviewer.** No finding at confidence 80 or above. All six criteria are covered. One note at confidence 50: `--plan` on `cstack next` now accepts any readable file inside the repository, not only a `.md` file. The file must still parse as a plan, so it is declined as not exploitable.

**Conventions reviewer.** One finding at confidence 80: `next.ts` kept its own copy of `repositoryRoot()`. Fixed in the commit "fix(cli): reuse the shared repositoryRoot() in cstack next". A second note says that ADR-ART-C line 16 still says ADR-ART-B has no link. It was there before this branch and is declined as outside the ticket.

**Simplicity reviewer.** Three small cuts. The duplicate `repositoryRoot()` is fixed as above. Reading the state three times in `next.ts` and merging the two error branches in `readState()` are declined: they save two to four lines and would touch the messages that the plan fixes word for word.

Independent review: the reviewer found no bug and no security problem, and made two documentation fixes.
- 227129d3 changes the README, which still said that `cstack measure` warns about leftover markers.
- 09392d2c adds one sentence to ADR-ART-B saying that a run name with two dots is refused.

Judgment calls for the pull request body:
- A bad `--run` value such as `../hooks` exits with 3 and not 2, because `runName()` throws `RunStateError`. The plan chose this on purpose.
- On macOS the file system ignores case, so the run names `ABC-12` and `abc-12` point to the same folder. The refusal of a second start with another plan file still catches a real clash.
- The two ways out of a run of cstack 0.7.0 differ. The message of `readCurrentRun()` suggests `cstack next --new`, and the hook suggests deleting `current-run`. Both work.
- The README does not yet explain that a run takes the name of its ticket, or the option `--run`. The release notes of 0.8.0 can cover it.

## Briefing

### What you should know about what was built

Each run now takes the name of its ticket, so ticket 252 lives in the folder `runs/252`. Every command except `cstack next` takes `--run` instead of `--plan`. The run state moved to version 2, a run of version 1 is refused, and ADR-ART-B is written. It does what the ticket asked: each of the six negative criteria has a test, and I ran the whole suite again myself. The type check passes and 1,954 tests pass.

**What you need to do.**

- Until A3 releases 0.8.0, do not install the build of `main` while a run started with 0.7.0 is open in any worktree. The new hook would ask you on every tool call in that worktree, and that run cannot finish with the new version.

**What to watch.**

- When `cstack publish` replays the old test files on the new code, those that pass `--plan` will fail. This is expected, and it does not block the push. Look closer only at a failure that has nothing to do with `--plan` or the old lookup of the plan file.
- All the worktrees of one clone now share the run of a ticket. If you ever run two attempts of the same ticket at the same time, use two clones, not two worktrees of one clone. Otherwise they share one state and one pull request link.

**What changed since the plan.**

- `warnForRun()` stays, because `cstack next` and `cstack report submit` still call it with the run name. Only `cstack measure` lost the warning, as you decided.
- The independent review fixed the README, which still said that `cstack measure` warns, and added one sentence about `..` to ADR-ART-B.
- `cstack next --plan` now accepts any readable file of the repository, not only a `.md` file. The file must still read as a plan.

#### Details

Result of the build. The branch has four unit commits, one fix after the review and the documentation commits. I ran `npm run typecheck` and `npm test` in `cstack/` on commit `722d305a`: the type check passes, and vitest reports 108 files and 1,954 tests passed, in 274 seconds. `runName()` is in `cstack/src/run-state.ts` (around line 108), `locateRun()` and `planOfRun()` are in `cstack/src/run-locate.ts`, and `cstack/src/plan/locate.ts` is gone with its two test files.

Installing the build of `main` before A3 (a person's action). The hook reads `current-run` before anything else, and a text that ends with `.md` makes `readCurrentRun()` throw `RunStateError` (`cstack/src/run-state.ts`, in `readCurrentRun()`). The hook then answers "ask" for every tool call (`cstack/src/commands/hook-pre-tool-use.ts` line 54). The guard of `hooks.json` only checks that `current-run` exists. So a worktree with an open or abandoned 0.7.0 run gets a question on each call once a build of this branch is installed. The same trap happened at the move to 0.5.0, when 0.4.1 runs left `current-run` behind. The message now gives two ways out: finish the run with 0.7.0, or delete `cstack/current-run` in the git folder of the worktree. `cstack next --new` also clears it, because it runs before `readCurrentRun()` (`cstack/src/commands/next.ts` line 118). Decision 9 of the epic says no version is released before A3, and the runs of this epic use the installed 0.7.0, so this only bites if someone installs a build of `main` early. By default nothing happens. US-12 AC1 already asks the release notes of 0.8.0 to say that a 0.7.0 run cannot finish with 0.8.0. I suggest those notes also name `cstack next --new` as the way to leave such a run.

The old tests replayed by `cstack publish`. `## Decisions` already says that such failures are information and never block the push, and that the pull request reports what `cstack publish` really printed. The failures I expect come from the old versions of `next.test.ts`, `publish.test.ts`, `report.test.ts`, `marker-fix.test.ts`, `marker-warning.test.ts`, `hook.test.ts`, `tracker/comment-after-publish.test.ts` and the deleted `plan/locate*.test.ts`. They pass `--plan` or import `plan/locate.ts`. A failure outside this list deserves a look before the merge.

One run per ticket for each clone. The run folder sits under the common git folder, so every worktree of a clone sees it (ADR-SIC-B line 41). Before this ticket, the folder took the name of the dated plan file. Now it takes the ticket key. A second start of the same ticket with another plan path is refused with exit code 1 (`cstack/src/commands/next.ts` line 138). A second start with the same plan path keeps the run on purpose, so a resume works (line 142). Two parallel attempts of one ticket in two worktrees of one clone would then share `state.json`, `publish.json` and `reports/`, including the link of the other attempt's pull request. One ticket runs in one worktree in this repository's waves, so this is only a risk for experiments, such as comparison runs. I could not check how those are laid out, because I may not read them. By default nothing changes.

Case of run names on macOS. The file system of macOS ignores case, so `ABC-12` and `abc-12` share one folder. The review log already lists it for the pull request. GitHub keys are numbers, and Jira and Linear keys are uppercase, so I raise nothing more.

What changed since the plan. `warnForRun()` stays (`cstack/src/temporary-patch.ts` line 205), called by `cstack/src/commands/next.ts` line 153 and `cstack/src/commands/report-submit.ts` line 74 with the run name. The plan said to remove it only when no caller was left, so this follows the plan. The reviewer commit 227129d3 changed the README, and 09392d2c added the sentence on `..` to ADR-ART-B. The check of the plan path in `planOfFlag()` (`cstack/src/run-locate.ts`, `checkedPlan()`) keeps the file inside the repository and readable, but no longer asks for `.md`, which `planFileName()` used to enforce. `readPlan()` must still parse it, and the security reviewer declined it at confidence 50. The implementer of unit 2 also reported that `cstack next --done ticket` on an already approved plan prints "ticket is already done", and updated its test.

How the earlier questions were resolved. The question on `cstack measure` was answered "drop the warning until A2": `cstack/src/commands/measure.ts` no longer calls `warnForRun()`, the two cases of `cstack/test/marker-warning.test.ts` are gone, and ADR-ART-B has a section "The measure command". The question on a second start was answered "refuse with exit code 1": `next.ts` line 138 prints the agreed message and writes nothing, and `next.test.ts` checks it. The question on quotes was answered "yes": `cstack/guides/resolve-issue/ticket.md` line 48 reads `cstack next --done ticket --run '<key>' --plan <plan file>`, and `skill-size.test.ts` passes. The point on the hook message was accepted: the fixed sentence is at `hook-pre-tool-use.ts` line 54, and `hook.test.ts` checks it.

A stale sentence outside the ticket. `docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md` line 16 says that ADR-ART-A and ADR-ART-B "have no link here". ADR-ART-B now exists. The conventions reviewer declined the fix as outside this ticket. The ticket that writes ADR-ART-A (#253) can link both records in that sentence at once. This is not a question for a person, and it changes nothing in this ticket.

No new question came up after the build, either blocking or non-blocking. I checked security, the data model, scale, failure and rollback, edge cases, operations and cost, reversibility and hidden coupling. I found nothing beyond the points above for scale, cost, or the data model, whose shape ADR-ART-B and the CTO review of the ticket already lock.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): name each run after its ticket and take --run instead of --plan

````markdown
## What this changes

A run now takes the name of its ticket key. The key `#252` and the key `252` name the same run, and its folder is `<common git folder>/cstack/runs/252/`. Every command that needs a run, except `cstack next`, takes `--run <name>` instead of `--plan <file>`. Without `--run`, it uses the current run of the worktree.

The run state moves to `cstack-run/2`. It holds the run name and the ticket key. cstack refuses a run of version 1, and a `current-run` file that names a plan file, with exit code 3. The message and the hook both tell the user to finish that run with cstack 0.7.0.

## Key decisions

- `runName()` cleans the key and refuses a name that is unsafe, too long or ends with `.md`. A name such as `../hooks` is refused before any file is written.
- `cstack next --done ticket` takes both `--run` and `--plan`. It refuses a second start of a run whose state names another plan file, with exit code 1 and no file written. #262 and #263 remove `--plan` and the plan path later.
- `cstack measure` no longer warns about leftover markers until a ticket of A2 moves it to the run state.
- `ticket.md` writes `--run '<key>'` in single quotes, because an unquoted `#252` starts a shell comment. This adds exactly two words.
- ADR-ART-B, "What the run state holds", is the contract for #253, #254 and the tickets of A2. ADR-SIC-B now says that it changed it in part.

## Where to look

The new code is in `cstack/src/run-state.ts` and `cstack/src/run-locate.ts`. `cstack/src/plan/locate.ts` is gone. The commands, the manifest, the hook, the guides, the prompts and the eval case follow the new option. The decision record is `docs/decisions/ADR-ART-B-what-the-run-state-holds.md`. The plan file is `docs/plans/2026-12-16-252-name-a-run-after-its-ticket-with-the-option-run.md`.

## Review

The independent reviewer found no bug. It fixed the README and added one sentence to ADR-ART-B. It raised these judgment calls, and the plan chose all of them on purpose.

- A bad `--run` value such as `../hooks` exits with 3, not 2, because `runName()` throws `RunStateError`.
- The file system of macOS ignores case, so `ABC-12` and `abc-12` share one folder. A second start with another plan file is still refused.
- The message of `readCurrentRun()` suggests `cstack next --new`, and the hook suggests deleting `current-run`. Both work.
- `cstack next --plan` now accepts any readable file inside the repository, not only a `.md` file. The file must still read as a plan.

One stale sentence is left for #253. Line 16 of ADR-ART-C says that ADR-ART-B has no link yet.

## Tests

`npm run typecheck` and `npm test` pass in `cstack/`, with 1,954 tests. Each of the six negative criteria has a test that fails without its code.

Fixes #252
````

## Documentation

- ADR-ART-B, the new decision record: `docs/decisions/ADR-ART-B-what-the-run-state-holds.md`, in commit "docs: write ADR-ART-B, what the run state holds".
- ADR-SIC-B, changed in part: `docs/decisions/ADR-SIC-B-run-state.md`, line 3, in the same commit.
- The specification page lists ADR-ART-B: `docs/projects/agents-run-the-ticket.md`, in the same commit.
- The README no longer says that `cstack measure` warns about markers: `README.md`, fixed by the independent reviewer.
- The comment on ticket #252 is saved as a waiting comment, and `cstack publish` posts it after the checks are green: https://github.com/gambitl/claude-code-stack/issues/252
- The comments for the dependent tickets #253, #254 and #275 are saved the same way: https://github.com/gambitl/claude-code-stack/issues/253, https://github.com/gambitl/claude-code-stack/issues/254 and https://github.com/gambitl/claude-code-stack/issues/275.

## Executor notes

- `cstack next --done independent-review` refused the first time, because I wrote the line as `**Independent review:**` in bold. The guide asks for a line that starts with the words, so I removed the bold marks.
- The first `cstack tracker move '#252' --to "in progress" --tracker github` printed "Moved '#252' to "in progress"." and the shell tool reported it as exit code 1, yet my `echo $?` showed 0. The label was set, so I went on. This looks like the known case from the run of #248.
- The full `npm test` took 259 and 274 seconds, longer than the 90 seconds that the conventions file gives. Three other sub-agents were reviewing at the same time.
- The implementer of unit 4 and the CTO advisor both ran the whole suite, so the suite ran about four times in this run.

## Hand-off log

- 2026-12-16, executor, build phase: moved ticket #252 to "in progress" with `cstack tracker move`, committed the plan file, ran `npm ci` in `cstack/`, and built units 1 to 4 with one implementer each. All four units have a commit with their `Cstack-Unit` trailer. The implementer of unit 2 reported that `cstack next --done ticket` on an already approved plan now says "ticket is already done" and hands over to the executor, and that `warnForRun()` stays because `next` and `report submit` still call it.
- 2026-12-16, executor, later phases: reviewed the branch with four reviewers and fixed one duplicate `repositoryRoot()`. Ran the independent review, which made two documentation fixes. Found the target branch unmoved. Saved the comments for #252, #253, #254 and #275 as waiting comments. Wrote the after-build briefing, found no open question, drafted the pull request, and closed the build with a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

**`cstack measure` loses its warning about leftover review markers until a ticket of A2 moves it to the run state.** Today it finds the run folder from the plan file name. After this ticket, a plan file no longer names a run. No guide calls `cstack measure`, because you run it by hand for the comparisons. I recommend dropping the warning and its two test cases, because a search of every run folder by plan file would be code that A2 removes at once.

**A second start of the same ticket with another plan file is refused, and nothing is written.** Today `cstack next` would quietly reuse the old run, with the link of the old pull request and the old reports. I agree with the refusal, but I would not suggest another run name such as `252-2`. The run name is also the ticket key that the agents of A2 give to `cstack tracker read`, and `252-2` is not a key. So the message says: resume the old run with `cstack next --run 252`, or delete its folder yourself to start again. The hook already stops an agent from deleting it.

**I will do this unless you say no.**

- In `ticket.md`, I write `--run '<key>'` with quotes, which is still two words. A key given as a link is refused with a message that names the accepted forms, `'#12'`, `12` and `ABC-12`.
- The hook message for a run file left by cstack 0.7.0 says how to get out: finish that run with 0.7.0, or delete the file `cstack/current-run` in the git folder of the worktree. Without that, every tool call in that worktree asks you, with no hint.

**I checked it myself.**

- In zsh and in bash, an unquoted `#252` starts a comment, so the shell drops `#252` and everything after it on the line.

#### Details

`cstack measure` and the marker warning (blocking, needs the user). `cstack/src/commands/measure.ts` line 45 calls `warnForRun(io, "cstack measure: ", moments.root, plan)`, and `cstack/src/temporary-patch.ts` line 207 turns the plan file into a run folder through `runFolder(root, planFile)`. `warnForRun()` already swallows a `RunStateError`, so if nobody decides, the warning would silently find nothing once `runFolder()` takes a run name, or would warn about the wrong folder. The guides and `SKILL.md` never call `cstack measure` (a grep of `cstack/guides/resolve-issue/` and `SKILL.md` for "measure" finds nothing), so the maintainer is its only user. I keep the draft recommendation: remove the call to `warnForRun()` in `measure.ts`, remove `warnForRun()` if it has no other caller, and remove the two `cstack measure` cases of `cstack/test/marker-warning.test.ts`. I rejected two other options. A scan of `runs/*/state.json` for a matching `plan` field adds a lookup by plan file that A2 removes. Using the current run of the worktree does not work either, because the maintainer runs `cstack measure` after the merge, when the run is closed and `current-run` is gone (`cstack/src/commands/next.ts` lines 124 and 186 clear it).

A second run of the same ticket (blocking, needs the user). `createRun()` keeps any existing run whatever plan file it is given (`cstack/src/run-state.ts` line 202). With a run named after the ticket, a restart of ticket 252 with a new plan file would reuse the old `state.json`, the old `publish.json` with the link of an old pull request, and the old `reports/`. I agree with the draft that `cstack next --done ticket` must refuse when the existing state names another plan file, with exit code 1 and no file written. I disagree with suggesting a suffixed run name such as `252-2`. The epic decision says that a run takes the name of its ticket key (US-3 AC4 of `docs/projects/agents-run-the-ticket.md`, line 104). ADR-ART-D gives the builder, the CTO advisor and the independent reviewer the run name and the ticket key, and they read the ticket with `cstack tracker read '<key>'` (`docs/decisions/ADR-ART-D-the-shape-of-a-run.md` lines 47 to 55). Scope item 4 stores `ticket` as the value of `--run` as it was given, so `--run 252-2` would store `252-2` as the ticket key, which no tracker accepts. So the message should say two things only: resume that run with `cstack next --run <run name>`, or delete the run folder by hand to start again. The message prints the folder path so that the maintainer can do it. An agent cannot do it, because the hook refuses any command that names the run records. If the maintainer prefers to allow a suffixed name, then the `ticket` field must come from somewhere other than `--run`, which is a change to scope item 4 and so to the contract of ADR-ART-B.

Quoting the key in `ticket.md` (non-blocking, tested). Line 9 of `cstack/guides/resolve-issue/ticket.md` lists the GitHub key forms as `'#12'`, `12` or the issue link, and already quotes `'<key>'` for `cstack tracker read`. The planned start line `cstack next --done ticket --run <key> --plan <plan file>` invites `--run #252`. I ran `zsh -c 'printf "[%s]" --run #245 --plan x; echo'` and the same under bash: both print only `[--run]`, and even the `; echo` is dropped. With the quote, `'#245'` arrives whole. So the start line should read `cstack next --done ticket --run '<key>' --plan <plan file>`. The word count is the same, because `skill-size.test.ts` counts words split on spaces, but the executor should still run that test. The failure without quotes is loud (`--run` with no value exits with 2), so this is a fix of friction, not of a silent bug. The same line also invites the issue link, because line 9 calls a link a key. `runName()` refuses it because of the `/`, and its message should name the forms it takes, such as `'#12'`, `12` and `ABC-12`. Accepting a link through `keyOfLink()` (`cstack/src/tracker/keys.ts`) would need the tracker name and the origin remote in `cstack next`, which is more than this ticket needs.

The hook message for a 0.7.0 run file (non-blocking). On a `RunStateError` from `readCurrentRun()`, the hook returns "ask" for every tool call (`cstack/src/commands/hook-pre-tool-use.ts` lines 47 to 52, and `ask()` at line 109). The ticket locks that the hook asks in this case (scope item 5 and the CTO review). After the upgrade to 0.8.0, a worktree with an abandoned 0.7.0 run keeps its `current-run` file, because only `cstack next` clears it at the end of a run (`next.ts` lines 124 and 186). Every tool call in that worktree then asks the maintainer. The planned sentence explains why, but not how to get out. I would add a second fixed sentence: "Finish that run with cstack 0.7.0, or delete the file cstack/current-run in the git folder of this worktree." It holds only cstack's own words, as the assumption in `## Decisions` requires. `cstack/test/hook.test.ts` should check the new words.

I also looked for other blind spots. Every caller of `runFolder()`, `readCurrentRun()` and `state.plan` in `cstack/src/` is in the code mapping, so no other reader is hidden. Path traversal is covered by `runName()` and the negative criterion on `../hooks`. On macOS, `ABC-12` and `abc-12` share one folder, and on Linux they are two runs. A Jira or Linear key is uppercase in its tracker, so I did not raise this. I found nothing for data model lock-in beyond what ADR-ART-B already records, and nothing for scale, cost, user interface or reversibility, because a run of version 1 is refused by a decision already taken.

### Open questions and answers

The ticket, its section "CTO review" and the brief of the run decide the name of a run, the option `--run`, version 2 of the run state, the refusal of version 1 and the words of the records. Every other point that the code raised has an obvious default, written under `## Decisions` as an assumption not asked. Two points remain, because the ticket did not foresee them and they shape the contract that #253 and #254 build on.

1. Blocking question 1. Recommended answer: drop the marker warning from `cstack measure`, with its two cases in `cstack/test/marker-warning.test.ts`. `cstack measure` reads no run record today, and US-11 AC2 of the specification moves it to the run state in A2, where it can take `--run` and warn again. A search through the run folders would add a lookup by plan file that A2 removes at once.
2. Blocking question 2. Recommended answer, changed after the review of the CTO advisor: refuse with exit code 1 and write nothing. The message names the plan file that the run holds and the path of the run folder. It tells the user to resume that run with `cstack next --run <run name>`, or to delete the run folder by hand to start again. It suggests no other run name, because a run takes the name of its ticket key and the field `ticket` stores the value of `--run`. Starting the run again over its state would keep the old `publish.json`, with the link of an old pull request, and the old reports in the same folder.
3. Blocking question 3, from the CTO advisor. It changes a line that the ticket fixes. Recommended answer: write `--run '<key>'` with quotes in `ticket.md`, which still adds two words, because an unquoted `#252` starts a shell comment. `runName()` refuses a link, and its message names the accepted forms `'#12'`, `12` and `ABC-12`.
4. Non-blocking, from the CTO advisor. Recommended answer: the hook message for a run file left by cstack 0.7.0 says how to get out. It adds the fixed sentence "Finish that run with cstack 0.7.0, or delete the file cstack/current-run in the git folder of this worktree."

The round went to the user through the coordinator on 2026-12-16, as five questions. The user picked the recommended option of each one. Question 1 got "Le retirer jusqu'à A2 (recommandé)", and question 2 got "Refuser, code 1 (recommandé)". The quotes in `ticket.md` got "Oui, avec guillemets (recommandé)", and the sentence of the hook got "Oui, phrase de sortie (recommandé)". The six negative criteria got "Ils me conviennent (recommandé)".

The user approved the plan of four units at the approval gate, through the coordinator, on 2026-12-16, with "J'approuve le plan (recommandé)".

### Architecture options

There was no real choice, so no blueprint was drawn. No new decision since the question round.
