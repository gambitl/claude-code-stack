# Plan: #253 — A1-3: Take the page of a run and its visuals, and check the fixed places and the facts

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-16
Ticket: https://github.com/gambitl/claude-code-stack/issues/253
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/page-save
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-16T12:12:30+01:00
Ready for review at: 2026-12-16T12:44:54+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Give the agents one command that stores the short page of a run with its pictures, and that refuses a page whose fixed parts are badly written.

- **What the title means**: The page is the short text that replaces the plan file. The lead session, which is the agent session where the maintainer starts a run, writes it in markdown, a plain text format with light marks for headings and lists. A visual is a picture that goes with the page. It is a chart or a diagram in SVG, a picture format written as text, or the sketch of a screen as a small web page. The fixed places are the three parts of the page that `cstack`, the command-line tool of this repository, reads. They hold the facts with their proof, the decisions that the agents took alone, and the text of the pull request. A pull request is the request to merge the code. A sourced fact is a fact that comes with its proof, such as a line of code quoted as it is.
- **Why we are doing it**: Only `cstack` may write in the folder of the run records, so the agents need a command to store the page there. A badly written fixed place would let a wrong fact or an empty pull request text slip through. The check of the facts is one of the five protections of the project.
- **For the user**: The maintainer can trust that each fact on the page points to a real line of code. The later tickets read the page from one known place.

**Goal.** This ticket adds the command `cstack page save`, which checks the page and its visuals and stores them in the run folder. It also moves the check of the source of a fact out of the plan code, so that the page can use it. The page itself is new: nothing stores or reads one yet.

### Where things are today (read first)

* **The facts of the plan**: `cstack/src/plan/read.ts` → `FactSource` and `PlanFact` (lines 139-147) describe a fact. `readSource()` (543-559) reads the two forms of a source. One is a file and a line with its quoted text, and the other is `the user, on <YYYY-MM-DD>`. `readFacts()` (561-585) reads the lines `- <the fact> Source: <the source>`. `pathProblem()` (353-368) refuses an unsafe path, and `realDate()` (603-608) checks a date.
* **The check of a source**: `cstack/src/plan/approval.ts` → `factProblems()` (18-37) and `fileProblem()` (39-64) check each source. The file must be a regular file, inside the repository and outside the git folder. Its line must hold the quoted text. Each message starts with "The fact at line N of the plan:" (21). `cstack next --done plan` calls it (`next.ts` lines 9 and 168). `cstack/test/plan/approval.test.ts` tests it from line 43 and from line 117.
* **The form in the template**: `cstack/skills/resolve-issue/templates/plan.md` line 44 gives the form of a fact.
* **The scan and the pull request text**: `read.ts` → `scan()` (204-247) finds the headings and skips code blocks and comments. `readPullRequest()` (659-675) reads a line `Title: <title>`, then a body in a block that opens with four backticks and the word markdown.
* **The hook**: `cstack/src/hook/run-records.ts` → `checkFile()` (50-54) refuses an agent's Edit or Write in the folders that `protectedFolders()` (32-35) gives. Its reason, `WRITE_REASON` (8-9), says that only cstack writes those records, and it does not name the page.
* **The run folder**: `cstack/src/run-state.ts` → `runFolder()` (135-138) gives `<common git folder>/cstack/runs/<name>/`. Git keeps its hooks in `<common git folder>/hooks/`, inside the same git folder. `writeFileAtomic()` (146-151) writes through a temporary file and a rename. #252 names the run after its ticket, adds `--run <name>`, and adds the run lookup that every run command uses.
* **The commands**: `cstack/src/manifest.ts` lists every command (49-220). `cstack/src/cli.ts` → `HANDLERS` (51-83) maps the first word of a command to its code, and `dispatchSubcommand()` (122) serves a group such as `report`. `cstack/test/manifest.test.ts` (113-116) counts the built commands. `cstack/test/cli.test.ts` (278-285) and `cstack/test/manifest-implemented.test.ts` (47-50) run each command with an unknown option and expect exit code 2.
* **The record it replaces**: `docs/decisions/ADR-PTP-B-plan-format-version-4.md` describes version 4 of the plan format. Line 3 of `docs/decisions/ADR-RLC-A-plan-format-version-3.md` shows how a replaced record is marked.
* **Specification**: US-1 of `docs/projects/agents-run-the-ticket.md`, AC1, AC2, AC6, AC7 and the second negative criterion. US-2, AC1 to AC4 and the negative criterion. Section 9, question 6 (line 268) and question 8 (line 270). After the specification, the maintainer decided that each visual is a separate file in the run folder, which the page refers to. `cstack` then builds one HTML file from the page and its visuals.

### Scope

1. Move the check of a source to a neutral module, `cstack/src/facts.ts`. Move the type of a source, `readSource()`, `pathProblem()`, `realDate()`, `factProblems()` and `fileProblem()`. A source gains a third kind, the ticket. `factProblems()` takes the name of the file that holds the facts, so that its messages say "of the plan" or "of the page". The plan reader and `cstack next --done plan` keep calling it until #263, and their messages stay word for word.
2. Write the page reader in `cstack/src/page/read.ts`. The page is free markdown with three fixed places. Each fixed place is a level-2 heading with a fixed English name, and it appears once.
   - `## Sourced facts` holds one line per fact, `- <the fact> Source: <the source>`, or the word `none`. A source is a file and a line, `` `<path>`, line <n>: "<the quoted text>" ``, as in the plan. A source can also be `the ticket <key>`, or `the user, on <YYYY-MM-DD>` (US-2 AC2). The specification wrote "the maintainer, on", but this ticket keeps the existing form on purpose. Other teams use the skill, and the current parser already reads that form.
   - `## Decisions taken alone` holds one line per decision, `- <the decision>`, or the word `none`.
   - `## Pull request` holds the words `not yet`. Once the text exists, it holds a line `Title: <title>` and the body in a block that opens with four backticks and the word markdown, as the plan does today.
3. Keep these three headings in English in every language of the page, because cstack finds them by their names (US-1 AC6). A heading inside a code block does not count. Every other part of the page is free prose. The reader returns the facts, the decisions, the pull request text and the visuals. When the page is badly written, it returns every problem with its line and the name of its fixed place.
4. Take what the page reader needs from `scan()` and `readPullRequest()` into the page module or into a shared one, so that #263 can delete `read.ts` whole.
5. Read each visual from a line `![<title>](<file name>)` outside a code block. The file name ends with `.svg` or `.html`, and the file sits in the same folder as the page. The CTO review below fixes the rule of the name.
6. Add the command `cstack page save <file> [--run <name>]`. It reads the page at `<file>` and the visuals next to it, and it checks them. It stores them in `<run folder>/page/`, the page as `page.md` and each visual under its own name. It finds its run through the run lookup of #252, with `--run <name>` or with the current run of the worktree.
7. Make a new save replace the page and all its visuals together. cstack removes a stored visual that the new page no longer names. `page save` refuses a badly written page with exit code 1, and it lists each problem with its line. It also refuses a visual whose file is missing or is not a regular file. It exits with 3 when the run does not exist. It checks its arguments before it reads git, and it prints what it stored.
8. Add the command to `manifest.ts` with its usage line, and to `HANDLERS` in `cli.ts` as the group `page`. Raise the count of built commands in `manifest.test.ts` by one.
9. Check the form of each fact in `page save`, but not its source. A fact can stop being true once the build changes its line, and the agents save the page again during the build and the delivery. Export the function that runs `factProblems()` on the facts of a page, and test it here. #262 calls it at the end of the check phase (US-2 AC3 and AC4).
10. Name `cstack page save` in `WRITE_REASON` of `run-records.ts`. An agent whose Write of the page is refused then learns which command to use (US-1 AC1).
11. Write ADR-ART-A, "The page replaces the plan file", in `docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md`. It records the three fixed places and their forms, the three forms of a source, and the visuals. It records that the page lives in the run folder and changes only through `cstack page save` (section 9, question 6). It says that an agent writes its draft of the page outside the worktree, such as in the temporary folder of the system, so that the draft never shows in `git status`. It records that the page has no size limit (question 8). It records the rules of the HTML file that #255 builds. All text is escaped, each SVG is shown as an image, and each sketch sits in a frame that cannot run a script. A policy in the file forbids every script and every network access. Mark ADR-PTP-B as replaced by it, as line 3 of ADR-RLC-A does, and say that the plan file stays in use until #263 removes it.

### Acceptance (TDD)

* `cstack/test/page/read.test.ts`: a page whose fact has no `Source:` is refused, and the message names its line and the place `## Sourced facts`. This case fails first. A page with the three places in their forms gives its facts, its decisions and its pull request text. A page without `## Decisions taken alone` is refused, and the message names that place (US-1, second negative criterion). A fixed heading inside a code block does not count. A page written in French with the three English headings is read. The sources `the ticket #245` and `the user, on 2026-12-15` are read.
* `cstack/test/facts.test.ts` takes the cases of `factProblems()` from `cstack/test/plan/approval.test.ts`. A fact of a page whose quoted text differs from its line is refused, and its message says "of the page". The messages for the plan stay word for word.
* `cstack/test/page-save.test.ts`: a page with `chart.svg` and `sketch.html` next to it is stored with both files. A second save without `chart.svg` removes it. A missing visual is refused with exit code 1. A run that does not exist gives exit code 3. An unknown option gives exit code 2 before git runs.
* `cstack/test/hook.test.ts`: the refusal of a Write in the run folder names `cstack page save`.
* `cstack/test/manifest.test.ts`, `cstack/test/cli.test.ts` and `cstack/test/manifest-implemented.test.ts` pass with the new command.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: a fact whose quoted text differs from its line is refused, even when the file and the line exist (US-2).
* Negative: a visual named `../../../../hooks/pre-commit.html`, `sub/chart.svg` or `.hidden.svg` is refused, and cstack writes no file anywhere.

