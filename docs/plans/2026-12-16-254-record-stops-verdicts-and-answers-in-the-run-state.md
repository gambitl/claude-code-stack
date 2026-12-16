# Plan: #254 — A1-5: Record stops, verdicts and answers in the run state

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-16
Ticket: https://github.com/gambitl/claude-code-stack/issues/254
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/run-state-records
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-16T13:35:33+01:00
Ready for review at: 2026-12-16T13:59:18+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Let our command-line tool remember every question that a run asks the maintainer, every answer, and every verdict on the approach.

- **What the title means**: A run is one trip of a ticket from its start to its pull request, which is the request to merge its code. The run state is the file where `cstack`, the command-line tool of this repository, keeps the facts of a run. A stop is a moment when the run waits for the maintainer's answer. A verdict is the decision of the CTO advisor, the agent that reads the approach before the code. The verdict says go on, stop for the maintainer, or send the approach back.
- **Why we are doing it**: The plan file held the questions and the answers, and this project removes it. The tickets of the next milestone count the stops, refuse to send the code while a stop waits, and show the verdicts to the maintainer. They need these records first.
- **For the user**: A run that stops in the middle can resume from three things only. They are the page, which is the short text that replaces the plan file, the run state and the branch of the code. The maintainer can later see how often each run stopped, and why.

**Goal.** This ticket adds five kinds of records to version 2 of the run state. They are the stops, the answers, the verdicts, the branches, and the note that a ticket adds no new behaviour. The agents record them through new kinds of `cstack report submit`, as ADR-ART-B describes.

### Where things are today (read first)

* **The contract**: #252 writes ADR-ART-B in `docs/decisions/ADR-ART-B-what-the-run-state-holds.md`. It describes each record of this ticket, the new report kinds and their words. #252 also moves the run state to `cstack-run/2`, names the run after its ticket, and adds the run lookup that every run command uses.
* **The run state**: `cstack/src/run-state.ts` → `RunState` (lines 24-31) holds the format, the version that wrote it, the plan path and the phase times. #252 adds the run name and the ticket key. `writeState()` (192-194) writes the file whole through `writeFileAtomic()` (146-151), which uses a temporary file and a rename. `SavedReport` (34-42) lists the kinds of a saved report (35).
* **The report command**: `cstack/src/commands/report-submit.ts` → the usage line (17) and the parsing of the options (42) define its command line. It takes the kind as its one argument (52). It refuses a missing text with exit code 2 (55-58), a text over 64 KB (59-63) and a text that is not UTF-8 (64-70). It then finds the run (73) and checks the report (76).
* **The kinds**: `cstack/src/report/reports.ts` → `EXECUTOR_KINDS` (10) and `REPORT_KINDS` (12) list the five kinds of today. `checkReport()` (114-127) refuses an unknown kind (115-117), and it reads the plan for every kind except `independent-review` (125). `saveReport()` (160-168) writes one file per report in `reports/`.
* **The line "no new behaviour"**: `cstack/src/plan/read.ts` → `readNoNewBehaviour()` (449-470) reads it from the plan. `cstack publish` passes it to the check of the new tests (`cstack/src/commands/publish.ts` line 301). The result `no new behaviour` and the flag `late` of `NewTestsRecord` (`run-state.ts` lines 75-79) record its use. #259 moves that reading to the run state.
* **The branches**: `publish.ts` reads the branch and the target branch from the header of the plan (lines 85-86 and 240-241). #259 moves that reading to the run state.
* **The tests**: `cstack/test/report.test.ts` → the part `cstack report submit` (line 239). `cstack/test/run-state.test.ts` tests the state file.
* **Specification**: US-3 of `docs/projects/agents-run-the-ticket.md`, AC1 and AC3. US-5 AC4. US-11 AC3, which counts the stops of a run. After the specification, the maintainer decided that the builder records the line "no new behaviour" through a `cstack` command. They also decided that the verdicts go through `cstack report submit`, unless a strong reason speaks against it.

### Scope

1. Add to `RunState` the list `stops`. Each stop has its number, its time, its topic and its question. A stop that comes from a verdict of the CTO advisor also has the moment of that verdict. Once the maintainer answers, the stop holds the answer with its time and its text.
2. Add the list `verdicts`. Each verdict has its moment, its value, its time and its text. Add `noNewBehaviour`, with its reason and its time.
3. Add `branch` and `targetBranch`, and a function that records them. No command of the current run of 15 phases calls it. #262 makes `cstack next` call it when the check phase closes, as ADR-ART-D says.
4. Keep the format `cstack-run/2`. #252 created it, and no release lies between the two tickets. A state file without the new fields reads as a run with no stop, no verdict and no branch.
5. Add the new kinds to `cstack report submit`.
   - `go`, `stop` and `send-back` are the verdicts of the CTO advisor. Each one needs `--moment before-code` or `--moment after-build`.
   - `stop` also needs `--topic`. It records the verdict and opens a stop, whose question is the text of the report.
   - `question` opens a stop that comes from no verdict, for example when the builder meets a decision on the four topics. It needs `--topic`.
   - `answer` records the maintainer's answer to the oldest stop that waits, with its text. cstack refuses it when no stop waits.
   - `no-new-behaviour` records the line with its reason, which is the text of the report. cstack refuses a second one.
6. Accept only the words of ADR-ART-B. The moments are `before-code` and `after-build`. The topics are `architecture`, `shared-structure`, `complexity`, `security`, `blocked` and `advisor-failed`. The word `advisor-failed` serves only the stop after a failed CTO advisor, as ADR-ART-C says. cstack refuses any other word with exit code 2, and it writes nothing.
7. Add `--moment` and `--topic` to the entry of `report submit` in `cstack/src/manifest.ts`, and update its usage line. The command still checks its arguments before it reads git.
8. Make each new kind need a text that is not empty. None of them reads the plan, so they work in a run that has no plan file. Each one writes `state.json` and says what it recorded. cstack records each verdict at either moment. ADR-ART-C says which verdicts each moment uses, and #262 checks it.
9. Keep the pull request in `publish.json` and the record of the independent review in `reports/`, as ADR-ART-B says.
10. When a detail of ADR-ART-B proves wrong while you build it, change the record in the same pull request, and say why in the record.

### Acceptance (TDD)

* `cstack/test/report.test.ts`: `report submit stop --moment before-code --topic architecture` records a verdict and opens a stop. This case fails first. `report submit answer` then closes the stop, with the time and the text of the answer. `answer` with no stop that waits is refused, and the state does not change. `stop` without `--topic` and `go` without `--moment` exit with 2. A second `no-new-behaviour` is refused. Each new kind works in a run whose state has no plan path.
* `cstack/test/run-state.test.ts`: a state file of version 2 without the new fields reads with no stop, no verdict and no branch. A recorded stop, verdict and branch survive a write and a read.
* `cstack/test/manifest.test.ts` and `cstack/test/cli.test.ts` pass with the new options and usage line.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: a topic, a moment or a verdict outside the lists of ADR-ART-B exits with 2, and cstack writes nothing.
* Negative: no new kind reads a file in `docs/plans/`.

