# Plan: #248 — A0-2: Remove the end-to-end test of a whole run

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-15
Ticket: https://github.com/gambitl/claude-code-stack/issues/248
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/remove-run-e2e-test
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-15T13:48:09+01:00
Ready for review at: 2026-12-15T14:02:33+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Delete the test that plays a whole run of the skill from start to end, because the epic is about to change every phase that it walks through.

- **What the title means**: `cstack` is the command-line tool of this repository. An end-to-end test runs the real tool from the outside, the way a user does. This one plays a full run of the `resolve-issue` skill through its 15 phases. It runs each `cstack` command that the guides name, with a fake GitHub and a local copy of the remote repository.
- **Why we are doing it**: Epic #245 replaces the 15 phases with four, and it removes the plan file. This test checks the exact words of the guides, the plan file and the order of the phases. Every ticket of the epic would have to rewrite it, and the last ticket would throw it away anyway.
- **For the user**: The tickets of the epic have one large test less to keep in step with their changes. The smaller end-to-end test of the tracker commands stays.

**Goal.** This ticket deletes `cstack/test/e2e/resolve-issue.test.ts` and the fixtures that only it uses. The end-to-end test of the tracker commands without Orca keeps everything that it needs.

### Where things are today (read first)

* **The test**: `cstack/test/e2e/resolve-issue.test.ts` holds 525 lines. It expects 15 phases (`PHASE_COUNT`, line 21). Its `follow()` (lines 83 to 88) checks that a guide or a prompt names each command before it runs it. It runs `cstack plan status` (line 385), `cstack plan section` (line 395) and `cstack audit` (lines 441 and 518).
* **What it imports**: It imports `withoutBlock()` from `cstack/src/guide-steps.ts` (line 8), `projectFolderName()` from `cstack/src/measure/sessions.ts` (line 9), `readPlan()` (line 10) and `writeFakePrograms()` from `cstack/test/helpers/publish-env.ts` (line 11). All four have other users. `makePublishEnv()` calls `writeFakePrograms()` at line 175 of that helper, so the helper does not change.
* **The fixtures it uses**: It reads `cstack/test/fixtures/e2e/` (line 14). It uses `plan.md` (lines 298 and 322), `retro.md` (line 463), `sections/` (line 132), `units/` (line 143) and `project/` (line 231).
* **What the other end-to-end test needs**: `cstack/test/e2e/no-orca.test.ts` tests the tracker commands without Orca, through `createChain()` of `cstack/test/e2e/chain.ts`. `chain.ts` reads `cstack/test/fixtures/e2e-orca/plan.md` (lines 12 and 115) and `cstack/test/fixtures/e2e/project/` (lines 13 and 105). It also links the fake programs `cstack/test/e2e/bin/gh` and `cstack/test/e2e/bin/orca` (lines 14, 86 and 87). The whole-run test does not import `chain.ts`, so no part of `chain.ts` belongs to it alone.
* **Other readers of the folder**: `cstack/test/fixtures-public.test.ts` scans `cstack/test/e2e/` for private text (line 8). That line stays, because the folder still holds `chain.ts` and the fake programs. `cstack/test/publish-end-to-end.test.ts` imports nothing from `cstack/test/e2e/`. It tests the setting `testCommands.endToEnd` of `cstack publish`, and it stays.
* **Other mentions**: Outside `cstack/`, only old plans under `docs/plans/` and the old specification `docs/projects/run-lessons-into-checks.md` (lines 232 and 256) describe this test. They are history, and they stay as they are.
* **Specification**: US-10 of `docs/projects/agents-run-the-ticket.md`. The maintainer decided on 2026-12-15, after the specification, to remove this test before the build of the epic. Each ticket of milestone A2 then removes the plan code that it replaces, with no simulated run to keep in step.

### Scope