**Size: M** · Blocked by: #230, #252 · Feeds: #255, #256, #257, #258, #259

---

### CTO review — A name from the page never chooses where cstack writes (2026-12-15)

1. A visual has a plain file name. It uses only letters, digits, dots, dashes and underscores, it starts with a letter or a digit, and it ends with `.svg` or `.html`. cstack refuses any other name. The run folder sits inside the git folder, which also holds `hooks/`. A name with `..` could write a git hook, which git would then run at the next commit.
2. cstack writes only inside `<run folder>/page/`, and only through a temporary file and a rename. So a link that someone planted there is replaced, never followed.
3. The page carries no format line of its own. When a later version changes a fixed place, it moves the format of the run state instead. That way, the version check of ADR-SIC-B also covers the page. The lead session also has one line less to get right.



### Decisions already taken upstream

From epic #245, "Agents run the ticket" (https://github.com/gambitl/claude-code-stack/issues/245), section "Open questions and decisions":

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

The ADRs that the epic and this ticket name:

- [ADR-ART-B, "What the run state holds"](../decisions/ADR-ART-B-what-the-run-state-holds.md), written by #252. It amends ADR-SIC-B.
- [ADR-ART-C, "When a run stops for the maintainer"](../decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md), written by #251.
- [ADR-ART-D, "The shape of a run"](../decisions/ADR-ART-D-the-shape-of-a-run.md), written by #251.
- [ADR-MFR-A, "Results of the baseline measure"](../decisions/ADR-MFR-A-results-of-the-baseline-measure.md).
- [ADR-PTP-B, "Plan format version 4"](../decisions/ADR-PTP-B-plan-format-version-4.md). This ticket marks it as replaced by ADR-ART-A.
- [ADR-RLC-A, "Version 3 of the plan format"](../decisions/ADR-RLC-A-plan-format-version-3.md). Its line 3 shows how a replaced record is marked.
- [ADR-SIC-B, "Where the run state lives and how its formats are versioned"](../decisions/ADR-SIC-B-run-state.md). Its version check also covers the page, as the CTO review of the ticket says.
- ADR-ART-A, "The page replaces the plan file", does not exist yet. This ticket writes it in `docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md`.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. `cstack/test/page/read.test.ts`: a page whose fact has no `Source:` is refused, and the message names its line and the place `## Sourced facts`.
2. A page without `## Decisions taken alone` is refused, and the message names that place (US-1, second negative criterion).
3. A fixed heading inside a code block does not count.
4. A fact of a page whose quoted text differs from its line is refused, and its message says "of the page".
5. A missing visual is refused with exit code 1.
6. A run that does not exist gives exit code 3.
7. An unknown option gives exit code 2 before git runs.
8. Negative: a fact whose quoted text differs from its line is refused, even when the file and the line exist (US-2).
9. Negative: a visual named `../../../../hooks/pre-commit.html`, `sub/chart.svg` or `.hidden.svg` is refused, and cstack writes no file anywhere.

## Dependencies

clear

## Code mapping

The line numbers below are those of `main` at commit `a7df15d9`, after the merge of #252.

**The fact check today.** `cstack/src/plan/read.ts` holds the type `FactSource` (lines 139-141) with two kinds, `file` and `user`, and `PlanFact` (143-147). `pathProblem()` (353-368) refuses an unsafe path, and its messages talk about "a unit path". `readSource()` (543-559) reads the rest of a line after ` Source: `, and `readFacts()` (561-585) tries each ` Source: ` of the line until one gives a whole valid source. `realDate()` (603-608) is exported, and `readQuestions()` (653) also uses it. `cstack/src/plan/approval.ts` holds `factProblems(root, facts)` (18-37), `fileProblem()` (39-64) and `leaves()` (67-70). Each message starts with `The fact at line ${fact.line} of the plan:` (line 21). `changeProblems()` (6-15) stays in `approval.ts`, and `cstack/src/phases.ts` line 2 imports it.

**The callers of the fact check.** `cstack/src/commands/next.ts` imports `factProblems` at line 8 and calls `factProblems(located.root, plan.facts)` at line 171, only when the phase `plan` closes. `cstack/test/next.test.ts` lines 225-227 expect the plan message word for word. `cstack/test/plan/approval.test.ts` tests `factProblems()` in two `describe` blocks, from line 43 and from line 117. It loads the function with `await import("../../src/plan/approval.js")` at line 36. Its third block, from line 172, tests the close of the plan and stays. `cstack/test/plan/read.test.ts` tests the facts of the plan from line 477.

**The scan and the pull request text.** `scan()` in `read.ts` (204-247) finds the headings, skips the lines of a code fence and of an HTML comment, and reports a fence that never closes. `contentLines()` (344-351) gives the lines of a section that are neither blank nor comments. `readPullRequest()` (659-675) reads a line `Title: <title>` and a body between a line of four backticks with the word markdown and a line of four backticks. Its two messages say "The pull request section needs a line `Title: <title>`." and "The pull request body needs a block that opens with four backticks and the word markdown, and closes with four backticks.". The plan reader keeps these messages word for word.

**The run lookup of #252.** `locateRun(cwd, runFlag)` in `cstack/src/run-locate.ts` (46-66) returns the root, the run name, the run folder and the state. It throws a `RunLocationError` with exit code 2 when there is no `--run` and no current run, and with exit code 3 when the run does not exist. `readState()` in `cstack/src/run-state.ts` (180-208) refuses a run of `cstack-run/1` with a `RunStateError` of exit code 3, and it never changes that run. `runFolder()` (140-142) gives `<common git folder>/cstack/runs/<run name>`. `writeFileAtomic()` (150-155) writes through the temporary file `${path}.${process.pid}.tmp` and a rename, but `writeFileSync` with its default flag follows a link that sits at that temporary name. `failWith()` in `cstack/src/commands/errors.ts` (10-25) prints a `RunLocationError` or a `RunStateError` and returns its exit code.

**The pattern of a run command.** `cstack/src/commands/marker-fix.ts` is the closest small command. It parses its options with `parseArgs` and `strict: true` first, prints its usage line and returns 2 on an error. Then it calls `locateRun()` inside a `try`, and it ends a known error with `failWith(error, io, prefix)`.

**The command list.** `cstack/src/manifest.ts` lists the commands in `COMMANDS` (49-188). The helper `runCommand()` (43-47) adds `--run` to the flags of an entry. `cstack/src/cli.ts` maps the first word of a command to its code in `HANDLERS` (48-74), and `dispatchSubcommand()` (113-123) serves a group such as `report` or `marker`. `cstack/test/manifest.test.ts` line 113 expects 13 built commands. `cstack/test/cli.test.ts` (276-296) checks the usage lines, one handler per first word, and exit code 2 for an unknown option. `cstack/test/manifest-implemented.test.ts` (47-50) does the same for each built entry, and it checks that the command prints its own usage line, not the usage of its group.

**The hook.** `cstack/src/hook/run-records.ts` holds `WRITE_REASON` (8-9), `protectedFolders()` (32-35) and `checkFile()` (50-54). `cstack/test/hook.test.ts` (822-823) copies `WRITE_REASON` word for word and expects it in five refusals (853-929). `BASH_REASON` (10-11) lets a call through when the whole call is one `cstack` command, so `cstack page save <file>` passes the hook.

**The mentions of commands.** The scan of `cstack` command mentions reads only `cstack/skills/` and `cstack/guides/` (`cstack/test/helpers/command-mentions.ts`, `mentionScanApplies()`). The `## Commands` section of `README.md` (lines 79-96) describes each command in prose, and no test checks that it lists every command. `docs/decisions/` is read by no test.

**Patterns to follow.** A command prints through `io` and returns its exit code, and no code calls `process.exit()`. A command checks its arguments before it reads git. Tests build temporary git repositories with `mkdtempSync` and `git init`, and they create a run with `createRun()` or `writeState()`, as `cstack/test/run-locate.test.ts` does.

**Risks.** `cstack/src/manifest.ts` changed 29 times in the last 30 commits that touched it, and #254 changes it again next. So the new entry stays small and sits at the end of the run commands. `cstack/src/plan/approval.ts` was fixed six times for the bounds of the fact check (commit `f11d9294` keeps the check inside the repository and out of the git folder). So the move keeps the code of `fileProblem()` and `leaves()` as it is, and only the place name of the message becomes a parameter. When `cstack publish` runs the old `cstack/test/plan/approval.test.ts` and the old `cstack/test/hook.test.ts` on the new code, some of their cases will fail, because `factProblems()` leaves `approval.ts` and `WRITE_REASON` gains a sentence. This is information for the pull request, not a blocker.