**Size: M** · Blocked by: #252 · Feeds: #255, #256, #257, #258, #259, #260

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
- ADR-ART-B, "What the run state holds": [`docs/decisions/ADR-ART-B-what-the-run-state-holds.md`](../decisions/ADR-ART-B-what-the-run-state-holds.md), written by #252. It is the contract of this ticket.
- ADR-ART-C, "When a run stops for the maintainer": [`docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`](../decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md), written by #251.
- ADR-ART-D, "The shape of a run": [`docs/decisions/ADR-ART-D-the-shape-of-a-run.md`](../decisions/ADR-ART-D-the-shape-of-a-run.md), written by #251.
- ADR-ART-E, "Results of step 3", which #266 writes in A3.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. `answer` with no stop that waits is refused, and the state does not change.
2. `stop` without `--topic` and `go` without `--moment` exit with 2.
3. A second `no-new-behaviour` is refused.
4. Negative: a topic, a moment or a verdict outside the lists of ADR-ART-B exits with 2, and cstack writes nothing.
5. Negative: no new kind reads a file in `docs/plans/`.

## Dependencies

clear

## Code mapping

The line numbers below are those of `main` at commit `16864a7c`, after the merges of #252, #275 and #253.

**The run state today.** `cstack/src/run-state.ts` holds `RUN_FORMAT = "cstack-run/2"` (line 8) and the interface `RunState` (24-35). It has `format`, `writtenBy`, `run`, `ticket`, an optional `plan` and `phases`. `readState()` (180-208) parses `state.json`, refuses `cstack-run/1` and any other format with a `RunStateError` of exit code 3, and returns the parsed object as it is. It checks no other field, so a file without the new fields already reads. `writeState()` (210-212) writes the whole file through `writeFileAtomic()` (150-155). `createRun()` (218-229) writes the first state. The only read-modify-write of the state today is `update()` in `cstack/src/run-progress.ts` (71-76), which `markStarted()` and `markDone()` use. Nothing locks the state file between a read and a write, so the new records follow the same pattern.

**The report command today.** `cstack/src/commands/report-submit.ts` has the usage line `Usage: cstack report submit <kind> [--run <name>]` (line 17). It parses only `--run` with `parseArgs` and `strict: true` (42), takes the kind as its one positional (52), then reads standard input (54). It refuses a missing text with exit code 2, a text over 65,536 bytes with 1, and a text that is not UTF-8 with 1. Then it calls `locateRun()` and `warnForRun()`. Line 75 calls `planOfRun(located)` before any check, so today every kind needs a plan file in the state. `checkReport()` (76) and `saveReport()` (82) follow. Errors end in `failWith()` from `cstack/src/commands/errors.ts`, which prints a `RunLocationError` or a `RunStateError` and returns its exit code.

**The kinds today.** `cstack/src/report/reports.ts` holds `EXECUTOR_KINDS` (line 10) and `REPORT_KINDS` (12), five kinds in all. `checkReport()` (116-129) refuses an unknown kind with a reason, so the command exits with 1 today. It reads the plan with `readPlan()` for every kind except `independent-review` (127). `SavedReport["kind"]` in `run-state.ts` (39) lists the same five kinds for the files in `reports/`. The new kinds write `state.json`, not `reports/`, so `SavedReport` and `saveReport()` stay as they are.

**The run lookup.** `locateRun(cwd, runFlag)` in `cstack/src/run-locate.ts` (46-66) returns the root, the run name, the run folder and the state. It reads git and the state, but never the plan. `planOfRun()` (95-100) throws a `RunLocationError` with exit code 3 when the state has no plan or the plan file is missing. So a new kind that never calls `planOfRun()` works in a run without a plan.

**The command list.** The entry of `report submit` in `cstack/src/manifest.ts` (112-119) uses `runCommand()` (43-47), which adds `--run` to its flags. Its usage line is `cstack report submit <kind> [--run <name>]` (113), and its ticket is 16. `matchMention()` (222-245) refuses a mention of a flag that the entry does not list. `cstack/src/cli.ts` sends `cstack report submit` to `reportSubmit()` through `dispatchSubcommand()` (64-66). No change is needed there.

**The tests.** `cstack/test/report.test.ts` builds three git repositories once in `beforeAll` and copies one in `setup()`, which commits the fixture plan `docs/plans/full.md` and calls `createRun(dir, "10", "#10", PLAN, ...)`. The part `cstack report submit` starts at line 242, with a helper `submit(kind, dir, input, extra)`. Two of its cases expect today's behaviour word for word. "refuses an unknown kind and lists the four kinds" (257) expects exit code 1. "exits with 2 for --plan" (290) expects the old usage line. `checkReport, other kinds` (123-162) calls `checkReport()` directly with the kind `complete`. `cstack/test/run-state.test.ts` tests the state file from line 83 and version 2 from line 192. `cstack/test/manifest.test.ts` line 66 expects the old usage line of `report submit` word for word. `cstack/test/cli.test.ts` (276-296) and `cstack/test/manifest-implemented.test.ts` run each built entry with an unknown flag and expect its usage line, so the usage line of `report-submit.ts` and of the manifest must stay equal. `cstack/test/marker-warning.test.ts` line 63 runs `report submit published` with a run that has a marker. `cstack/test/run-progress.test.ts` line 24 builds a `RunState` literal, so a new required field of `RunState` would break its type check.

**The mentions of the command.** `README.md` line 89 describes `cstack report submit <kind>`, and says that it saves a report only when the plan and git prove it. That sentence becomes wrong for the new kinds. The guides `independent-review.md`, `ready.md` and `publish.md`, and the prompts `executor.md` and `pr-reviewer.md`, mention `report submit` with the kinds of today and with `--run`. They name neither `--moment` nor `--topic`, and #256 to #262 write the steps that use the new kinds. `docs/decisions/` is read by no test.

**Patterns to follow.** A command prints through `io` and returns its exit code, and no code calls `process.exit()`. A command checks its arguments before it reads git. The report text is outside input. It is read from standard input, checked, saved as JSON and never passed to a shell (`WHY:` at line 1 of `report-submit.ts`). Tests build temporary git repositories, and they create a run with `createRun()` or `writeState()`.

**Risks.** `report-submit.ts` changed 12 times in its last 30 commits, and `manifest.ts` changes in almost every ticket. The usage line changes, so the old `cstack/test/manifest.test.ts` and the old `cstack/test/report.test.ts` will fail on the new code when `cstack publish` runs them. This is information for the pull request, not a blocker. An unknown kind exits with 1 today, and the ticket asks that a verdict outside the lists exits with 2. The plan must say what exit code an unknown kind gets. `cstack/src/hook/run-records.ts` already exists and holds the hook rules for the folder of the run records, so a new module must not take that name. The state has no lock, so two commands that write it at the same moment can lose one write. A run writes it from one session at a time, so this ticket keeps the pattern.

