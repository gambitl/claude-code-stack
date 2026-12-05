# Plan: #142 — V2-3: Declare intended changes of existing tests in the plan

Format: cstack-plan/2
Written by: cstack 0.4.1
Date: 2026-12-05
Ticket: https://github.com/gambitl/claude-code-stack/issues/142
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/protect-the-verification-loop.md`), ADRs in `docs/decisions/`
Branch: gambitl/declare-test-changes
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-05T13:57:00+01:00
Ready for review at: 2026-12-05T14:40:24+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Let the plan say, before any code is written, which existing tests will change on purpose, and let `cstack` read that list as it was when the user approved the plan.

- **What the title means**: An existing test is a test that is already on the target branch before the run starts. Sometimes a ticket changes a behaviour on purpose, so one of these tests must change too. A declaration is a line in the plan that names such a test case and gives the reason.
- **Why we are doing it**: #144 runs the old version of the tests on the new code before the push, and blocks the push when one of them fails. An intended change of behaviour must not block it. But if an agent could add a declaration whenever a test fails, the check would protect nothing. So only the declarations that the user approved count.
- **For the user**: You see every intended change of an existing test at the approval gate, before any code exists.

**Goal.** This ticket adds an optional line to a unit of the plan, which declares an existing test case that changes on purpose. It also adds a function that returns the declarations as they were at approval.

### Where things are today (read first)

* **How a unit is read**: `cstack/src/plan/read.ts` → `readUnit` (line 350) scans the lines of a unit in order (lines 357 to 408). `UNIT_FIELDS` (line 335) lists the unit lines, and `Test` and `No test` share one slot. `CRITERION_LINE` (line 347) and `FIELD_LINE` (line 348) match them. `- Files:` is parsed at lines 433 to 443. `- Test:` is parsed at lines 445 to 462: several lines are allowed, they name the same file, and that file must be on the `Files` line. The negative criteria are parsed at lines 463 to 477. `readUnits` is at line 502.
* **The type of a unit**: `PlanUnit` (line 95) holds `number`, `name`, `line`, `files`, `test`, `noTest`, `negativeCriteria`, `minimumCode`, `refactor`, `commitMessage`, `dependsOn`, `designSpecification`, `blocked` and `worktree`.
* **The plan format**: plans use version 2 of the format, `cstack-plan/2` (ADR-RQG-B). `SECTION_NAMES` (lines 21 to 41) is a fixed list, so a new section would need a new version of the format. An optional unit line does not.
* **The template**: `cstack/skills/resolve-issue/templates/plan.md` describes the unit format in a comment (lines 58 to 73), with the rules of `Test` at lines 60 to 62. The header starts with `Status: draft` (line 12) and `Approved at: not yet` (line 13).
* **The plan guide**: `cstack/guides/resolve-issue/plan.md` has the bullet about tests at line 32 and the approval gate at line 40. Line 62 says to write `approved`, then to run `cstack next --done plan`.
* **The approval**: `cstack/src/phases.ts` (line 113) makes the plan phase write `Approved at`. `planDone` (line 73) requires the status `approved` (line 77), then runs `changeProblems` and `uncoveredCriteria` from `cstack/src/plan/approval.ts` (lines 6 and 18). `cstack/src/commands/next.ts` adds `factProblems` (line 159) and writes the header (line 166).
* **Old versions of the plan**: `cstack/src/measure/moments.ts` finds the approval moment from the header (line 92) or from the first commit of the plan file (line 108). It lists the commits of the plan (line 117) and reads each one with `git show` (line 125). Reuse that approach. The build commits the plan file right after the approval, as the action `commit-plan-file` of `cstack/guides/resolve-issue/build.md` says.
* **Test files**: `isTestFile()` in `cstack/src/unit-files.ts` (line 10).
* **The specification**: US-2 (AC6 and the negative criterion) in `docs/projects/protect-the-verification-loop.md`.

### Scope

1. Add an optional unit line that declares an existing test case changed on purpose. For example: `` - Changes test: `test/price.test.ts`: formats a negative price — the ticket asks for a minus sign before the currency ``. A unit can have several such lines. A line can also name a whole test file, for a file that the unit deletes or rewrites.
2. `readUnit` reads the line into a new field of `PlanUnit`. A plan without the line reads as it does today.
3. The plan reader refuses a line whose file is not a test file according to `isTestFile()`, or whose reason is empty.
4. At approval, `planDone` also refuses a declared file that does not exist on the target branch, because a declaration is about an existing test.
5. Add a function that returns the declarations of the plan as they were at approval. It reads the first commit of the plan file in which `Approved at` holds a time. Say in its result when no such commit exists yet.
6. In the template comment and in the plan guide, say this. When a unit changes a behaviour that an existing test checks, the plan declares each such case, with its reason. The approval gate shows these declarations to the user.

### Acceptance (TDD)

* The test file of `readPlan`: write first a unit with a `Changes test` line, and check the new field. See it fail, then pass.
* The same file: a plan without the line reads as today. A line that names a file that is not a test file is refused, and so is a line with an empty reason.
* A test with a git repository: the function returns the declarations of the approved commit, and ignores a declaration added in a later commit.
* The test of `planDone`: a declared file that does not exist on the target branch is refused at approval.
* Negative: a declaration that an agent adds after the approval is not returned.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: S** · Blocked by: #104, #150 · Feeds: #144

---

### CTO review — a unit line, not a new section of the plan (2026-12-03)

1. A declaration is an optional unit line, read by the existing reader of units. The plan format stays at version 2, and plans in progress keep reading. The maintainer accepted this on 2026-12-03. A side benefit is that each declaration sits next to the unit that justifies it.
2. Only the declarations of the approved plan count. A declaration added later never unblocks the push of #144.

### Decisions already taken upstream

From the block "Open questions and decisions" of epic #137 (https://github.com/gambitl/claude-code-stack/issues/137), copied word for word on 2026-12-05.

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

1. A line that names a file that is not a test file is refused.
2. A line with an empty reason is refused.
3. A declared file that does not exist on the target branch is refused at approval.
4. A declaration that an agent adds after the approval is not returned.

## Dependencies

clear

The two blockers, #104 and #150, are closed as completed.

## Code mapping

**The plan reader.** `cstack/src/plan/read.ts` reads a plan without opening any other file, as ADR-RQG-B says. `readUnit` (line 350) walks the lines of a unit in order. `UNIT_FIELDS` (line 335) gives the fixed order of the unit lines, and `FIELD_LINE` (line 348) matches them. The `- Negative criterion <k>:` line has its own pattern, `CRITERION_LINE` (line 347). It is checked before `FIELD_LINE`, it is accepted only right after the `- Test:` lines, and it may continue on lines that start with two spaces. After `- Depends on:`, a line that matches no pattern is a free note and is ignored (line 394). So today a line `- Changes test:` before `- Minimum code:` is refused, and the same line after `- Depends on:` is a free note. `pathProblem()` (line 318) checks a unit path. `PlanUnit` (line 95) has `negativeCriteria`, which is always present, and `test`, which is optional.

**Test files.** `isTestFile(path, testFile)` in `cstack/src/unit-files.ts` (line 10) takes two arguments. It says yes when the path is the Test file of the unit, is under a test folder such as `test`, or has a test name such as `.test.`. The module has no side effect at import, so the reader can use it.

**The approval.** `planDone` in `cstack/src/phases.ts` (line 73) gets a `PhaseContext` (line 23), which holds the plan, the unit commits, the done times and the last done report, but no repository root. `phaseContext()` in `cstack/src/run-progress.ts` (line 28) builds it, and it reads the unit commits lazily through a getter that calls `listUnitCommits(cwd, plan.header["Target branch"])`. `cstack/src/commands/next.ts` adds `factProblems(located.root, plan.facts)` only when it closes the plan (line 159), because the fact check needs the root (WHY comment, line 158). Three tests build a `PhaseContext` by hand: `cstack/test/phases.test.ts` (line 16), `cstack/test/template.test.ts` (line 57) and `cstack/test/run-progress.test.ts` (line 71). `cstack/src/report/reports.ts` (line 66) builds one too. A new required field of `PhaseContext` changes all four.

**The target branch.** `listUnitCommits()` in `cstack/src/plan/commits.ts` (line 20) checks the branch name with `isBranchName`, then compares with the upstream of the target branch when it has one, and with the local branch otherwise. In this worktree, `main` has the upstream `origin/main`.

**Old versions of the plan.** `readMoments()` in `cstack/src/measure/moments.ts` lists the commits of the plan file with `git log --reverse --format=%H %aI -- <path>` (line 117) and reads each one with `git show <hash>:<path>` (line 125). It reads one header value with the small helper `headerValue()` (line 59). It is asynchronous and uses `execFile`. `cstack/src/plan/commits.ts` uses `spawnSync` instead, which suits a function that `cstack publish` and `cstack next` can both call. The build commits the plan file as the first commit of the branch, right after the approval (`cstack/guides/resolve-issue/build.md`, step 3 of the start). The main conversation never commits the plan before that, so the first commit of the plan file is the approved one.

**The template.** `cstack/skills/resolve-issue/templates/plan.md` describes the unit lines in a comment (lines 58 to 73). The installed copy is the same file. `cstack/test/template.test.ts` checks that the comment holds the forms of version 2, such as `- Negative criterion <k>: <the case that proves it>` (line 77).

**The plan guide.** `cstack/guides/resolve-issue/plan.md` changed in 0.4.1. The "Tests" bullet is line 34, the "Test cases" bullet is line 35, and the approval gate starts at line 44. `cstack/test/guides/plan-guards.test.ts` fixes several things there. The bullet after "Tests" is "Test cases", and the bullet after "Test cases" is "Facts". The "Settings" bullet ends with the sentence about the per-case report. The gate paragraph that starts "Before you show the gate" is followed directly by "Tell the user the path of the plan file". A new sentence must keep those positions.

**The README.** `README.md` line 69 lists every check that `cstack next --done plan` makes. A new refusal at the approval belongs in that list.

**Patterns to follow.** A refusal of the reader is a `PlanProblem` with the line and a plain sentence, and `readPlan` throws a `PlanFormatError` (exit code 3) with all of them. A done check returns one sentence for each problem. A git call uses `spawnSync("git", args, { cwd, encoding: "utf8" })` and `--end-of-options` before a revision. Tests of the reader edit the fixture `cstack/test/fixtures/plans/version-2.md` with `replace`. Tests with git use `makeRepo()` and `commitPlan()` from `cstack/test/helpers/plan-repo.ts`.

**Risks.** The reader is used by thirteen source files, so a change of the shape of `PlanUnit` reaches the audit, the unit commands and publish. An optional field that is absent when the unit has no declaration keeps every existing result equal. `read.ts` changed 17 times in its last 30 commits, always with `cstack/test/plan/read.test.ts`, and the last fixes were about messages of malformed unit lines. #147 changes `cstack/src/commands/next.ts` and `cstack/src/phases.ts` later, and #141 and #145 run now. Keeping `next.ts` unchanged lowers the chance of a conflict.

**Governing decisions.** ADR-RQG-B (`docs/decisions/ADR-RQG-B-plan-format-version-2.md`) sets `cstack-plan/2`. It raised the version once, for three new sections and two kinds of unit line, and it says that `readPlan()` opens no file. It does not say that a new optional unit line needs a new version. The ticket's CTO review block says that the format stays at version 2 and that the maintainer accepted this on 2026-12-03. The digest of 2026-12-04 (`docs/retros/reviewed/2026-12-04-digest.md`, line 467) says that ADR-RQG-B freezes the format for now, about a different change that would link the rules of `## Decisions` to units. US-2 AC6 of the specification still says "an optional section". ADR-PVL-C, about when a declaration counts, is created by #144, not by this ticket. The WHY comment of `next.ts` line 158 explains why the fact check lives outside `PhaseContext`.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- Today, a unit line that matches no known form after `- Depends on:` is a free note, and the reader skips it. Source: `cstack/src/plan/read.ts`, line 394: "if (slot >= 5) continue; // After Depends on, free notes and optional lines follow."
- Today, a unit line that matches no known form before `- Depends on:` is refused, so cstack 0.4.1 refuses a plan that puts a `- Changes test:` line there. Source: `cstack/src/plan/read.ts`, line 408: "This line does not belong to the unit."
- `isTestFile()` takes the path and the Test file of the unit. Source: `cstack/src/unit-files.ts`, line 10: "export function isTestFile(path: string, testFile: string): boolean {"
- The plan reader opens no file, and the checks that need the repository belong to the commands that approve a plan. Source: `docs/decisions/ADR-RQG-B-plan-format-version-2.md`, line 63: "It does not open any file."
- The close of the plan phase requires the Status `approved`. Source: `cstack/src/phases.ts`, line 77: "if (plan.header.Status !== "approved") missing.push("Status is not `approved`.");"
- The phase context reads the unit commits only when a check asks for them, from the target branch of the plan header. Source: `cstack/src/run-progress.ts`, line 36: "get: () => listUnitCommits(cwd, plan.header["Target branch"]),"
- The unit commits are compared with the upstream of the target branch when it has one, and with the local branch otherwise. Source: `cstack/src/plan/commits.ts`, line 34: "const base = upstream.status === 0 && upstream.stdout.trim() ? upstream.stdout.trim() : targetBranch;"
- `cstack next` adds the fact check only when it closes the plan phase, because the fact check needs the repository root. Source: `cstack/src/commands/next.ts`, line 158: "// WHY: the check of the facts needs the repository root, which PhaseContext does not carry (plan of ticket #102)."
- `cstack/src/report/reports.ts` builds a phase context by hand. Source: `cstack/src/report/reports.ts`, line 66: "const context: PhaseContext = {"
- `cstack measure` lists the commits of a plan file from the oldest, and reads each version with `git show`. Source: `cstack/src/measure/moments.ts`, line 117: "commits = (await git(root, ["log", "--reverse", "--format=%H %aI", "--", path])).trim().split("\n");"
- The build commits the plan file as the first commit of the branch, after the approval. Source: `cstack/guides/resolve-issue/build.md`, line 28: "3. Commit the plan file as the first commit of the branch, unless it is already committed."
- `cstack plan status` reports a unit commit that changes a file outside the `Files` line of its unit. Source: `cstack/src/commands/plan-status.ts`, line 75: "kind: "file-outside-unit","
- In the plan guide, the bullet right after "Tests" must stay "Test cases". Source: `cstack/test/guides/plan-guards.test.ts`, line 51: "expect(names[names.indexOf("Tests") + 1]).toBe("Test cases");"
- In the plan guide, the bullet right after "Test cases" must stay "Facts". Source: `cstack/test/guides/plan-guards.test.ts`, line 60: "expect(names[names.indexOf("Test cases") + 1]).toBe("Facts");"
- In the plan guide, the gate paragraph that starts "Before you show the gate" must be followed directly by "Tell the user the path of the plan file". Source: `cstack/test/guides/plan-guards.test.ts`, line 71: "expect(gate.slice(i + GATE.length).startsWith("\n\nTell the user the path of the plan file")).toBe(true);"
- The README lists every check that `cstack next --done plan` makes, in the entry of `cstack next`. Source: `README.md`, line 69: "When you close the plan phase with `--done plan`, `cstack next` checks the plan before it records the approval."
- The digest of 2026-12-04 froze the plan format for a check that links the rules of `## Decisions` to units, and planned that check after #148. Source: `docs/retros/reviewed/2026-12-04-digest.md`, line 467: "This needs a change of the plan format, which ADR-RQG-B freezes for now."
- `cstack unit commit` refuses a staged file that is not a file of the unit. Source: `cstack/src/commands/unit-commit.ts`, line 131: "is staged but is not a file of unit"
- `cstack unit red` lets a changed file of the unit through when `isTestFile()` accepts it with the Test file of the unit. Source: `cstack/src/commands/unit-red.ts`, line 20: "const code = status.entries.filter((e) => !isTestFile(e.path, testFile));"
- `cstack unit red` runs only the Test file of the unit. Source: `cstack/src/commands/unit-red.ts`, line 37: "const run = await runTests(root, testScript(commands, testFile), testFile, timeoutMs, {"
- The old tests of US-2 are the target-branch version of each existing test file that the branch changed or deleted. Source: `docs/projects/protect-the-verification-loop.md`, line 269: "the old tests are the version from the target branch of each existing test file that the branch changed or deleted."
- The build writes in the plan file before it commits the plan file. Source: `cstack/guides/resolve-issue/build.md`, line 23: "Then write in the plan file's"
- `cstack next` does not close a phase that is already done, so the plan phase is approved only once. Source: `cstack/src/commands/next.ts`, line 156: "is already done."
- `cstack/test/phases.test.ts` builds a phase context by hand in its helper. Source: `cstack/test/phases.test.ts`, line 17: "return { plan: readPlan(text), commits: { units: {}, invalid: [] }, doneAt: {}, ...overrides };"
- `cstack/test/template.test.ts` builds a phase context by hand. Source: `cstack/test/template.test.ts`, line 57: "const context = { plan: readPlan(filled), commits: { units: {}, invalid: [] }, doneAt: {} };"
- `cstack/test/run-progress.test.ts` builds a phase context by hand. Source: `cstack/test/run-progress.test.ts`, line 71: "const context = { plan, commits: { units: {}, invalid: [] }, doneAt: {} };"
- The type check covers the test files too, so a new required field of `PhaseContext` must reach every builder. Source: `cstack/tsconfig.json`, line 11: ""include": ["src", "test"]"
- A test of `listUnitCommits()` already builds a bare `origin` to check the upstream rule. Source: `cstack/test/plan/commits.test.ts`, line 54: "it("compares with origin/main when the local main is stale", () => {"
- `cstack/test/manifest.test.ts` checks every `cstack` command named in backticks in the skills and the guides. Source: `cstack/test/manifest.test.ts`, line 73: "expect(scan([join(root, "skills"), join(root, "guides")], root)).toEqual([]);"
- `cstack/test/guides/settings-applied.test.ts` refuses the phrases whose value the settings file owns, such as a test command. Source: `cstack/test/guides/settings-applied.test.ts`, line 13: ""npm test","
- The plan fixture `version-2.md` carries an approval time, so a test can commit it as an approved plan. Source: `cstack/test/fixtures/plans/version-2.md`, line 12: "Approved at: 2026-11-18T14:32:05+01:00"