**Governing decisions.** ADR-SIC-B and ADR-ART-B govern the run folder and the run state (`WHY:` at line 1 of `run-state.ts`). A run of `cstack-run/1` is refused and never changed. ADR-PVL-B governs the hook: it stops mistakes, not an agent that hides a path on purpose (`WHY:` at lines 6-7 of `run-records.ts`). ADR-PTP-B describes version 4 of the plan format, which ADR-ART-A replaces. The CTO review of the ticket fixes the name of a visual, the writes through a temporary file and a rename inside `<run folder>/page/`, and the absence of a format line on the page.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- Each message of the fact check starts with the place "of the plan", so the place name becomes a parameter. Source: `cstack/src/plan/approval.ts`, line 21: "const where = `The fact at line ${fact.line} of the plan:`;"
- `cstack next` runs the fact check only when the phase `plan` closes, with the repository root and the facts of the plan. Source: `cstack/src/commands/next.ts`, line 171: "...(closed === "plan" ? factProblems(located.root, plan.facts) : [])"
- The run lookup throws an error for a run that does not exist, and that error carries exit code 3. Source: `cstack/src/run-locate.ts`, line 60: "does not exist. Start it with cstack next --done ticket"
- Reading the state of a run of `cstack-run/1` throws an error and changes nothing. Source: `cstack/src/run-state.ts`, line 195: "if (data !== null && typeof data === "object" && (data.format as string) === "cstack-run/1") {"
- The run folder is `<common git folder>/cstack/runs/<run name>`. Source: `cstack/src/run-state.ts`, line 141: "return join(folders.commonDir, "cstack", "runs", runName(run));"
- `writeFileAtomic()` writes through a temporary file whose name only adds the process id, so a link planted at that name would be followed. Source: `cstack/src/run-state.ts`, line 152: "const temporary = `${path}.${process.pid}.tmp`;"
- `withCommitLock()` takes any lock path, so another command can use it with a lock file of its own. Source: `cstack/src/commit-lock.ts`, line 89: "export async function withCommitLock<T>("
- The manifest test counts 13 built commands today. Source: `cstack/test/manifest.test.ts`, line 113: "expect(COMMANDS.filter((c) => c.built)).toHaveLength(13);"
- The hook test copies the reason of a refused Write word for word. Source: `cstack/test/hook.test.ts`, line 823: "This cstack run refuses an Edit or a Write in the folder of its run records."
- The scan of command mentions reads only the skills and the guides, so a mention of `cstack page save` in `README.md` or in `docs/decisions/` is not checked against the manifest. Source: `cstack/test/helpers/command-mentions.ts`, line 49: "return place.startsWith("cstack/skills/") || place.startsWith("cstack/guides/");"
- `cstack tracker comment` refuses a file that it cannot read with exit code 1. Source: `cstack/src/commands/tracker-comment.ts`, line 111: "cstack cannot read the comment file"
- The lock creates its folder with a recursive `mkdirSync`, which follows a `page` folder that is a symbolic link. Source: `cstack/src/commit-lock.ts`, line 95: "mkdirSync(dirname(lockPath), { recursive: true });"
- The refusal message of the lock talks about a unit commit. Source: `cstack/src/commit-lock.ts`, line 122: "message: `Another unit commit holds the lock: unit ${holder.unit}, process ${holder.pid}.`,"
- The lock writes its own temporary file with a plain write, which follows a link planted at that name. Source: `cstack/src/commit-lock.ts`, line 59: "writeFileSync(temporary, body);"
- `cstack marker fix` passes the unit 0 to the lock. Source: `cstack/src/commands/marker-fix.ts`, line 108: "const locked = await withCommitLock(commitLockPath(root), 0, lockWaitMs, () => {"

## Decisions