**Governing decisions.** ADR-ART-B is the contract. It fixes the fields of a stop, a verdict and the line "no new behaviour", the fields `branch` and `targetBranch`, the six new kinds, the options `--moment` and `--topic`, and the words. ADR-ART-C says that `advisor-failed` serves only the stop that the lead session opens with `cstack report submit question --topic advisor-failed`, that the moment `after-build` never uses `send-back`, and that #262 checks which verdicts each moment uses. ADR-ART-D says that `cstack` records `branch` and `targetBranch` when the check phase closes, and that the lead session records an answer with `cstack report submit answer`. ADR-SIC-B and ADR-ART-B govern the run folder (`WHY:` at line 1 of `run-state.ts`). A run of `cstack-run/1` is refused and never changed.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- Today every report kind needs a plan file, because the command finds the plan before it checks the report. Source: `cstack/src/commands/report-submit.ts`, line 75: "    const where = { root: located.root, run: located.run, planFile: planOfRun(located).relative };"
- `planOfRun()` throws an error with exit code 3 when the state of the run names no plan file. Source: `cstack/src/run-locate.ts`, line 97: "    throw new RunLocationError(`The run "${located.run}" has no plan file in its state.`, 3);"
- `checkReport()` reads the plan file for every kind except `independent-review`. Source: `cstack/src/report/reports.ts`, line 127: "  const plan = readPlan(readFileSync(join(where.root, where.planFile), "utf8"));"
- `checkReport()` refuses an unknown kind with a reason, so the command exits with 1 today. Source: `cstack/src/report/reports.ts`, line 117: "  if (!(REPORT_KINDS as readonly string[]).includes(report.kind)) {"
- `readState()` returns the parsed file as it is once the format is right, so a state file without the new fields already reads. Source: `cstack/src/run-state.ts`, line 207: "  return data as RunState;"
- The phase times are written by a fresh read of the state, followed at once by a write of the whole file. Source: `cstack/src/run-progress.ts`, line 72: "  const state = readState(cwd, run);"
- The temporary file of an atomic write carries the process id, so two processes never write the same temporary file. Source: `cstack/src/run-state.ts`, line 152: "  const temporary = `${path}.${process.pid}.tmp`;"
- The manifest holds the usage line of `report submit`. Source: `cstack/src/manifest.ts`, line 113: "    usage: "cstack report submit <kind> [--run <name>]","
- The command prints the same usage line as the manifest. Source: `cstack/src/commands/report-submit.ts`, line 17: "const USAGE = "Usage: cstack report submit <kind> [--run <name>]";"
- The manifest test expects the old usage line of `report submit` word for word. Source: `cstack/test/manifest.test.ts`, line 66: "    expect(result.ok && result.entry.usage).toBe("cstack report submit <kind> [--run <name>]");"
- A test builds a `RunState` literal with only the fields of today, so a new required field would break its type check. Source: `cstack/test/run-progress.test.ts`, line 24: "  return { format: RUN_FORMAT, writtenBy: "0.0.0", run: "x", ticket: "#1", plan: "docs/plans/full.md", phases };"

## Decisions