1. Delete `cstack/test/e2e/resolve-issue.test.ts`.
2. Delete `cstack/test/fixtures/e2e/plan.md`, `cstack/test/fixtures/e2e/retro.md`, `cstack/test/fixtures/e2e/sections/` and `cstack/test/fixtures/e2e/units/`.
3. Keep `cstack/test/fixtures/e2e/project/`, `cstack/test/fixtures/e2e-orca/`, `cstack/test/e2e/bin/`, `cstack/test/e2e/chain.ts` and `cstack/test/e2e/no-orca.test.ts` as they are.
4. Search `cstack/` for the deleted names, such as `resolve-issue.test`, `fixtures/e2e/sections` and `fixtures/e2e/units`. Remove any reference that you find in a test, a guide, a prompt or the README.

### Acceptance (TDD)

This ticket only deletes a test and its fixtures, so it has no new failing case. These are its checks.

* `cstack/test/e2e/no-orca.test.ts` passes with no change. That covers its three chains and its run with no `gh` on the path.
* `cstack/test/fixtures-public.test.ts` passes, and it still scans `cstack/test/e2e/`.
* No file under `cstack/` names `resolve-issue.test.ts`, `fixtures/e2e/sections`, `fixtures/e2e/units`, `fixtures/e2e/plan.md` or `fixtures/e2e/retro.md`.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: no file under `cstack/src/` changes.

**Size: S** · Blocked by: none · Feeds: #249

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

The epic carries user story US-13 of the specification for milestone A0. Its third criterion says this: "The end-to-end test of a whole run goes. It played a full run through the 15 phases, with a fake `gh` and a fake Orca, up to the push. The test of the tracker chain without Orca stays." Its negative criterion says this: "No guide, prompt or README still names a removed command."

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. No file under `cstack/` names `resolve-issue.test.ts`, `fixtures/e2e/sections`, `fixtures/e2e/units`, `fixtures/e2e/plan.md` or `fixtures/e2e/retro.md`.
2. Negative: no file under `cstack/src/` changes.

## Dependencies

clear

## Code mapping

The change is a pure deletion of test files. The search confirms every claim of the ticket, and it finds no reference to remove outside the deleted files.

**What goes.** `cstack/test/e2e/resolve-issue.test.ts` holds 525 lines. It sets `FIXTURES` to `cstack/test/fixtures/e2e/` at line 14. Under that folder, it alone uses `plan.md`, `retro.md`, `sections/` (ten section files) and `units/` (the folders `1`, `2` and `3`).

**What stays.** `cstack/test/e2e/chain.ts` reads `cstack/test/fixtures/e2e/project/` at line 13 and `cstack/test/fixtures/e2e-orca/plan.md` through its own `FIXTURES` at line 12. It links the fakes of `cstack/test/e2e/bin/` (`gh` and `orca`). `cstack/test/e2e/no-orca.test.ts` uses only `chain.ts`. So after the deletion, the folder `cstack/test/fixtures/e2e/` holds only `project/`, and the folder `cstack/test/e2e/` holds `bin/`, `chain.ts` and `no-orca.test.ts`.

**The imports of the deleted test keep other users.** `withoutBlock()` is used by `cstack/src/commands/next.ts`, `cstack/src/commands/guide.ts`, `chain.ts` and three tests. `projectFolderName()` is used by `cstack/test/measure.test.ts`, `cstack/test/measure-worktrees.test.ts` and the two audit tests. `readPlan()` has many users in `cstack/src/` and the tests. `writeFakePrograms()` is called by `makePublishEnv()` at line 175 of `cstack/test/helpers/publish-env.ts`. No source file and no helper changes.

**References to remove.** A search of `cstack/` (code, tests, guides, skills, scripts, `package.json`) and of `.github/` for `resolve-issue.test`, `fixtures/e2e/sections`, `fixtures/e2e/units`, `fixtures/e2e/plan.md`, `fixtures/e2e/retro.md` and the words "end-to-end" finds nothing outside the deleted test. The continuous integration runs `npm test`, which is `vitest run`, so no workflow or script names the file. The README mentions only the setting `testCommands.endToEnd` of `cstack publish`, which has nothing to do with this test. Old plans in `docs/plans/` name the test, but they are history and they stay, as the ticket says.

**Scanner of public text.** `cstack/test/fixtures-public.test.ts` scans `cstack/test/fixtures` and `cstack/test/e2e` at line 8. Both folders still exist after the deletion, so that line stays.