- The decisions of this ticket are already made, in its body and its section "CTO review". Each visual is a separate file next to the page, and `cstack` stores it in the run folder. A visual has a plain file name. `cstack` writes only inside `<run folder>/page/`, through a temporary file and a rename. A source keeps the form `the user, on <YYYY-MM-DD>`. The page carries no format line of its own. The maintainer took these decisions on 2026-12-15, so do not ask about them again. (2026-12-16, from the brief of the run and the section "CTO review" of the ticket)
- The user leads like a CTO, without micromanagement. A ticket that reaches its pull request with no question is the normal case. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. The page is a shared structure, but the ticket already decides its shape. So ask only when you find something that the ticket did not foresee. (2026-12-16, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-16, from the brief of the run)
- This ticket adds cases that fail on the old code, starting with a page whose fact has no `Source:` in `cstack/test/page/read.test.ts`. So `## Implementation units` has no `No new behaviour:` line, and `cstack publish` proves the ticket with these cases at the push. (2026-12-16, from the brief of the run)
- `cstack publish` runs the old version of each changed or deleted test file on the new code. A failure there is information for the pull request, and it never blocks the push. The pull request says what `cstack publish` really printed, never a forecast, and explains each kind of failure in one sentence. (2026-12-16, from the brief of the run)
- When `cstack publish` exits with an error, follow the publish guide, and send the problem to the coordinator before you do anything else. Never fix `cstack` in this branch to get past it, and never publish with the build of this branch. (2026-12-16, from the brief of the run)
- Ticket #253 belongs to epic #245, "Agents run the ticket", in milestone A1, "The page and the run state". The specification is `docs/projects/agents-run-the-ticket.md`. Read the epic, user stories US-1 and US-2, and the comment on #253 before you plan. (2026-12-16, from the brief of the run)
- #252 has merged. A run now takes the name of its ticket key. `locateRun(cwd, runFlag)` in `cstack/src/run-locate.ts` finds a run and returns the repository root, the run name, the run folder and the state. `runName()` in `cstack/src/run-state.ts` cleans a run name. The run state is `cstack-run/2`. (2026-12-16, from the brief of the run and the comment on the ticket)
- Read ADR-ART-B in `docs/decisions/ADR-ART-B-what-the-run-state-holds.md` before you code. Never break one rule of it: a run of `cstack-run/1` is refused and never changed. (2026-12-16, from the brief of the run and the comment on the ticket)
- This ticket writes ADR-ART-A. Commit the decision record apart from the code. A commit that changes code, prompts or tests uses its layer label as scope, such as `feat(cli): ...`, and a fix after a review keeps that scope. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- The merges of #250 and #252 changed many of the files that the ticket names, so its line numbers have moved. Find each place by its content, never by its line number. (2026-12-16, from the brief of the run)
- #275 runs at the same time as this ticket, and it splits `cstack/test/publish.test.ts` into several files. Do not change `cstack/test/publish.test.ts` or `cstack/test/helpers/publish-env.ts`. If this ticket really needs to change one of them, tell the coordinator first. (2026-12-16, from the brief of the run)
- #254 starts after this ticket merges, and it changes `cstack/src/run-state.ts`, `cstack/src/manifest.ts` and `cstack/src/plan/read.ts` too. Keep the changes to these three files to what this ticket needs. #255, #256, #257, #258 and #259 build on the page reader. (2026-12-16, from the brief of the run)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. Never change `.cstack/settings.json` in this branch. (2026-12-16, from the brief of the run)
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
- Two tickets run on this machine at the same time, #275 and #253, so the machine is busier than usual. If a case passes its five-second timeout of vitest during a full run, run its file alone before you look for a bug. The full `npm test` takes about 90 seconds, so give it a shell timeout above two minutes. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- In the run of #252, GitHub refused the pull request that `cstack publish` tried to open, because its body was over 65,536 characters. This is a known bug of `cstack`. If `cstack publish` fails this way, stop and tell the coordinator. Never shorten the section of the checks by hand. (2026-12-16, from the brief of the run)
- In the run of #243, `cstack publish` listed test cases whose titles a loop builds as new cases that prove nothing. This is a known bug of `cstack`. If it happens, mention it in the pull request and go on. (2026-12-16, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts` on the new sentence, because the script does not cover them. (2026-12-16, from the conventions file `CLAUDE.md`)
- A command prints through the `io` argument of `run` and returns its exit code. No code calls `process.exit()`. A command checks its arguments before it reads git or starts another tool, and it prints its usage line exactly as `cstack/src/manifest.ts` writes it. (2026-12-16, from the conventions file `CLAUDE.md`)
- When the run ends, whatever the ending, report with one `worker_done` to the coordinator. Say the outcome in one sentence, give the path of the retrospective file, and say what the user still has to do. Stay available after it, because the coordinator may ask to update the branch after another pull request merges. (2026-12-16, from the brief of the run)
- `factProblems()` takes the name of the file that holds the facts, `plan` or `page`, as its third argument. Its messages then start with "The fact at line N of the plan:" or "The fact at line N of the page:". Every other word of the messages stays as it is today, so the messages for the plan stay word for word. (2026-12-16, an assumption not asked, from scope point 1 of the ticket)
- A source of the third kind has the form `the ticket <key>`, where the key is one word without spaces, such as `#245` or `ABC-12`. `readSource()` is shared, so a fact of the plan may use it too. `factProblems()` checks nothing for a ticket source. (2026-12-16, an assumption not asked, from scope points 1 and 2 of the ticket)
- The messages of `readSource()` and `pathProblem()` stay word for word, even where they say "a unit path". The page gets the same messages as the plan for a badly written source. (2026-12-16, an assumption not asked, from scope point 1 of the ticket)
- The page module never imports a file under `cstack/src/plan/`. `scan()` moves to a shared module that both the plan reader and the page reader import, so #263 can delete `cstack/src/plan/read.ts` whole. The page reader has its own reader of the pull request text, and the plan reader keeps its own with its messages. (2026-12-16, an assumption not asked, from scope point 4 of the ticket)
- A fixed heading counts only when its text is exactly `Sourced facts`, `Decisions taken alone` or `Pull request`, at level 2, outside a code fence and outside an HTML comment. A fixed place runs to the next heading of level 1 or 2. Each line inside it that is neither blank nor a comment must have the form of the place. So a sentence or a level-3 heading inside a fixed place is refused. (2026-12-16, an assumption not asked, from scope points 2 and 3 of the ticket)
- A fixed heading that appears twice is refused, and the message names the place and the line of the second heading. (2026-12-16, an assumption not asked, from scope point 2 of the ticket)
- The place `## Pull request` holds either the words `not yet` alone, or a line `Title: <title>` and then the body in a block that opens with four backticks and the word markdown and closes with four backticks. Any other line outside that block is refused. (2026-12-16, an assumption not asked, from scope point 2 of the ticket)
- Every problem of a page carries its line. A problem inside a fixed place, or about a missing fixed place, also names the place, such as `## Sourced facts`. (2026-12-16, an assumption not asked, from scope point 3 of the ticket)
- A visual is every `![<title>](<target>)` on a line outside a code fence, outside an HTML comment and outside inline code. The target must be a plain file name that starts with a letter or a digit, uses only letters, digits, dots, dashes and underscores, and ends with `.svg` or `.html`. Any other target is refused, such as a link to the web, a path with `/` or a name that starts with a dot. A name named twice is stored once. Two names that differ only by the case of their letters are refused, because macOS sees them as the same file. (2026-12-16, an assumption not asked, from scope point 5 and the CTO review of the ticket)
- `cstack page save` refuses with exit code 1 a page file that it cannot read, as `cstack tracker comment` does with a file that it cannot read. It also refuses with exit code 1 a visual that is missing, that is a symbolic link or that is not a regular file. (2026-12-16, an assumption not asked, from scope point 7 of the ticket and the code of `cstack tracker comment`)
- `cstack page save` finds every problem of the page and of its visuals before it writes anything. When it refuses, it lists every problem with its line, and it writes no file. (2026-12-16, an assumption not asked, from scope point 7 and the negative criteria of the ticket)
- `cstack page save` refuses with exit code 1, and writes nothing, when `<run folder>/page` exists but is a symbolic link or not a folder. (2026-12-16, an assumption not asked, from the CTO review of the ticket)
- `cstack page save` writes each file inside `<run folder>/page/` through a temporary file in the same folder, then a rename. The temporary file has a name that starts with a dot and holds a random part, and it is created only if it does not exist yet. So a link planted at the final name is replaced by the rename, and a link planted at the temporary name is never followed. (2026-12-16, an assumption not asked, from the CTO review of the ticket)
- After it has written the new files, `cstack page save` removes each file of `<run folder>/page/` whose name is a valid visual name and that the new page does not name. It compares the names in lower case, because macOS keeps the old name `Chart.svg` when a save renames a new `chart.svg` over it. It never removes `page.md`, its lock file or a temporary file. A test covers a stored `Chart.svg` that a new save writes as `chart.svg`. (2026-12-16, the user, through the coordinator)
- When `cstack page save` succeeds, it prints one line for each file that it stored and one line for each visual that it removed. (2026-12-16, an assumption not asked, from scope point 7 of the ticket)
- The page has no size limit, and `cstack page save` sets none. (2026-12-16, from section 9, question 8 of the specification, through scope point 11 of the ticket)
- Two saves of the same run never write at the same time. `cstack page save` holds the lock file `<run folder>/page/.save.lock` through `withCommitLock()` of `cstack/src/commit-lock.ts`, with the unit 0, while it writes and removes files. It waits up to 10 seconds for another save, then refuses with exit code 1 and names the process that holds the lock, in a message of its own. It checks that `<run folder>/page` is a real folder before it takes the lock, because the lock creates its folder with a recursive `mkdirSync`, which follows a link. `commit-lock.ts` does not change. A `WHY:` comment next to the call says that the lock writes its own temporary file with a plain write, and that ADR-PVL-B accepts this, because the guards stop mistakes and not an agent that plants a link on purpose. (2026-12-16, the user, through the coordinator)
- `cstack page save` writes every visual first, then `page.md`, and it removes the old visuals last. So each visual that the stored `page.md` names always exists. (2026-12-16, the user, through the coordinator)
- ADR-ART-A says that each run writes the draft of its page in a folder of its own, named after the run, inside the temporary folder of the system. Two runs on the same machine would otherwise share one folder and save each other's visuals without an error. (2026-12-16, the user, through the coordinator)
- ADR-ART-A says that the HTML file that #255 builds shows only the visuals that the page reader returns, from `<run folder>/page/`. It treats every other image syntax of markdown as text, such as a reference-style image, and it never opens a path that the page reader did not check. The comment on #255 at the end of this run says it too. (2026-12-16, the user, through the coordinator)
- The user approved the nine negative criteria as they are listed under `## Negative criteria`. (2026-12-16, the user, through the coordinator)
- The user approved the plan with its six units, in the order of their numbers. (2026-12-16, the user, through the coordinator)

## Architecture

The approach is locked by the ticket, its CTO review and the answers of the question round, so no architecture option is drawn. The fact check moves to `cstack/src/facts.ts`, which both the plan and the page use. `scan()` moves to `cstack/src/markdown-scan.ts`, so that the page module never imports a file under `cstack/src/plan/` and #263 can delete `cstack/src/plan/read.ts` whole. The page module lives in `cstack/src/page/`: `read.ts` reads a page, `check.ts` runs the fact check on its facts for #262, and `store.ts` writes it into `<run folder>/page/`. The command `cstack page save` lives in `cstack/src/commands/page-save.ts`. No new decision since the question round.

Security by design: the change has no endpoint, no database and no secret. Its outside input is the page and the file names that it gives. Units 2 and 3 cover that input with the rule of a visual name, the writes inside `<run folder>/page/` only, and their negative cases, so no separate unit is needed.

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

### Unit 1: Move the fact check to its own module, with the ticket as a third source
- Minimum code: Create `cstack/src/facts.ts`. Move into it, from `cstack/src/plan/read.ts`, the type `FactSource`, `pathProblem()`, `realDate()` and `readSource()`, and from `cstack/src/plan/approval.ts`, `factProblems()`, `fileProblem()` and `leaves()`. Move the code as it is. Add the interface `Fact` with `line`, `text` and `source`, and a function `readFactLine(text)` that holds the body of the loop of `readFacts()`: it gives `{ text, source }` or the reason of the refusal, with the messages of today. `FactSource` gains the kind `{ kind: "ticket"; key: string }`. `readSource()` reads a rest of the form `the ticket <key>` with `/^the ticket (\S+)$/`. A rest that starts with `the ticket` in another form gives the message "A ticket source is `Source: the ticket <key>`, with a key without spaces.". `factProblems(root, facts, place)` takes a third argument, `"plan"` or `"page"`, and its messages start with `The fact at line ${fact.line} of the ${place}:`. It checks nothing for a ticket source. `cstack/src/plan/read.ts` imports these, keeps `export type PlanFact = Fact`, and re-exports `FactSource` and `realDate`, so that no importer changes. Its `readFacts()` keeps `listLines()` and calls `readFactLine()`. `cstack/src/plan/approval.ts` keeps only `changeProblems()`. `cstack/src/commands/next.ts` imports `factProblems` from `../facts.js` and passes `"plan"`. Tests: create `cstack/test/facts.test.ts` and move into it the two blocks `factProblems()` and `factProblems() bounds` of `cstack/test/plan/approval.test.ts`, with the place `"plan"` and the same messages word for word. Delete these two blocks and their unused helpers from `approval.test.ts`, and keep its block "the close of the plan and the lines of Decisions". Add these cases to `facts.test.ts`. With the place `"page"`, a fact whose quote is not on its line gives "The fact at line 40 of the page: line 2 of `src/a.ts` does not hold the quoted text.", even though the file and the line exist. A ticket source passes `factProblems()`. `readSource()` reads `the ticket #245` as `{ kind: "ticket", key: "#245" }` and `the ticket ABC-12` as `{ kind: "ticket", key: "ABC-12" }`. `the ticket` alone and `the ticket a b` give the message of a ticket source. `readFactLine()` gives "The fact has no ` Source: `. A fact line is `- <the fact> Source: <the source>`." for a line without a source. `cstack/test/plan/read.test.ts` and `cstack/test/next.test.ts` pass without a change, which proves that the messages for the plan stay word for word.
- Refactor: none
- Commit message: feat(cli): move the check of a fact source to its own module, and accept the ticket as a source
- Depends on: none