## Decisions

- The plan format stays `cstack-plan/2`. The new line is optional, and a plan without it reads exactly as today. cstack 0.4.1 refuses a plan that uses the new line with "This line does not belong to the unit.", and this ticket accepts that cost. This plan file itself never uses the new line, because cstack 0.4.1 reads it. (2026-12-05, from the ticket's CTO review block and ADR-RQG-B, accepted by default by the user)
- A unit declares a case of an existing test that changes on purpose with the line `` - Changes test: `<test file>`: <the case> — <the reason> ``. It declares a whole test file, which the unit deletes or rewrites, with `` - Changes test: `<test file>` — <the reason> ``. The separator is a space, an em dash and a space. The case is not empty, it ends at the first " — ", and the reason is the rest of the line. The case and the reason are trimmed. Unit 1 builds it, with the case "the Changes test lines of a unit > reads each Changes test line into its unit and leaves a unit without one as before". (2026-12-05, from the example of the ticket, accepted by default by the user)
- `PlanUnit` gets an optional field `changesTests`, a list of `TestDeclaration`, in the order of the lines. A `TestDeclaration` holds `line` (the line of the plan file), `file`, `case` (absent for a whole file) and `reason`. A unit with no `- Changes test:` line has no `changesTests` field at all, so a plan without the line reads exactly as today. Unit 1 builds it, with the case "the Changes test lines of a unit > reads each Changes test line into its unit and leaves a unit without one as before". (2026-12-05, assumption not asked, so that every existing result stays equal)
- A `- Changes test:` line may go on over the next lines that start with two spaces, like a `- Test:` line. The continued text joins the line with one space, so it continues the reason. Unit 1 builds it, with the case "the Changes test lines of a unit > continues the reason of a Changes test line on a line that starts with two spaces". (2026-12-05, accepted by default by the user)
- The `- Changes test:` lines of a unit come right after its `- Test:` or `- No test:` line and its `- Negative criterion` lines, and before `- Minimum code:`. A unit with a `- No test:` line may have them. Unit 1 builds it, with the case "the Changes test lines of a unit > reads a Changes test line in a unit with a No test line". (2026-12-05, accepted by default by the user)
- The reader refuses a `- Changes test:` line anywhere else in a unit, also after `- Depends on:`, where today it would be a free note. A `- Negative criterion` line or a `- Test:` line after a `- Changes test:` line is refused too. The message is "The line `- Changes test:` is out of order. It comes after the `- Test:` or `- No test:` line and the `- Negative criterion` lines, and before `- Minimum code:`.". Unit 1 builds it, with the case "the Changes test lines of a unit > refuses a Changes test line that is out of order". (2026-12-05, accepted by default by the user)
- The reader refuses a `- Changes test:` line that does not have one of the two forms. The message is "`- Changes test:` holds `<test file>`: <the case> — <the reason>, or `<test file>` — <the reason> for a whole test file, with the file in backticks.". Unit 1 builds it, with the case "the Changes test lines of a unit > refuses a Changes test line that is not in its form". (2026-12-05, assumption not asked)
- The reader checks the declared path with `pathProblem()`, as it checks the paths of the `- Files:` line, and refuses it with the message of `pathProblem()`. Unit 1 builds it, with the case "the Changes test lines of a unit > refuses a Changes test line whose path is not a valid unit path". (2026-12-05, assumption not asked)
- The reader refuses a declared file that is not a test file according to `isTestFile(<declared file>, <Test file of the unit>)`, as `cstack unit red` calls it. A unit with a `- No test:` line passes an empty string as its Test file. The message is "The declared file `<file>` is not a test file. A `- Changes test:` line names a test file that exists on the target branch.", with the path in place of `<file>`. Unit 1 builds it, with the case "the Changes test lines of a unit > refuses a Changes test line whose file is not a test file". (2026-12-05, from the scope of the ticket, item 3, accepted by default by the user)
- The reader refuses a `- Changes test:` line whose reason is empty or holds only spaces. The message is "The `- Changes test:` line of `<file>` has an empty reason. Write why the test changes on purpose after \" — \".", with the path in place of `<file>`. Unit 1 builds it, with the case "the Changes test lines of a unit > refuses a Changes test line with an empty reason". (2026-12-05, from the scope of the ticket, item 3)
- The plan reader refuses a `- Changes test:` line whose file is missing from the `- Files:` line of its unit. The message is "The declared test file `<file>` is missing from `- Files:`.", with the path in place of `<file>`. Unit 1 builds it, with the case "the Changes test lines of a unit > refuses a Changes test line whose file is missing from the Files line". (2026-12-05, the user's answer)
- For one `- Changes test:` line, a form problem gives only the form message, and a path problem gives only the message of `pathProblem()`. Otherwise the reader gives each of the three other messages that applies, the test file, the `Files` line and the reason. (2026-12-05, assumption not asked)
- The new code of the reader carries the comment `// WHY: ADR-RQG-B. The Changes test line is optional, so a plan without it reads as before and the format stays cstack-plan/2.` Unit 1 writes it. (2026-12-05, accepted by default by the user)
- `cstack/src/plan/commits.ts` gets `fileOnTarget(repoDir, targetBranch, path)`, which returns a `TargetFile`: `{ ref: string; state: "exists" | "missing" | "unreadable" }`. The ref is the upstream of the target branch when it has one, and the local branch otherwise, the same rule as `listUnitCommits()`. The state is `exists` when `git cat-file -e <ref>:<path>` exits with 0, and `missing` otherwise. The state is `unreadable`, with the target branch name as the ref, when the name is not a valid branch name or the local branch does not exist. Unit 2 builds it, with the cases "the target branch check of the phase context > says that a file of the target branch exists and that a file only on HEAD is missing", "the target branch check of the phase context > reads the upstream of the target branch when it has one" and "the target branch check of the phase context > says that it cannot read a target branch that does not exist". (2026-12-05, tested answer)
- `PhaseContext` in `cstack/src/phases.ts` gets a required field `fileOnTarget: (path: string) => TargetFile`. `phaseContext()` in `cstack/src/run-progress.ts` sets it to a function that calls `fileOnTarget(cwd, plan.header["Target branch"], path)`, so git runs only when a check calls it. `cstack/src/report/reports.ts` sets it the same way with its repository root. The three test builders of a context, in `cstack/test/phases.test.ts`, `cstack/test/template.test.ts` and `cstack/test/run-progress.test.ts`, give a stub that answers `{ ref: "main", state: "exists" }`. `cstack/src/commands/next.ts` does not change. Unit 2 builds it. (2026-12-05, accepted by default by the user, from the CTO advisor)
- `planDone` refuses each declared test file that does not exist on the target branch. The message is "The declared test file `<file>` at line <n> of the plan does not exist on `<ref>`. A `- Changes test:` line names a test that exists before the change. If the file is new on the target branch, fetch it and run `cstack next --done plan` again.", with the path, the line of the declaration and the ref in place. Unit 3 builds it, in `declarationProblems(plan, fileOnTarget)` of `cstack/src/plan/approval.ts`, with the case "the done checks and start conditions > the declared test files > plan refuses a declared test file that does not exist on the target branch". (2026-12-05, from the scope of the ticket, item 4)
- `planDone` refuses a declared test file when the target branch cannot be read. The message is "The declared test file `<file>` at line <n> of the plan cannot be checked, because cstack cannot read the target branch `<ref>`. Check the `Target branch` line, fetch the branch and run `cstack next --done plan` again.". Unit 3 builds it, with the case "the done checks and start conditions > the declared test files > plan refuses a declared test file when the target branch cannot be read". (2026-12-05, accepted by default by the user, from the CTO advisor)
- `planDone` asks `fileOnTarget` once for each `- Changes test:` line, in the order of the units and of their lines, and never for a plan without such a line. Unit 3 builds it, with the case "the done checks and start conditions > the declared test files > plan asks the target branch only about the declared test files". (2026-12-05, assumption not asked)
- The new file `cstack/src/plan/approved.ts` exports `approvedDeclarations(root, planFile)`, where `planFile` is the path of the plan relative to the repository root. It returns `{ approved: false }` when no commit of the plan file has a time in `Approved at`. Otherwise it returns `{ approved: true; commit: string; declarations: ApprovedDeclaration[] }`, where an `ApprovedDeclaration` holds `unit` (the unit number), `file`, `case` (absent for a whole file) and `reason`. #144 calls it at publish time. Unit 4 builds it, with the cases "approvedDeclarations > returns the declarations of the first commit in which Approved at holds a time" and "approvedDeclarations > says that no approved commit exists yet". (2026-12-05, from the scope of the ticket, item 5)
- `approvedDeclarations` lists the commits of the plan file on HEAD from the oldest, with `git log --reverse --format=%H -- <plan file>` and the git options of `cstack/src/measure/moments.ts`. It reads each version with `git show <hash>:<plan file>` and skips a commit where that fails. It stops at the first version whose `Approved at` header line holds another value than `not yet`, and reads that version with `readPlan()`. Every later commit is ignored, so a declaration added after the approval is never returned. Unit 4 builds it, with the case "approvedDeclarations > ignores a declaration that a later commit adds". (2026-12-05, from the scope of the ticket, item 5, and the specification, US-2)
- When `readPlan()` refuses the approved version, `approvedDeclarations` lets its `PlanFormatError` go through. Unit 4 builds it, with the case "approvedDeclarations > throws a PlanFormatError when the approved version cannot be read". (2026-12-05, assumption not asked, so that an unreadable approved plan never looks like a plan with no declaration)
- When `git log` fails, `approvedDeclarations` throws a `PlanFormatError` whose message is "git log failed: " followed by the trimmed standard error of git, as `listUnitCommits()` does. Unit 4 builds it, with the case "approvedDeclarations > throws a PlanFormatError when git cannot list the commits of the plan file". (2026-12-05, assumption not asked)
- The tests of `cstack/test/plan/approved.test.ts` import the new module with a dynamic `import("../../src/plan/approved.js")` inside each case. (2026-12-05, from the brief of the run)
- The template comment of the units describes the new line right after the two lines about `- Negative criterion <k>:`, with exactly these two lines. The first is "- Changes test: `<test file>`: <the case> — <the reason>   or   - Changes test: `<test file>` — <the reason>". The second starts with two spaces and is "  Optional. Write one line for each case of an existing test that the unit changes on purpose, because the unit changes the behaviour that the case checks. Write the case as the test report names it on the target branch, before the change. Name the test file alone, without a case, when the unit deletes or rewrites the whole file. These lines come right after the Test and Negative criterion lines. The test file exists on the target branch, and it also appears in Files. The reason is never empty, and a line that starts with two spaces continues it. Only the lines of the approved plan count. A line added after the approval never counts.". Unit 5 builds it, with the case "the plan template > describes the Changes test line in its unit comment". (2026-12-05, from the scope of the ticket, item 6, and the CTO advisor)
- The plan guide gets a new bullet right after the "Facts" bullet and before the "Settings" bullet, with exactly this text: "- **Existing tests.** When a unit changes a behaviour that an existing test checks, the plan declares each case of that test that changes on purpose. Write one `- Changes test:` line for each such case in that unit, with its reason, as the template comment says. Name the case as the test report names it on the target branch, before the change. When the unit deletes or rewrites a whole test file, name the file without a case. Only the declarations of the approved plan count, so write them all before the gate.". Unit 6 builds it, with the cases "plan guide: the declared changes of existing tests > puts the Existing tests bullet right after the Facts bullet" and "plan guide: the declared changes of existing tests > the Existing tests bullet asks for a Changes test line with the case name of the target branch". (2026-12-05, from the scope of the ticket, item 6)
- In the approval gate of the plan guide, a new paragraph comes right after the paragraph that starts "Tell the user the path of the plan file", with exactly this text: "Show every `- Changes test:` line of the plan to the user, with its unit, its test and its reason. These are the existing tests that the plan changes on purpose, and the user approves them with the plan. When the plan has none, say so in one sentence.". The paragraph that starts "Before you show the gate" does not change. Unit 6 builds it, with the case "plan guide: the declared changes of existing tests > the gate shows every declared change of an existing test". (2026-12-05, from the scope of the ticket, item 6)
- The new sentences of the template and the guide name no `cstack` command in backticks, because `cstack/test/manifest.test.ts` checks every such mention. They hold none of the phrases that `cstack/test/guides/settings-applied.test.ts` refuses, such as "rebase" or a test command. The sentences that release 0.4.1 added to the "Test cases" and "Files" bullets stay as they are. (2026-12-05, tested answer, from the code mapping and the brief of the run)
- The README entry of `cstack next` (line 69) gets one sentence after "Each negative criterion must be named by at least one unit.": "Each test file that a `- Changes test:` line declares must exist on the target branch, read from its upstream when it has one.". US-2 AC6 of the specification says "an optional unit line, `- Changes test:`," in place of "an optional section", and "that line" in place of "that section". ADR-RQG-B gets a dated section "Addition of 2026-12-05: the Changes test line" of a few sentences. It names the line, says that it is optional, says that a plan without it reads as before, and says that the version stays 2 for that reason. It links #142. Unit 7 writes all three. (2026-12-05, accepted by default by the user)
- The negative criteria 1 and 2 come from one sentence of the acceptance, "A line that names a file that is not a test file is refused, and so is a line with an empty reason.". They are split so that `cstack unit break` proves each refusal on its own. (2026-12-05, accepted by default by the user)
- Use the plan fixture `cstack/test/fixtures/plans/version-2.md` through `replace` inside each new case, as the existing cases do, and never change the fixture file itself. Other tests name fixed line numbers of it. (2026-12-05, assumption not asked)
- The settings of `main` declare the per-case test report. Write each case of a unit exactly as the report names it: the titles of its `describe` blocks and its test title, joined by " > ". (2026-12-05, from the last comment on #142)
- Never change `.cstack/settings.json` in this branch. The independent review stops on any change of that file unless the plan accepts it, and this plan does not accept one. (2026-12-05, from the last comment on #142 and from the brief of the run)
- Release 0.4.1 changed `cstack/guides/resolve-issue/plan.md` on 2026-12-05. Its "Test cases" and "Files" bullets ask for a named case for each behaviour rule of `## Decisions`, and for the exact words of a text that a test checks. This ticket adds a sentence to the same guide and keeps those sentences of 0.4.1. (2026-12-05, from the brief of the run)
- The plan format stays `cstack-plan/2`, which ADR-RQG-B sets. The digest of 2026-12-04 treats that format as frozen until #148. A plan without the new unit line reads as it does today. If the new line turns out to need a new version of the format, the main conversation stops and asks the user in the chat before the approval gate. (2026-12-05, from the brief of the run)
- #144 uses the declarations at publish time, through the function of item 5 of the scope. #147 also changes `cstack/src/commands/next.ts` and `cstack/src/phases.ts`, later in milestone V3. (2026-12-05, from the brief of the run)
- Four tickets of epic #137 run at the same time, each in its own worktree: #140, #141, #142 and #145. #141 and #145 both change `cstack/src/run-state.ts`. #145 changes `cstack/src/manifest.ts`, and this ticket changes the plan reader that other commands use. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-05, from the brief of the run)
- No ticket changes the version in `cstack/package.json`. (2026-12-05, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. (2026-12-05, from the brief of the run, confirmed by the user on 2026-12-03)
- This run uses `cstack` 0.4.1 and its skills. Follow the installed skill and the guides that `cstack next` prints. They start every helper as a Claude Code sub-agent, and they run the units one after the other. (2026-12-05, from the brief of the run)
- Never start an Orca worker for a helper. Nobody runs `orca orchestration`, `orca worktree create` or `orca worktree rm` during this run, except the main conversation, which uses `orca orchestration` only to ask the coordinator about coordination and to send the final `worker_done`. The only exception that the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-05, from the brief of the run)
- The quality guards are part of `cstack`. `cstack unit red` checks each named test case, `cstack unit break` proves each negative criterion, and `cstack next --done plan` checks the facts of the plan. Do not apply them by hand on top. Follow the guides. (2026-12-05, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change the installed skills folder of Claude Code. Work around it, tell the user in the chat at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it in the chat. (2026-12-05, from the brief of the run)
- At the end, the retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-05, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-05, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-05, from the brief of the run)
- Never use `git commit -a` for a fix. A fix commit after a review keeps the scope of the commit messages, such as `fix(cli):` or `fix(skill):`. (2026-12-05, from the brief of the run and the conventions file)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-05, from the brief of the run)
- Several runs share this machine. If the full `npm test` fails on a 5-second timeout, run the failing test file alone before you conclude that the code is wrong. (2026-12-05, from the brief of the run and the conventions file)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-05, from the brief of the run)
- If the run stops on a usage limit, the user asks to resume it. Resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-05, from the brief of the run)
- Run `cstack audit` and `cstack measure` with a home folder of their own, because today both commands open the session files of every project of this machine. Create a temporary folder outside the repository with a `.claude/projects` folder inside. Copy into it only the session folder of this worktree from the Claude Code projects folder, whose name is the path of this worktree with each character that is not a letter or a digit replaced by `-`. Run both commands with `--home <temporary folder>`, and remove the folder after the retrospective. The retrospective says that the run used this home folder. (2026-12-05, from the brief of the run)
- Every stop of the skill goes to the user, directly in the chat. That covers the blocked-ticket stop, the question round, the approval gate of the plan and the questions after the build. Nobody answers them in the user's place, and nobody sends them to the coordinator. The gate waits for the user's explicit approval, and a French "oui", "ok" or "go" counts as approval. (2026-12-05, from the brief of the run)
- The main conversation uses the coordinator's `ask` only for coordination, for example for a decision about another ticket. (2026-12-05, from the brief of the run)
- The conversation with the user is in French. Everything written in the repository and on GitHub is in English. (2026-12-05, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-05, from the brief of the run)
- Never read, run or change anything in the two folders of private work data that the brief names, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-05, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-05, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-05, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the user in the chat. (2026-12-05, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, because they would change the tool and the skill that the user runs now. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-05, from the brief of the run)
- This repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, this plan file and the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-05, from the brief of the run and the conventions file)
- Before `cstack publish`, run two checks, and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, run `python3 -B scripts/private_names.py check <that file>`, and see it exit with 0. Never print the private list. (2026-12-05, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-05, from the brief of the run)
- If the `cstack` check of the pull request is cancelled with "The job was not acquired by Runner", it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-05, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-05, from the brief of the run)
- When the run ends, whatever the ending, the main conversation reports to the coordinator with one `worker_done`. It gives the pull request with its link and the state of its checks, or the reason the run stopped, and the path of the retrospective file. The main conversation stays available afterwards, because the coordinator may ask to update the branch after another pull request merges. (2026-12-05, from the brief of the run)