**History of the file.** `git log` shows that `resolve-issue.test.ts` changed with most plan-format and guide tickets, together with `cstack/test/fixtures/e2e/plan.md`, `cstack/src/phases.ts` and `cstack/guides/resolve-issue/build.md`. That is the cost that the epic wants to remove. Its commits use the scope `tests`, as in `test(tests): ...`.

**Risks.** The risk is low. A deletion cannot break a test that does not read the deleted files, and the search shows none. The check of the old tests in `cstack publish` runs the old version of the deleted test on the new code, and its cases will fail there because the fixtures are gone. The brief says this failure is expected and does not block the push.

**Governing decisions.** Decision 1 of the cut of the tickets in epic #245 says that A0 removes the end-to-end test of a whole run before anything is built. US-13 AC3 of `docs/projects/agents-run-the-ticket.md` says that the test of the tracker chain without Orca stays. The two `WHY:` comments in `chain.ts` (lines 83 and 104) are about the fakes and the fixture test files, and this ticket does not touch them.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The deleted test reads every fixture it uses from the folder `cstack/test/fixtures/e2e/`. Source: `cstack/test/e2e/resolve-issue.test.ts`, line 14: "const FIXTURES = join(import.meta.dirname, "..", "fixtures", "e2e");"
- The helper of the end-to-end test without Orca reads its plan from `cstack/test/fixtures/e2e-orca/`, which stays. Source: `cstack/test/e2e/chain.ts`, line 12: "const FIXTURES = join(import.meta.dirname, "..", "fixtures", "e2e-orca");"
- The helper of the end-to-end test without Orca copies the project of `cstack/test/fixtures/e2e/project/`, which stays. Source: `cstack/test/e2e/chain.ts`, line 13: "const PROJECT_FIXTURE = join(import.meta.dirname, "..", "fixtures", "e2e", "project");"
- The helper of the end-to-end test without Orca links the fake programs of `cstack/test/e2e/bin/`, which stay. Source: `cstack/test/e2e/chain.ts`, line 14: "const FAKES = join(import.meta.dirname, "bin");"
- The end-to-end test without Orca uses only the helper `chain.ts`, not the deleted test. Source: `cstack/test/e2e/no-orca.test.ts`, line 6: "import { createChain, type Chain } from "./chain.js";"
- The scanner of public text scans both `cstack/test/fixtures` and `cstack/test/e2e`, and both folders still exist after the deletion. Source: `cstack/test/fixtures-public.test.ts`, line 8: "const roots = [join(import.meta.dirname, "fixtures"), join(import.meta.dirname, "e2e")];"
- `writeFakePrograms()` keeps a caller in its own helper after the deletion. Source: `cstack/test/helpers/publish-env.ts`, line 175: "writeFakePrograms(fakes);"
- `withoutBlock()` keeps a test user after the deletion. Source: `cstack/test/e2e/chain.ts`, line 9: "import { withoutBlock } from "../../src/guide-steps.js";"
- `projectFolderName()` keeps a test user after the deletion. Source: `cstack/test/measure.test.ts`, line 19: "import { projectFolderName } from "../src/measure/sessions.js";"
- The continuous integration runs the whole test suite with `npm test`, and names no test file. Source: `.github/workflows/ci.yml`, line 34: "- run: npm test"
- `npm test` runs `vitest run`, which finds the test files by itself, so no list of test files needs a change. Source: `cstack/package.json`, line 18: ""test": "vitest run","
- The check of the old tests treats any file under a `test` or `fixtures` folder as a test file. Source: `cstack/src/test-files.ts`, line 1: "const TEST_FOLDERS = new Set(["test", "tests", "__tests__", "fixtures", "spec", "specs", "__mocks__", "__snapshots__", "testdata"]);"
- The check of the old tests lists every test file that the branch deleted since the merge base. Source: `cstack/src/publish/old-tests.ts`, line 96: "const changed = names(root, ["diff-tree", "-r", "-z", "--name-only", "--no-renames", "--diff-filter=MDT", base, "HEAD"]);"
- Each run of the check puts back the old version of every file of its group at once, so the old test gets its fixtures back. Source: `cstack/src/publish/old-tests.ts`, line 184: "const patch = Buffer.concat(group.map((f) => f.patch));"
- A failing case of an old test never blocks the push. Source: `cstack/src/publish/old-tests.ts`, line 145: "* A case that fails twice is information for the pull request. It never blocks the push."