- The decisions of this ticket are already made. ADR-ART-B, in `docs/decisions/ADR-ART-B-what-the-run-state-holds.md`, is the contract of this ticket. It gives the records, their fields and the fixed words. The agents write the records through new kinds of `cstack report submit`, with the options `--moment` and `--topic`. The records go into `cstack-run/2`, because no release lies between #252 and this ticket. The maintainer took these decisions on 2026-12-15, so do not ask about them again. (2026-12-16, from the brief of the run and the second comment on the ticket)
- The topic words are six: `architecture`, `shared-structure`, `complexity`, `security`, `blocked` and `advisor-failed`. The word `advisor-failed` serves only the stop after a failed CTO advisor, opened with `cstack report submit question --topic advisor-failed`. (2026-12-16, from the brief of the run and the first comment on the ticket)
- ADR-ART-D says that `cstack` records `branch` and `targetBranch` when the check phase closes. #262 makes `cstack next` do it, so no command of the current run of 15 phases calls the new function in this ticket. (2026-12-16, from the first comment on the ticket and scope point 3)
- Before the code, the verdict of the CTO advisor may be `go`, `stop` or `send-back`. After the build, it may only be `go` or `stop`. This ticket records each verdict at either moment, and #262 checks which verdicts each moment uses. (2026-12-16, from the first comment on the ticket and scope point 8)
- The user leads like a CTO, without micromanagement. A ticket that reaches its pull request with no question is the normal case. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. The run state is a shared structure, but ADR-ART-B already decides its shape. So ask only when you find something that ADR-ART-B did not foresee. (2026-12-16, from the brief of the run)
- When a detail of ADR-ART-B proves wrong while you build it, change the record in the same pull request, and say why in the record, as scope point 10 says. Commit that change of ADR-ART-B apart from the code. (2026-12-16, from the brief of the run and scope point 10)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-16, from the brief of the run)
- This ticket adds cases that fail on the old code, starting with `report submit stop --moment before-code --topic architecture` in `cstack/test/report.test.ts`. So `## Implementation units` has no `No new behaviour:` line, and `cstack publish` proves the ticket with these cases at the push. (2026-12-16, from the brief of the run)
- `cstack publish` runs the old version of each changed or deleted test file on the new code. A failure there is information for the pull request, and it never blocks the push. The pull request says what `cstack publish` really printed, never a forecast, and explains each kind of failure in one sentence. (2026-12-16, from the brief of the run)
- When `cstack publish` exits with an error, follow the publish guide, and send the problem to the coordinator before you do anything else. Never fix `cstack` in this branch to get past it, and never publish with the build of this branch. (2026-12-16, from the brief of the run)
- Ticket #254 belongs to epic #245, "Agents run the ticket", in milestone A1, "The page and the run state". The specification is `docs/projects/agents-run-the-ticket.md`. Read the epic, user stories US-3, US-5 and US-11, and the two comments on #254 before you plan. (2026-12-16, from the brief of the run)
- #252, #275 and #253 have merged. #252 added `locateRun()` in `cstack/src/run-locate.ts`, `runName()` in `cstack/src/run-state.ts`, and the option `--run <name>` on every command. `cstack-run/2` already holds `run`, `ticket`, an optional `plan` and `phases`. #275 split the tests of `cstack publish` into six files named `cstack/test/publish-<topic>.test.ts`. #253 added `cstack page save`, and it changed `cstack/src/manifest.ts`, `cstack/src/cli.ts` and `cstack/src/plan/read.ts`. (2026-12-16, from the brief of the run and the second comment on the ticket)
- The line numbers of the ticket have moved since it was written. Find each place by its content, never by its line number. (2026-12-16, from the brief of the run)
- No other ticket runs at the same time as this one. #255 waits for this ticket, and #256 to #260 build on its records. #259 moves the reading of the branches and of the line "no new behaviour" in `cstack publish` to the run state. So this ticket does not change `cstack/src/commands/publish.ts`. (2026-12-16, from the brief of the run)
- The pull request stays in `publish.json`, and the record of the independent review stays in `reports/`. (2026-12-16, from scope point 9 and ADR-ART-B)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. Never change `.cstack/settings.json` in this branch. (2026-12-16, from the brief of the run)
- A commit that changes code, prompts or tests uses its layer label as scope, such as `feat(cli): ...`, and a fix after a review keeps that scope. Commit code and documentation separately. (2026-12-16, from the conventions file `CLAUDE.md`)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-16, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-16, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer writes its code and tests in the order it likes, runs the tests of its unit, and commits with plain git, with the trailer `Cstack-Unit: <n>`. (2026-12-16, from the brief of the run)
- Since #252 merged, `main` uses `--run <name>` in place of `--plan <file>`, and its run state is `cstack-run/2`. The installed `cstack` 0.7.0 still takes `--plan`, still writes `cstack-run/1`, and still has `cstack audit`, `cstack plan status` and `cstack plan section`. Follow the installed guides as they are, with `--plan`, including the steps that run these commands. This branch does not change the tool that runs it. Never install a build of `main` while this run is open. (2026-12-16, from the brief of the run)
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
- A unit that changes an option also changes every mention of it in the guides, the prompts and the README, in the same commit. `cstack/test/manifest.test.ts` refuses a mention whose option the command does not have, so the suite fails between two commits that split them. (2026-12-16, from the brief of the run)
- This run is the only ticket that runs on this machine now. If a case still passes its five-second timeout of vitest during a full run, run its file alone before you look for a bug. The full `npm test` takes about 90 seconds, so give it a shell timeout above two minutes. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- In the run of #252, GitHub refused the pull request that `cstack publish` tried to open, because its body was over 65,536 characters. This is a known bug of `cstack`. If `cstack publish` fails this way, stop and tell the coordinator. Never shorten the section of the checks by hand. (2026-12-16, from the brief of the run)
- In the run of #243, `cstack publish` listed test cases whose titles a loop builds as new cases that prove nothing. This is a known bug of `cstack`. If it happens, mention it in the pull request and go on. (2026-12-16, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts` on the new sentence, because the script does not cover them. (2026-12-16, from the conventions file `CLAUDE.md`)
- A command prints through the `io` argument of `run` and returns its exit code. No code calls `process.exit()`. A command checks its arguments before it reads git or starts another tool, and it prints its usage line exactly as `cstack/src/manifest.ts` writes it. (2026-12-16, from the conventions file `CLAUDE.md`)
- `state.json` gets no lock. Each new record reads the state fresh, adds its record and writes the whole file back at once through `writeState()`, as `markDone()` does. Nothing that waits may sit between that read and that write. (2026-12-16, the user, through the coordinator)
- The words of the command line are checked before standard input is read and before git runs, and a wrong word exits with 2 and writes nothing. An unknown kind is such a word, so it now exits with 2 instead of 1, and its message lists every allowed kind. (2026-12-16, an assumption not asked, from scope point 6 and the negative criterion on a verdict outside the lists)
- `--moment` is accepted only with `go`, `stop` and `send-back`, and it is required with them. `--topic` is accepted only with `stop` and `question`, and it is required with them. Any other kind given one of these options exits with 2 and writes nothing. (2026-12-16, an assumption not asked, from scope point 5)
- The topic `advisor-failed` is accepted only with `question`. `stop --topic advisor-failed` exits with 2, because ADR-ART-B says that the word serves only the stop that the lead session opens after a failed CTO advisor. (2026-12-16, an assumption not asked, from ADR-ART-B and the first comment on the ticket)
- Each new kind needs a text that is not empty after trimming. An empty text is refused with exit code 1, like an empty `needs-decision` today, and nothing is written. (2026-12-16, an assumption not asked, from scope point 8)
- `answer` with no stop that waits, and a second `no-new-behaviour`, are refused with exit code 1, which means "a rule said no", and the state does not change. (2026-12-16, an assumption not asked, from scope point 5)
- The stops are numbered 1, 2, 3 in the order they open, with no gap. A stop waits while it has no answer, and `answer` closes the waiting stop with the lowest number. A new verdict or question is accepted while another stop waits. (2026-12-16, an assumption not asked, from scope points 1 and 5)
- Each time is an ISO 8601 time in UTC from `new Date().toISOString()`, like the phase times. (2026-12-16, an assumption not asked, from the code of `cstack/src/run-progress.ts`)
- The new fields of `RunState` are optional, as `plan` already is, so a state file without them reads as it is and the other writers of the state do not change. The JSON names follow the words of ADR-ART-B: `stops`, `verdicts`, `noNewBehaviour`, `branch` and `targetBranch`. A stop holds `number`, `time`, `topic`, `question`, an optional `moment` and an optional `answer` with `time` and `text`. A verdict holds `moment`, `value`, `time` and `text`. `noNewBehaviour` holds `reason` and `time`. (2026-12-16, an assumption not asked, from scope points 1 to 4 and ADR-ART-B)
- The new kinds write only `state.json`. They save no file in `reports/`, and `SavedReport` keeps its five kinds. (2026-12-16, an assumption not asked, from scope points 8 and 9)
- No guide or prompt of the 15-phase run starts to use the new kinds in this ticket. #256 to #262 write the steps that use them. `README.md` describes the new kinds and options, because its sentence on `report submit` says that every report needs the plan. (2026-12-16, an assumption not asked, from scope point 3 and the code mapping)
- A refused word prints one line on standard error: the sentence below, a space, then the usage line, as a refused option does today. `<kind>`, `<value>` and the other names in angle brackets stand for the real words. The unknown kind: "The kind <kind> is not allowed. Allowed kinds: done, needs-decision, failed, published, independent-review, go, stop, send-back, question, answer, no-new-behaviour." An option that the kind does not take: "The kind <kind> does not take --moment." or "The kind <kind> does not take --topic." A missing moment: "The kind <kind> needs --moment before-code or --moment after-build." An unknown moment: "The moment <value> is not allowed. Allowed moments: before-code, after-build." A missing topic: "The kind <kind> needs --topic <topic>. Allowed topics: architecture, shared-structure, complexity, security, blocked, advisor-failed." An unknown topic: "The topic <value> is not allowed. Allowed topics: architecture, shared-structure, complexity, security, blocked, advisor-failed." The topic `advisor-failed` with `stop`: "The topic advisor-failed serves only a question after a failed CTO advisor, so the kind stop does not take it." (2026-12-16, an assumption not asked, from scope point 6)
- The usage line of `cstack report submit` becomes `cstack report submit <kind> [--moment <moment>] [--topic <topic>] [--run <name>]` in `cstack/src/manifest.ts`. The command prints it as `Usage: cstack report submit <kind> [--moment <moment>] [--topic <topic>] [--run <name>]`. The summary of the entry becomes "Check and save a report, or record a verdict, a stop, an answer or the line "no new behaviour" in the run state.". Its flags are `--moment`, `--topic` and `--run`, and its ticket becomes `[16, 254]`. (2026-12-16, an assumption not asked, from scope point 7)
- A refusal of a record prints one line on standard error and exits with 1. An empty text: "A <kind> report needs a text that is not empty." No waiting stop: "No stop waits for an answer, so the answer was not recorded." A second line "no new behaviour": "The run already records the line "no new behaviour", since <time>. It was not recorded again." Here `<time>` is the time of the first record. (2026-12-16, an assumption not asked, from scope points 5 and 8)
- A record that is accepted prints one line on standard output and exits with 0. For `go` and `send-back`: "Recorded the verdict <value> of the moment <moment>." For `stop`: "Recorded the verdict stop of the moment <moment>, and opened stop <n> on the topic <topic>." For `question`: "Opened stop <n> on the topic <topic>." For `answer`: "Recorded the answer to stop <n>." For `no-new-behaviour`: "Recorded the line "no new behaviour" with its reason." (2026-12-16, an assumption not asked, from scope point 8)
- The verdict `stop` and the stop that it opens are written in one write of `state.json`. The text of the report is stored as it was given, without trimming, in the field `text` of a verdict, `question` of a stop, `text` of an answer and `reason` of the line "no new behaviour". (2026-12-16, an assumption not asked, from scope point 5 and the `WHY:` comment of `cstack/src/commands/report-submit.ts`)
- The user approved the plan as written, with its three units. (2026-12-16, the user, through the coordinator)
- When the run ends, whatever the ending, report with one `worker_done` to the coordinator. Say the outcome in one sentence, give the path of the retrospective file, and say what the user still has to do. Stay available after it, because the coordinator may ask to update the branch after another pull request merges. (2026-12-16, from the brief of the run)