### Unit 2: Read the page of a run
- Minimum code: Move `scan()`, with the types that it returns, from `cstack/src/plan/read.ts` to `cstack/src/markdown-scan.ts`, and make `read.ts` import it. Its message about a fence that never closes stays word for word. Create `cstack/src/page/read.ts`, which imports nothing under `cstack/src/plan/`. It starts with `// WHY: ADR-ART-A (docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md).` and one sentence on what the page is. It exports `PAGE_PLACES = ["Sourced facts", "Decisions taken alone", "Pull request"]`, the type `PagePlace`, and `readPage(text): PageRead`. `PageRead` holds `facts: Fact[]`, `decisions: { line: number; text: string }[]`, `pullRequest: { title: string; body: string } | "not yet" | undefined`, `visuals: { line: number; title: string; name: string }[]` and `problems: { line: number; place?: PagePlace; rule: string }[]`. The value `undefined` of `pullRequest` means that the place is missing or badly written. The rules of the places, of the forms and of the visuals are the ones of `## Decisions`. The messages are these, word for word. A missing place gives "The page has no heading `## <place>`. Write it once, at level 2, with its English name.", at the last line of the page, or at line 1 for an empty page. A second heading of a place gives "The heading `## <place>` appears a second time here. Each fixed place appears once.". A place with no content line gives "The place is empty. Write one line per fact, or the word `none`.", "The place is empty. Write one line per decision, or the word `none`." or "The place is empty. Write the words `not yet`, or a line `Title: <title>` and the body in a block that opens with four backticks and the word markdown.", at the line of its heading. A bad fact line gives the message of `readFactLine()`. The word `none` next to a line gives "The word `none` cannot sit next to a fact. Remove it." or "The word `none` cannot sit next to a decision. Remove it.". A bad decision line gives "A decision line is `- <the decision>`.". Any bad form of the place `## Pull request` gives "The pull request place holds the words `not yet`, or a line `Title: <title>` and then the body in a block that opens with four backticks and the word markdown and closes with four backticks.", at the first bad line. A bad visual name gives "The visual `<target>` is not a plain file name. Its name uses only letters, digits, dots, dashes and underscores, starts with a letter or a digit, and ends with `.svg` or `.html`.". Two names that differ only by case give "The visuals `<first>` and `<second>` differ only by the case of their letters. macOS sees them as one file, so give them names that differ in another way.", at the line of the second. A problem inside a place, or about a missing place, carries that place. A problem about a visual or a fence carries none. Create `cstack/src/page/check.ts`, which exports `pageFactProblems(root, page)`. It returns `factProblems(root, page.facts, "page")`. Tests: create `cstack/test/page/read.test.ts`. Its first case is a page whose fact has no `Source:`. It gives one problem with the line of that fact and the place `Sourced facts`. Then a page with the three places in their forms gives its facts, its decisions and its pull request text. A page without `## Decisions taken alone` gives the missing-place message with that place. A fixed heading inside a code fence does not count: a page whose only `## Pull request` sits in a fence gives the missing-place message. A page written in French with the three English headings is read. The sources `the ticket #245` and `the user, on 2026-12-15` are read. Each place accepts the word `none`, and `## Pull request` accepts `not yet`. A repeated heading, a sentence inside `## Decisions taken alone`, and `none` next to a fact are refused with their messages. The visuals `![Chart](chart.svg)` and `![Sketch](sketch.html)` are read with their lines. A visual inside a fence or inside inline code is ignored, and a name given twice is returned once. The targets `../../../../hooks/pre-commit.html`, `sub/chart.svg`, `.hidden.svg`, `https://example.com/a.svg` and `chart.png` are refused. `Chart.svg` and `chart.svg` on the same page are refused. Create `cstack/test/page/check.test.ts`. In a temporary folder, a page fact whose quoted text is not on its line gives "The fact at line <n> of the page: line <l> of `<path>` does not hold the quoted text.", even though the file and the line exist. A page fact whose quote is on its line gives no problem. `cstack/test/plan/read.test.ts` passes without a change.
- Refactor: none
- Commit message: feat(cli): read the page of a run, with its three fixed places and its visuals
- Depends on: 1

### Unit 3: Add the command cstack page save
- Minimum code: Create `cstack/src/page/store.ts`, which exports `PAGE_FOLDER = "page"`, `PAGE_FILE = "page.md"`, `pageFolder(runFolder)` and the function that writes the page and its visuals. Create `cstack/src/commands/page-save.ts`, which exports `pageSave(args, io, cwd = process.cwd(), lockWaitMs = 10_000)`, with the prefix "cstack page save: " on every message. It starts with `// WHY: ADR-ART-A (docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md).` and one sentence. Its usage line is "Usage: cstack page save <file> [--run <name>]". It parses its arguments with `parseArgs`, `strict: true` and one positional, before git runs. An unknown option, or no file, or two files, prints the message and the usage line and returns 2. Then it finds the run with `locateRun(cwd, run)` and ends a known error with `failWith()`, so a run that does not exist and a run of `cstack-run/1` give exit code 3. Then it reads the page file, resolved from `cwd`. A page that it cannot read, or that is not a regular file, gives "cstack page save: cstack cannot read the page file <path>." and exit code 1. Then it runs `readPage()`, and it checks each visual next to the page with `lstatSync`. A missing visual gives "The visual `<name>` does not exist next to the page.", and a visual that is a symbolic link, a folder or any other kind of file gives "The visual `<name>` is not a regular file. A symbolic link or a folder is refused.". Both are problems at the line of the visual. It reads the bytes of each visual at this check. When there is any problem, it prints "cstack page save: cstack refuses the page, so it stored nothing." and then one line per problem, `line <n>, ## <place>: <rule>` or `line <n>: <rule>`, and returns 1. Then, when `<run folder>/page` exists and is not a real folder, it prints "cstack page save: <folder> is a symbolic link or a file, not a folder, so cstack stored nothing." and returns 1. Then it takes the lock `<run folder>/page/.save.lock` with `withCommitLock(lockPath, 0, lockWaitMs, ...)`. A `WHY:` comment next to this call says that the lock writes its own temporary file with a plain write, and that ADR-PVL-B accepts this. When the lock stays taken, it prints "cstack page save: another cstack page save of this run is running, in process <pid>. Run this command again when it ends." or, without a process id, "cstack page save: another cstack page save of this run holds the lock. Run this command again when it ends.", and it returns 1. Under the lock, it writes each visual, then `page.md`, each through a temporary file in `page/` whose name starts with a dot and holds a random part, created with the flag `wx`, then a rename. It never calls `writeFileAtomic()`. Then it removes the old visuals as `## Decisions` says, comparing the names in lower case. It prints "cstack page save: stored the page of the run <run> in <page folder>:", then one line `- <name>` for each file in the order it wrote them. Then it prints "cstack page save: removed <name>, which the page no longer names." for each removed visual, and returns 0. In `cstack/src/manifest.ts`, add after `cstack marker fix` the entry `runCommand({ usage: "cstack page save <file> [--run <name>]", summary: "Check the page of the run and its visuals, and store them in the run folder.", exitCodes: { 0: OK, 1: "Refused: the page or a visual is badly written, missing or not a regular file, the page folder of the run is not a folder, or another save of the run holds the lock. The message names each problem.", 2: USAGE, 3: INVALID }, file: "page-save.ts", ticket: 253, built: true })`. In `cstack/src/cli.ts`, add to `HANDLERS` the group `page: (args, io) => dispatchSubcommand("page", args, io, { save: (a, i) => pageSave(a, i) })`. In `cstack/test/manifest.test.ts`, the case "holds thirteen built commands and none that is not built" becomes "holds fourteen built commands and none that is not built" and expects 14. Tests: create `cstack/test/page-save.test.ts`, with temporary git repositories and runs made with `createRun()` or `writeState()`. A page with `chart.svg` and `sketch.html` next to it is stored with both files, and the output lists them. A second save without `chart.svg` removes it and says so. When `Chart.svg` is stored and a new save names `chart.svg`, the file is still there afterwards with the new content. A missing visual gives exit code 1, and the page folder stays as it was. A visual that is a symbolic link gives exit code 1. A badly written page gives exit code 1, lists each problem with its line and its place, and writes no file. A page that names `../../../../hooks/pre-commit.html`, `sub/chart.svg` or `.hidden.svg` gives exit code 1, and cstack writes no file anywhere: the `hooks` folder of the git folder and the page folder are as they were. A run that does not exist gives exit code 3. A run whose `state.json` has the format `cstack-run/1` gives exit code 3, and its files do not change. An unknown option gives exit code 2 in a folder that is not a git repository, with the usage line. A page folder that is a symbolic link gives exit code 1, and nothing is written through it. A lock file held by a live process, with a wait of a few milliseconds, gives exit code 1 and names that process. The full `cstack/test/cli.test.ts` and `cstack/test/manifest-implemented.test.ts` pass with the new command.
- Refactor: none
- Commit message: feat(cli): add cstack page save, which checks the page and its visuals and stores them in the run folder
- Depends on: 2