## Decisions

- Delete the end-to-end test of a whole run, `cstack/test/e2e/resolve-issue.test.ts`. Do not disable it or skip it. The user chose this on 2026-12-15, so do not ask it again. (2026-12-15, from the brief of the run)
- Delete `cstack/test/fixtures/e2e/plan.md`, `cstack/test/fixtures/e2e/retro.md`, the folder `cstack/test/fixtures/e2e/sections/` and the folder `cstack/test/fixtures/e2e/units/`. Only the deleted test reads them. (2026-12-15, from the ticket)
- Keep `cstack/test/fixtures/e2e/project/`, `cstack/test/fixtures/e2e-orca/`, `cstack/test/e2e/bin/`, `cstack/test/e2e/chain.ts` and `cstack/test/e2e/no-orca.test.ts` as they are. The end-to-end test without Orca still needs them. (2026-12-15, from the ticket)
- Keep `cstack/test/helpers/publish-env.ts` as it is. `makePublishEnv()` still calls `writeFakePrograms()` after the deletion. (2026-12-15, from the ticket)
- Keep line 8 of `cstack/test/fixtures-public.test.ts` as it is. It still scans `cstack/test/e2e/`, which keeps `chain.ts` and the fake programs. (2026-12-15, from the ticket)
- Leave the old plans under `docs/plans/` and the old specification `docs/projects/run-lessons-into-checks.md` as they are, even though they describe the deleted test. They are history. (2026-12-15, from the ticket)
- Keep `cstack/test/e2e/no-orca.test.ts` as it is. The user chose this on 2026-12-15, so do not ask it again. (2026-12-15, from the brief of the run)
- The three tickets of milestone A0 run in this order: #248, then #249, then #250. #249 removes `cstack audit` after this ticket, and #250 removes `cstack plan status` and `cstack plan section` after #249. The user chose this order on 2026-12-15, so do not ask it again. (2026-12-15, from the brief of the run)
- This ticket adds no behaviour, because it only deletes a test and its fixtures. So `## Implementation units` holds the line `No new behaviour: <the reason>` above the first unit. Without it, `cstack publish` refuses a push that adds or changes no test file. (2026-12-15, from the brief of the run)
- `cstack publish` runs the old version of each deleted test file on the new code. Its check puts the deleted fixtures back together with the old `cstack/test/e2e/resolve-issue.test.ts`, so that test will most likely pass. The pull request describes what the check really printed, never the forecast. When cases fail there, the pull request says that these failures are expected, and why. A failure there never blocks the push. (2026-12-15, the user, through the coordinator)
- The user leads like a CTO, without micromanagement. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. A ticket that reaches its pull request with no question is the normal case. (2026-12-15, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-15, from the brief of the run)
- Tickets #242 and #243, two small fixes of `cstack publish`, may run at the same time in their own worktrees. They change `cstack/src/temporary-patch.ts`, `cstack/src/publish/branch.ts`, `cstack/test/publish.test.ts` and the publish guide. This ticket does not touch these files. (2026-12-15, from the brief of the run)
- Change only the files of this ticket. No file under `cstack/src/` changes. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. (2026-12-15, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-15, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-15, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer commits with plain git, and its commit carries the trailer `Cstack-Unit: <n>`. (2026-12-15, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-15, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-15, from the brief of the run)
- The retrospective lists each refusal or question of the hook and each refusal of `cstack publish`, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` 0.7.0 did. This run is the first one on 0.7.0 in this repository. (2026-12-15, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-15, from the brief of the run)
- Never change `.cstack/settings.json` in this branch. (2026-12-15, from the brief of the run)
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
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. (2026-12-15, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-15, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-15, from the brief of the run)
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts`. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-15, from the brief of the run)
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-15, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts` on the new sentence, because the script does not cover them. (2026-12-15, from the brief of the run)

## Architecture

The change is small. It deletes one test file and the fixtures that only this test reads, and it changes no other file. No new decision since the question round. The change touches no endpoint, no database query and no outside input, so there is no security surface, skip.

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

No new behaviour: this ticket only deletes the end-to-end test of a whole run and the fixtures that only this test reads, so no test can fail on the old code.

### Unit 1: Delete the end-to-end test of a whole run and its fixtures
- Minimum code: delete `cstack/test/e2e/resolve-issue.test.ts`, `cstack/test/fixtures/e2e/plan.md`, `cstack/test/fixtures/e2e/retro.md`, the folder `cstack/test/fixtures/e2e/sections/` and the folder `cstack/test/fixtures/e2e/units/` with `git rm`. Write no new test, because the ticket adds no behaviour. Before the commit, check four things. First, `grep -rn -I -E 'resolve-issue\.test|fixtures/e2e/(sections|units|plan\.md|retro\.md)' cstack --exclude-dir=node_modules --exclude-dir=dist` prints nothing. Second, `git diff --name-only origin/main` names no path under `cstack/src/`. Third, `cstack/test/e2e/no-orca.test.ts` and `cstack/test/fixtures-public.test.ts` pass with no change, each run alone. Fourth, `cd cstack && npm run typecheck && npm test` passes, with a shell timeout above two minutes.
- Refactor: none
- Commit message: test(tests): delete the end-to-end test of a whole run and its fixtures
- Depends on: none

Write the literal paths in each `git rm` call, and run one `git rm` per shell call. Never use `git clean`, `git restore .` or `git checkout .`. If `cstack/node_modules` is missing, run `npm ci` in `cstack/` once before the tests. When a single test file fails on a busy machine, run it alone before you look for a bug.

## Documentation duties

- A new decision record: does not apply. This ticket applies decision 1 of the ticket cut of epic #245 and US-13 of the specification, and it decides nothing new.
- The specification page `docs/projects/agents-run-the-ticket.md`: does not apply. US-13 AC3 already says that this test goes and that the test without Orca stays.
- The README: does not apply. No README names the deleted test or its fixtures.
- The comment on the ticket: applies, written to #248 in the document phase. It says which files went and which stayed.
- The comment on the ticket that #248 feeds: applies, written to #249 in the document phase. It says that the end-to-end test of a whole run is gone, so #249 has no such test to update when it removes `cstack audit`.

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

Impact notes. A search of `cstack/`, `.github/` and the scripts for the deleted names finds nothing. The kept files `chain.ts`, `no-orca.test.ts`, `bin/`, `fixtures/e2e/project/` and `fixtures/e2e-orca/` are still used. The four helpers that the deleted test imported keep other users. The usual companions of the deleted test are guide and phase tests that do not read it, so none needs a change.

Findings of the four reviewers. Correctness, security and conventions found nothing. For both negative criteria, they confirmed that they hold today and that no test enforces them, which is acceptable for a ticket that adds no behaviour. Simplicity found one point: `writeFakePrograms` in `cstack/test/helpers/publish-env.ts` is still exported although only its own file calls it. Declined, because `## Decisions` says to keep that helper as it is. The full test run passed in the build phase, and no file changed in review.