## Architecture

The approach is locked by the ticket and the answers of the question round, so no architecture options were drawn. The reader takes the new line as an optional unit line, next to the Test lines, and keeps opening no file. The approval reaches git through one new required field of `PhaseContext`, a function that `phaseContext()` wires to `fileOnTarget()` of `cstack/src/plan/commits.ts`. A new module, `cstack/src/plan/approved.ts`, reads the plan as it was at its first approved commit, with the approach of `cstack/src/measure/moments.ts` but synchronous. The template, the plan guide, the README, the specification and ADR-RQG-B describe the line.

The new git calls take their paths from the plan through argument lists, never through a shell, and the reader refuses a path that starts with a dash. There is no other security surface.

No new decision since the question round.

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

### Unit 1: Read the Changes test lines of a unit
- Files: `cstack/src/plan/read.ts`, `cstack/test/plan/read.test.ts`
- Test: `cstack/test/plan/read.test.ts`: the Changes test lines of a unit > reads each Changes test line into its unit and leaves a unit without one as before
- Test: `cstack/test/plan/read.test.ts`: the Changes test lines of a unit > reads a Changes test line in a unit with a No test line
- Test: `cstack/test/plan/read.test.ts`: the Changes test lines of a unit > continues the reason of a Changes test line on a line that starts with two spaces
- Test: `cstack/test/plan/read.test.ts`: the Changes test lines of a unit > refuses a Changes test line that is out of order
- Test: `cstack/test/plan/read.test.ts`: the Changes test lines of a unit > refuses a Changes test line that is not in its form
- Test: `cstack/test/plan/read.test.ts`: the Changes test lines of a unit > refuses a Changes test line whose path is not a valid unit path
- Test: `cstack/test/plan/read.test.ts`: the Changes test lines of a unit > refuses a Changes test line whose file is not a test file
- Test: `cstack/test/plan/read.test.ts`: the Changes test lines of a unit > refuses a Changes test line with an empty reason
- Test: `cstack/test/plan/read.test.ts`: the Changes test lines of a unit > refuses a Changes test line whose file is missing from the Files line
- Negative criterion 1: the Changes test lines of a unit > refuses a Changes test line whose file is not a test file
- Negative criterion 2: the Changes test lines of a unit > refuses a Changes test line with an empty reason
- Minimum code: In `cstack/src/plan/read.ts`, export the interface `TestDeclaration` and add the optional field `changesTests?: TestDeclaration[]` to `PlanUnit`. In `readUnit`, match `- Changes test:` with a pattern of its own, checked before `FIELD_LINE`, as `CRITERION_LINE` is. Accept it only while the slot is the one of `- Test:` and `- No test:`. Keep the raw text and its line, and let a line that starts with two spaces continue it. Refuse a `- Negative criterion` line that comes after a `- Changes test:` line. After the loop, parse each line with a pattern such as ``/^`([^`]+)`(?:: (\S.*?))? —(?: (.*))?$/``, then run the checks in the order and with the messages that `## Decisions` gives. Import `isTestFile` from `cstack/src/unit-files.ts`. Set `changesTests` only when the unit has at least one such line. Put the `WHY:` comment of `## Decisions` above the new pattern. In the test file, build each plan from the fixture `version-2.md` with `replace`, inside the case. Each refusal case checks the exact message of `## Decisions` and its line, so that it fails before the code exists. The out-of-order case puts the line after `- Minimum code:` and, in a second plan, after `- Depends on:`, where today it is a free note. Every case that checks that something is absent also checks something that is present.
- Refactor: None.
- Commit message: `feat(cli): read the Changes test lines of a plan unit`
- Depends on: none
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "the sections of version 2 > refuses a version 2 plan that has no section Negative criteria", "the sections of version 2 > refuses a version 2 plan that has no section Facts", "the sections of version 2 > refuses a version 2 plan that has no section Changes to what the ticket fixes", "the units, the questions and the pull request > flags unit-no-test at line 47", "the units, the questions and the pull request > flags unit-test-not-in-files at line 47", "the units, the questions and the pull request > flags path-dotdot at line 46", "the units, the questions and the pull request > flags path-dotgit at line 46", "the units, the questions and the pull request > flags path-absolute at line 46", "the units, the questions and the pull request > flags path-dash at line 46", "the units, the questions and the pull request > flags path-semicolon at line 46", and 23 more.