### Unit 4: Name cstack page save in the refusal of a Write in the run records
- Minimum code: In `cstack/src/hook/run-records.ts`, `WRITE_REASON` becomes this text, word for word: "This cstack run refuses an Edit or a Write in the folder of its run records. Only cstack writes those records, when it checks the tests, the phases and the hook. Read a record with the Read tool, and let the cstack commands change it. To store the page of the run, write your draft in a folder of its own outside the worktree, then run `cstack page save <file>`. If you cannot go on without it, stop and report the refusal, and do not try another way." `BASH_REASON` does not change. Tests: in `cstack/test/hook.test.ts`, the constant `WRITE_REASON` takes the same text, and a new case checks that a Write of `<run folder>/page/page.md` is refused with a reason that contains `cstack page save`.
- Refactor: none
- Commit message: feat(cli): name cstack page save in the refusal of a write in the run records
- Depends on: 3

### Unit 5: Describe cstack page save in the README
- Minimum code: In `README.md`, the sentence "`cstack` has thirteen commands." becomes "`cstack` has fourteen commands.". Add a line to the list of the section `## Commands`, after the line of `cstack report submit`, that describes `cstack page save <file>`. It says that the command checks the page of the run and the visuals that it names, then stores them in the run folder. It says that the page is a short markdown file that replaces the plan file, and that the draft goes in a folder of its own outside the worktree, with each visual next to it. It says that a visual is an SVG file or a small HTML file, named by a line `![<title>](<file name>)`. It says that the command refuses a badly written page and lists each problem with its line, and that it refuses a missing visual or one that is not a regular file. It says that a new save replaces the page and its visuals and removes a stored visual that the new page no longer names. It says that the command finds its run with `--run <name>`, or takes the current run of the worktree. Follow the writing rules of the conventions file. Tests: in `cstack/test/readme-removed-commands.test.ts`, the case "counts thirteen commands" becomes "counts fourteen commands" and expects "`cstack` has fourteen commands.". This test reads only the README, so it changes in the same commit.
- Refactor: none
- Commit message: docs(tests): describe cstack page save in the README and count fourteen commands
- Depends on: 3

### Unit 6: Write ADR-ART-A, the page replaces the plan file
- Minimum code: Create `docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md` with the title "# ADR-ART-A: The page replaces the plan file", the status "Status: accepted, 2026-12-16. It replaces [ADR-PTP-B](ADR-PTP-B-plan-format-version-4.md).", and the lines `Ticket:`, `Epic:` and `Specification:` as in ADR-ART-B. Use the sections Context, Decision, Reasons and Consequences of ADR-ART-B. The record says these things. The page is a short markdown page that the lead session writes. `cstack` reads only its three fixed places, `## Sourced facts`, `## Decisions taken alone` and `## Pull request`, with their forms. The headings stay in English in every language of the page, and a heading inside a code block does not count. A source has three forms: a file and a line with its quoted text, `the ticket <key>`, and `the user, on <YYYY-MM-DD>`. A visual is an SVG file or a small HTML file next to the page, named by a line `![<title>](<file name>)`, with a plain file name. The page and its visuals live in `<run folder>/page/` and change only through `cstack page save`, which writes only there, through a temporary file and a rename. Two saves of one run wait for each other through a lock. Each run writes the draft of its page in a folder of its own, named after the run, inside the temporary folder of the system, so the draft never shows in `git status` and two runs never mix their visuals. The page has no size limit. The page carries no format line, and a later change of a fixed place moves the format of the run state instead. `cstack page save` checks the form of each fact but not its source, and #262 checks the sources at the end of the check phase with `pageFactProblems()`. The HTML file of #255 escapes all text, shows each SVG file as an image and each sketch in a frame that cannot run a script, and carries a policy that forbids every script and every network access. It shows only the visuals that the page reader returns, from `<run folder>/page/`, and it treats every other image syntax of markdown as text. In `docs/decisions/ADR-PTP-B-plan-format-version-4.md`, line 3 becomes "Status: replaced by [ADR-ART-A](ADR-ART-A-the-page-replaces-the-plan-file.md) on 2026-12-16. It was accepted on 2026-12-14. The plan file stays in use until #263 removes it.". In `docs/projects/agents-run-the-ticket.md`, the line of ADR-ART-A in the list of ADR candidates says that it was written in A1 and links to the record, as the line of ADR-ART-B does. Follow the writing rules of the conventions file.
- Refactor: none
- Commit message: docs: write ADR-ART-A, the page replaces the plan file
- Depends on: 3

## Documentation duties

- The decision record ADR-ART-A: applies, written to `docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md` by unit 6. The `WHY:` comments that name it sit at the top of `cstack/src/page/read.ts` and of `cstack/src/commands/page-save.ts`.
- The status line of ADR-PTP-B, which ADR-ART-A replaces: applies, written to `docs/decisions/ADR-PTP-B-plan-format-version-4.md` by unit 6.
- The list of ADR candidates in the specification: applies, written to `docs/projects/agents-run-the-ticket.md` by unit 6, which links ADR-ART-A as written in A1.
- The `## Commands` section of the README: applies, written to `README.md` by unit 5.
- A comment on this ticket, #253, that says what was built and where: applies, written with `cstack tracker comment` in the phase `document`.
- Comments on the tickets that build on the page reader: applies, written with `cstack tracker comment` in the phase `document`. #255 learns the rule that its HTML file shows only the visuals that the page reader returns, and the place of the stored page. #256, #257, #258 and #259 learn the interface of `readPage()` and of `cstack page save`. #262 learns `pageFactProblems()` in `cstack/src/page/check.ts`. #263 learns that `scan()` now lives in `cstack/src/markdown-scan.ts` and that `cstack/src/plan/approval.ts` keeps only `changeProblems()`.
- The guides and the prompts of the skill: does not apply, because the tickets of A2 rewrite them.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: Two saves of the page at once
What happens when two `cstack page save` of the same run run at the same time? I checked the code, and nothing would order them. Each save would rename its own files into `<run folder>/page/`, then remove the visuals that its own page does not name. So one save could delete a visual that the other save has just stored, and the stored `page.md` could come from one save while the visuals come from the other. `withCommitLock()` in `cstack/src/commit-lock.ts` already takes any lock path, waits for a live holder, and takes over a lock whose process has ended. `cstack publish` and `cstack marker fix` use it. I recommend that `cstack page save` holds its own lock file, `<run folder>/page/.save.lock`, through `withCommitLock()` while it writes and removes files. It waits up to 10 seconds for another save, then refuses with exit code 1 and names the other process. The lock file sits inside `page/`, so cstack still writes only there. The CTO advisor adds two corrections. The check that `<run folder>/page` is a real folder runs before the lock, because the lock creates its folder with a recursive `mkdirSync`, which follows a link. And `cstack page save` writes its own refusal message from the process id that the lock returns, and passes 0 as the unit, because the message of the lock talks about a unit commit.
- For: the user, as a checked answer that they can challenge
- Answer: Yes, the recommended answer with the two corrections of the CTO advisor. The second save waits 10 seconds, then refuses with exit code 1. The user, through the coordinator, 2026-12-16

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

**Impact notes.** The fact check moved from `plan/approval.ts` to `facts.ts`. Its callers are `next.ts`, `page/check.ts` and the tests, and all of them use the new place. `scan()` moved to `markdown-scan.ts`, and the plan reader and the page reader import it. `WRITE_REASON` changed, and `hook.test.ts` copies it. The command count went from 13 to 14 in `manifest.test.ts`, the README and `readme-removed-commands.test.ts`. The full `npm run typecheck && npm test` passed: 112 files, 1998 tests.

**Correctness reviewer.** No finding. Each of the nine negative criteria has code that enforces it and a test that fails without it. Notes: a stored `Chart.svg` stays beside a new `chart.svg` on a case-sensitive disk, which is harmless and follows the plan. The closing fence of the pull request body is read slightly differently by `scan()` and by the pull request reader, and every difference ends in a refusal.

**Security reviewer.** No finding. Visual names cannot leave `<run folder>/page/`, the writes use a temporary file with the flag `wx` and a rename, and the page folder is checked before the lock. Notes for later: a visual could be swapped for a link between its check and its read, which only a deliberate attack does, and ADR-PVL-B covers it. A plan fact may now use a ticket source. For #255, `scan()` takes a line such as a backtick followed by text as a fence start, while CommonMark does not, so #255 must show only the visuals that the page reader returns.

**Conventions reviewer.** No finding. One low note: the README and two test files share the commit of unit 5, while the conventions file asks for code and documentation apart. It is declined, because the test edits only change a command count and the test would fail between two commits.

**Simplicity reviewer.** Fixed: two re-exports in `plan/read.ts` that nothing imports, and the `export` of `pathProblem()` in `facts.ts` (commit `fix(cli): remove two re-exports that nothing imports and one needless export`). Declined: shrinking the check of a visual in `page-save.ts` into one `lstatSync` try, and removing the `statSync` of the page file. The `statSync` keeps a named pipe from hanging the read, and the other change saves lines without changing behaviour. Declined: merging the two `unreadable` messages in `facts.ts`, because that code is moved as it was and the gain is three lines.