Independent review: it changed nothing. It raised one judgment call. `writeFakePrograms` in `cstack/test/helpers/publish-env.ts` is still exported, but only its own file calls it now. The reviewer left it, because `## Decisions` says to keep that helper as it is. Dropping the `export` can wait for a later ticket.

## Briefing

### What you should know about what was built

The end-to-end test of a whole run is gone, together with the 17 fixtures that only it read. That makes 18 files and 699 deleted lines, and no file under `cstack/src/` changed. It does exactly what the ticket asked. I checked it again just now: nothing under `cstack/` names the deleted files, and the end-to-end test without Orca and the public text scanner both pass.

**What you need to do.** Nothing before the pull request opens. You merge it yourself, as usual, and no merge button needs special care here.

**What to watch.**

- The check of old tests in `cstack publish` will make 18 runs, one for each deleted file, because it counts every fixture as a test file. The old test should pass there, because the check puts its fixtures back. The 17 other runs find no test and do not block the push. The pull request must describe what the check really prints, not this forecast.
- Until milestone A2 is done, no test plays a whole run any more. A wrong command name in a guide is still caught by `manifest.test.ts`. A broken chain between two phases would only show in a real run. The risk stays small, because no version is released before milestone A3.

### Details

The build matches the plan. Commit 823adeb, `test(tests): delete the end-to-end test of a whole run and its fixtures`, deletes `cstack/test/e2e/resolve-issue.test.ts` and 17 files under `cstack/test/fixtures/e2e/` (`plan.md`, `retro.md`, `sections/` and `units/`), with 699 deleted lines in all. `git diff --stat origin/main..HEAD -- cstack` lists only these 18 files. After the build, `cstack/test/e2e/` holds `bin/`, `chain.ts` and `no-orca.test.ts`, and `cstack/test/fixtures/e2e/` holds only `project/`. The search of unit 1 (`grep -rn -I -E 'resolve-issue\.test|fixtures/e2e/(sections|units|plan\.md|retro\.md)' cstack`, without `node_modules` and `dist`) prints nothing, so negative criterion 1 holds. No path under `cstack/src/` changed, so negative criterion 2 holds. I ran `npx vitest run test/e2e/no-orca.test.ts test/fixtures-public.test.ts` in `cstack/` after the build: both files passed, with 358 cases. The review log says that the full `npm test` and `npm run typecheck` passed in the build phase. Every commit of the branch has the no-reply address as author and as committer.