## Architecture

The change is small, and ADR-ART-B locks its shape. `cstack/src/run-state.ts` gets the words, the record types, the optional fields of `RunState`, `waitingStop()` and `recordBranches()`. A new module, `cstack/src/report/records.ts`, holds the six new kinds. It checks their words, and for each record it reads the state fresh, adds the record and writes the state back. `cstack report submit` checks every word before it reads standard input. It sends the new kinds to that module, and it never calls `planOfRun()` for them. The kinds of today keep their path through `planOfRun()`, `checkReport()` and `saveReport()`. No new decision since the question round.

Security by design: the change has no endpoint, no database and no secret. Its outside input is the report text and the values of `--moment` and `--topic`. Unit 2 checks the values against fixed lists before anything else, stores the text as JSON only and never runs it, and tests both. So no separate unit is needed.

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

### Unit 1: Add the records to the run state

- Minimum code: In `cstack/src/run-state.ts`, export `MOMENTS`, `VERDICTS` and `TOPICS` as read-only lists with the words of `## Decisions`, and the types `Moment`, `Verdict` and `Topic` that come from them. Add the interfaces `StopRecord`, `VerdictRecord` and `NoNewBehaviourRecord`, with the JSON names of `## Decisions` and a short doc comment on each field. Add the optional fields `stops`, `verdicts`, `noNewBehaviour`, `branch` and `targetBranch` to `RunState`. Add `waitingStop(state)`, which returns the waiting stop with the lowest number, or undefined when no stop waits. Add `recordBranches(cwd, run, branch, targetBranch)`, which reads the state fresh, sets both fields and writes the state back with `writeState()`. It throws a `RunStateError` with the message `The run <run> does not exist.` when the run has no state. No command calls `recordBranches()` in this ticket. The new cases of `cstack/test/run-state.test.ts` check these points. A state file of `cstack-run/2` written without the new fields reads with no stop, no verdict, no line "no new behaviour" and no branch, and `waitingStop()` gives undefined. A state with two stops, the first one answered, gives the second one from `waitingStop()`. A stop with its moment and its answer, a verdict, the line "no new behaviour", and the branches that `recordBranches()` wrote all survive `writeState()` and `readState()` unchanged. `recordBranches()` on a run that does not exist throws a `RunStateError` with exit code 3. Write these cases first and see them fail, because `waitingStop()` and `recordBranches()` do not exist yet.
- Refactor: none
- Commit message: feat(cli): add stops, verdicts, the line "no new behaviour" and the branches to the run state
- Depends on: none

### Unit 2: Record verdicts, stops, answers and the line "no new behaviour" with cstack report submit

- Minimum code: Write `cstack/src/report/records.ts` with the list of the six new kinds, the check of their words, and one function that reads the state fresh, applies one record and writes the state back. That function returns a refusal without writing anything, or the line to print. Change `cstack/src/commands/report-submit.ts` so that `parseArgs` also takes `--moment` and `--topic` as strings, and so that it checks every word before it reads standard input, with the messages and the rules of `## Decisions`. For a new kind, the command reads and checks the text as today, then refuses an empty text, then calls `locateRun()` and `warnForRun()`, then the new module. It never calls `planOfRun()`, `checkReport()` or `saveReport()` for a new kind. Change the entry of `report submit` in `cstack/src/manifest.ts` as `## Decisions` says, and print the same usage line from `report-submit.ts`. The new cases of `cstack/test/report.test.ts` check every point below.
- Refactor: none
- Commit message: feat(cli): record verdicts, stops, answers and the line "no new behaviour" with cstack report submit
- Depends on: 1

**The cases of `cstack/test/report.test.ts`.** Write them in a new `describe` block, and write the first one first. `report submit stop --moment before-code --topic architecture` records a verdict with the moment `before-code`, the value `stop`, a time and the text. It also opens stop 1 with the topic `architecture`, the moment `before-code`, the text as its question and a time. It prints the line of `## Decisions`. See this case fail before you change the code. `report submit answer` then closes stop 1 with an answer that holds a time and the text. `answer` with no stop that waits exits with 1, prints the message of `## Decisions`, and leaves the bytes of `state.json` unchanged. `stop` without `--topic` exits with 2, and so does `go` without `--moment`, and the state does not change. `go --moment after-build` and `send-back --moment before-code` record a verdict each and open no stop. `question --topic advisor-failed` opens a stop with no moment. `stop --moment before-code --topic advisor-failed` exits with 2. `no-new-behaviour` records its reason and its time, and a second one exits with 1 and leaves the state unchanged. Each of the six new kinds works in a run whose state has no plan path. Each also works in a run whose plan path names a file under `docs/plans/` that does not exist, which shows that no new kind reads it. Write those states with `writeState()` in the test code, never with a shell heredoc. The topic `naming`, the moment `during-build`, and the kind `maybe` with `--moment before-code` each exit with 2. Each message names the allowed words, the bytes of `state.json` stay the same, and no `reports/` folder appears. `--moment` with `question` or `done`, and `--topic` with `go` or `answer`, exit with 2. An empty or blank text for each new kind exits with 1 and writes nothing. A `question` whose text holds shell syntax is stored byte for byte and runs nothing. From a folder that is not a git repository, `report submit stop --moment before-code` exits with 2 with the message for a missing topic, which shows that the words are checked before git.

