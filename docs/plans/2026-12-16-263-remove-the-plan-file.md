# Plan: #263 — A2-8: Remove the plan file

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-16
Ticket: https://github.com/gambitl/claude-code-stack/issues/263
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/remove-plan-file
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-16T21:02:50+01:00
Ready for review at: 2026-12-16T21:34:47+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Delete what is left of the plan file from the tool, the skill and the tests, once nothing in a run uses it any more.

- **What the title means**: The plan file is the long file that every run wrote in `docs/plans/` until now. The page replaces it, and it is a short text that `cstack` keeps with the other records of the run. `cstack` is the command-line tool that guides and checks a run. It still holds the code that reads the plan, the template of the plan, and several options that only made sense with it. The skill still ships the prompts of eight agents that the builder, the one agent that now builds a ticket, replaced.
- **Why we are doing it**: The earlier tickets of this milestone moved each command to the page and the run state. What is left is dead code and dead text. Dead text misleads the agents, and dead code costs time in every change and every test run.
- **For the user**: The tool and the skill describe only the run that exists. No agent can be told to write a plan file by mistake.

**Goal.** `cstack` holds no plan reader, no plan format, no plan template and no `--plan` option. The skill ships no prompt of the agents that the builder replaced. No text that ships with `cstack` says that a run writes in `docs/plans/`. The plans already in `docs/plans/` stay as they are.

### Where things are today (read first)

* **The plan reader**: `cstack/src/plan/read.ts` (797 lines) holds `PLAN_FORMAT` (line 1), `LAST_READER` (lines 13-17), `HEADER_KEYS` (lines 19-32), `SECTION_NAMES` (lines 34-54) and `readPlan()` (line 682). It also holds three helpers that other code uses: `PlanFormatError` (line 174), `isBranchName()` (lines 185-193) and `realDate()` (lines 603-608).
* **The other files of the folder**: `cstack/src/plan/` also holds `approval.ts`, `approved.ts`, `commits.ts`, `header-write.ts` and `locate.ts`. #253 moves `factProblems()` out of `approval.ts`. #259 removes `approved.ts`. #262 removes `changeProblems()` with the phase checks that called it. `header-write.ts` serves only `cstack next` (line 8 of `next.ts`), which #262 rewrites.
* **What the publish checks still borrow**: `targetRef()` in `cstack/src/plan/commits.ts` (lines 19-34) gives the ref of the target branch. `cstack/src/publish/new-tests.ts` (line 4), `old-tests.ts` (line 8) and `commit-subjects.ts` (line 3) import it. It throws `PlanFormatError` and calls `isBranchName()`. `commit-subjects.ts` also catches `PlanFormatError` (line 17).
* **The errors**: `cstack/src/commands/errors.ts` → `failWith()` turns `PlanLocationError` and `PlanFormatError` into messages and exit codes (lines 3-4 and 11-23). Its comment at line 1 speaks of the plan commands.
* **The plan path in the run state**: #252 moves every command but `cstack next` to `--run <name>`, and replaces `planCommand()` and `locatePlan()`. It keeps an optional `plan` field in the run state, so that the run of 15 phases still finds its plan file. #252 leaves the removal of that field to this ticket. #262 removes `--plan` from `cstack next`.
* **What still reads the plan path**: `INVALID` in `cstack/src/manifest.ts` (line 38) and the comment of `EXIT.invalidInput` (line 10) name the plan file. `warnForRun()` in `cstack/src/temporary-patch.ts` (lines 202-208) takes a plan file. `changedWithoutPlan()` in `cstack/src/report/reports.ts` (line 48) and `newestReviewerReport()` (line 222) leave the plan file out of the changed files.
* **The template**: `cstack/skills/resolve-issue/templates/plan.md` (135 lines). `cstack/test/template.test.ts` tests it, and `cstack/test/skills-package.test.ts` expects it among the installed files (line 54).
* **The agents that go**: `cstack/skills/resolve-issue/agents/` holds ten prompts. Eight of them go: `executor.md`, `implementer.md`, `implementer-escalation.md`, `code-explorer.md`, `code-architect.md`, `code-reviewer.md`, `code-reviewer-deep.md` and `code-reviewer-simplicity.md`. `cto-review.md`, `pr-reviewer.md` and the builder prompt of #257 stay. The file `.claude-plugin/plugin.json` holds no list of agents, because Claude Code loads every file of `agents/`. So the list that US-10 AC5 means is the folder itself and the tests that list it. `skills-package.test.ts` lists the ten prompts (lines 11-22), and `cstack/test/pack.test.ts` lists them too (lines 24-33). `cstack/test/skills-install.test.ts` only uses fake packages and names no real agent. `cstack/test/prompts.test.ts` tests the implementer, escalation and executor prompts (lines 6-136).
* **The agent types in the hook**: `cstack/src/agent-types.ts` (5 lines) names the executor and the two implementer types. `roleOf()` in `cstack/src/hook/input.ts` (lines 32-38) maps them to the roles `executor` and `implementer`. `KnownRole` in `cstack/src/hook/rule.ts` (line 5) lists those roles. The rule `gitPush` in `cstack/src/hook/git-rules.ts` (lines 72-92) asks the user when the executor pushes, and refuses everybody else. ADR-PVL-B (line 27), ADR-PVL-D (lines 10 and 31) and line 51 of `README.md` describe these roles. `cstack/test/hook.test.ts` tests them (for example lines 225, 342-343 and 361-362).
* **Tests and fixtures of the plan**: `cstack/test/plan/` holds nine test files. `cstack/test/fixtures/plans/` holds 20 plan files. `commitPlan()` in `cstack/test/helpers/plan-repo.ts` (lines 24-30) writes to `docs/plans/full.md` by default. Many tests use it to commit other files, such as the settings file. `commitFiles()` (lines 33-43) can add a `Cstack-Unit` trailer.
* **The texts that say a run writes a plan**: The eval `cstack/skills/resolve-issue/evals/hook-in-trial/` writes `docs/plans/hook.md` in `setup.sh` (lines 8 and 12), and its `README.md` says so (line 7). `cstack/test/e2e/chain.ts` copies the plan `cstack/test/fixtures/e2e-orca/plan.md` into its project (lines 16, 113-115 and 127), and #248 keeps it. `cstack/skills/resolve-issue/writing.md` names the plan file at lines 3, 15, 17 and 48. `README.md` names the plan in its list of commands (lines 92, 93 and 95) and in its map of the `docs` folder (line 264). Line 28 of `CLAUDE.md` says "Before a plan fixes the words of a new sentence".
* **What stays**: The plans in `docs/plans/` stay, and `cstack/test/fixtures-public.test.ts` still checks them through `SAMPLE_NAME_FOLDERS` in `cstack/test/helpers/fixtures-public.ts` (line 26). The root folder `skills/` holds the frozen prose skill, which `pull-skills.sh` installs from a tag, so this ticket does not touch it. Lines 31 and 33 of `README.md` speak of the versions of the plan format, and the release ticket rewrites them.
* **Specification**: US-10 AC5, US-11 AC5 and AC (negative), and US-1 AC7 in `docs/projects/agents-run-the-ticket.md`. On 2026-12-15, after the specification, the maintainer decided that each ticket removes the plan code that it replaces, and that `--plan <file>` becomes `--run <name>`.

### Scope

1. Move `targetRef()` and `isBranchName()` out of `cstack/src/plan/` into a file that fits them, such as `cstack/src/git-target.ts`. Give them an error class of their own in place of `PlanFormatError`. Keep every message of `cstack publish` the same.
2. Remove the optional `plan` field of the run state, and every line of code that reads it. No released version of `cstack` wrote `cstack-run/2`, so the format keeps its name. Make `warnForRun()`, `changedWithoutPlan()` and `newestReviewerReport()` work on the run alone. Remove `PlanLocationError` and every other plan error that is left.
3. Remove `cstack/src/plan/` whole: `read.ts`, and every other file that nothing uses any more. Remove the plan errors from `failWith()`. Reword `INVALID` and the comment of `EXIT.invalidInput` so that they name the page and the run state.
4. Remove the plan template and `template.test.ts`, the folder `cstack/test/plan/`, and the fixtures in `cstack/test/fixtures/plans/`. Remove the plan from the eval `hook-in-trial`. Remove it from `cstack/test/e2e/chain.ts` too, with the fixture `e2e-orca/plan.md` and the mapping of `<plan file>`. Drop the default path `docs/plans/full.md` and the `Cstack-Unit` trailer from the helpers in `plan-repo.ts`, and give the file a name that does not say plan.
5. Remove the eight prompts of the agents that go, and their cases in `prompts.test.ts`. Update the lists of `skills-package.test.ts` and `pack.test.ts` to the three prompts that remain.
6. Remove the executor and implementer types from `agent-types.ts`, and the roles `executor` and `implementer` from the hook. The rule `gitPush` refuses `git push` for every role. Add a status line to ADR-PVL-B and ADR-PVL-D that says so.
7. Remove every mention of the plan file as something a run writes. This covers `writing.md`, line 28 of `CLAUDE.md`, and the lines of `README.md` named above. Leave alone the plans, the retrospectives, the specifications and the decision records that describe past runs.