The earlier questions are all settled. The point about the forecast of the check of old tests was settled by the user on 2026-12-15, and the line of `## Decisions` now says that the pull request describes the real output. That output is not known yet, because `cstack publish` has not run. The user accepted the two negative criteria on 2026-12-15. The run had no blocking question, and the build found no new one.

The check of old tests is the one spot to watch at the push, and it is non-blocking. `isTestFile()` counts any path under a `fixtures` folder as a test file (`cstack/src/test-files.ts`, line 1). That includes `units/2/src/math.js` and `units/3/README.md`, which do not look like tests. `listOldTests()` lists every deleted test file (`cstack/src/publish/old-tests.ts`, line 96), and each run restores the whole group at once (`cstack/src/publish/old-tests.ts`, line 184). So the old whole-run test gets its fixtures back and should pass on the new code. The 17 fixture runs make vitest print "No test files found", which gives an empty report that does not block the push, as I checked before the plan. A failing case never blocks the push either (`cstack/src/publish/old-tests.ts`, line 145). If the executor copied the old forecast into the pull request, it would report failures that never happened. By default, the line of `## Decisions` prevents that.

The loss of coverage is the second spot to watch, and it is non-blocking. Decision 1 of the ticket cut in epic #245 removes this test on purpose, and I do not reopen it. What goes is the only test that ran the commands of the guides in the order of the phases. What stays is the scan of `cstack` command mentions in every guide and prompt, which `cstack/test/manifest.test.ts` runs (line 6: "import { extractMentions, mentionScanApplies, mentionProblems } from "./helpers/command-mentions.js";"). So a guide that names a removed command still fails the tests, which also covers the negative criterion of US-13 for tickets #249 and #250. A guide that skips a step between two phases would not fail any test. Decision 9 of the epic says that no version is released before milestone A3, so no user meets such a break before the epic adds its own checks.

One small leftover stays, and it can wait. `writeFakePrograms()` is still exported (`cstack/test/helpers/publish-env.ts`, line 132), but its only caller is now its own file (line 175). The simplicity reviewer and the independent reviewer both left it, because `## Decisions` keeps that helper as it is. Dropping the `export` fits any later ticket that touches this helper. It is not a question for anyone.

I checked security and authorization, the data model, scale, user-facing edge cases, operations and cost, reversibility and hidden coupling, and found nothing: the change touches only test files, and `git revert 823adeb` brings every deleted file back.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: test(tests): delete the end-to-end test of a whole run and its fixtures

````markdown
## What this changes