Independent review: none. The reviewer changed nothing. Judgment calls for the pull request body. First, an image with a title, such as `![a](chart.svg "t")`, is neither read as a visual nor refused, and ADR-ART-A treats it as text. Second, on a case-sensitive disk an old `Chart.svg` stays beside a new `chart.svg`, which the user chose on purpose. Third, `cstack/src/plan/read.ts` has two import lines in the middle of the file, and #263 deletes that file. Fourth, a plan fact may now use the source `the ticket <key>`, because the plan and the page share the source reader.

## Briefing

### What you should know about what was built

The branch adds `cstack page save`, which checks the page of a run and its pictures, then stores them in the run folder. It also moves the fact check into a module of its own, so that the plan and the page share it, and it writes the decision record ADR-ART-A. It does what the ticket asked. Each of the nine negative criteria has a test, the full suite passed at review, and I ran the 60 page and fact tests again myself: they pass. Nothing needs your decision before you merge.

**What to watch**

- A picture written with a title, such as `![Chart](chart.svg "t")`, is neither stored nor refused. The save succeeds, and the picture is just missing from the HTML page that the ticket for the HTML file (#255) builds. The guides that #256 to #259 rewrite should show the exact form `![<title>](<file name>)`.
- A source `the ticket <key>` is never checked, so any key passes, in the page and now in the plan too. The check of the sources is one of the five protections of the project. The ticket that checks the sources (#262) should decide whether that is enough.
- When `cstack publish` runs the old `approval.test.ts` and `hook.test.ts` on the new code, some of their cases fail. That is expected: the fact check left `approval.ts`, and the refusal text of the hook gained a sentence.

**What changed since the plan**

- After the review, two re-exports that the plan kept in `plan/read.ts` were removed, because nothing imports them. `scan()` also gained the list of fenced lines, so that the page reader skips a picture inside a code block.

#### Details

The build matches the plan. The six units each have their commit, and the review found no correctness or security problem. The review log records a full `npm run typecheck && npm test` run with 112 files and 1998 tests passing. I ran `npx vitest run test/page test/page-save.test.ts test/facts.test.ts` in `cstack/` on 2026-12-16, and the 4 files and 60 tests passed.

The blocking question of the question round, two saves at once, is resolved as the user decided. `cstack/src/commands/page-save.ts` checks that `<run folder>/page` is a real folder with `lstatSync` (lines 73-81) before it calls `withCommitLock()` (line 84), so the recursive `mkdirSync` of the lock never follows a link. It passes the unit 0, writes its own refusal messages from the returned process id (lines 85-91), and carries the `WHY:` comment that cites ADR-PVL-B (lines 82-83). The four defaults of the question round are resolved too. The removal of old visuals compares names in lower case (`cstack/src/page/store.ts`, lines 50-56). The writes go visuals first, then `page.md`, then the removals (`store.ts`, lines 44-56). ADR-ART-A says that each run writes its draft in a folder of its own, named after the run. ADR-ART-A and the comment posted on #255 say that the HTML file shows only the visuals that `readPage()` returns.

An image with a title is silently skipped. The visual pattern in `cstack/src/page/read.ts` (line 135) is `!\[([^\]]*)\]\(([^)\s]*)\)`. A target with a space, such as `chart.svg "t"`, does not match, and neither does a title that holds a `]`. So such a line is neither a visual nor a problem. `cstack page save` then succeeds without storing the file, and the maintainer sees no picture and no error. The independent review listed this as a judgment call for the pull request body, and the comment on #255 tells that ticket to treat it as text, which is safe. The risk is only a missing picture. I rejected asking for a fix in this branch, because it is not a security or architecture point and the guides of A2 can show the exact form. A later option is to refuse every `![...](...)` outside a code block that is not a valid visual. If nobody decides, an agent that writes a title loses its picture without a message.

The ticket source is unchecked. `factProblems()` in `cstack/src/facts.ts` skips a source of the form `the ticket <key>`, and `readSource()` accepts any key without spaces. Scope point 1 of the ticket asked for this third kind, so the form itself is locked. But the check of sourced facts is one of the five protections of epic #245, and an agent can now give any fact the source `the ticket X` and pass the check. Because the plan and the page share `readSource()`, a plan fact may use it too, which the independent review noted. This is a new question, non-blocking for this ticket, because the work is complete and correct whatever the answer. It is for the user, and it fits the ticket that checks the sources (#262). Word for word: "Should the check of the sources in #262 accept a source `the ticket <key>` only when the key is the ticket of the run, or one that the tracker knows, instead of any key as today?" If nobody decides, any key keeps passing.

The old test files fail on the new code, as the code mapping foresaw. `cstack/test/plan/approval.test.ts` lost its two blocks on `factProblems()`, and its old version imports `factProblems` from `approval.ts`, which no longer exports it. The old `cstack/test/hook.test.ts` copies the old `WRITE_REASON` word for word. The brief of the run says that this is information for the pull request and never blocks the push.

Two small departures from the plan. The simplicity review removed the re-exports of `FactSource` and `realDate` from `cstack/src/plan/read.ts`, which the plan kept "so that no importer changes", because no file imports them (commit `d0e0c07f`). Unit 2 added a `fenced` set to `scan()` in `cstack/src/markdown-scan.ts`, and unit 3 exported `VISUAL_NAME` from `page/read.ts` for the removal in `store.ts`. None of these changes behaviour. The commit of unit 5 mixes `README.md` and two test files, and the conventions review declined to split it, because the test would fail between the two commits. The executor posted the seven comments on the dependent tickets with one shell loop. That is a matter for the retrospective, not for the code.

Three more facts are for later readers. The new `WRITE_REASON` names `cstack page save`, which the installed `cstack` 0.7.0 does not have, so a run on a released version would point to a missing command. That is acceptable because decision 9 of the epic releases nothing before A3. On a disk that tells case apart, an old `Chart.svg` stays beside a new `chart.svg`, which the user chose on purpose. `scan()` takes a line of three backticks followed by text as a fence start where CommonMark does not, and the comment on #255 warns about it.

I checked security, data model lock-in, scale, failure and rollback, user experience edge cases, operations and cost, reversibility and hidden coupling. Beyond the points above, I found nothing in data model lock-in, scale and performance, operations and cost, and reversibility.

## Non-blocking questions

Should the check of the sources in #262 accept a source `the ticket <key>` only when the key is the ticket of the run, or one that the tracker knows, instead of any key as today? For: the user.
Answer: No. The check keeps accepting any key, as today. The user, through the coordinator, 2026-12-16.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): add cstack page save, which checks the page of a run and its visuals and stores them

````markdown
## What this adds

The new command `cstack page save <file> [--run <name>]` checks the page of a run and stores it in the run folder. The page is a short markdown file with three fixed places: `## Sourced facts`, `## Decisions taken alone` and `## Pull request`. The command checks the form of each place and lists every problem with its line. It also reads each picture line `![<title>](<file name>)`. A visual is an SVG file or a small HTML file with a plain file name, and it sits next to the page. The command stores the page as `page.md`, with its visuals, in `<run folder>/page/`. A new save replaces the page and its visuals together.

The ticket also moves the check of a fact source out of the plan code, so the page can use it. A source can now also be `the ticket <key>`. The page reader lives in `cstack/src/page/read.ts`, and `cstack page save` lives in `cstack/src/commands/page-save.ts`. The decision is recorded in ADR-ART-A, which replaces ADR-PTP-B. The plan file stays in use until #263 removes it.

## Key decisions

- A visual has a plain file name, because the run folder sits inside the git folder, which also holds `hooks/`. A name with `..` could write a git hook.
- `cstack` writes only inside `<run folder>/page/`, through a temporary file and a rename. It refuses a page folder that is a link.
- Two saves of one run wait for each other through a lock file, for up to 10 seconds. The visuals are written first, then `page.md`, then old visuals are removed. So the stored page never names a missing visual.
- A stored visual whose name differs only by case from a new one is kept, because macOS sees them as one file.
- `page save` checks the form of each fact but not its source. Ticket #262 checks the sources at the end of the check phase, with `pageFactProblems()`.
- The hook refusal for a Write in the run records now names `cstack page save`.

## Files touched

New: `cstack/src/facts.ts`, `cstack/src/markdown-scan.ts`, `cstack/src/page/read.ts`, `cstack/src/page/check.ts`, `cstack/src/page/store.ts`, `cstack/src/commands/page-save.ts`, their tests, and ADR-ART-A. Changed: `cstack/src/plan/read.ts`, `cstack/src/plan/approval.ts`, `cstack/src/commands/next.ts`, `cstack/src/manifest.ts`, `cstack/src/cli.ts`, `cstack/src/hook/run-records.ts`, `README.md`, the status line of ADR-PTP-B and the specification page.

## Checks

The full `npm run typecheck && npm test` passed in `cstack/`. All nine negative criteria of the ticket have a test. The messages of the plan reader and of `cstack next --done plan` are unchanged word for word.

## Judgment calls of the independent review

- An image with a title, such as `![a](chart.svg "t")`, is neither read as a visual nor refused. ADR-ART-A treats it as text.
- On a case-sensitive disk, an old `Chart.svg` stays beside a new `chart.svg`. The user chose this on purpose.
- `cstack/src/plan/read.ts` has two import lines in the middle of the file. #263 deletes that file.
- A plan fact may now use the source `the ticket <key>`, because the plan and the page share the source reader.

## Answered questions, not needed for this pull request

- For the user: should the check of the sources in #262 accept a source `the ticket <key>` only when the key is the ticket of the run, or one that the tracker knows, instead of any key as today?
  Answer: no. The check keeps accepting any key, as today. The user answered on 2026-12-16.

Plan file: `docs/plans/2026-12-16-253-take-the-page-of-a-run-and-its-visuals.md`

Fixes #253
````

## Documentation

- Comment on this ticket: https://github.com/gambitl/claude-code-stack/issues/253, written with `cstack tracker comment`.
- Comments on the dependent tickets, each written with `cstack tracker comment`: https://github.com/gambitl/claude-code-stack/issues/255 (the rule of the HTML file and the place of the stored page), https://github.com/gambitl/claude-code-stack/issues/256, https://github.com/gambitl/claude-code-stack/issues/257, https://github.com/gambitl/claude-code-stack/issues/258 and https://github.com/gambitl/claude-code-stack/issues/259 (the interface of `readPage()` and of `cstack page save`), https://github.com/gambitl/claude-code-stack/issues/262 (`pageFactProblems()`) and https://github.com/gambitl/claude-code-stack/issues/263 (what moved out of the plan code).
- Decision record: `docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md`, with the new status line of `docs/decisions/ADR-PTP-B-plan-format-version-4.md`. The specification `docs/projects/agents-run-the-ticket.md` links to it.
- The `## Commands` section of `README.md` describes `cstack page save`.

## Executor notes

- `cstack/node_modules` was missing in the worktree, so I ran `npm ci` in `cstack/` before the first unit. It worked.
- `cstack tracker move '#253' --to "in progress" --tracker github` printed "Moved" but the tool call showed exit code 1 once. The label move looked done, so I went on.
- The implementers ran only the tests of their own units, never the full `npm test`. The full run is left to the review phases.
- Unit 2 added a `fenced` field to `scan()`, which the unit did not name. Unit 3 exported `VISUAL_NAME` from `page/read.ts`, also not named. Both are small and change no behaviour.
- Unit 6 did not run `check-wording.ts` on the ADR text, and it did not check the ticket number on the ADR's Ticket line.
- In the document phase I posted the seven dependent comments with one shell loop, although the guide says one `cstack tracker comment` call for each. The audit may count them differently.

## Hand-off log

- 2026-12-16, executor run 1: moved ticket #253 to "in progress" with `cstack tracker move`, committed the plan file, ran `npm ci`, and built units 1 to 6 with one implementer each, in order. Every unit has its commit with its `Cstack-Unit` trailer. Then it ran the four reviews and the independent review, found no rebase to do, documented the ticket and its dependents, got the briefing, and drafted the pull request. It returns the done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

I have no question for you. The ticket and its CTO review decide everything that matters here.

**I will do this unless you say no.**

- When two `cstack page save` of the same run start at once, I order them with `withCommitLock()` on `page/.save.lock`. The second save waits 10 seconds, then refuses with exit code 1. This is not an architecture choice, so I no longer ask it as a question. I check that `page/` is a real folder before I take the lock, and I write my own refusal message, because the message of the lock talks about a "unit commit". (accepted by default, the user, through the coordinator, 2026-12-16)
- When I remove the old visuals, I compare the names without their case. I checked it on this Mac: a rename to `chart.svg` over `Chart.svg` keeps the name `Chart.svg` in the folder. An exact comparison would then delete the visual that the save has just written. A test covers this case. (accepted by default, the user, through the coordinator, 2026-12-16)
- I write the visuals first, then `page.md`, then I remove the old visuals. So the stored page never points to a missing file. (accepted by default, the user, through the coordinator, 2026-12-16)
- ADR-ART-A says that the draft of the page goes in its own folder, named after the run. Two tickets run on this machine at once, and two drafts in the same temporary folder would mix their `chart.svg`. (accepted by default, the user, through the coordinator, 2026-12-16)
- ADR-ART-A and my comment on the ticket that builds the HTML file (#255) say that this file shows only the visuals that the page reader checked. It never takes another path from the markdown, such as a reference-style image. (accepted by default, the user, through the coordinator, 2026-12-16)

#### Details

Draft question 1, two saves at once. I keep the label blocking, because the answer adds a lock to what the ticket builds. Reading the code answers it, and no person needs to decide it, so I moved it to the defaults. It touches none of the four topics on which the user wants to be asked. I keep the recommended answer with two corrections. First, `withCommitLock()` runs `mkdirSync(dirname(lockPath), { recursive: true })` (`cstack/src/commit-lock.ts`, line 95), which follows a `page` folder that is a symbolic link. So the check that `<run folder>/page` is a real folder must run before the lock, not after it. Second, the refusal message of the lock says "Another unit commit holds the lock: unit N, process P." (`cstack/src/commit-lock.ts`, line 122). `cstack page save` should build its own message from the returned `pid`, and pass 0 as the unit, as `cstack marker fix` does (`cstack/src/commands/marker-fix.ts`, line 108). The lock also writes its own temporary file `<lock>.<pid>.tmp` with a plain `writeFileSync` (`cstack/src/commit-lock.ts`, line 59), which would follow a link planted at that name. I accept this without a change to `commit-lock.ts`. ADR-PVL-B says that the guards stop mistakes, not an agent that hides a path on purpose, and anyone who can plant a link in the git folder can already write a hook. The plan should write that reason in a `WHY:` comment next to the call. If nobody decides, the default is this lock with these two corrections.

Removing old visuals on a file system that ignores case. I ran the test on this Mac in a temporary folder. I created `Chart.svg`, renamed a temporary file to `chart.svg` with `renameSync`, and listed the folder. The listing gave `[ 'Chart.svg' ]`, and the file held the new content. The decision "an assumption not asked" on the removal compares the names in the folder with the names that the page gives. An exact comparison would see `Chart.svg` as no longer named and delete it, which deletes the new `chart.svg`. The fix is to compare in lower case when deciding what to remove. The decision that refuses two names that differ only by case inside one page does not cover this, because here the two names come from two different saves. The continuous integration runs on macOS, so a test of this case will catch the bug there. If nobody decides, the default is the comparison in lower case. I rejected removing the old file before writing the new one, because a crash between the two steps would leave the page without its visual.

Order of the writes. Scope point 7 says that a save replaces the page and its visuals together, but a set of renames is not atomic. Writing every visual first, then `page.md`, then removing the visuals that the new page no longer names, keeps one property at every moment: each visual that the stored `page.md` names exists. A reader such as the HTML builder of #255 then never meets a missing file. I rejected writing a whole new folder and swapping it, because a rename cannot replace a folder that is not empty, and a swap through a symbolic link goes against the CTO review of the ticket. If nobody decides, the save follows this order.

Where the draft of the page lives. Scope point 11 says that an agent writes its draft outside the worktree, "such as in the temporary folder of the system". The visuals must sit next to the page (scope point 5). Two runs on the same machine, such as #275 and #253 today, would then share one folder and save each other's `chart.svg` without an error. ADR-ART-A should say that each run writes its draft in a folder of its own, named after the run, inside the temporary folder. This is a sentence of the ADR and later of the guides of #256 to #259, not code. If nobody decides, the ADR carries that sentence.

The HTML builder must not read paths again. The page reader accepts a visual only from a line `![<title>](<file name>)` with a plain name (CTO review, point 1). Markdown has other ways to name an image, such as a reference-style image `![t][ref]` with a line `[ref]: ../x.html`, or raw `<img src>` HTML. The upstream decision says that the HTML builder of #255 escapes all text, so raw HTML is safe. A converter that resolves reference-style images would still open a path that no check saw. ADR-ART-A and the comment on #255 should say that the builder shows only the visuals that the page reader returns, from `<run folder>/page/`, and treats every other image syntax as text. If nobody decides, the ADR and the comment carry that rule.

Locked decisions that I did not reopen: the three fixed places and their forms, the plain name of a visual, the writes through a temporary file and a rename inside `page/`, the absence of a format line, the source `the user, on <date>`, and the absence of a size limit. They come from the ticket, its CTO review of 2026-12-15 and section 9 of the specification. I found nothing to raise in data model lock-in, scale and performance, operations and cost, reversibility, and user interface edge cases.

### Open questions and answers

The ticket and its CTO review settle almost everything. The only point left open is two saves of the same page at once, because the guide treats what happens when two processes run at once as a question that needs an answer before the plan.

- Blocking question 1, two saves of the page at once. Recommended answer: `cstack page save` holds `<run folder>/page/.save.lock` through `withCommitLock()`, waits up to 10 seconds, then refuses with exit code 1. Checked answer: nothing orders two saves today, and `withCommitLock()` takes any lock path (`cstack/src/commit-lock.ts`, lines 89-127). `cstack publish` and `cstack marker fix` use it (`cstack/src/commands/publish.ts` line 216, `cstack/src/commands/marker-fix.ts` line 108). Answer: the user picked the recommended option through the coordinator on 2026-12-16, so the lock stays as recommended, with the two corrections of the CTO advisor. The user also approved the four other defaults of the CTO advisor and the nine negative criteria.

The other open details have an obvious default. They are written under `## Decisions` as assumptions not asked.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