### Acceptance (TDD)

* `cstack/test/no-plan.test.ts`, a new test written first: no file under `cstack/src/` imports from a folder named `plan`. No entry of `COMMANDS` in `manifest.ts` has the flag `--plan`. No file under `cstack/skills/` or `cstack/guides/` names `docs/plans/`, `templates/plan.md` or "the plan file". The test fails before the removal, and it names each file that breaks a rule.
* `cstack/test/run-state.test.ts`: a new run state holds no `plan` field, and the type `RunState` has none.
* `cstack/test/cli.test.ts` and `cstack/test/manifest-implemented.test.ts`: each command still refuses an unknown flag before it reads git.
* `cstack/test/hook.test.ts`: an agent of the type `resolve-issue:executor` now gets the answer of a plugin helper. `git push` is denied for the main session and for every helper, and no role gets an "ask".
* `cstack/test/publish-refusals.test.ts` and `cstack/test/old-tests.test.ts`: a missing target branch still gives the same message, through the moved `targetRef()`.
* `skills-package.test.ts` installs the three prompts that remain, and no `templates/plan.md`. `pack.test.ts` lists the same files.
* `cstack/test/eval-case.test.ts` passes with a setup that writes no plan.
* `cstack/test/fixtures-public.test.ts` still reads every plan in `docs/plans/`.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: no command reads a file in `docs/plans/` any more (US-11 AC negative). A repository whose only record is a plan in `docs/plans/` gives `cstack next`, `cstack publish` and `cstack measure` no run to work on.

**Size: M** · Blocked by: #258, #261, #262 · Feeds: #264

---

### CTO review — the last removal touches the hook and a shared helper (2026-12-15)

1. The hook keeps three roles: the main session, a helper of the plugin, and an unknown caller. `git push` is refused for all of them, so only `cstack publish` pushes during a run. No role keeps the "ask" that the executor had.
2. `targetRef()` and `isBranchName()` leave `cstack/src/plan/` before the folder goes, with an error of their own. The checks at the push keep their behaviour and their messages.
3. The plans already in `docs/plans/` stay, and `fixtures-public.test.ts` still checks them. The frozen prose skill in the root folder `skills/` stays as it is.



### Decisions already taken upstream

These are the decisions of epic #245, "Agents run the ticket", copied from its body.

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