This pull request deletes the end-to-end test that played a whole run of the `resolve-issue` skill, `cstack/test/e2e/resolve-issue.test.ts`. It also deletes the fixtures that only this test read: `plan.md`, `retro.md`, `sections/` and `units/` under `cstack/test/fixtures/e2e/`. In all, 18 files and 699 lines go.

Epic #245 changes every phase that this test walks through. Keeping it in step would cost each ticket of the epic a rewrite, and the last ticket would throw it away anyway.

## What stays

The test of the tracker commands without Orca stays, with everything it needs: `cstack/test/e2e/no-orca.test.ts`, `cstack/test/e2e/chain.ts`, `cstack/test/e2e/bin/`, `cstack/test/fixtures/e2e/project/` and `cstack/test/fixtures/e2e-orca/`. The scanner of public text still scans `cstack/test/e2e/`. Old plans under `docs/plans/` still describe the deleted test, and they stay as history.

## How it was checked

No file under `cstack/src/` changes. No file under `cstack/` names the deleted test or its fixtures any more. `npm run typecheck` and the full `npm test` pass in `cstack/`.

## Judgment call from the independent review

`writeFakePrograms()` in `cstack/test/helpers/publish-env.ts` is still exported, although only its own file calls it now. The ticket says to keep that helper as it is, so it stays. Dropping the `export` can wait for a later ticket.

The plan is in `docs/plans/2026-12-15-248-remove-the-end-to-end-test-of-a-whole-run.md`. This ticket is part of the milestone A0 of epic #245.

Fixes #248
````

## Documentation

- Comment on ticket #248, waiting for the pull request link. `cstack publish` posts it after the checks are green: https://github.com/gambitl/claude-code-stack/issues/248
- Comment on ticket #249, which #248 feeds, posted: https://github.com/gambitl/claude-code-stack/issues/249
- No decision record, no specification page and no README change, as the documentation duties say.

## Executor notes

- `cstack tracker move '#248' --to "in progress" --tracker github` exited with 1, yet printed that it moved the ticket and the label was set.
- The Monitor tool was refused by the hook, because my wait command named the folder of the run records. I did not retry it.
- I launched the four reviewers and the independent reviewer for a pure deletion, as the guide says. The first independent report never recorded a finished test run, so `cstack next --done independent-review` refused. The reviewer submitted a second report with a passing run.
- The briefing guide did not say how to treat a forecast of the check of old tests. The decisions of the plan covered it.

## Hand-off log

- 2026-12-15: the executor moved the ticket to "in progress", built unit 1 (823adeb), ran the reviews and the independent review, documented the ticket and #249, and drafted the pull request. Nothing is pushed yet.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

No question for you before I plan. This ticket only deletes files, and it touches no architecture choice, no shared structure, no complexity and no security decision.

**I will do this unless you say no.** I will write the note about the check of the old tests in the pull request from what `cstack publish` really prints, not from the forecast. The plan expects the old version of the deleted test to fail. But that check puts the deleted fixtures back together with the test, so the test will most likely pass.

**I checked it myself.** For `cstack publish`, every deleted fixture counts as a test file, because it sits under `test/`. So the check runs once for each deleted file, 18 runs in all. I ran vitest 5.1 on such a fixture in a scratch folder. It finds no test, exits with 1, and still writes an empty report. cstack reads that report as zero cases, so none of these runs blocks the push. They only make the publish a little longer.

#### Details

The question round stays empty, and this matches the decisions already taken. Decision 1 of the ticket cut in epic #245 says that milestone A0 removes this test before anything is built. The brief of the run settles deleting rather than skipping, keeping `cstack/test/e2e/no-orca.test.ts`, and the order #248, #249, #250. I do not reopen any of them.