### Unit 2: Say whether a file exists on the target branch
- Files: `cstack/src/plan/commits.ts`, `cstack/src/phases.ts`, `cstack/src/run-progress.ts`, `cstack/src/report/reports.ts`, `cstack/test/run-progress.test.ts`, `cstack/test/phases.test.ts`, `cstack/test/template.test.ts`
- Test: `cstack/test/run-progress.test.ts`: the target branch check of the phase context > says that a file of the target branch exists and that a file only on HEAD is missing
- Test: `cstack/test/run-progress.test.ts`: the target branch check of the phase context > reads the upstream of the target branch when it has one
- Test: `cstack/test/run-progress.test.ts`: the target branch check of the phase context > says that it cannot read a target branch that does not exist
- Minimum code: Add `TargetFile` and `fileOnTarget()` to `cstack/src/plan/commits.ts`, as `## Decisions` says. Add the required field `fileOnTarget` to `PhaseContext`, and set it in `phaseContext()` and in `cstack/src/report/reports.ts`. Give the stub of `## Decisions` to the three test builders of a context. The cases use `makeRepo()` and `commitPlan()` of `cstack/test/helpers/plan-repo.ts`, and a bare repository as `origin` for the upstream case, as `cstack/test/plan/commits.test.ts` does. They call `phaseContext(dir, plan file, plan, state).fileOnTarget(path)` and check the whole `TargetFile`.
- Refactor: Move the choice between the upstream and the local branch out of `listUnitCommits()` into one function that `listUnitCommits()` and `fileOnTarget()` both use. Keep every message of `listUnitCommits()`, and run `cstack/test/plan/commits.test.ts` after the move.
- Commit message: `feat(cli): say whether a file exists on the target branch of a plan`
- Depends on: none