- ADR-ART-A, "The page replaces the plan file": `docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md`. It replaces ADR-PTP-B, "Plan format version 4": `docs/decisions/ADR-PTP-B-plan-format-version-4.md`.
- ADR-ART-B, "What the run state holds": `docs/decisions/ADR-ART-B-what-the-run-state-holds.md`. It amends ADR-SIC-B, "Run state": `docs/decisions/ADR-SIC-B-run-state.md`.
- ADR-ART-C, "When a run stops for the maintainer": `docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`.
- ADR-ART-D, "The shape of a run": `docs/decisions/ADR-ART-D-the-shape-of-a-run.md`.
- ADR-ART-E, "Results of step 3", is written later in A3 (#266).
- ADR-MFR-A, "Results of the baseline measure": `docs/decisions/ADR-MFR-A-results-of-the-baseline-measure.md`.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. `cstack/test/no-plan.test.ts`, a new test written first: no file under `cstack/src/` imports from a folder named `plan`. No entry of `COMMANDS` in `manifest.ts` has the flag `--plan`. No file under `cstack/skills/` or `cstack/guides/` names `docs/plans/`, `templates/plan.md` or "the plan file". The test fails before the removal, and it names each file that breaks a rule.
2. `cstack/test/run-state.test.ts`: a new run state holds no `plan` field, and the type `RunState` has none.
3. `cstack/test/cli.test.ts` and `cstack/test/manifest-implemented.test.ts`: each command still refuses an unknown flag before it reads git.
4. `cstack/test/hook.test.ts`: an agent of the type `resolve-issue:executor` now gets the answer of a plugin helper. `git push` is denied for the main session and for every helper, and no role gets an "ask".
5. `cstack/test/publish-refusals.test.ts` and `cstack/test/old-tests.test.ts`: a missing target branch still gives the same message, through the moved `targetRef()`.
6. `skills-package.test.ts` installs the three prompts that remain, and no `templates/plan.md`. `pack.test.ts` lists the same files.
7. Negative: no command reads a file in `docs/plans/` any more (US-11 AC negative). A repository whose only record is a plan in `docs/plans/` gives `cstack next`, `cstack publish` and `cstack measure` no run to work on.

## Dependencies

clear

## Code mapping

The merges of #252 to #262 already did part of the scope. This map says what is left on `main` at 3b59ce41, place by place. All paths are relative to `cstack/` unless they start at the repository root.

**What is already done.** No entry of `COMMANDS` in `src/manifest.ts` has the flag `--plan`, and `cstack next` refuses `--plan` with exit code 2 (`test/next.test.ts`, "exits with 2 for --plan"). `warnForRun()` in `src/temporary-patch.ts` and `newestReviewerReport()` in `src/report/reports.ts` already take only the root and the run name. `changedWithoutPlan()` and `PlanLocationError` no longer exist. No code writes the field `plan` into a run state, and `test/run-state.test.ts` already checks that a new state has no `plan` field. The eval `skills/resolve-issue/evals/hook-in-trial/` writes no plan any more: its `setup.sh` runs `cstack next --run '#1'` and its `README.md` names no plan. The guides and `SKILL.md` name no plan file, and `test/guides/no-plan-words.test.ts` checks that. `src/plan/` holds only two files: `read.ts` (674 lines) and `commits.ts` (27 lines). The files `approval.ts`, `approved.ts`, `header-write.ts` and `locate.ts` are gone.

**The plan code that is left.** Five source files still import from `src/plan/`. `src/branches.ts` imports `isBranchName()` from `plan/read.js`. `src/commands/errors.ts` imports `PlanFormatError` and turns it into a message with its problem lines and exit code 3. `src/publish/commit-subjects.ts` imports `PlanFormatError` and `targetRef()`, and returns no problem when `targetRef()` throws `PlanFormatError`. `src/publish/new-tests.ts` and `src/publish/old-tests.ts` import `targetRef()` and let its error go up to `failWith()` in `src/commands/publish.ts`. `targetRef()` throws two messages: `"<name>" is not a valid branch name.` and `The target branch "<name>" does not exist.`. In practice `brokenRules()` in `src/commands/publish.ts` checks the target branch first, with its own message, so the publish tests never reach these two messages. The tests of `targetRef()` live in `test/plan/commits.test.ts` (exit code 3 for a bad name and for a missing branch, then the local branch and the upstream). They must move with the function. `PlanFormatError` has `exitCode = 3` and a list of problems; the new error class keeps `exitCode = 3`, so `failWith()` still prints the message with the same prefix and returns 3.

**The run state.** `src/run-state.ts` still declares `plan?: string` in `RunState`, with the comment "The plan file path from the repository root.". The comment of `SavedReviewerRun.changed` still says "other than the plan file". The messages about a run file that names a plan file (`readCurrentRun()` in `src/run-state.ts` and the hook message in `src/commands/hook-pre-tool-use.ts`) describe a run of 0.7.0 or earlier, so they stay. Two tests put a `plan` field into a state on purpose, to prove that nothing reads it: `test/publish-refusals.test.ts` ("refuses a run state that still holds a plan path") and `test/measure.test.ts` ("gives the same output for a run state that names a plan"). Once the field leaves the type, the first one needs a cast, as the second one already has (`as never`).

**The exit code texts.** `INVALID` and the comment of `EXIT.invalidInput` in `src/manifest.ts` say "the plan file, the settings file or the run state cannot be used". The comment of `matchMention` at line 232 gives the example `report submit done --plan x`. No test and no README line quotes the text of `INVALID` word for word; only old plans in `docs/plans/` do.

**The hook.** `src/agent-types.ts` exports `EXECUTOR_TYPE`, `IMPLEMENTER_TYPE`, `ESCALATION_TYPE`, `PLUGIN_PREFIX` and `IMPLEMENTER_TYPES`. Only `src/hook/input.ts` imports it. `roleOf()` maps the executor type to the role `executor`, the two implementer types to `implementer`, any other `resolve-issue:` type to `plugin helper`, and the rest to `unknown`. `KnownRole` in `src/hook/rule.ts` lists the four known roles. Two rules return a table by role. `gitPush` in `src/hook/git-rules.ts` denies every row but `executor`, which gets an "ask" with `PUSH_ASK`. `reportRoles` in `src/hook/report-roles.ts`, the rule of #262, denies a verdict (`go`, `stop`, `send-back`) in the row `main session` and an answer (`answer`) in every other row, including `executor` and `implementer`. `pickRow()` in `src/hook/rule.ts` gives an unknown role the common answer when every row agrees, and an "ask" otherwise. So a `gitPush` that denies for every role also denies an unknown caller, with no "ask". `src/commands/hook-pre-tool-use.ts` turns an "ask" into a "deny" for a sub-agent that may not show a prompt; it does not depend on the roles. `test/hook.test.ts` names the executor and the implementers 77 times. The cases that go or change are the role table cases (around lines 225 and 342-393), the agent name in the log (line 486), the git cases of the implementer and the executor (lines 653-800), the push cases (lines 765-795), the run-record cases (line 913) and the report-roles cases (lines 940-990).

**The prompts that go.** `skills/resolve-issue/agents/` holds eleven prompts. Eight go: `executor.md`, `implementer.md`, `implementer-escalation.md`, `code-explorer.md`, `code-architect.md`, `code-reviewer.md`, `code-reviewer-deep.md` and `code-reviewer-simplicity.md`. Three stay: `builder.md`, `cto-review.md` and `pr-reviewer.md`. The tests that read the prompts that go are `test/prompts.test.ts` (the describe blocks of the implementer, the escalation prompt, the executor and the sentences about reading in batches), `test/guides/executor-bookkeeping.test.ts` (the whole file reads `executor.md`), `test/skills-package.test.ts` (`PROMPTS` lists eleven names, and the case title says "eleven agent prompts") and `test/pack.test.ts` (it lists the eleven prompt paths). `test/check-wording.test.ts` uses the place `cstack/skills/resolve-issue/agents/executor.md` only as a path in the folder `agents/`, which the script accepts while the folder exists. `test/settled-decisions.test.ts` names the removed files only to check that they are absent, so it stays as it is. The block "the agent prompts" of `test/prompts.test.ts` reads every file of `agents/`, so it keeps working with three files.

**The template and the plan tests.** `skills/resolve-issue/templates/plan.md` is tested by `test/template.test.ts` (103 lines), and `test/skills-package.test.ts` expects it among the installed files. `test/plan/` holds four test files: `commits.test.ts`, `full-example.test.ts`, `read.test.ts` and `worktree-line.test.ts`. `test/fixtures/plans/` holds 20 plan files. Six tests outside `test/plan/` read a file of `test/fixtures/plans/` or commit a plan to set up a repository: `test/marker-fix.test.ts` and `test/marker-warning.test.ts` (`approved.md`), `test/publish-record.test.ts` (`full.md`), `test/page-html.test.ts`, `test/page-save.test.ts` and `test/tracker/comment-after-publish.test.ts` (an inline plan in `docs/plans/`). Each of them needs a setup that commits no plan, or a small inline text when the case proves that a plan is ignored.

**The test helper.** `test/helpers/plan-repo.ts` exports `git`, `makeRepo()`, `commitPlan()`, `commitFiles()` and `collect()`. 19 test files import it, `test/helpers/publish-env.ts` included. `commitPlan()` writes to `docs/plans/full.md` by default, and most callers use it to commit `.cstack/settings.json`. `commitFiles()` adds a `Cstack-Unit` trailer when it gets a unit; `test/report.test.ts` uses that in its `beforeAll`. `makeRepo()` names its temporary folder `cstack-plan-`.

**The end-to-end helper.** `test/e2e/chain.ts` exports `PLAN = "docs/plans/e2e-orca.md"`, copies `test/fixtures/e2e-orca/plan.md` into the project on main, maps the plan path to `<plan file>` in `written()`, and returns `plan` in the `Chain` object. Its only user, `test/e2e/no-orca.test.ts`, never reads `chain.plan`.

**The texts.** `skills/resolve-issue/writing.md` names the plan file at its lines 3, 15, 17 and 48, and "the executor" at line 28. `skills/resolve-issue/settled-decisions.md` says "the page replaced the plan file" at line 32, which the new test refuses. Its line 26 names the executor and the implementers as roles that are gone, and its change log under line 42 names the plan guide, the plan template, the executor and the implementer in lines dated before 2026-12-15; line 42 says that these lines describe texts that the run of four phases replaced. `skills/resolve-issue/agents/builder.md` line 44 says "A dependent that you did not plan to touch", which uses the verb and is not the plan file. In the root `README.md`, line 51 says that the hook asks when the executor pushes. Line 91 says that six kinds of report "never read the plan". Line 92 says that the page "replaces the plan file". Line 100 speaks of "building one unit of the plan". Line 269 maps "the plans in `docs/plans`". Lines 31 and 33 speak of the versions of the plan format, and the release ticket rewrites them. Line 28 of the root `CLAUDE.md` says "every guide, agent prompt or plan" and "Before a plan fixes the words of a new sentence". `docs/decisions/ADR-PVL-B-which-guard-does-what.md` line 27 and `docs/decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md` lines 10 and 31 describe the roles of the executor and the implementer.

**Governing decisions.** ADR-PVL-D: a rule returns one answer or a table by role, and `judge()` alone picks the row; an unknown role gets an "ask" unless every row agrees. ADR-PVL-B: which guard does what; its status line already carries one change of 2026-12-14. ADR-ART-A: the page replaces the plan file. ADR-ART-B: what the run state holds. ADR-ART-D: the shape of a run, which removes the executor and the implementers. The `WHY:` comment of `src/commands/errors.ts` speaks of "the four plan and report commands". The `WHY:` comment in `src/hook/rule.ts` keeps "the ask when the role is unknown" in one place.

**Risks.** `test/hook.test.ts` is the file that changes most (it was changed by #262 last), and its cases mix the roles with other rules, so a careless removal can drop a case of the report-roles rule that the brief asks to keep. `test/helpers/plan-repo.ts` has 19 importers, so its rename touches many files at once; a rename with no change of behaviour keeps that safe. Removing `test/fixtures/plans/` breaks six tests that read it, so the removal and their new setup go in the same commit. `src/branches.ts` and the publish files depend on `isBranchName()` and `targetRef()`, so the move comes before the removal of `src/plan/`. `cstack publish` runs the old version of each deleted or changed test file on the new code, so many old test files will fail there; that is information for the pull request.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `targetRef()` refuses a bad branch name with its own message. Source: `cstack/src/plan/commits.ts`, line 14: "throw new PlanFormatError(`"${targetBranch}" is not a valid branch name.`);"
- `targetRef()` refuses a missing target branch with its own message. Source: `cstack/src/plan/commits.ts`, line 18: "throw new PlanFormatError(`The target branch "${targetBranch}" does not exist.`);"
- The check of the commit subjects ignores a failure of `targetRef()`, because another rule reports it. Source: `cstack/src/publish/commit-subjects.ts`, line 17: "if (error instanceof PlanFormatError) return [];"
- `cstack publish` checks the target branch itself before any check runs, with a message of its own. Source: `cstack/src/commands/publish.ts`, line 161: "problems.push(`The target branch ${target} does not exist in this repository."
- `src/branches.ts` already holds the check of a branch name that `cstack next` uses, and it calls `isBranchName()`. Source: `cstack/src/branches.ts`, line 20: "return isBranchName(name) && !name.startsWith("-")"
- The run state type still declares the optional field `plan`. Source: `cstack/src/run-state.ts`, line 73: "plan?: string;"
- The rule `gitPush` asks the user when the executor pushes. Source: `cstack/src/hook/git-rules.ts`, line 89: "executor: { decision: "ask", reason: PUSH_ASK, quote },"
- The hook maps the executor type to its own role. Source: `cstack/src/hook/input.ts`, line 35: "if (agentType === EXECUTOR_TYPE) return "executor";"
- An unknown caller gets the common answer of a table when every row agrees, so a rule that denies every role denies an unknown caller too. Source: `cstack/src/hook/rule.ts`, line 73: "if (rows.every((row) => JSON.stringify(row) === JSON.stringify(rows[0]))) return rows[0];"
- The rule of #262 refuses a verdict in the row of the main session. Source: `cstack/src/hook/report-roles.ts`, line 40: ""main session": row(main),"
- The text of exit code 3 still names the plan file. Source: `cstack/src/manifest.ts`, line 38: "const INVALID = "Invalid input: the plan file, the settings file or the run state cannot be used.";"
- The test of the agent prompts expects the executor and implementer prompts in the folder `agents/`. Source: `cstack/test/prompts.test.ts`, line 169: "expect(files).toContain("executor.md");"
- The test of the settled decisions names the three prompts that stay. Source: `cstack/test/settled-decisions.test.ts`, line 80: "for (const file of ["builder.md", "cto-review.md", "pr-reviewer.md"]) {"

## Decisions

- The decisions of this ticket are already made. The ticket body, its section "CTO review" and its comments hold them. The maintainer took them on 2026-12-15, so do not ask about them again. (2026-12-16, from the brief of the run)
- The hook keeps three roles: the main session, a helper of the plugin and an unknown caller. `git push` is refused for all of them, and no role keeps the "ask" that the executor had. (2026-12-16, from the brief of the run and the CTO review of the ticket)
- `targetRef()` and `isBranchName()` leave `cstack/src/plan/` with an error class of their own. The messages of `cstack publish` stay the same. (2026-12-16, from the brief of the run and the CTO review of the ticket)
- The plans already in `docs/plans/`, the retrospectives, the specifications and the decision records stay as they are. The frozen prose skill in the root folder `skills/` stays as it is too. (2026-12-16, from the brief of the run and the CTO review of the ticket)
- #262 added a rule to the hook, which the maintainer chose on 2026-12-16. The hook refuses a verdict of the CTO advisor (`go`, `stop` or `send-back`) from the main session, and an answer of the maintainer (`answer`) from a helper. Keep that rule and its tests when you remove the roles `executor` and `implementer`. (2026-12-16, from the brief of the run)
- The user leads like a CTO, without micromanagement. A ticket that reaches its pull request with no question is the normal case. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. The CTO review of the ticket already decides how the hook changes, so ask only when you find something that it did not foresee. (2026-12-16, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-16, from the brief of the run)
- This ticket adds cases that fail on the old code, so `## Implementation units` has no `No new behaviour:` line. The first is the new test `cstack/test/no-plan.test.ts`, which fails before the removal. `cstack publish` 0.7.0 proves the ticket with it at the push. (2026-12-16, from the brief of the run)
- `cstack publish` runs the old version of each changed or deleted test file on the new code. A failure there is information for the pull request, and it never blocks the push. This ticket deletes many test files, such as the folder `cstack/test/plan/`, so expect many such failures. The pull request copies the line that `cstack publish` printed, word for word, never a forecast, and explains each kind of failure in one sentence. (2026-12-16, from the brief of the run)
- When `cstack publish` exits with an error, follow the publish guide, and send the problem to the coordinator before you do anything else. Never fix `cstack` in this branch to get past it, and never publish with the build of this branch. In the run of #262, the executor of the publish phase fixed `cstack` in its branch and tried the build of its branch, and both broke the brief. (2026-12-16, from the brief of the run)
- Ticket #263 belongs to epic #245, "Agents run the ticket", in milestone A2, "The new resolve-issue". It is the last ticket of that milestone. The specification is `docs/projects/agents-run-the-ticket.md`. Read the epic and user stories US-1, US-10 and US-11 before you plan. (2026-12-16, from the brief of the run)
- #263 has four comments, from #253, #258, #261 and #262. Read them with `gh issue view 263 --comments`, because `cstack tracker read` does not return comments. (2026-12-16, from the brief of the run)
- `cstack/skills/resolve-issue/writing.md` and `cstack/skills/resolve-issue/settled-decisions.md` still mention the plan file and the executor. Clean both. (2026-12-16, from the brief of the run and the comment of #262)
- #253 moved `scan()` to `cstack/src/markdown-scan.ts`, and `readSource()`, `readFactLine()`, `realDate()` and `factProblems()` to `cstack/src/facts.ts`. Keep these functions when you remove the plan code. (2026-12-16, from the comment of #253 on the ticket)
- `cstack/skills/resolve-issue/agents/pr-reviewer.md` holds the checks of the three focused reviewer prompts in its own words and names none of their files. So you can delete `code-reviewer.md`, `code-reviewer-deep.md` and `code-reviewer-simplicity.md` without breaking it. (2026-12-16, from the comment of #258 on the ticket)
- `cstack/test/settled-decisions.test.ts` compares only the rows whose prompt file exists in `agents/`. It also fails if a removed role comes back in the table of models of `settled-decisions.md`. (2026-12-16, from the comment of #261 on the ticket)
- The only guide that may start an Orca worker is `build.md`, named by `REVIEW_GUIDE_PLACE`. `cstack publish` alone ends the deliver phase. (2026-12-16, from the comment of #262 on the ticket)
- Every other ticket of milestone A2 has merged, #262 last. #262 switched the run to four phases: understand, check, build and deliver. It wrote the four new guides, removed the fifteen old ones, and already removed the plan code that only the old phase checks used. Some files that the ticket names may already be gone. (2026-12-16, from the brief of the run)
- The line numbers of the ticket have moved since it was written. Find each place by its content, never by its line number. (2026-12-16, from the brief of the run)
- No other ticket runs now. #264 waits for this ticket. (2026-12-16, from the brief of the run)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. Never change `.cstack/settings.json` in this branch. (2026-12-16, from the brief of the run)
- Commit the code, the prompts and the documentation apart. A commit that changes code, prompts or tests uses its layer label as scope, such as `fix(cli): ...`, and a fix after a review keeps that scope. Commit the status lines of ADR-PVL-B and ADR-PVL-D apart from the code. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `build.md`, the one guide that starts the independent review. Never add a step that makes a ticket start an Orca worker anywhere else. The user confirmed this rule on 2026-12-03. (2026-12-16, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. On 2026-12-16 the maintainer replaced the installed command with 0.7.0 plus one fix: each list of the section of the checks keeps at most 50 cases and at most 8,000 characters. The command still prints 0.7.0. Follow the installed skill and the guides that the installed `cstack next` prints. (2026-12-16, from the brief of the run)
- The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer writes its code and its tests in the order it likes, runs the tests of its unit, and commits with plain git, with the trailer `Cstack-Unit: <n>`. (2026-12-16, from the brief of the run)
- Since #252 merged, `main` uses `--run <name>` in place of `--plan <file>`, and its run state is `cstack-run/2`. The installed `cstack` 0.7.0 still takes `--plan`, still writes `cstack-run/1`, and still has `cstack audit`, `cstack plan status` and `cstack plan section`. Follow the installed guides as they are, with `--plan`, including the steps that run these commands. This branch does not change the tool that runs it. Never install a build of `main` while this run is open. (2026-12-16, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-16, from the brief of the run)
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
- Before a helper reports, it waits until each background task that it started has finished, such as a test run. The same holds for the executor before its report. Say this in the prompt of each helper that runs tests. (2026-12-16, from the brief of the run)
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts`. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-16, from the brief of the run)
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-16, from the brief of the run)
- If the run stops on a usage limit, resume the same executor with its context when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-16, from the brief of the run)
- A unit that changes an option also changes every mention of it in the guides, the prompts and the README, in the same commit. `cstack/test/manifest.test.ts` refuses a mention whose option the command does not have. (2026-12-16, from the brief of the run)
- Other runs may use this machine at the same time. If a case passes its five-second timeout of vitest during a full run, run its file alone before you look for a bug. Never count such a timeout as a failure of the code before that. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- `cstack tracker move` once exited with 1 although it printed "Moved" and the label was set. If it happens again, check the label on GitHub and go on. Keep its full standard error output for the retrospective, with the tag `[cli]`. (2026-12-16, from the brief of the run)
- If GitHub refuses the pull request because its body is over 65,536 characters, stop and tell the coordinator. Never shorten the section of the checks by hand. (2026-12-16, from the brief of the run)
- `cstack publish` may list test cases whose titles a loop builds as new cases that prove nothing. This is a known bug of `cstack`. Mention it in the pull request if it happens, and go on. (2026-12-16, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says, and never answer a question yourself. Questions after the build that can wait are not a stop. Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-16, from the brief of the run)
- When the run needs to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of the preamble of Orca. (2026-12-16, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-16, from the brief of the run)
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-16, from the brief of the run)
- Never merge the pull request, because the user merges it. Never push a tag that starts with `v`. Never edit anything under the top-level `skills/` folder, which is frozen. (2026-12-16, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-16, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-16, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-16, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-16, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-16, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, this plan or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-16, from the brief of the run)
- If the `cstack` check is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. After two reruns that get no machine, stop waiting and tell the coordinator with `orca orchestration ask`. (2026-12-16, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-16, from the brief of the run)
- The negative criteria of `## Negative criteria` stay as they are copied from the ticket. (2026-12-16, the user, through the coordinator)
- The user approved the plan with its six units as written. (2026-12-16, the user, through the coordinator)
- The first point of "Risks and judgment calls" in `## Pull request` says that many old tests fail, which is a forecast, so it changes before the push. First run `cstack publish --checks-only --plan docs/plans/2026-12-16-263-remove-the-plan-file.md`. Then replace that point with the line about the old tests that it printed, copied word for word, and one sentence for each kind of failure. Commit the plan file alone with a `docs` commit, run the two checks before `cstack publish` again, then run `cstack publish` for the push. (2026-12-16, from the brief of the run)
- `targetRef()` and `isBranchName()` move into `cstack/src/branches.ts`, next to `isValidBranchName()`, `checkedOutBranch()` and `defaultBranch()`. No new file is needed. (2026-12-16, an assumption not asked)
- The new error class is `TargetBranchError`, exported by `cstack/src/branches.ts`, with `exitCode = 3` and the name `"TargetBranchError"`. `targetRef()` throws it with the same two messages, word for word: `"<name>" is not a valid branch name.` and `The target branch "<name>" does not exist.` (2026-12-16, an assumption not asked)
- `failWith()` in `cstack/src/commands/errors.ts` prints the message of a `TargetBranchError` after its prefix, followed by a new line, and returns 3. `commitSubjectProblems()` returns no problem when `targetRef()` throws a `TargetBranchError`, as it did for `PlanFormatError`. So every message of `cstack publish` stays the same. (2026-12-16, an assumption not asked)
- `PlanFormatError`, `PLAN_FORMAT`, `readPlan()` and every other export of `cstack/src/plan/read.ts` go with the folder `cstack/src/plan/`. Nothing in `cstack/src/` keeps a plan error. (2026-12-16, an assumption not asked)
- The field `plan` leaves the type `RunState`. The format keeps its name `cstack-run/2`, because no released version of `cstack` wrote it. `readState()` keeps reading a state that still holds a `plan` key, and simply ignores it. (2026-12-16, from the ticket and an assumption not asked)
- The text of exit code 3 becomes "Invalid input: the page, the settings file or the run state cannot be used." in `INVALID` and in the comment of `EXIT.invalidInput` in `cstack/src/manifest.ts`. (2026-12-16, an assumption not asked)
- The rule `gitPush` returns one answer for every caller: a "deny" with the reason `PUSH_DENY`, which stays word for word. It no longer returns a table by role, and `PUSH_ASK` goes. An unknown caller gets the same "deny", with no "ask". (2026-12-16, an assumption not asked, from the CTO review of the ticket)
- `KnownRole` in `cstack/src/hook/rule.ts` becomes `"main session" | "plugin helper"`. `roleOf()` gives the role `plugin helper` to every agent type that starts with `resolve-issue:`, the old executor and implementer types included. `cstack/src/agent-types.ts` keeps only `PLUGIN_PREFIX`. (2026-12-16, an assumption not asked, from the CTO review of the ticket)
- The rule `reportRoles` of #262 keeps its table with the two rows that remain. The main session is still refused a verdict (`go`, `stop`, `send-back`), a plugin helper is still refused an answer (`answer`), and an unknown caller still gets an "ask" for these kinds because the two rows differ. Its refusal texts stay word for word, and its tests stay, adapted to the two rows. (2026-12-16, from the brief of the run)
- The two messages that tell the user how to leave a run of 0.7.0 whose run file names a plan file stay as they are, in `readCurrentRun()` of `cstack/src/run-state.ts` and in `cstack/src/commands/hook-pre-tool-use.ts`. They describe an older run, not a run that writes a plan. (2026-12-16, an assumption not asked)
- `cstack/test/helpers/plan-repo.ts` becomes `cstack/test/helpers/repo.ts`. `commitPlan()` becomes `commitText(dir, text, path)`, with the same order of arguments and no default path. `commitFiles()` loses its unit argument and never writes a `Cstack-Unit` trailer. `makeRepo()` names its temporary folder `cstack-repo-`. (2026-12-16, an assumption not asked)
- The tests of `targetRef()` move from `cstack/test/plan/commits.test.ts` to a new file `cstack/test/branches.test.ts`, with the same cases. (2026-12-16, an assumption not asked)
- The absence of `plan` in the type `RunState` is tested with a type assertion in `cstack/test/run-state.test.ts`, such as `expectTypeOf<RunState>().not.toHaveProperty("plan")`, which `npm run typecheck` checks. The existing case that a new run state has no `plan` field stays. (2026-12-16, an assumption not asked)
- `cstack/skills/resolve-issue/settled-decisions.md` keeps its dated change log, which names the plan guide, the plan template, the executor and the implementer. These lines are the undo record of `digest-retros`, and the sentence that opens the log already says that they name texts that the run of four phases replaced. Its decision that names the executor and the implementers as gone roles stays too. Only the words "the page replaced the plan file" change, because the new test refuses them. (2026-12-16, an assumption not asked)
- `cstack/skills/resolve-issue/writing.md` speaks of the page where it spoke of the plan file, and names the builder where it named the executor in its list of roles that the reader does not know. (2026-12-16, from the comment of #262 and an assumption not asked)
- `README.md` lines 31 and 33, about the versions of the plan format, stay for the release ticket. Its sentence that says that `cstack measure` no longer reads a plan file stays, because it describes a removal. (2026-12-16, from the ticket and an assumption not asked)
- The new test `cstack/test/no-plan.test.ts` reads the text of the files, with no import of the code under test. Its rule on imports matches a module path that holds a folder named `plan`, such as `./plan/read.js` or `../plan/commits.js`. Its rule on the skills and the guides compares in lower case, so "The plan file" at the start of a sentence counts too. Each failure message names the file. (2026-12-16, an assumption not asked)

## Architecture

The ticket and its CTO review lock the approach, so no architecture choice remains. The code moves first: the branch helpers leave the plan folder, then the plan reader goes, then the plan field and the plan words of the code. The tests then lose their plan helper and their plan fixture. The hook then loses the roles of the executor and the implementers. The skill loses its eight old prompts and the plan template last. Each unit leaves the whole suite green. No new decision since the question round.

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

### Unit 1: move the branch helpers out of the plan folder
- Minimum code: move `isBranchName()` and `targetRef()` from `cstack/src/plan/` into `cstack/src/branches.ts`, with the new class `TargetBranchError`, as the lines of `## Decisions` say. `cstack/src/publish/new-tests.ts`, `cstack/src/publish/old-tests.ts` and `cstack/src/publish/commit-subjects.ts` import `targetRef()` from `../branches.js`, and `commitSubjectProblems()` catches `TargetBranchError`. `failWith()` handles `TargetBranchError`. `cstack/src/plan/read.ts` imports `isBranchName()` from `../branches.js` until unit 2 deletes it. Delete `cstack/src/plan/commits.ts` and `cstack/test/plan/commits.test.ts`, and move its cases to the new `cstack/test/branches.test.ts`. The tests check that `targetRef()` throws a `TargetBranchError` with exit code 3 and the exact message for a bad name and for a missing branch, that it returns the local branch with no upstream and the upstream when there is one, and that `failWith()` prints `<prefix><message>` and returns 3 for a `TargetBranchError`. `cstack/test/old-tests.test.ts` gets one case where the check of the old tests meets a target branch that does not exist, and the error holds the message `The target branch "<name>" does not exist.` The case of `cstack/test/publish-refusals.test.ts` about a missing target branch passes unchanged.
- Refactor: none
- Commit message: refactor(cli): move targetRef and isBranchName to the branch helpers, with an error of their own
- Depends on: none

### Unit 2: remove the plan reader
- Minimum code: delete `cstack/src/plan/read.ts`, so the folder `cstack/src/plan/` is gone. Remove `PlanFormatError` from `failWith()` and its import. Rewrite the `WHY:` comment at the top of `cstack/src/commands/errors.ts` so that it speaks of the commands that read a run, the page or the settings, not of the plan commands. Delete the folder `cstack/test/plan/` and the folder `cstack/test/fixtures/plans/`. Change `cstack/test/marker-fix.test.ts`, `cstack/test/marker-warning.test.ts` and `cstack/test/publish-record.test.ts`, which read a file of `cstack/test/fixtures/plans/`, so that their setup commits no plan, and keep what each case checks. Change or delete every other test that imports from `cstack/src/plan/`. Write the new test `cstack/test/no-plan.test.ts` with two cases: no file under `cstack/src/` imports from a folder named `plan`, and no entry of `COMMANDS` in `cstack/src/manifest.ts` has the flag `--plan`. Each failure names the file or the command that breaks the rule. Run the new test before you delete the folder, and see it fail and name `cstack/src/commands/errors.ts`, the one file that still imports from `cstack/src/plan/` after unit 1.
- Refactor: none
- Commit message: feat(cli): remove the plan reader and the plan format
- Depends on: 1

### Unit 3: remove the plan field of the run state and the plan words of the code
- Minimum code: remove the field `plan` and its comment from `RunState` in `cstack/src/run-state.ts`. The comment of `SavedReviewerRun.changed` becomes "The files that the tests changed or added." Change `INVALID` and the comment of `EXIT.invalidInput` in `cstack/src/manifest.ts` to the text of `## Decisions`. The example in the comment above `matchMention` in `cstack/src/manifest.ts` uses `--run x` in place of `--plan x`. In `cstack/test/run-state.test.ts`, add the type assertion that `RunState` has no `plan` field. The case of `cstack/test/publish-refusals.test.ts` that puts a `plan` path in a run state keeps its purpose, with a cast like the one of `cstack/test/measure.test.ts`. Add a case to `cstack/test/next.test.ts`: in a repository whose only record is a committed plan in `docs/plans/`, `cstack next` with no flag prints `Run: none yet.` and the guide of the understand phase, and writes no run folder and no current run. Add a case to `cstack/test/publish-refusals.test.ts`: in a repository whose only record is a committed plan in `docs/plans/` and that has no run state, `cstack publish` pushes nothing, exits with a code other than 0, and its output does not name the plan file. The case of `cstack/test/measure.test.ts` that checks a committed plan with no run state stays.
- Refactor: none
- Commit message: feat(cli): remove the plan field of the run state and name the page in the text of exit code 3
- Depends on: 2

### Unit 4: take the plan out of the test helpers and the end-to-end chain
- Minimum code: rename `cstack/test/helpers/plan-repo.ts` to `cstack/test/helpers/repo.ts` with `git mv`, and change it as the line of `## Decisions` about it says. Change every file that imports it, `cstack/test/helpers/publish-env.ts` included. Give `commitText()` a commit message that names no plan, and check that no test reads the old message `docs: add the plan`. `cstack/test/report.test.ts` commits its files without a trailer, and its cases keep what they check. In `cstack/test/e2e/chain.ts`, remove the export `PLAN`, the field `plan` of `Chain`, the folder `docs/plans` and the copy of the plan in the project, and the mapping of the plan path to `<plan file>` in `written()` with the words about it in its comment. Delete `cstack/test/fixtures/e2e-orca/plan.md`, so the folder `cstack/test/fixtures/e2e-orca/` is gone. In the setup of `cstack/test/page-html.test.ts`, `cstack/test/page-save.test.ts` and `cstack/test/tracker/comment-after-publish.test.ts`, write a plain file such as `README.md` in place of a plan in `docs/plans/`. Keep their cases that pass `--plan` to prove that the command exits with 2, with any path as the value.
- Refactor: none
- Commit message: test(tests): take the plan out of the test helpers and the end-to-end chain
- Depends on: 3

### Unit 5: remove the roles of the executor and the implementers from the hook
- Minimum code: apply the lines of `## Decisions` about `gitPush`, `KnownRole`, `roleOf()`, `cstack/src/agent-types.ts` and `reportRoles`. The doc comment of `gitPush` says that it refuses `git push` for every caller. In `cstack/test/hook.test.ts`, the role tables of the test rules use the two rows that remain. The cases check that `resolve-issue:executor`, `resolve-issue:implementer` and `resolve-issue:implementer-escalation` get the answer of a plugin helper, that `git push` is denied with `PUSH_DENY` for the main session, for a plugin helper such as `resolve-issue:executor` and for an unknown caller, in auto mode and in bypass mode, and that no case gives an "ask" for `git push`. A plugin helper may still run `git add` and `git commit`, and is still refused `git commit --amend` and `git stash`. Every case of the rule `report-roles` stays, with the CTO advisor and any plugin helper in place of the executor and the implementer. Remove only what tests the two removed roles.
- Refactor: none
- Commit message: feat(cli): refuse git push for every caller and drop the roles of the executor and the implementers from the hook
- Depends on: 4

### Unit 6: remove the prompts of the agents that go and the plan template
- Minimum code: delete the eight prompts `executor.md`, `implementer.md`, `implementer-escalation.md`, `code-explorer.md`, `code-architect.md`, `code-reviewer.md`, `code-reviewer-deep.md` and `code-reviewer-simplicity.md` from `cstack/skills/resolve-issue/agents/`. Delete `cstack/skills/resolve-issue/templates/plan.md`, `cstack/test/template.test.ts` and `cstack/test/guides/executor-bookkeeping.test.ts`. In `cstack/test/prompts.test.ts`, delete the describe blocks that read a deleted prompt: the implementer, the implementer without the unit commands, the implementer for version 4, the escalation prompt, the executor and the sentences about reading in batches. The block "the agent prompts" expects exactly `builder.md`, `cto-review.md` and `pr-reviewer.md`. `PROMPTS` of `cstack/test/skills-package.test.ts` lists the three prompts that stay, its case title says "three agent prompts", and it checks that `templates/plan.md` is not installed. `cstack/test/pack.test.ts` lists the same three prompts and checks that no deleted prompt and no `templates/plan.md` is in the package. In `cstack/test/check-wording.test.ts`, the place `cstack/skills/resolve-issue/agents/executor.md` becomes `cstack/skills/resolve-issue/agents/builder.md`. Rewrite the sentences of `cstack/skills/resolve-issue/writing.md` and `cstack/skills/resolve-issue/settled-decisions.md` that the lines of `## Decisions` name. Add the third case to `cstack/test/no-plan.test.ts`: no file under `cstack/skills/` or `cstack/guides/` names `docs/plans/`, `templates/plan.md` or "the plan file", in lower case, and each failure names the file.
- Refactor: none
- Commit message: feat(skill): remove the prompts of the agents that the builder replaced, and the plan template
- Depends on: 5
Before you commit the new sentences of `writing.md` and `settled-decisions.md`, write each one into a draft file outside the worktree. Run `node cstack/scripts/check-wording.ts <draft> <place>` on it from the repository root, with the place `cstack/skills/resolve-issue/writing.md` or `cstack/skills/resolve-issue/settled-decisions.md`. Also run `cstack/test/settled-decisions.test.ts` and `cstack/test/skill-size.test.ts`. At the end of this unit, `cd cstack && npm run typecheck && npm test` passes in full.

## Documentation duties

- The README: applies, written to `README.md`. The paragraph about the hook says that `git push` is refused for every agent and for the main session, with no question to the user. The item of `cstack report submit` no longer says that six kinds "never read the plan". The item of `cstack page save` describes the page without naming the plan file. The sentence about a helper no longer speaks of "one unit of the plan". The map of the `docs` folder says that `docs/plans` holds the plans of past runs. Lines 31 and 33 stay for the release ticket.
- The conventions file: applies, written to `CLAUDE.md`. Line 28 no longer says "Before a plan fixes the words of a new sentence".
- A decision record: applies, written to `docs/decisions/ADR-PVL-B-which-guard-does-what.md`. Its status line gets one sentence: #263 removed the roles of the executor and the implementers on 2026-12-16, and the hook now refuses `git push` for every caller, with no question to the user.
- A decision record: applies, written to `docs/decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md`. Its status line gets the same kind of sentence: the known roles are now the main session and a helper of the plugin, and the rule about `git push` gives one answer to every caller.
- A decision record: applies, written to `docs/decisions/ADR-ART-B-what-the-run-state-holds.md`. One dated paragraph says that #263 removed the field `plan` of the run state, and that the format keeps its name `cstack-run/2`.
- The specification page: does not apply. `docs/projects/agents-run-the-ticket.md` already says that the last ticket of the milestone removes the plan file.
- The comments on the tracker: applies, written to the comments of #263 and of #264, the ticket that depends on it.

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

**Impact notes.** A search of the repository for `PlanFormatError`, `readPlan`, `PLAN_FORMAT`, `plan-repo`, `commitPlan`, `PUSH_ASK` and the executor and implementer type constants finds them only in old plans under `docs/plans/`, which stay by decision. No outside dependent of a removed symbol is left.

**Correctness reviewer.** No finding at confidence 80 or above. All seven negative criteria have code that enforces them and a test that fails without it. Low-confidence notes: the third rule of `no-plan.test.ts` reads only `.md` and `.json` files, and the new publish case checks only a non-zero exit code. Both are declined, because they do not break a criterion today.

**Security reviewer.** No finding. The hook is stricter than before: `git push` is denied for the main session, every plugin helper and an unknown caller, in every permission mode.

**Conventions reviewer.** One finding: `README.md` line 51 still says that the hook asks when the executor pushes. It is planned work of `## Documentation duties`, so the document phase fixes it. A stale comment on `TargetBranchError` was fixed in a `fix(cli)` commit.

**Simplicity reviewer.** The same README line, and the missing status lines of ADR-PVL-B and ADR-PVL-D, which are also in `## Documentation duties`. Declined as outside this ticket or cosmetic: dropping the export of `isBranchName`, narrowing the `place` parameter of `factProblems`, inlining `agent-types.ts`, and renaming `PLAN_NAME` in `run-state.ts`.

**Tests after the fixes.** `npm run typecheck` and `npm test` pass in `cstack/`: 112 files, 1832 tests.

Independent review: one fix, commit 088a42a7 (`fix(skill)`). The third rule of `no-plan.test.ts` read only `.md` and `.json` files, so it skipped `evals/hook-in-trial/setup.sh` and `case.yaml`. It now reads every file under `cstack/skills/` and `cstack/guides/`. Judgment calls for the pull request body: the import rule of `no-plan.test.ts` matches only imports written as `from "..."`, so it would miss a side-effect import or a dynamic `import()`, and none exists today. The new publish case in `publish-refusals.test.ts` checks only a non-zero exit code. Line 169 of `README.md` still says that `cstack publish` finds a unit commit by its `Cstack-Unit` line, which was already true on `main`.

## Briefing

### What you should know about what was built

`cstack` no longer holds any plan code. The plan template is gone, the eight agent prompts that the builder replaced are gone, and the hook no longer knows the roles of the executor and the implementers. This does what the ticket asks. Each of the seven negative criteria has a test. I ran the type check and the seven key test files again myself, and they pass (211 tests). The hook is now stricter: during a run, it refuses `git push` to every caller and asks nobody.

**What to watch.**

- At the push, `cstack publish` runs the old version of each deleted or changed test file on the new code. The folder `cstack/test/plan/`, `template.test.ts`, `executor-bookkeeping.test.ts` and some cases of `hook.test.ts` and `prompts.test.ts` will fail there. That is expected, because they test what we removed. Check that the pull request quotes the printed line word for word, and that no failure comes from the publish checks or from `targetRef()`.
- Line 169 of `README.md` says that `cstack publish` finds the commit of a unit by its `Cstack-Unit` line. No code in `cstack/src/` reads that line any more. This was already wrong on `main`, so the release ticket (#264) can drop the sentence.

**What changed since the plan.**

- The independent review widened the third rule of `no-plan.test.ts` to every file of the skills and the guides. Before, it read only `.md` and `.json` files, so it skipped `setup.sh` and `case.yaml` of the eval `hook-in-trial`.

#### Details

The build matches the six units of the plan. I read the diff of `cstack/src/` against `main` (14 files, 50 lines added, 747 removed). `targetRef()`, `isBranchName()` and the new `TargetBranchError` live in `cstack/src/branches.ts`, and the two messages of `targetRef()` are word for word the ones of the old `cstack/src/plan/commits.ts`. `failWith()` in `cstack/src/commands/errors.ts` treats `TargetBranchError` like `SettingsError`: it prints the message after the prefix and returns 3. `commitSubjectProblems()` in `cstack/src/publish/commit-subjects.ts` returns no problem for a `TargetBranchError`, as it did for `PlanFormatError`. The multi-line output of `PlanFormatError` is gone with its class, and no other error used it. `RunState` in `cstack/src/run-state.ts` has no `plan` field. `INVALID` and the comment of `EXIT.invalidInput` in `cstack/src/manifest.ts` name the page. In the hook, `gitPush` in `cstack/src/hook/git-rules.ts` returns one "deny" with `PUSH_DENY` for every caller. `KnownRole` in `cstack/src/hook/rule.ts` holds only the main session and the plugin helper. `roleOf()` in `cstack/src/hook/input.ts` maps every `resolve-issue:` type to the plugin helper. `reportRoles` keeps its two rows. The folder `cstack/skills/resolve-issue/agents/` holds only `builder.md`, `cto-review.md` and `pr-reviewer.md`, and `templates/plan.md` is gone. `cstack/test/helpers/plan-repo.ts` became `cstack/test/helpers/repo.ts`, with `commitText()` and a temporary folder named `cstack-repo-`. I ran `npm run typecheck` and the files `no-plan.test.ts`, `hook.test.ts`, `branches.test.ts`, `run-state.test.ts`, `publish-refusals.test.ts`, `skills-package.test.ts` and `pack.test.ts`: 7 files and 211 tests pass. The review log records a full run of 112 files and 1832 tests after the fixes.

The stricter hook breaks no step of the run of four phases. The only guide sentences about a push are in `cstack/guides/resolve-issue/deliver.md`, and they say that only `cstack publish` pushes (line 5). `cstack publish` runs git in its own process, so the hook does not see that push. The one case that lost something is the "ask" that the executor of 0.7.0 got for a push it needed, for example to start a pipeline. No guide of the new run asks for such a push. An unknown caller now gets a "deny" for `git push` where it used to get an "ask", because every row of the rule agrees (`cstack/src/hook/rule.ts`, line 73). That is stricter, and it matches the CTO review of the ticket.

The failures of the old tests at the push are a known effect of `cstack publish`, and the decisions of the plan say how to report them. The risk is that a real failure hides among the expected ones. The expected failures all come from deleted files or from cases of `hook.test.ts`, `prompts.test.ts`, `skills-package.test.ts` and `pack.test.ts` that name a removed role, prompt or template. A failure in `publish-refusals.test.ts`, `old-tests.test.ts` or `branches.test.ts` would not be expected. The default, if nobody checks, is that the pull request explains each kind of failure in one sentence, as the decisions say.

Line 169 of `README.md` tells the user to keep the `Cstack-Unit` line when they reword a commit, "because `cstack publish` finds the commit of a unit by that line". A search of `cstack/src/` for that trailer finds nothing, so the sentence is stale. The same sentence is on `main`, so this ticket did not make it wrong, and the independent review already lists it as a judgment call for the pull request body. The release ticket (#264), which rewrites lines 31 and 33 of the README, is the natural place to drop it. `cstack/src/commit-lock.ts` still records a `unit` number in its lock file, and `publish.ts`, `page-save.ts`, `marker-fix.ts` and `temporary-patch.ts` still use the lock. That is a name left over from the units, not dead code, so it stays out of this ticket.

The type assertion `expectTypeOf<RunState>().not.toHaveProperty("plan")` in `cstack/test/run-state.test.ts` (line 130) does nothing when vitest runs it. Only `tsc` checks it. `npm run typecheck` covers it, because `cstack/tsconfig.json` includes the folder `test`. So the proof of the second negative criterion at the push comes from the type check of the continuous integration, plus the runtime case that a new state has no `plan` field.

The earlier questions all stand as answered. The first briefing had no question for the user. The build applied the eleven draft answers of "Open questions and answers" as written, and the first paragraph of these details shows where each one landed. The change log of `settled-decisions.md`, the two messages about a run of 0.7.0, and lines 31 and 33 of the README stay as the answers said. The user confirmed the seven negative criteria on 2026-12-16.

The build differs from the plan in three small ways, none of which changes the result. The independent review widened the third rule of `no-plan.test.ts` to every file under `cstack/skills/` and `cstack/guides/` (commit 088a42a7). `template.test.ts` went in unit 2 instead of unit 6. The implementer of unit 6 did not run `check-wording.ts` on drafts of the new sentences, and the full suite, which runs the same scans plus `skill-size.test.ts`, passed. I have no new question.

I checked security, data model lock-in, scale, failure modes and rollback, user-facing edge cases, operations and cost, reversibility and hidden coupling, and found nothing beyond the points above.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): remove the plan file from cstack, the skill and the tests

````markdown
## What this does

This pull request removes what is left of the plan file. `cstack` no longer has a plan reader, a plan format, a plan template or a `--plan` option. No text that ships with `cstack` says that a run writes in `docs/plans/`. The plans already in `docs/plans/` stay as they are.

## What changed

- The folder `cstack/src/plan/` is gone. The two helpers that `cstack publish` still needed, `targetRef()` and `isBranchName()`, moved into `cstack/src/branches.ts`. They have an error class of their own, `TargetBranchError`, and every message of `cstack publish` stays the same.
- The `plan` field is gone from the run state. The format keeps its name `cstack-run/2`, because no released version wrote it. The text of exit code 3 now names the page, the settings file and the run state.
- The hook knows two roles, the main session and a helper of the plugin. The rule about `git push` now refuses every caller and asks nobody, so only `cstack publish` pushes during a run. The rule of #262 about verdicts and answers stays with its two rows.
- The eight prompts that the builder replaced are removed, and so is the plan template. The prompts of the builder, the CTO advisor and the independent reviewer stay.
- The test helper `plan-repo.ts` became `repo.ts`, and the plan fixtures are removed. A new test, `cstack/test/no-plan.test.ts`, fails when plan code, a `--plan` flag or the plan words come back.
- `README.md`, `CLAUDE.md` and `writing.md` no longer say that a run writes a plan. ADR-PVL-B, ADR-PVL-D and ADR-ART-B carry a status line or a dated paragraph about the change.

## Decisions and why

The ticket and its CTO review fixed the approach. The one stricter point is the hook. An unknown caller used to get a question for `git push` and now gets a refusal, because every row of the rule agrees. No step of the run of four phases pushes outside `cstack publish`, so nothing in a run loses a step.

## Risks and judgment calls

- `cstack publish` runs the old version of each deleted or changed test file on the new code, so many old tests fail there. They test what this pull request removes. The line that `cstack publish` printed is in the section of the checks below.
- The import rule of `no-plan.test.ts` matches only imports written as `from "..."`. It would miss a side-effect import or a dynamic `import()`, and none exists today.
- The new publish case in `publish-refusals.test.ts` checks only a non-zero exit code and that nothing is pushed.
- The independent review widened the third rule of `no-plan.test.ts` to every file under `cstack/skills/` and `cstack/guides/`, so it also reads `setup.sh` and `case.yaml`.
- Lines 31 and 33 of `README.md` still speak of the versions of the plan format. The release ticket #264 rewrites them. Line 169 says that `cstack publish` finds a unit commit by its `Cstack-Unit` line. That was already stale on `main`, and #264 can drop it.

The plan of this run is `docs/plans/2026-12-16-263-remove-the-plan-file.md`.

Fixes #263
````

## Documentation

- Ticket comment on #263: https://github.com/gambitl/claude-code-stack/issues/263
- Comment on #264, the ticket that depends on this one: https://github.com/gambitl/claude-code-stack/issues/264
- `docs/decisions/ADR-PVL-B-which-guard-does-what.md`: a sentence in the status line.
- `docs/decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md`: a sentence in the status line.
- `docs/decisions/ADR-ART-B-what-the-run-state-holds.md`: a paragraph in the section "Update of 2026-12-16".
- `README.md`: the paragraph about the hook, the items of `cstack report submit` and `cstack page save`, the sentence about a helper, and the map of the `docs` folder.
- `CLAUDE.md`: the sentence about the wording check no longer speaks of a plan.

## Executor notes

- I ended my turn after launching the unit 1 implementer, which returned a hand-back before the unit was done. The implementer finished anyway, and its commit 8d88f2c carries `Cstack-Unit: 1`.
- Units 1, 3 and 6 each touched a test file that the unit did not name (`read.test.ts`, `report.test.ts`, `build-start.test.ts`). The full suite passed after each change.
- The unit 6 implementer did not run `check-wording.ts` on drafts of the new sentences of `writing.md` and `settled-decisions.md`, as the unit asked. It said that the full suite runs the same scans, and the suite passed.
- `cstack/test/template.test.ts` was deleted in unit 2, so unit 6 found nothing to delete there.

## Hand-off log

- 2026-12-16: the build phase moved the ticket to "in progress", committed the plan file, and built units 1 to 6 with one implementer each. All six commits carry their `Cstack-Unit` trailer. The full suite passed after unit 6 (112 files, 1832 tests).
- 2026-12-16: the same run then did the review with four reviewers, the independent review (one fix), the update of the branch (nothing to update), the documentation, the briefing and the draft of the pull request. It returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

I have no question for you on this ticket. The ticket review and the brief already decide the hook, the move of the branch helpers and what stays. I found nothing they did not foresee that touches the architecture, a shared structure, the complexity or the security.

**I checked it myself.**

- `cstack skills install` replaces the whole skill folder, so the eight old agent prompts leave a machine at the next install, and no stale copy stays behind.
- No reader of the hook log depends on the names of the roles that go, because the log records the agent type, not the role.

#### Details

The eleven draft answers of "Open questions and answers" stand as written. I keep each recommendation and its non-blocking label. The file `cstack/src/branches.ts` is the right home for `targetRef()` and `isBranchName()`. It already imports `isBranchName()` at line 2, and it holds the other branch helpers. The move keeps the guard against a name that git would read as an option. `isBranchName()` refuses a name that starts with `-` (`cstack/src/plan/read.ts`, line 176), and `targetRef()` calls it before it passes the name to `git rev-parse`. The CTO review of the ticket (2026-12-15) locks the three hook roles, the refusal of `git push` for every role, and what stays. I do not reopen them.

I checked whether the eight removed prompts could stay installed on a machine, where Claude Code would still load them. That would break the goal that no agent can be told to write a plan file. It cannot happen. `cstack/src/commands/skills.ts` copies each skill folder whole into a temporary folder (line 199). It compares that copy with the installed folder (line 207). When they differ, it moves the old folder aside as a backup and puts the new one in its place (lines 236-260). So the next install removes the old prompts. This point is non-blocking, and reading the source answered it.

I checked whether any stored data depends on the role names `executor` and `implementer`. The hook log records the agent type and the tool, not the role (`cstack/src/commands/hook-pre-tool-use.ts`, line 61). No source file names these roles outside `src/hook/` and `src/agent-types.ts`. So removing the roles changes no stored data and no reader. Once `gitPush` denies every row, `pickRow()` gives an unknown caller the same deny (`cstack/src/hook/rule.ts`, line 73). The rule of #262 keeps two rows that differ, so an unknown caller still gets an "ask" there, as draft answer 3 says. This point is non-blocking.

I checked the eight areas and found nothing in security beyond the points above, data model lock-in, scale, failure modes and rollback (the way back is to install 0.7.0 again, per decision 8 of the epic), user-facing edge cases, operations and cost, reversibility, or hidden coupling.

### Open questions and answers

The ticket, its CTO review, its four comments, the brief and the code settle almost everything. No point is left that touches an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. So this round has no question for the user, only the negative criteria to confirm. Each point below is decided alone, with its reason, and each one is written as a rule under `## Decisions`.

1. Non-blocking, an obvious default. Where do `targetRef()` and `isBranchName()` go? Into `cstack/src/branches.ts`, with a new error class `TargetBranchError` that keeps exit code 3. That file already holds `isValidBranchName()`, `checkedOutBranch()` and `defaultBranch()`, and it imports `isBranchName()` today. So the two functions join the other branch helpers, and no new file is needed. The ticket names `cstack/src/git-target.ts` only as an example.
2. Non-blocking, an obvious default. What does the rule `gitPush` return once the executor is gone? One answer, a "deny" with the reason `PUSH_DENY`, for every caller, in place of a table by role. A table whose rows all agree gives the same answer, so the result is the same, and the simpler form keeps the rule short. `PUSH_ASK` goes.
3. Non-blocking, an obvious default. What do `KnownRole` and the table of `reportRoles` keep? `KnownRole` keeps the main session and the plugin helper. The table of the rule of #262 keeps those two rows, so the main session still cannot record a verdict and a helper still cannot record an answer. An unknown caller still gets an "ask" for those two kinds, as the engine does when the rows differ.
4. Non-blocking, an obvious default. What does `src/agent-types.ts` keep? Only `PLUGIN_PREFIX`, which `roleOf()` still needs.
5. Non-blocking, an obvious default. What does the text of exit code 3 say? "Invalid input: the page, the settings file or the run state cannot be used." The same words go into the comment of `EXIT.invalidInput`.
6. Non-blocking, an obvious default. What happens to the dated change log of `settled-decisions.md`, which names the plan guide, the plan template, the executor and the implementer? It stays. These lines are the undo record of `digest-retros`, and the sentence that opens the log already says that the lines dated before 2026-12-15 name texts that the run of four phases replaced. Only the sentence that says "the page replaced the plan file" changes, because the new test refuses those words. The decision that names the executor and the implementers as gone roles stays too, because it is true and current.
7. Non-blocking, an obvious default. What is the new name of `test/helpers/plan-repo.ts`? `test/helpers/repo.ts`. `commitPlan()` becomes `commitText()`, with the same order of arguments and a path that the caller must give. `commitFiles()` loses its unit argument and its trailer. The temporary folder of `makeRepo()` is named `cstack-repo-`.
8. Non-blocking, an obvious default. Where do the tests of `targetRef()` go when `cstack/test/plan/` goes? Into a new file `cstack/test/branches.test.ts`, with the same cases and the same messages.
9. Non-blocking, an obvious default. How is the absence of `plan` in the type `RunState` tested? With a type assertion in `cstack/test/run-state.test.ts`, such as `expectTypeOf<RunState>().not.toHaveProperty("plan")`, which `npm run typecheck` checks, next to the existing case that a new run state has no `plan` field.
10. Non-blocking, an obvious default. The two messages that tell the user how to leave a run of 0.7.0 whose run file names a plan file stay. They are in `readCurrentRun()` of `cstack/src/run-state.ts` and in `cstack/src/commands/hook-pre-tool-use.ts`. They describe an older run, not a run that writes a plan.
11. Non-blocking, an obvious default. `README.md` lines 31 and 33 speak of the versions of the plan format, and the release ticket rewrites them, as the ticket says. Its line 189 says that `cstack measure` no longer reads a plan file, which describes a removal, so it stays too.
12. The negative criteria. The round sent them to the user as they are copied from the ticket. The user answered "Ils me conviennent (recommandé) : je passe au plan avec ces sept critères." (2026-12-16, the user, through the coordinator)

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