The forecast about the check of the old tests is probably wrong, and this is non-blocking: the work stays complete and correct whatever the answer. `listOldTests()` lists every file that the branch deleted under a test folder (`cstack/src/publish/old-tests.ts`, line 96). `isTestFile()` treats any path with a `test` or `fixtures` folder as a test file (`cstack/src/test-files.ts`, line 1). So the deleted fixtures join the same group as `resolve-issue.test.ts`. Each run applies the patch of the whole group (`cstack/src/publish/old-tests.ts`, line 184), so the old test runs with its fixtures restored. No file under `cstack/src/` changes, so that old test should pass on the new code. The Decisions line says that the pull request explains the expected failures. If the pull request repeats the forecast word for word, it will state failures that never happened. I recommend that the pull request describe the real output of `cstack publish`: either "the old test passed, because the check restores its fixtures", or the failures and their reason. I did not edit the Decisions line, because the brief of the run owns it.

Each deleted fixture also becomes a run of its own, because only a snapshot file gets an owner (`cstack/src/publish/old-tests.ts`, line 55). The run command of `.cstack/settings.json` then passes a Markdown or a `.fixture` path to vitest. I tested this with vitest 5.1.0 in a scratch folder, on a copy of the command shape of the settings. vitest printed "No test files found, exiting with code 1", and it still wrote a JUnit report with `tests="0"`. `readJUnitReport()` returns an empty list for that report (`cstack/src/junit-report.ts`, line 206). `checkOldTests()` stops the push only on a timeout, on exit code 126 or 127, or on a missing or unreadable report, so an empty list passes. So the check makes 18 runs, one for the old test and one for each of the 17 fixtures. The old test compiles cstack with `tsc` in its `beforeAll`, which stays well under the ten-minute limit of each run (`cstack/src/test-run.ts`, line 10). If a run does exceed it, `cstack publish` stops with "Nothing was pushed", and running it again is the way out. One empty vitest run for each fixture file is a small waste in `cstack` itself. It is worth a line in the retrospective with the tag `[cli]`, and it is not for this ticket.

The kept end-to-end test does not depend on the deleted one. `chain.ts` compiles its own copy of cstack into a temporary folder (`cstack/test/e2e/chain.ts`, line 73). The package has no vitest configuration file, so no include list names the deleted test. A search of `cstack/` and `.github/` finds no other reference to the deleted files.

These facts back the two points above, in the form of `## Facts`, if the plan wants to rely on them.

- The check of the old tests treats any file under a `test` or `fixtures` folder as a test file. Source: `cstack/src/test-files.ts`, line 1: "const TEST_FOLDERS = new Set(["test", "tests", "__tests__", "fixtures", "spec", "specs", "__mocks__", "__snapshots__", "testdata"]);"
- The check lists every test file that the branch deleted since the merge base. Source: `cstack/src/publish/old-tests.ts`, line 96: "const changed = names(root, ["diff-tree", "-r", "-z", "--name-only", "--no-renames", "--diff-filter=MDT", base, "HEAD"]);"
- Each run puts back the old version of every file of its group at once, so the old test gets its fixtures back. Source: `cstack/src/publish/old-tests.ts`, line 184: "const patch = Buffer.concat(group.map((f) => f.patch));"
- A failing case of an old test never blocks the push. Source: `cstack/src/publish/old-tests.ts`, line 145: " * A case that fails twice is information for the pull request. It never blocks the push."

I checked security and authorization, the data model, scale, user-facing edge cases, operations and cost, reversibility and the rest of the hidden coupling, and found nothing: a `git revert` brings every deleted file back.

### Open questions and answers

No question survives the filter. The ticket names each file to delete and each file to keep, and the code mapping confirms it. The search finds no reference to remove outside the deleted files. The brief of the run already settles the three choices that were open: delete the test instead of disabling it, keep `cstack/test/e2e/no-orca.test.ts`, and run #248, #249 and #250 in that order. It also settles the line `No new behaviour` and the expected failures of the check of the old tests.

The CTO advisor found one point to correct, and I checked it in the code. The check of the old tests puts the deleted fixtures back together with the old test, so that test will most likely pass, not fail as the brief expected. I offered to describe the real result of the check in the pull request, not the forecast. The user chose "Oui, le résultat réel (recommandé)", through the coordinator, on 2026-12-15. The line of `## Decisions` on the check of the old tests now says this.

The user accepted the two negative criteria with "Ils sont bons (recommandé)", through the coordinator, on 2026-12-15.

### Architecture options