### Unit 3: Refuse the approval of a declared test file that the target branch lacks
- Files: `cstack/src/plan/approval.ts`, `cstack/src/phases.ts`, `cstack/test/phases.test.ts`
- Test: `cstack/test/phases.test.ts`: the done checks and start conditions > the declared test files > plan refuses a declared test file that does not exist on the target branch
- Test: `cstack/test/phases.test.ts`: the done checks and start conditions > the declared test files > plan refuses a declared test file when the target branch cannot be read
- Test: `cstack/test/phases.test.ts`: the done checks and start conditions > the declared test files > plan asks the target branch only about the declared test files
- Negative criterion 3: the done checks and start conditions > the declared test files > plan refuses a declared test file that does not exist on the target branch
- Minimum code: Add `declarationProblems(plan, fileOnTarget)` to `cstack/src/plan/approval.ts`, with the two messages of `## Decisions`. Call it at the end of `planDone`. Put the new `describe` block inside the `describe` block "the done checks and start conditions". Each case builds a plan from the fixture `approved.md` with answered questions and `- Changes test:` lines in its units, and passes a stub `fileOnTarget` that records the paths it gets. The first case declares two files, one that the stub says exists and one that it says is missing, and expects exactly one message, for the missing one. The third case checks that the stub got the declared paths in order for that plan, and no path for the plan without a declaration.
- Refactor: None.
- Commit message: `feat(cli): refuse the approval of a plan whose declared test file is missing from the target branch`
- Depends on: 1, 2

### Unit 4: Read the declarations of the plan as they were at approval
- Files: `cstack/src/plan/approved.ts`, `cstack/test/plan/approved.test.ts`
- Test: `cstack/test/plan/approved.test.ts`: approvedDeclarations > returns the declarations of the first commit in which Approved at holds a time
- Test: `cstack/test/plan/approved.test.ts`: approvedDeclarations > ignores a declaration that a later commit adds
- Test: `cstack/test/plan/approved.test.ts`: approvedDeclarations > says that no approved commit exists yet
- Test: `cstack/test/plan/approved.test.ts`: approvedDeclarations > throws a PlanFormatError when the approved version cannot be read
- Test: `cstack/test/plan/approved.test.ts`: approvedDeclarations > throws a PlanFormatError when git cannot list the commits of the plan file
- Negative criterion 4: approvedDeclarations > ignores a declaration that a later commit adds
- Minimum code: Write `cstack/src/plan/approved.ts` with `approvedDeclarations()`, `ApprovedDeclaration` and `ApprovedDeclarations`, as `## Decisions` says, with `spawnSync` as `cstack/src/plan/commits.ts` uses it. Each case imports the module with a dynamic `import()` and builds its plan versions from the fixture `version-2.md` with `replace`. It commits them with `commitPlan()` in a repository from `makeRepo()`. The first case commits a draft with `Approved at: not yet` and one declaration, then the approved version with two other declarations, and expects only those two, with the hash of the approved commit. The second case commits the approved version with one declaration, then a later version with one more, and expects only the first. The third case expects `{ approved: false }` for a plan committed only as a draft, and for a plan file that was never committed. The fourth case commits an approved version that the reader refuses. The fifth case runs in a folder that is not a git repository.
- Refactor: None.
- Commit message: `feat(cli): read the test declarations of a plan as they were at approval`
- Depends on: 1

### Unit 5: Describe the Changes test line in the plan template
- Files: `cstack/skills/resolve-issue/templates/plan.md`, `cstack/test/template.test.ts`
- Test: `cstack/test/template.test.ts`: the plan template > describes the Changes test line in its unit comment
- Minimum code: Add the two lines of `## Decisions` to the comment of `## Implementation units`, right after the line that starts "  Write one line for each negative criterion". The case checks that the section holds "- Changes test: `<test file>`: <the case> — <the reason>", "- Changes test: `<test file>` — <the reason>" and "as the test report names it on the target branch". Then run `cstack/test/template.test.ts`, `cstack/test/guides/build-start.test.ts` and `cstack/test/guides/questions-guards.test.ts`, which read the template.
- Refactor: None.
- Commit message: `docs(skill): describe the Changes test line in the plan template`
- Depends on: 1