**The cases that change.** The case "refuses an unknown kind and lists the four kinds" now expects exit code 2 and every one of the eleven kinds. Rename it so that its title says so. The case "exits with 2 for --plan, which this command no longer takes" expects the new usage line. Line 66 of `cstack/test/manifest.test.ts` expects the new usage line. The cases of `checkReport()` stay as they are, because `checkReport()` still refuses an unknown kind by itself.

**The checks before the commit.** Run `cstack/test/report.test.ts`, `cstack/test/run-state.test.ts`, `cstack/test/manifest.test.ts`, `cstack/test/cli.test.ts`, `cstack/test/manifest-implemented.test.ts` and `cstack/test/marker-warning.test.ts`. Then run `npm run typecheck` and the whole suite in `cstack/`, with a shell timeout above two minutes. Wait for every test run to end before you report.

### Unit 3: Describe the new kinds of cstack report submit in the README

- Minimum code: In `README.md`, replace the item of the list of commands that starts with "`cstack report submit <kind>` reads the text of a helper's report on standard input." with the item below, word for word. No test checks the words of the README, so a run of `cstack/test/fixtures-public.test.ts` is enough before the commit.
- Refactor: none
- Commit message: docs: describe the new kinds of cstack report submit in the README
- Depends on: 2

The new item of `README.md`, on one line: "- `cstack report submit <kind>` reads the text of a report on standard input. It saves a report of the kind `done`, `needs-decision`, `failed` or `published` only when the plan and git prove it. The kind `independent-review` is for the independent reviewer. It saves the report, runs the whole test suite with the `all` test command of the settings, saves the result, and prints the path of the saved file. It exits with 1 when the tests fail or reach nine minutes. Six more kinds write a record into `state.json`, the run state, and they never read the plan. The CTO advisor is the agent that reads the approach before the code and the branch after the build. The kinds `go`, `stop` and `send-back` record its verdict, and each one needs `--moment before-code` or `--moment after-build`. The kind `stop` also needs `--topic <topic>`. It opens a stop, which is a question that waits for your answer, and the report text is that question. The kind `question` opens a stop that comes from no verdict, and it needs `--topic <topic>`. The topics are `architecture`, `shared-structure`, `complexity`, `security`, `blocked` and `advisor-failed`. The topic `advisor-failed` goes only with `question`, after a failed CTO advisor. The kind `answer` records your answer to the oldest stop that waits, and it exits with 1 when no stop waits. The kind `no-new-behaviour` records that the ticket adds no new behaviour, with the report text as its reason. A second one exits with 1. Each of these six kinds needs a text that is not empty. A wrong kind, moment or topic exits with 2 and writes nothing."

## Documentation duties

- The README: applies, written to `README.md`, where the item of `cstack report submit` describes the new kinds and options.
- The comment on the ticket and on the tickets that build on it, #255 to #260: applies, written to GitHub issues #254, #255, #256, #257, #258, #259 and #260. The comment gives the JSON names of the records and the new usage line.
- ADR-ART-B: does not apply, because the build follows it as it is. When a detail of it proves wrong, the change and its reason go into the record in a commit of its own, as scope point 10 says.
- The specification page: does not apply, because no user story changes.
- Release notes: does not apply, because no version is released before A3.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: two writes of the state at once
The new kinds read `state.json`, add a record and write the whole file back, as `cstack next` already does for the phase times. Nothing locks the file between the read and the write. Should this ticket keep it that way, or add a lock around every write of `state.json`?
- For: the user
- Answer: no lock, as today. The user picked the recommended option, through the coordinator, on 2026-12-16

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes (2026-12-16): the changed symbols are `RunState` (new optional fields), the new lists and types in `run-state.ts`, `waitingStop()`, `recordBranches()`, the usage line and the options of `report submit`, and the new module `report/records.ts`. Dependents found: `report-submit.ts`, `manifest.ts`, `checkReport()` (unchanged, still refuses an unknown kind by itself), the tests `report.test.ts`, `run-state.test.ts`, `manifest.test.ts`, `cli.test.ts`, `manifest-implemented.test.ts`, `marker-warning.test.ts`, and the guides and prompts that mention `report submit` with `--run` only (they stay right, since the new options are optional). The full suite and the type check passed after unit 2.
Correctness review: no finding. Each of the five negative criteria has code that enforces it and a test that fails without it.
Security review: no finding. Text is stored as JSON only and never run. Words are checked against fixed lists before stdin and git. Noted, not changed: any agent can record any kind, which ADR-ART-B decides on purpose (no hook rule).
Conventions review: one finding. The answer branch found the waiting stop by its own `find` instead of `waitingStop()`. Fixed in the fix commit.
Simplicity review: the same reuse finding (fixed), and the empty-text check that ran twice (the copy in `applyRecord` removed, fixed). Declined: turning `VERDICTS` into a plain type, because the plan asks for the list; making `ALL_KINDS` private, too small to matter.
Test-strength notes, not changed: the "state does not change" cases compare bytes and cannot see a needless rewrite of equal bytes; the plan-not-read case uses a missing file, not a malformed one.
Independent review: no change made. Judgment calls for the pull request: an unknown kind now exits with 2 instead of 1, so the old `report.test.ts` and `manifest.test.ts` fail on the new code in the old-test check of `cstack publish`; `state.json` has no lock, as the user decided; `readState()` does not check the shape of the new fields, so a hand-edited `stops` that is not a list ends in a raw error instead of exit code 3; `recordBranches()` has no caller until #262.

## Briefing

### What you should know about what was built

The branch adds the five records to the run state and the six new kinds of `cstack report submit`, as ADR-ART-B describes them. It does what the ticket asks. Each acceptance case and each of the five negative criteria has a test, and the three changed test files pass (97 cases) when I ran them again. Nothing needs your decision before the pull request opens, apart from the merge, which stays yours.

**What to watch.**