### Unit 6: Ask the plan guide to declare and show the changes of existing tests
- Files: `cstack/guides/resolve-issue/plan.md`, `cstack/test/guides/plan-guards.test.ts`
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: the declared changes of existing tests > puts the Existing tests bullet right after the Facts bullet
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: the declared changes of existing tests > the Existing tests bullet asks for a Changes test line with the case name of the target branch
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: the declared changes of existing tests > the gate shows every declared change of an existing test
- Minimum code: Add the bullet and the paragraph of `## Decisions` to `cstack/guides/resolve-issue/plan.md`, word for word. Reuse the helpers `section()` and `bullet()` of the test file. The second case checks the whole bullet text. The third case checks that the new paragraph comes right after the paragraph that starts "Tell the user the path of the plan file". Then run `cstack/test/guides/`, `cstack/test/manifest.test.ts`, `cstack/test/skill-size.test.ts` and `cstack/test/e2e/`, which read the words of the guides.
- Refactor: None.
- Commit message: `docs(skill): ask the plan guide to declare and show the changes of existing tests`
- Depends on: 5
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "plan guide: the three guards > Test cases bullet says: Write one `Test` line for each new case of a unit,", "plan guide: the three guards > Test cases bullet says: A case that the plan does not name is not checked ", "plan guide: the three guards > Test cases bullet says: For each negative criterion, add a `- Negative cri", "plan guide: the three guards > Test cases bullet says: That unit also lists, on its `Files` line, the cod", "plan guide: the three guards > Facts bullet says: Every fact about the code or about production that", "plan guide: the three guards > Facts bullet says: Nothing may follow the source.", "plan guide: the three guards > Facts bullet says: A fact that no file shows becomes a blocking quest", "plan guide: the three guards > Facts bullet says: A change to something that the ticket fixes goes u".

### Unit 7: Describe the Changes test line in the README, the specification and ADR-RQG-B
- Files: `README.md`, `docs/projects/protect-the-verification-loop.md`, `docs/decisions/ADR-RQG-B-plan-format-version-2.md`
- No test: prose only, in the three places that `## Decisions` names.
- Minimum code: Write the README sentence and the two changes of US-2 AC6 exactly as `## Decisions` gives them. Write the dated section of ADR-RQG-B at the end of the record, in a few short sentences, with the content that `## Decisions` gives. Follow the documentation writing rules: one idea per sentence, sentences under about 25 words, every sentence with a subject and a verb.
- Refactor: None.
- Commit message: `docs: describe the Changes test line in the README, the specification and ADR-RQG-B`
- Depends on: 3, 4

## Documentation duties