- In the pull request, expect failures in the check that runs the old tests on the new code. The old `report.test.ts` expects exit code 1 for an unknown kind, and the old `manifest.test.ts` expects the old usage line. Both changes are on purpose.
- A verdict `stop` and the stop it opens are linked only by the same time and the same moment, because the verdict holds no stop number. The ticket that switches the run to four phases (#262) must pair them that way, or add the number before A3, while a rename is still free.
- `readState()` does not check the shape of the new fields. A hand-edited `state.json` with a broken `stops` ends in a stack trace instead of a clean exit code 3. Only a hand edit can cause it.

#### Details

`cstack/src/run-state.ts` gains the lists `MOMENTS`, `VERDICTS` and `TOPICS`, the record types, the five optional fields of `RunState`, `waitingStop()` and `recordBranches()`. The new module `cstack/src/report/records.ts` holds `checkWords()`, which checks the kind, the moment and the topic, and `applyRecord()`, which reads the state, adds one record and writes it back. `cstack/src/commands/report-submit.ts` calls `checkWords()` before it reads standard input or git, refuses an empty text for a new kind, and sends the new kinds to `applyRecord()` without calling `planOfRun()`. The manifest entry has the new usage line, the flags `--moment` and `--topic`, and the tickets 16 and 254. The build follows the plan and every assumption under `## Decisions`: an unknown kind exits with 2, `--moment` and `--topic` go only with their kinds, `stop --topic advisor-failed` exits with 2, and `answer` closes the waiting stop with the lowest number. I reran `cstack/test/report.test.ts`, `cstack/test/run-state.test.ts` and `cstack/test/manifest.test.ts`, and all 97 cases passed. The executor notes that the implementer of unit 1 wrote code and tests together, so nobody saw those cases fail first. This does not weaken the proof at the push, because `cstack publish` proves the ticket with the cases of unit 2, starting with `stop --moment before-code --topic architecture`, which fail on the old code.

Question 1, two writes of the state at once, was answered "no lock, as today" by the user on 2026-12-16, and the code follows it: `applyRecord()` reads the state at line 44 of `records.ts` and writes it at line 75 with nothing that waits in between, and `recordBranches()` does the same. The point that any agent can record any kind, including an answer of the maintainer, stays unenforced on purpose. The comments left on #255 to #260 say it in one sentence, so the tickets that write the prompts and the checks know it. The JSON names match ADR-ART-B (lines 42 to 50) and did not change, so ADR-ART-B needed no edit.

`cstack publish` runs the old version of each changed test file on the new code. The old case "refuses an unknown kind and lists the four kinds" of `cstack/test/report.test.ts` (now renamed, line 257) expects exit code 1, and the old line 66 of `cstack/test/manifest.test.ts` expects the old usage line. Both will fail, and both failures are the intended change. The pull request should say what `cstack publish` really printed and explain each failure in one sentence, as `## Decisions` already asks.

`applyRecord()` uses one `time` value (line 46 of `records.ts`) for the verdict (line 52) and for the stop (line 56), and writes both in one write (line 75). The verdict carries no stop number. Point 3 of the ticket that switches the run to four phases (#262) needs "the newest verdict with the moment `before-code` is `stop` and its stop has an answer", so it must find the stop of a verdict. Three ways work. It can match the equal time and moment, which is exact because the same value is written twice. It can take the last stop that carries that moment, which also works because only a verdict opens a stop with a moment. Or it can add a `stop` number to `VerdictRecord` and update ADR-ART-B, which costs nothing before A3 because no release comes before then (decision 9 of epic #245). I rejected changing it in this ticket, because ADR-ART-B fixes the fields of a verdict and the pairing works as it is. By default, #262 chooses. The documentation duties list comments on #255 to #260 but not on #262, and the body of #262 does not say how to pair them. This gives a new question, which is non-blocking because this ticket is complete and correct whatever the answer. For the user, word for word: "Should a verdict `stop` hold the number of the stop that it opens, so that the ticket that switches the run to four phases (#262) can pair them without comparing times? I recommend leaving this choice to #262. It can add the field and update ADR-ART-B before A3, with no migration."

`readState()` returns the parsed file as it is once the format is right (`cstack/src/run-state.ts`, line 256). If a hand edit makes `stops` something other than a list, the spread in `applyRecord()` throws a `TypeError`. `failWith()` in `cstack/src/commands/errors.ts` throws any unknown error again, so the user sees a stack trace instead of a message with exit code 3. The independent reviewer noted this too. Only a hand edit of `state.json` can cause it, so I did not ask for a change. The tickets that read the records, for example to count the stops, can treat a field of the wrong shape as missing.

I checked security and authorization, data model lock-in, scale and performance, failure modes and rollback, UX edge cases, operations and cost, reversibility and hidden coupling beyond the points above, and found nothing more in them for this ticket.

## Non-blocking questions

- For the user: Should a verdict `stop` hold the number of the stop that it opens, so that the ticket that switches the run to four phases (#262) can pair them without comparing times? I recommend leaving this choice to #262. It can add the field and update ADR-ART-B before A3, with no migration.
  Answer: leave this choice to #262, the recommended option. The user, through the coordinator, on 2026-12-16.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): record stops, verdicts and answers in the run state

````markdown
## What this adds

The run state of `cstack` can now remember every stop, every answer and every verdict of a run. A stop is a moment when the run waits for the maintainer. A verdict is the decision of the CTO advisor: go on, stop, or send back. The state also holds the two branches of the run and the note that a ticket adds no new behaviour. The format stays `cstack-run/2`, and an older state file without these fields still reads as a run with no stop, no verdict and no branch.

The agents write these records with six new kinds of `cstack report submit`: `go`, `stop`, `send-back`, `question`, `answer` and `no-new-behaviour`. The options `--moment` and `--topic` carry the words that ADR-ART-B fixes. None of these kinds reads the plan file, so they work in a run that has no plan.

## Key decisions

- `state.json` has no lock. Each record reads the file fresh and writes it back at once, as `cstack next` already does. The maintainer decided this.
- Every wrong word on the command line exits with 2 and writes nothing, and this now includes an unknown kind, which exited with 1 before.
- A refusal of a record, such as an `answer` when no stop waits or a second `no-new-behaviour`, exits with 1 and leaves the file as it was.
- `recordBranches()` exists, but no command calls it yet. #262 makes `cstack next` call it.

## Files touched

`cstack/src/run-state.ts`, `cstack/src/report/records.ts` (new), `cstack/src/commands/report-submit.ts`, `cstack/src/manifest.ts`, `README.md`, and the tests `report.test.ts`, `run-state.test.ts` and `manifest.test.ts`. The plan is `docs/plans/2026-12-16-254-record-stops-verdicts-and-answers-in-the-run-state.md`.

## What to expect from the check of old tests

The old `report.test.ts` expects exit code 1 for an unknown kind, and the old `manifest.test.ts` expects the old usage line. This branch changes both on purpose. The section of the checks below gives what `cstack publish` really printed.

## Review

Four reviewers and an independent reviewer found no bug. One finding was fixed: the `answer` kind now uses `waitingStop()`, and the empty-text check runs once. Judgment calls from the independent review: `readState()` does not check the shape of the new fields, so a hand-edited `stops` that is not a list ends in a raw error instead of exit code 3. Any agent can record any kind, because ADR-ART-B adds no hook rule.

## Answered questions, not needed for this pull request

- For the maintainer: Should a verdict `stop` hold the number of the stop that it opens, so that the ticket that switches the run to four phases (#262) can pair them without comparing times? I recommend leaving this choice to #262. It can add the field and update ADR-ART-B before A3, with no migration.
  Answer: the maintainer chose to leave this choice to #262, on 2026-12-16.

Fixes #254
````

## Documentation

- `README.md`: the item of `cstack report submit` describes the new kinds and options (commit c3047ddf).
- GitHub issue #254: a comment that waits for the pull request link, posted by `cstack publish`.
- GitHub issues #255, #256, #257, #258, #259 and #260: one comment each with the JSON names of the records and the new usage line.
- ADR-ART-B, the specification page and the release notes: not changed, as the plan says.

## Executor notes

- Unit 1: the implementer wrote the code and tests together, so it never saw the new cases fail first, which the brief asked for.
- Unit 2: the implementer changed `README.md`, which the unit does not name, so the old sentence would not become wrong. Unit 3 then replaced that item with the planned text.
- `cstack/node_modules` was missing in the worktree, so I ran `npm ci` in `cstack/` before the first unit. It worked.
- The first full run of the independent reviewer hit two five-second timeouts on a busy machine; both files passed alone and a second full run passed.
- The built `cstack/dist` is older than the source, so an implementer read the plan with the installed binary or straight from the file.

## Hand-off log

- 2026-12-16: the executor moved ticket #254 to "in progress" with `cstack tracker move`, committed the plan file, and built units 1 to 3 with fresh implementers (commits 771fc42, 2b95cfc, c3047ddf). The full test suite and the type check passed after unit 2.
- 2026-12-16: the executor ran review, independent review, documentation (comments on #254 to #260), briefing and the pull request draft. The branch needed no update from `main`. The fix commit is the one after unit 3 (`fix(cli): reuse waitingStop ...`).

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

Nothing needs your decision before the plan. ADR-ART-B already settles the shape of the records.

**I will do this unless you say no.**

- I keep `state.json` without a lock, which answers question 1. Each new kind reads the file and writes it back at once, through a temporary file and a rename, as `cstack next` does today. A write is lost only if two commands write within the same few milliseconds, and a session and its helpers take turns.

**I checked it myself.**

- The hook already lets through a call that is one single `cstack` command, so the new kinds need no new hook rule.
- The only other writer of `state.json` is `cstack next`, and it reads the file again just before each write, so it never erases a stop recorded in between.

**Good to know.**

- `cstack` cannot tell which agent runs `report submit`, so today any agent could record a `go` or an answer of the maintainer. This ticket only records. The hook already knows the role of the caller, so the ticket that checks the verdicts (#262) could limit each kind to its role.
- The JSON field names become the contract of six tickets (#255 to #260). They can still be renamed without a migration until the next release, and no release comes before A3.

#### Details

Question 1, two writes of the state at once, is blocking because a lock would change what this ticket builds, and the run can answer it by reading the code. I agree with the recommended answer of no lock, and I count it as answered once the developer does not object to it. Each writer reads fresh and writes at once: `update()` in `cstack/src/run-progress.ts` (lines 71-76) calls `readState()` then `writeState()` with nothing that waits in between. `writeFileAtomic()` in `cstack/src/run-state.ts` (lines 150-155) names its temporary file after the process id and renames it, so a reader never sees half a file. `writeState()` is called only from `run-progress.ts` line 75 and from `createRun()` in `run-state.ts`, and `cstack next` (`cstack/src/commands/next.ts`, lines 179-181) reads the state again after `markDone()` instead of writing a copy it held. I rejected two other options. A synchronous lock through `openSync(path, "wx")` would be new code for a case that a run does not produce, and `withCommitLock()` cannot be reused because it is asynchronous (`cstack/src/commit-lock.ts`, line 89) while `markStarted()` and `markDone()` are synchronous. One file per record would remove the race entirely. `saveInFolder()` in `cstack/src/report/reports.ts` already saves reports that way, with a hard link that never overwrites. But ADR-ART-B puts the records in `state.json`, so that choice is locked. If nobody decides, there is no lock. The cost of a lost write would be a stop missing from the state, which only two writers at the same moment can cause.

The hook needs no change. `checkBash()` in `cstack/src/hook/run-records.ts` (line 62) allows a call that is one `cstack` command, and a pipe such as `printf ... | cstack report submit answer` names no run folder, so that rule does not see it. This is non-blocking.

Who may write each record is non-blocking for this ticket, because the ticket only records and the work is correct whatever the answer. ADR-ART-D says that the lead session records an answer (line 65) and ADR-ART-C says that the builder records its question (line 64). No record says who records a verdict, and nothing stops a builder from recording `go` itself or a sub-agent from recording an answer. The protection "the CTO advisor reads the approach before the code" then rests on the prompts alone. The hook already derives the role of the caller from `agent_type` and `agent_id` (`cstack/src/hook/input.ts`, lines 21-28), and a rule can answer by role (`cstack/src/hook/rule.ts`, lines 39-71). So the ticket that writes the prompt of the CTO advisor (#256) or the ticket that checks the verdicts (#262) could limit `answer` to the main session and each verdict to the role that gives it. If nobody decides, any agent can record any kind.

The JSON names `stops`, `verdicts`, `noNewBehaviour`, `branch` and `targetBranch` and the fields inside them become what #255 to #260 read. ADR-ART-B (Consequences, line 78) and decision 9 of epic #245 say that no version is released before A3, so a rename until then costs an edit of those tickets and no migration. This is non-blocking.

I agree with the assumptions written under `## Decisions`. An unknown kind exits with 2, like any wrong word. `--moment` and `--topic` are accepted only with their kinds. `stop --topic advisor-failed` is refused, as ADR-ART-C (line 56) implies. `answer` closes the oldest waiting stop, as scope point 5 says. The old case "refuses an unknown kind" of `cstack/test/report.test.ts` (line 257) will fail when `cstack publish` runs it on the new code, which the code mapping already lists as information for the pull request.

I checked scale and performance, failure modes and rollback, UX edge cases, operations and cost, and reversibility beyond the field names, and found nothing in them for this ticket.

### Open questions and answers

ADR-ART-B, the ticket and its two comments settle almost everything. The only point left open is two writes of the state at once, because the guide treats what happens when two processes run at once as a question that needs an answer before the plan.

- Blocking question 1, two writes of the state at once. Recommended answer: no lock, as today. Checked answer: each writer reads the state fresh and writes it back at once, with nothing in between that waits (`cstack/src/run-progress.ts`, lines 71-76, and the new functions will do the same). The write goes through a temporary file named after the process and a rename, so a reader never sees half a file (`cstack/src/run-state.ts`, lines 150-155). A write is lost only when two processes do this within the same few milliseconds. In a run, the lead session and its helpers take turns, so that does not happen. A lock would also have to cover `cstack next`, whose `markStarted()` and `markDone()` are synchronous today, while `withCommitLock()` is asynchronous (`cstack/src/commit-lock.ts`, line 89).
  Answer: the user picked "no lock, as today", the recommended option, through the coordinator on 2026-12-16. The user also confirmed the five negative criteria as they are.

The other open details have an obvious default. They are written under `## Decisions` as assumptions not asked.

### Architecture options