- The entry of `cstack next` in `README.md`: applies, written by unit 7.
- US-2 AC6 of the specification page `docs/projects/protect-the-verification-loop.md`: applies, written by unit 7.
- ADR-RQG-B: applies, written to `docs/decisions/ADR-RQG-B-plan-format-version-2.md` by unit 7, with the `WHY: ADR-RQG-B` comment in `cstack/src/plan/read.ts` written by unit 1.
- ADR-PVL-C, about when a declaration counts at publish time: does not apply. The ticket that runs the old tests at publish time (#144) creates it.
- A comment on this ticket (#142) that says what was built: applies, written to the ticket by the document phase.
- A comment on the ticket that runs the old tests at publish time (#144): applies. It names `approvedDeclarations(root, planFile)` of `cstack/src/plan/approved.ts`, its result, and the field `changesTests` of a unit. It says that a declared case carries its name on the target branch.
- `cstack/src/manifest.ts`: does not apply. No command, usage line or exit code changes.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: Declared file on the Files line
Should the plan reader also refuse a `- Changes test:` line whose file is not on the `- Files:` line of its unit? The ticket asks only for two refusals: a file that is not a test file, and an empty reason. But a unit that changes a behaviour also changes the existing test that checks it, so the test file belongs on its `Files` line. Today `cstack plan status` reports a unit commit that changes a file outside its `Files` line, but only after the build. Recommended answer: yes, refuse it in the reader, with the same message form as the Test line, "The declared test file `<file>` is missing from `- Files:`.".
- For: the user
- Answer: Yes. The reader refuses a declared file that is missing from the `- Files:` line of its unit, with the message "The declared test file `<file>` is missing from `- Files:`.". The user approved the recommended answer with "ok" in the chat, on 2026-12-05.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes. PhaseContext gained the required field fileOnTarget. Its five builders (phaseContext, reports.ts and three test files) all set it, and the type check confirms it. PlanUnit gained the optional field changesTests, so readers of PlanUnit see no change when it is absent. listUnitCommits now shares targetRef() with fileOnTarget, and test/plan/commits.test.ts still passes. The companion files of the changed files (read.ts with read.test.ts, phases.ts with phases.test.ts, the template with template.test.ts, the guide with plan-guards.test.ts) are all in the branch. No WHY or DECISION comment conflicts with the change.

Reviewers. Correctness: no finding. Security: no finding. Conventions: no finding. Simplicity: four findings, all fixed in one commit (reuse GIT_OPTIONS and headerValue from moments.ts, and a flatMap in approved.ts). The regex exec/test pair in read.ts was left as it is, because the gain is one line.

Judgment calls. A Test line after a Changes test line gets the generic "repeated or out of order" message, not the Changes test message. It is still refused, and the plan only asks for a refusal, so this stays. Note for ticket 144: approvedDeclarations needs a path relative to the repository root, and approved: false must count as a refusal.

Independent review: none. Two independent reviewers changed no code and made no commit. Judgment calls for the pull request body: (1) `git cat-file -e` also succeeds for a folder, so a line that names a folder under `test/` passes the approval check, and `git cat-file -t` returning `blob` would close that gap; the recorded decision names `-e`, so it stays. (2) `approvedDeclarations` keeps the first approved commit, so declarations added at a later second approval never count, and #144 should decide whether that is wanted. (3) The build commits the plan file after the approval, so an edit between the two would still count. (4) A declaration that repeats the same file and case is not refused. (5) The function needs a path relative to the repository root, and `approved: false` must count as a refusal.

## Briefing

### What you should know about what was built

The branch adds the optional `- Changes test:` unit line and the refusals of the plan reader. It also adds the approval check against the target branch, and `approvedDeclarations()`, which reads the declarations from the first approved commit of the plan. It does what the ticket asked, and each acceptance criterion has its test. I ran the type check and the full test suite again myself: all 2046 tests pass.

**What you need to do**

- Merge the pull request yourself once its checks are green. Nothing else needs a decision from you.

**What to watch**

- Do not write a `- Changes test:` line in a plan until a release of `cstack` ships this code. The installed 0.4.1 refuses the line with "This line does not belong to the unit.", and that message says nothing about the version.
- The ticket that runs the old tests before the push (#144) must use the new function strictly. It passes a path relative to the repository root, and it treats `approved: false` as a refusal. It also compares declared files by exact path, because the approval check accepts a folder too. The comment left on #144 already says all of this.

**What changed since the plan**

- A `- Test:` line placed after a `- Changes test:` line is refused with the general "repeated or out of order" message, not with the message of the new line. The plan only asked for a refusal, so I kept it.
- The new module reuses the git options and the header reader of `cstack measure`, which `cstack/src/measure/moments.ts` now exports. A later change to those options also changes how the approved declarations are read.

### Details

The build matches the plan. The seven units are committed, and the review found nothing in correctness, security or conventions. The simplicity review led to one refactor commit (d8848b0). I re-ran `npm run typecheck` and `npm test` in `cstack/` on 2026-12-05: the type check is clean, and 112 test files with 2046 tests pass. The seven test files that the ticket touches pass on their own too, with 183 tests.

Merging. The repository has no special merge rule for this branch, and the user merges every pull request. #144 is blocked by this ticket, so merging it unblocks #144. The other tickets of the wave (#140, #141, #145) change `cstack/src/run-state.ts` and `cstack/src/manifest.ts`, which this branch does not touch. The `update-branch` phase has already run.

The new line and cstack 0.4.1. The plan format stays `cstack-plan/2`, as the ticket's CTO review block decided on 2026-12-03, and I do not reopen that. The cost was accepted in `## Decisions`. cstack 0.4.1 refuses a `- Changes test:` line before `- Depends on:` with "This line does not belong to the unit." (`cstack/src/plan/read.ts` at 0.4.1, line 408, quoted in `## Facts`). The template and the guide that ask for the line ship in the same package as the reader, so a run that follows its own installed guide never meets that refusal. The risk is a person or an agent who copies the new form from `main` or from the README into a plan while 0.4.1 is still installed. No ticket changes the version in `cstack/package.json`, so the next release decides when the line becomes usable. Until #144 ships, a declaration only feeds the approval check, so waiting costs nothing.

The contract of `approvedDeclarations()` for #144. `cstack/src/plan/approved.ts` line 29 skips a commit where `git show <hash>:<plan file>` fails. So an absolute path, or a path relative to another folder, makes every commit fail and returns `{ approved: false }` (line 38) without an error. That fails closed only if #144 treats `approved: false` as a refusal. `fileOnTarget()` in `cstack/src/plan/commits.ts` line 51 uses `git cat-file -e`, which also succeeds for a tree. A path under a test folder, such as `cstack/test/plan`, passes `isTestFile()` (`cstack/src/unit-files.ts`, line 6, the folder list) and then passes the approval check. If #144 compares a failing file with the declared file by exact path, a folder declaration covers nothing, and the push stops, which is the safe direction. If #144 matched by prefix, one line would cover a whole folder. The decision in `## Decisions` names `-e`, so the build kept it. The one-line fix is `git cat-file -t` and a check for `blob`. I leave that to #144, because #144 decides how declarations are matched. The comment on #144 (https://github.com/gambitl/claude-code-stack/issues/144) already names the relative path, the `approved: false` rule, the folder gap and the repeated declaration. By default, if nobody acts, #144 reads that comment while it plans.

The message of a Test line after a Changes test line. `## Decisions` says that a `- Negative criterion` line or a `- Test:` line after a `- Changes test:` line is refused, with the out-of-order message of the new line. The build gives that message for a criterion line (`cstack/src/plan/read.ts`, line 389). A Test line there reaches the older slot check and gets the general message. The plan is still refused, and no test names that message. The review log records this as a judgment call, and I agree with keeping it.

The reuse of `cstack measure` code. `cstack/src/plan/approved.ts` line 2 imports `GIT_OPTIONS` and `headerValue` from `cstack/src/measure/moments.ts`, which the review fix exported. The plan already asked for the git options of `moments.ts`, so only `headerValue` is new coupling. `GIT_OPTIONS` holds `--literal-pathspecs` and `log.follow=false`, and the reading of the approved commit relies on both. Someone who changes them for `cstack measure` changes the publish check of #144 too. Moving both into a small shared git module would remove that coupling. It is a refactor that no ticket needs now, so I do not propose it in this branch.

A new question, non-blocking, for the maintainer when #144 is planned. It goes word for word, in English, to ticket #144: "Scope item 6 of #144 turns a failing case that the plan declares only after the approval into a blocking question for the user. When the user answers yes, what lets the next `cstack publish` through? `approvedDeclarations()` in `cstack/src/plan/approved.ts` reads only the first commit of the plan file whose `Approved at` holds a time, and the plan phase closes only once, so it never returns a declaration added later. Should #144 read the user's answer from `## Blocking questions`, or should the run stop for good?" It is non-blocking for this ticket, because #142 only fixes how the approved declarations are read, and its acceptance is met whatever the answer. The answer changes the design of #144 and its ADR-PVL-C. By default, #144 meets the question while it plans.

The earlier questions are all resolved. Blocking question 1 was answered yes by the user, and the reader refuses a declared file that is missing from `- Files:` (`cstack/src/plan/read.ts`, line 529), with its own test case. Draft questions 3 to 7 were built as recommended. The line has the form and the place that the round gave. The reader calls `isTestFile()` with the Test file of the unit (line 526). `fileOnTarget()` and `listUnitCommits()` share the ref rule through `targetRef()`. The README, US-2 AC6 and ADR-RQG-B carry the new line, and the dated section of the ADR starts at its line 83. The two refusals of the acceptance are two separate negative criteria. The window between the approval and the first commit of the plan file stays as the earlier block described, and the comment on #144 names it. The two locked decisions, the format at version 2 and "only the approved declarations count", are kept.

I checked security and authorization, scale and performance, operations and cost, failure modes and rollback, and the user interface, and found nothing more in them for this ticket.

## Non-blocking questions

For the maintainer, when #144 is planned: "Scope item 6 of #144 turns a failing case that the plan declares only after the approval into a blocking question for the user. When the user answers yes, what lets the next `cstack publish` through? `approvedDeclarations()` in `cstack/src/plan/approved.ts` reads only the first commit of the plan file whose `Approved at` holds a time, and the plan phase closes only once, so it never returns a declaration added later. Should #144 read the user's answer from `## Blocking questions`, or should the run stop for good?"

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): declare intended changes of existing tests in the plan

````markdown
## What this adds

A unit of a plan can now declare that an existing test case changes on purpose. The line is `- Changes test: `<test file>`: <the case> — <the reason>`. For a test file that the unit deletes or rewrites, you write the file without a case. The plan reader puts these lines in a new optional field, `changesTests`, of each unit.

A new function, `approvedDeclarations(root, planFile)`, returns the declarations as they were in the first commit of the plan file whose `Approved at` holds a time. A declaration that a later commit adds is never returned. Ticket #144 will use it, so that an agent cannot unblock a push by adding a declaration after the approval.

## Key decisions

- The plan format stays `cstack-plan/2`. The new line is optional, and a plan without it reads as before. ADR-RQG-B has a new dated section that says so.
- The reader refuses a line whose file is not a test file, whose reason is empty, whose path is not valid, or whose file is missing from the `Files` line of its unit.
- When you close the plan phase, `cstack` refuses a declared file that does not exist on the target branch, or that it cannot check because it cannot read that branch. This uses a new field of `PhaseContext`, `fileOnTarget`, which runs git only when a check asks.
- The plan guide asks the agent to show every declaration at the approval gate.

## Files touched

The reader is in `cstack/src/plan/read.ts`. The target branch check is in `cstack/src/plan/commits.ts`, `cstack/src/plan/approval.ts`, `cstack/src/phases.ts`, `cstack/src/run-progress.ts` and `cstack/src/report/reports.ts`. The new function is in `cstack/src/plan/approved.ts`. It reuses the git options and the header reader of `cstack/src/measure/moments.ts`, which now exports them. The template, the plan guide, the README, the specification and ADR-RQG-B describe the line. The plan file is `docs/plans/2026-12-05-142-declare-intended-changes-of-existing-tests-in-the-plan.md`.

## Judgment calls from the independent review

The review changed no code. It raised these points for #144 and for the maintainer.

- The check on the target branch uses `git cat-file -e`, which also accepts a folder. A declared folder under `test/` therefore passes.
- `approvedDeclarations` keeps the first approved commit, so declarations added at a later second approval never count.
- The build commits the plan file after the approval, so an edit between the two would count.
- A declaration that repeats the same file and case is not refused.
- The function needs a path relative to the repository root, and `approved: false` must count as a refusal.
- A `- Test:` line after a `- Changes test:` line is refused with the general "out of order" message.

A plan with the new line is refused by `cstack` 0.4.1 with "This line does not belong to the unit.", so nobody should write the line before a release carries this code.

## Open questions, not needed for this pull request

You can merge this pull request without an answer to the question below. It is for the maintainer, when #144 is planned.

"Scope item 6 of #144 turns a failing case that the plan declares only after the approval into a blocking question for the user. When the user answers yes, what lets the next `cstack publish` through? `approvedDeclarations()` in `cstack/src/plan/approved.ts` reads only the first commit of the plan file whose `Approved at` holds a time, and the plan phase closes only once, so it never returns a declaration added later. Should #144 read the user's answer from `## Blocking questions`, or should the run stop for good?"

Fixes #142
````

## Documentation

- Comment on ticket #142 that says what was built: https://github.com/gambitl/claude-code-stack/issues/142
- Comment on ticket #144 that names `approvedDeclarations`, its result, the field `changesTests` and its limits: https://github.com/gambitl/claude-code-stack/issues/144
- ADR-RQG-B, with a new dated section: `docs/decisions/ADR-RQG-B-plan-format-version-2.md`. The `WHY: ADR-RQG-B` comment is in `cstack/src/plan/read.ts`.
- Specification page, US-2 AC6: `docs/projects/protect-the-verification-loop.md`
- README entry of `cstack next`: `README.md`

## Executor notes

- My first run ended early: the harness demanded a hand-back while the independent reviewer still ran, so the main conversation had to resume me.
- I relaunched the independent reviewer after the resume, although the first one had already delivered. I could not stop the second one, because the stop tool refused an agent that I did not own. It ended with the same result.
- `cstack unit green` warned about a changed test file in units 1 and 2, because the implementers fixed their own cases after the red run.
- One test timed out in the second reviewer's full run under load. The file passed alone.
- The guide's first-hand `cstack next` run line for the build named no change of the plan file, yet each unit left the plan file modified, so I committed it myself after the build.

## Hand-off log

- 2026-12-05, executor run 1: moved the ticket to "in progress", committed the plan, built units 1 to 7, ran the four reviewers, applied the simplicity findings and started the independent review. It ended early with no report kind.
- 2026-12-05, executor run 2 (resume): used the independent review, which changed nothing, rebased onto main, documented the ticket and #144, wrote the briefing, drafted the pull request and returned the done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan**

**Should the plan reader refuse a `- Changes test:` line whose file is not on the `- Files:` line of its unit?** The ticket asks for only two refusals: a file that is not a test file, and an empty reason. But `cstack unit commit` commits only the files of the unit, and it refuses a staged file outside them. Without this refusal, the unit cannot commit the test it declares, and we find out in the middle of the build. I recommend yes, with the same message as for the `- Test:` line, because the mistake then shows up at approval instead.

**I will do this unless you say no**

- The line reads `` - Changes test: `<file>`: <case> — <reason> ``, or `` - Changes test: `<file>` — <reason> `` for a whole file. It comes after the `Test` and `Negative criterion` lines and before `Minimum code`. Anywhere else, the reader refuses it.
- The reader calls `isTestFile()` with the Test file of the unit, as `cstack unit red` does, so both commands agree on what a test file is.
- The plan guide will say to write the case name as it is on the target branch, before the change. The publish step of #144 runs the old tests, so a failure carries the old name. A renamed case declared under its new name would never match.
- `planDone` needs git, and its context has no repository root. I add a lazy function to the context that says whether a file exists on the target branch, like the getter of the unit commits. `next.ts` stays unchanged, which avoids a conflict with #147. When git fails, the approval refuses instead of passing. The message names the ref it read, such as `origin/main`, so that you think of a fetch.
- The README, US-2 AC6 of the specification and ADR-RQG-B each get one sentence. The two refusals of the acceptance become two separate negative criteria.

**I checked it myself**

- In this worktree, `main` follows `origin/main`, and `git cat-file -e origin/main:<path>` exits with 0 for a file that exists and with 128 for a missing one.
- No plan, guide or test of the repository already uses a `- Changes test:` line, so the new position rule breaks no existing plan.

**Good to know**

- The promise that a declaration added after approval does not count starts only at the first commit of the plan. Between the approval and that commit, the build still writes in the plan file. That is acceptable, because the guard stops mistakes, not an agent acting on purpose.
- `cstack unit red` and `cstack unit green` run only the Test file of the unit. A declared case in another file is seen only by `npm test` and by the publish step of #144.

#### Details

The declared file and the `Files` line (blocking, cannot be tested, the user decides). `cstack/src/commands/unit-commit.ts` lines 129 to 131 refuse any staged file that is not a file of the unit, and the commit uses `git commit --only` with the unit files. So a unit that edits an existing test file that is absent from its `Files` line cannot commit that edit. The implementer would get stuck, or the change would land in another unit. `cstack plan status` (`cstack/src/commands/plan-status.ts`, line 75) reports a file outside the unit only after the commit. The specification defines the old tests of US-2 as the target-branch version of each test file that the branch changed or deleted (`docs/projects/protect-the-verification-loop.md`, line 269), so a declared file is always a file that the branch changes. That makes the `Files` line its natural home. The rejected option is to leave the reader as the ticket says and let `cstack plan status` catch it later, which moves the error from the approval gate to the build. By default, if nobody decides, the reader adds the refusal, because the label is blocking and the recommendation stands. This adds a refusal that the ticket does not name, but it changes no message or signature that the ticket fixes.

The form and place of the line (draft question 3, non-blocking). I keep the draft recommendation. Splitting at the first " — " is right, because agents often write " — " inside a reason, and no test title of this repository holds one. A test title that holds " — " cannot be declared as a case, but its whole file still can. The reader change to refuse the line after `- Depends on:` touches `cstack/src/plan/read.ts` line 394, where such a line is a free note today. I searched `docs/`, `cstack/skills/`, `cstack/guides/` and `cstack/test/` for "Changes test", and only this plan file holds it, so no existing plan breaks.

The argument of `isTestFile()` (draft question 4, non-blocking). I keep the draft recommendation. `cstack/src/commands/unit-red.ts` line 20 lets a changed unit file through when `isTestFile(path, testFile)` accepts it. If the reader used another rule, a declared file could pass the reader and then block `cstack unit red`, or the reverse. `isTestFile()` also accepts files under `fixtures` and `__snapshots__` (`cstack/src/unit-files.ts`, line 6). That suits a whole-file declaration of a snapshot that changes on purpose.

The name of a declared case. #144 runs the target-branch version of the test files and matches each failing case against the declarations. A failing old case carries the name it has on the target branch. When the unit renames or rewrites a case, only the old name matches. The template comment and the plan guide should say "write the case as the test report names it on the target branch". A typo in a declared name fails closed, because the case stays undeclared and the push stops. This is the safe direction, so no extra check at approval is needed. I rejected a check at approval that the case exists in the old file. Only a test run can list the cases, and the reader opens no file (ADR-RQG-B, line 63).

The git check of `planDone`. `PhaseContext` (`cstack/src/phases.ts`, line 23) has no repository root, and `cstack/src/commands/next.ts` line 158 explains why the fact check lives outside it. The ticket and its acceptance put the new refusal in `planDone`, so the check has to reach git from there. I recommend a required field of `PhaseContext`, a function that answers whether a path exists on the target branch, wired lazily in `phaseContext()` of `cstack/src/run-progress.ts` (line 36 shows the same pattern for the unit commits). The three test builders and `cstack/src/report/reports.ts` line 66 then give it a value. I rejected an optional field, because a builder that forgets it would skip the check without a word. I rejected a check in `next.ts`, because #147 changes that file later and the code mapping asks to keep it unchanged. The ref rule is the one of `listUnitCommits()` (`cstack/src/plan/commits.ts`, line 34), which is draft question 5. The upstream `origin/main` can lag behind the remote, so a test file added very recently on the remote may look missing. The refusal message should name the file and the ref, and say to fetch. When git cannot resolve the ref at all, the check refuses, in line with the rule that a check fails closed.

Documentation and negative criteria (draft questions 6 and 7, non-blocking). I keep both recommendations. US-2 AC6 still says "an optional section", and the ticket's CTO review replaced that with a unit line, so the specification only catches up. A dated addition to ADR-RQG-B is the right place to say why the version stays 2.

The window before the first commit. The function reads the first commit of the plan file in which `Approved at` holds a time, as the ticket fixes. The build writes the Hand-off log in the plan file at step 1 and commits it at step 3 (`cstack/guides/resolve-issue/build.md`, lines 23 and 28). Any edit in that window lands in the commit that counts as approved. A stronger design would record the declarations in the run folder at `cstack next --done plan`. The specification fixes the reading from git (`docs/projects/protect-the-verification-loop.md`, line 98), and decision 1 of epic #137 says the guards stop mistakes and not an agent acting on purpose, so I do not propose it. The plan phase can be closed only once (`cstack/src/commands/next.ts`, line 156), so there is no second approval for the function to miss.

The declared case in the unit checks. `cstack unit red` and `cstack unit green` run only the Test file of the unit (`cstack/src/commands/unit-red.ts`, line 37). A declared case in another file is never run by them. It runs in the full `npm test` of the review and in the old-test run of #144. How `cstack` checks a test that changed after its red step belongs to #143 and ADR-PVL-A.

Locked decisions that I did not reopen. The format stays `cstack-plan/2` with an optional unit line (the ticket's CTO review, item 1, accepted on 2026-12-03), which answers draft question 1. Only the declarations of the approved plan count (the same block, item 2). When a declaration counts at publish time belongs to ADR-PVL-C, which #144 creates.

I checked security and authorization, scale and performance, operations and cost, and the user interface, and found nothing that this ticket touches there.

### Open questions and answers

The round on 2026-12-05 drafted these questions. Each one has its label and my recommended answer.

1. Does the new line need a new version of the plan format? Non-blocking, answered by reading the code and the records. Recommended answer: no, the format stays `cstack-plan/2`. ADR-RQG-B raised the version once for three required sections and two unit lines. It says nothing about a later optional unit line. A plan without the new line reads exactly as today, because the reader takes the new line only when it is there. The ticket's CTO review block says that the maintainer accepted a unit line at version 2 on 2026-12-03. The digest of 2026-12-04 froze the format for a different change, a check that links the rules of `## Decisions` to units, so that #148 measures only the guards of epic #137. This ticket is one of those guards. One cost remains. cstack 0.4.1 refuses a plan that uses the new line, with "This line does not belong to the unit.", and not with a message about the version. Only a plan written with the new template meets that refusal, and the template ships with the cstack that reads it.
2. Blocking question 1, answered by the user on 2026-12-05.
3. What is the exact form of the line, and where does it go in a unit? Non-blocking, assumption shown to the user, accepted by default on 2026-12-05. Recommended answer: a case is declared as `` - Changes test: `<test file>`: <the case> — <the reason> ``, the form of the ticket's example. A whole file is declared as `` - Changes test: `<test file>` — <the reason> ``. The case ends at the first " — ", and no test title of this repository holds " — " today. A line may go on over lines that start with two spaces, like a Test line. The lines come after the Test or No test line and after the Negative criterion lines, before `- Minimum code:`. A `- Changes test:` line anywhere else in the unit is refused as out of order, also after `- Depends on:`, where today it would be a silent free note.
4. Which argument does the test-file check pass to `isTestFile()`? Non-blocking, assumption, shown in the round and accepted by default on 2026-12-05. Recommended answer: the path of the declared file, and the Test file of the unit when the unit has one, as `cstack unit red` and `cstack unit break` do. A unit with a No test line passes an empty Test file.
5. Which commit stands for "the target branch" at approval? Non-blocking, tested. Recommended answer: the upstream of the target branch when it has one, and the local branch otherwise, the same rule as `listUnitCommits()`. I checked it in this worktree: `main` has the upstream `origin/main`, and `git cat-file -e origin/main:<path>` exits with 0 for a file that exists and with 128 for a missing one.
6. Which documentation changes? Non-blocking, assumption shown to the user, accepted by default on 2026-12-05. Recommended answer: the README entry of `cstack next` gets the new refusal of `--done plan`. US-2 AC6 of the specification says "an optional section", so it changes to "an optional unit line", as the ticket's CTO review decided. ADR-RQG-B gets a short dated addition that names the optional line and says why the version stays 2, with a `WHY:` comment that names ADR-RQG-B next to the new code of the reader. ADR-PVL-C stays with #144.
7. How do the negative criteria of the ticket split? Non-blocking, shown to the user for correction, and accepted by default on 2026-12-05. The acceptance holds one sentence with two refusals: "A line that names a file that is not a test file is refused, and so is a line with an empty reason." I split it into criteria 1 and 2, so that `cstack unit break` proves each refusal on its own.

### Architecture options

No real choice remained after the question round, so no blueprint was drawn.
