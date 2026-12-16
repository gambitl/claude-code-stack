# Plan: #275 — A1-6: Split the tests of cstack publish into several files

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-16
Ticket: https://github.com/gambitl/claude-code-stack/issues/275
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/split-publish-tests
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-16T12:10:34+01:00
Ready for review at: 2026-12-16T12:34:31+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Cut the one big test file of `cstack publish` into several smaller files, so that the tests and the push of every ticket finish sooner.

- **What the title means**: `cstack publish` is the command of `cstack` that checks a branch, pushes it once and opens the pull request. All its tests live in one file, `cstack/test/publish.test.ts`. Splitting the file means moving its test cases, unchanged, into several smaller test files.
- **Why we are doing it**: Vitest is the tool that runs the tests. It runs several test files at the same time, but it runs the cases of one file one after the other. This one file takes about 3 minutes 40 seconds in the CI, the service that runs the tests on GitHub at each push. Every other test file finishes before it, so this file alone sets the length of the whole CI. It also slows down `cstack publish` itself. Before the push, `cstack publish` runs each test file that the branch changed on the old code. It also runs the old version of each changed test file on the new code. When a ticket changes this file, each of these two checks runs the whole file again. On 2026-12-15, this cost #243 and #242 between 4 and 5.5 minutes for each check.
- **For the user**: The CI of every pull request gets shorter. A ticket that changes the tests of `cstack publish` waits about 8 minutes less at the push. Several tickets of this epic change these tests, starting with #259.

**Goal.** The cases of `cstack/test/publish.test.ts` live in several smaller test files, and no case changes. The maintainer decided this on 2026-12-15, after a measure of the time of the CI and of `cstack publish`.

### Where things are today (read first)

* **The file**: `cstack/test/publish.test.ts` has 2,464 lines on `main` at commit d61baad8. It has 19 top-level `describe` blocks and 160 cases. #242, #250 and #252 change it before this ticket starts, so read it again after they merge.
* **What the whole file shares**: Lines 1-33 hold the imports and `vi.setConfig({ testTimeout: 30_000 })` (line 18). They also hold the helper `run()` (lines 20-24), the constants `END_MARK` and `NO_E2E_LINE` (lines 26-27), and the helper `refused()` (lines 29-32). #252 changes `run()`, because today it passes `--plan` to the command.
* **What one block uses alone**: Lines 144-149 hold `MISSING`, `unitText()`, `withUnits()` and `CANNOT_TELL`. Only the block "cstack publish refuses while a unit is not done" (line 151) uses them.
* **The helpers**: `cstack/test/helpers/publish-env.ts` → `makePublishEnv()` (line 140) builds a git repository with fake `gh`, `glab` and `git` programs for each case. The same file exports `PLAN_PATH` (line 10) and `BRANCH` (line 11). `cstack/test/helpers/plan-repo.ts` gives `collect()`, `commitFiles()`, `commitPlan()` and `git()`.
* **How vitest runs the files**: `cstack/package.json` runs `vitest run` (line 18). The folder has no vitest configuration file. So vitest runs the test files in parallel, and the cases of one file in sequence.
* **The time of each block in the CI**: The CI run of commit 1d2488cd on 2026-12-15 took 219 seconds for the whole suite. This file alone took 219 seconds. All the test files together take 330 seconds. Each block took this time, with this number of cases:
  - "refusals before any push": 4.4 seconds, 9 cases.
  - "refuses while a unit is not done": 2.7 seconds, 6 cases.
  - "input errors": 3.2 seconds, 8 cases.
  - "finds the forge": 4.6 seconds, 6 cases.
  - "pushes once and opens the pull request on GitHub": 17.8 seconds, 9 cases.
  - "brings the branch up to date and runs the tests": 18.7 seconds, 9 cases.
  - "waits for the checks of the pushed commit on GitHub": 17.7 seconds, 11 cases.
  - "on GitLab": 17.9 seconds, 11 cases.
  - "refuses the home folder path": 16.8 seconds, 19 cases.
  - "runs the old tests before the push": 48.9 seconds, 21 cases.
  - "checks the commit subjects": 10.1 seconds, 10 cases.
  - "posts the waiting comments": 7.6 seconds, 4 cases.
  - "runs the integration and end-to-end tests": 8.4 seconds, 5 cases.
  - "runs the new tests on the old code before the push": 13.7 seconds, 11 cases.
  - "updates the section of the checks at every push": 7.7 seconds, 5 cases.
  - "--checks-only": 5.0 seconds, 4 cases.
  - "exits with 5 when git fails after the integration and end-to-end tests": 1.5 seconds, 2 cases.
  - "exits with 5 when git cannot read HEAD": 4.3 seconds, 4 cases.
  - "exits with 5 when git cannot read HEAD in the push or the update of the branch": 7.8 seconds, 6 cases.
* **The checks at the push**: `checkNewTests()` in `cstack/src/publish/new-tests.ts` (line 156) and `checkOldTests()` in `cstack/src/publish/old-tests.ts` (line 148) run each changed test file once. They use the command `testCommands.file` of `.cstack/settings.json`. So when a ticket changes only some of the cases, a smaller file makes both checks shorter.
* **The push of this ticket**: The check of the old tests will run the old `publish.test.ts` on the new code. It takes about 3 minutes 30 seconds. It should pass, because no source code changes.
* **Mentions of the file**: No code, guide, prompt or other test names `publish.test.ts`. The bodies of #259, #262 and #263 name it, some with line numbers.

### Scope

1. After #242, #250 and #252 merge, read `cstack/test/publish.test.ts` again, with its `describe` blocks and their cases.
2. Move the blocks into about six files named `cstack/test/publish-<topic>.test.ts`, grouped by topic. Aim for no file over about 60 seconds in the CI. Here is one grouping that fits the times above. You may choose another one if the cases changed in the meantime.
   - `publish-refusals.test.ts`: the refusals before any push, the refusals while a unit is not done, the input errors, finding the forge, the home folder path and the commit subjects. That is about 42 seconds.
   - `publish-github.test.ts`: the push and the pull request on GitHub, the wait for the checks on GitHub, the waiting comments and the section of the checks. That is about 51 seconds.
   - `publish-gitlab.test.ts`: the block on GitLab. That is about 18 seconds.
   - `publish-update.test.ts`: the update of the branch and its tests, the integration and end-to-end tests, and the three blocks about exit code 5. That is about 41 seconds.
   - `publish-old-tests.test.ts`: the old tests before the push. That is about 49 seconds.
   - `publish-new-tests.test.ts`: the new tests on the old code, and `--checks-only`. That is about 19 seconds.
3. Move what several files share into `cstack/test/helpers/publish-env.ts`. This means `run()`, `refused()`, `END_MARK` and `NO_E2E_LINE`. When only one file uses a helper or a constant, keep it in that file. Each new file sets the same `testTimeout` of 30 seconds.
4. Delete `cstack/test/publish.test.ts` once it is empty.
5. Change no case. Keep every name, every step and every expectation, and keep each `describe` block with its name. The plan of the run carries the line `No new behaviour:`, because the ticket only moves tests.
6. Update the bodies of #259, #262 and #263, so that they name the new files in place of `publish.test.ts` and its line numbers.

### Acceptance (TDD)

* The list of cases is the same before and after the move. Compare the output of `npx vitest list` on `main` and on the branch, without the file part of each line. Both lists hold the same names, in the same `describe` blocks, with the same count.
* The diff only moves lines, apart from the imports and the shared helpers. Check it with `git diff --color-moved` or with a short script, and say which one in the pull request.
* No new test file takes more than about 60 seconds in the CI. The pull request gives the time of `npm test` in the CI before and after the move.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: no case is removed, skipped or marked `todo`, and no `expect` changes.

**Size: S** · Blocked by: #242, #250, #252 · Feeds: #259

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

- [ADR-SIC-B, "Where the run state lives and how its formats are versioned"](../decisions/ADR-SIC-B-run-state.md). ADR-ART-B amends it.
- [ADR-PTP-B, "Plan format version 4"](../decisions/ADR-PTP-B-plan-format-version-4.md). ADR-ART-A replaces it in #253.
- [ADR-ART-B, "What the run state holds"](../decisions/ADR-ART-B-what-the-run-state-holds.md), written in #252.
- [ADR-ART-C, "When a run stops for the maintainer"](../decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md), written in #251.
- [ADR-ART-D, "The shape of a run"](../decisions/ADR-ART-D-the-shape-of-a-run.md), written in #251.
- ADR-ART-A, "The page replaces the plan file", is still to write in #253.
- ADR-ART-E, "Results of step 3", is still to write in #266.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. Negative: no case is removed, skipped or marked `todo`, and no `expect` changes.

## Dependencies

clear

## Code mapping

**The file today.** `cstack/test/publish.test.ts` has 2,532 lines on `main` at commit a7df15d9. It has 20 top-level `describe` blocks. The twentieth block, "cstack publish stops a git apply that does not end", came from #242 after the ticket was written. `npx vitest list test/publish.test.ts` prints 160 lines. A real run has 165 cases. The difference comes from two places. The block "input errors" has an `it.each` with five rows, and `vitest list` prints its template `gives 2 for %s %s` once. The block "brings the branch up to date and runs the tests" builds one case in a loop over `rebase` and `merge`, and `vitest list` prints its template `${integration}` once. No two lines of the list are equal, and every line has the form `file > block > case`.

**What the top of the file holds.** Lines 1 to 15 are the imports. Line 18 sets `vi.setConfig({ testTimeout: 30_000 })`. Lines 20 to 24 hold `run()`, which already passes `--run` and `RUN_NAME` since #252. Line 26 holds `END_MARK`, line 27 holds `NO_E2E_LINE`, and lines 29 to 32 hold `refused()`. Lines 144 to 149 hold `MISSING`, `unitText()`, `withUnits()` and `CANNOT_TELL`, between the first and the second block. No other line sits outside a block.

**Which block uses which shared name.** A short script listed the names that each block uses. Every block uses `run()`. `NO_E2E_LINE` is used by four blocks: "pushes once and opens the pull request on GitHub", "on GitLab", "runs the integration and end-to-end tests" and "updates the section of the checks at every push". `END_MARK` is used only by "runs the integration and end-to-end tests". `refused()` is used only by "refusals before any push", "refuses while a unit is not done" and "checks the commit subjects". The four names of lines 144 to 149 are used only by "refuses while a unit is not done".

**The shared helper.** `cstack/test/helpers/publish-env.ts` has 218 lines. It exports `REMOTE_URL`, `PLAN_PATH`, `RUN_NAME` (the run `7`), `BRANCH`, the types `Answer`, `Call` and `PublishEnv`, `writeFakePrograms()` and `makePublishEnv()`. It imports nothing from vitest today. `cstack/test/publish-gone-commits.test.ts` imports it too. That file has its own local `run()`, which always adds `--grace 0`. This ticket does not change it, and its named imports do not collide with new exports. `cstack/test/helpers/plan-repo.ts` gives `collect()`, `commitFiles()`, `commitPlan()` and `git()`.

**How vitest runs.** `cstack/package.json` runs `vitest run`, and the folder has no vitest configuration file. So vitest runs the files in parallel and the cases of one file in sequence. `cstack/tsconfig.json` includes `test` with `strict`, but without `noUnusedLocals`. So an unused import does not fail the type check, and each new file needs its imports checked by reading.

**The time of each block in the CI.** The last pull request run of #252 is run 49776862647, on commit 291b1fb3. Its `cstack/` folder is the same as at a7df15d9. Its step "npm test" took 3 minutes 27 seconds, and `publish.test.ts` took 204.1 seconds for 165 cases. The next longest file was `next.test.ts`, with 23.0 seconds. The cases of each block added up to these times: refusals before any push 5.9 s, while a unit is not done 3.4 s, input errors 3.7 s, finds the forge 3.7 s, pull request on GitHub 11.8 s, update of the branch 14.5 s, checks on GitHub 15.7 s, on GitLab 23.0 s, home folder path 14.9 s, old tests 44.0 s, commit subjects 9.9 s, waiting comments 5.3 s, integration and end-to-end tests 7.1 s, new tests on the old code 14.1 s, section of the checks 7.9 s, `--checks-only` 4.4 s, the three blocks about exit code 5 together 11.8 s, and the git apply block 3.3 s. With the grouping of the ticket, and the git apply block with the new tests, the six files take about 41.5 s, 40.7 s, 23.0 s, 33.4 s, 44.0 s and 21.8 s.

**The CI time before the move.** The CI run of the merge of #252 on `main` is run 49778698592, on commit a7df15d9. Its first attempt waited 15 minutes and was cancelled with "The job was not acquired by Runner", which is not a code failure. I started a second attempt with `gh run rerun 49778698592` on 2026-12-16. Read the step "npm test" of the attempt that runs. If one more rerun gets no machine either, tell the coordinator with `orca orchestration ask`. The last pull request run of #252, run 49776862647, has the same `cstack/` folder, and its step "npm test" took 3 minutes 27 seconds.

**Mentions of the file.** No code, guide, prompt, test or ADR names `publish.test.ts`. Only the old plans in `docs/plans/` and the retrospectives in `docs/retros/` name it, and they are history, so they stay. Four test files already start with `publish-`: `publish-end-to-end`, `publish-gone-commits`, `publish-record` and `publish-remote`. The six names of the ticket do not clash with them.

**Governing decisions.** The three files have no `WHY:` or `DECISION:` comment. ADR-PTP-A says that the line `No new behaviour: <reason>` stands alone in `## Implementation units`, above the first unit. With that line, the check of the new tests does not run. If the line was not in the first approved commit of the plan, the summary says that it came after the approval. ADR-PVL-C says that `cstack publish` runs every test file of the target branch that the branch changed or deleted, in its version from the merge base. So the old `publish.test.ts` runs on the new code at the push. It also runs again the unit version of a file when a later commit that is not a merge changed that file.

**Risks.** `publish.test.ts` is the file that changes most often in this area: it appears in 28 of the last 30 commits that touched it, together with `cstack/src/commands/publish.ts` in 18 of them. #259 rewrites these tests next, and #253 runs at the same time without touching them. Some cases stub environment variables (`GIT_CONFIG_*`, `CI`, `PATH`) with `vi.stubEnv`, and each case undoes its stubs. No case uses a fixed temporary path. So the blocks share no state across files. With six files in parallel, the CI machine is busier. The git apply block expects its run to end within 15 seconds, which leaves a wide margin over the 3.3 seconds it takes.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- Every case of the file runs with a time limit of 30 seconds. Source: `cstack/test/publish.test.ts`, line 18: "vi.setConfig({ testTimeout: 30_000 });"
- The helper `run()` already passes `--run` with the run name of the shared helper. Source: `cstack/test/publish.test.ts`, line 22: "const code = await publish(["--run", RUN_NAME, ...args], io, env.deps);"
- `END_MARK` is a constant at the top of the file. Source: `cstack/test/publish.test.ts`, line 26: "const END_MARK = "<!-- cstack: end of the checks at the push -->";"
- `NO_E2E_LINE` is a constant at the top of the file. Source: `cstack/test/publish.test.ts`, line 27: "const NO_E2E_LINE = "This repository has no integration or end-to-end test, because `.cstack/settings.json` has no `testCommands.endToEnd`.";"
- `refused()` is a helper at the top of the file. Source: `cstack/test/publish.test.ts`, line 29: "const refused = (env: PublishEnv) => {"
- `MISSING` and the three names after it sit between the first and the second block. Source: `cstack/test/publish.test.ts`, line 144: "const MISSING = (n: number) => `- Unit ${n} has no commit with its trailer and no Blocked line.`;"
- The block that uses those four names comes right after them. Source: `cstack/test/publish.test.ts`, line 151: "describe("cstack publish refuses while a unit is not done", () => {"
- The block "input errors" builds five cases from one `it.each`, which `vitest list` prints once. Source: `cstack/test/publish.test.ts`, line 240: "it.each([["--timeout", "0"], ["--poll", "abc"], ["--poll", "0"], ["--grace", "-1"], ["--timeout", "1.5"]])("
- The block "brings the branch up to date and runs the tests" builds one case for each of two settings in a loop. Source: `cstack/test/publish.test.ts`, line 523: "for (const integration of ["rebase", "merge"]) {"
- The twentieth block came from #242 and is not in the grouping of the ticket. Source: `cstack/test/publish.test.ts`, line 2472: "describe("cstack publish stops a git apply that does not end", () => {"
- The shared helper names the run `7`. Source: `cstack/test/helpers/publish-env.ts`, line 13: "export const RUN_NAME = "7";"
- The shared helper imports from `plan-repo.ts`, but not `collect()` yet. Source: `cstack/test/helpers/publish-env.ts`, line 7: "import { commitFiles, commitPlan, git, makeRepo } from "./plan-repo.js";"
- Each case of the shared helper gets its own new temporary folder. Source: `cstack/test/helpers/publish-env.ts`, line 144: "const base = mkdtempSync(join(tmpdir(), "cstack-publish-"));"
- Each case gives the programs it starts its own home folder. Source: `cstack/test/helpers/publish-env.ts`, line 186: "HOME: home,"
- `publish-gone-commits.test.ts` has its own `run()`, which always adds `--grace 0`. Source: `cstack/test/publish-gone-commits.test.ts`, line 16: "const code = await publish(["--run", RUN_NAME, "--grace", "0"], io, env.deps);"
- The commit lock lives in the git folder of the repository it is given. Source: `cstack/src/commit-lock.ts`, line 144: "return join(gitDir, "cstack", LOCK_FILE);"
- The tests run with plain `vitest run`, with no configuration file. Source: `cstack/package.json`, line 18: ""test": "vitest run","
- The type check covers the test folder. Source: `cstack/tsconfig.json`, line 11: ""include": ["src", "test"]"
- The line `No new behaviour:` stands alone above the first unit, and it turns off the check of the new tests. Source: `docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`, line 30: "The plan can say so with the line `No new behaviour: <the reason>`, alone on its line, in the section `## Implementation units`, above the first unit. With that line, the push goes on, and the check of the new tests does not run. The summary and the pull request always give the reason."
- `cstack publish` runs a deleted test file in its version from the merge base. Source: `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`, line 18: "We use option 3. The first group holds every test file that exists on the target branch and that the branch changed or deleted, in its version from the merge base. The second group holds every test file that a unit commit changed, in its version from the newest unit commit that touched it. A unit file is in the group only when a commit that is not a merge changed it afterwards. A difference that only a merge of the target branch brought never runs the unit version. A file can be in both groups, and then it runs twice, once for each version."

## Decisions

- The maintainer decided on 2026-12-15 to split `cstack/test/publish.test.ts` into several smaller test files, after a measure of the time of the CI and of `cstack publish`. Do not ask about this point again. (2026-12-16, from the brief of the run)
- The ticket moves cases and changes none. Keep every name, every step and every expectation, and keep each `describe` block with its name. (2026-12-16, from the brief of the run and point 5 of the scope of the ticket)
- The grouping into six files in the ticket is a suggestion. You may choose another one if the cases changed, as long as no new file takes more than about 60 seconds in the CI. Do not ask about this point again. (2026-12-16, from the brief of the run)
- Use the six files of the ticket. `publish-refusals.test.ts` holds the blocks "refusals before any push", "refuses while a unit is not done", "input errors", "finds the forge", "refuses the home folder path" and "checks the commit subjects". `publish-github.test.ts` holds "pushes once and opens the pull request on GitHub", "waits for the checks of the pushed commit on GitHub", "posts the waiting comments" and "updates the section of the checks at every push". `publish-gitlab.test.ts` holds "on GitLab". `publish-update.test.ts` holds "brings the branch up to date and runs the tests", "runs the integration and end-to-end tests" and the three blocks whose names start with "exits with 5". `publish-old-tests.test.ts` holds "runs the old tests before the push". `publish-new-tests.test.ts` holds "runs the new tests on the old code before the push" and "--checks-only". Each block name above is the part after "cstack publish ". (2026-12-16, assumption not asked, from point 2 of the scope)
- Put the block "cstack publish stops a git apply that does not end", which #242 added after the ticket was written, in `publish-new-tests.test.ts`. Its cases check the check of the new tests on the old code, and the file then takes about 22 seconds in the CI. (2026-12-16, assumption not asked)
- Move `run()` and `NO_E2E_LINE` into `cstack/test/helpers/publish-env.ts`, because several new files use them. Keep their names, parameters and bodies, so that no case changes. Keep `refused()` in `publish-refusals.test.ts` and `END_MARK` in `publish-update.test.ts`, because only one file uses each, as point 3 of the scope says. Keep `MISSING`, `unitText()`, `withUnits()` and `CANNOT_TELL` in `publish-refusals.test.ts`, above the block "refuses while a unit is not done". (2026-12-16, assumption not asked, from point 3 of the scope and the code mapping)
- Inside each new file, keep the blocks in the order they have in the old file. Each new file starts with only the imports it uses. Then it carries the comment and the line `vi.setConfig({ testTimeout: 30_000 });` of the old file, then its own helpers, then its blocks. (2026-12-16, assumption not asked)
- Keep every current export of `cstack/test/helpers/publish-env.ts` as it is, with the same name and the same behaviour, and only add `run()` and `NO_E2E_LINE`. At the push, `cstack publish` runs the old `publish.test.ts` on the new code, and that old file still imports `PLAN_PATH`, `RUN_NAME` and `makePublishEnv`. (2026-12-16, the user, through the coordinator)
- Do not change `cstack/test/publish-gone-commits.test.ts`. Its own `run()` always adds `--grace 0`, so it is not the same helper. (2026-12-16, assumption not asked)
- Check the list of cases in two ways, and give both results in the pull request. First, compare the sorted output of `npx vitest list` on the merge base and on the branch, without the file part of each line. Both sides hold 160 lines, because `vitest list` prints the template of the `it.each` and of the loop once. Second, compare the names of the 165 cases of a real run on both sides. (2026-12-16, assumption not asked, from the acceptance of the ticket and the code mapping)
- Check that the diff only moves lines with a short script outside the worktree. The script checks that each `describe` block of the new files is equal, byte for byte, to the same block of the old file. It also checks that the rest of each new file holds only imports, the comment and line of `vi.setConfig`, and the helpers of the old file. The pull request says that this script did the check. (2026-12-16, assumption not asked, from the acceptance of the ticket)
- The pull request body is drafted before the push, so it cannot hold the CI time after the move. It gives the time before, and says that the time after follows. When the CI run of the pull request ends, read its step "npm test" and the time of each new file, and add them to the pull request in a comment. (2026-12-16, assumption not asked, from the acceptance of the ticket)
- This ticket adds no new behaviour, because it only moves tests. So `## Implementation units` carries the line `No new behaviour:`, as point 5 of the scope says, and `cstack publish` skips the check of the new tests on the old code. (2026-12-16, from the brief of the run)
- The comment on the ticket from #252 says that `cstack/test/helpers/publish-env.ts` now creates run `7` for each publish test, because `cstack publish` needs a run state. Each new test file keeps `--run` and uses that shared helper. (2026-12-16, from the brief of the run and the comment on the ticket)
- #242, #250 and #252 have merged, so the file is ready to split. The line numbers in the ticket have moved, so find each block by its name, never by its line number. (2026-12-16, from the brief of the run)
- #253 runs at the same time as this ticket and adds the command `cstack page save`. It does not change `cstack/test/publish.test.ts` or `cstack/test/helpers/publish-env.ts`. #254 starts after #253 merges. #259 waits for this ticket, because it rewrites these tests. (2026-12-16, from the brief of the run)
- The pull request gives the time of `npm test` in the CI before and after the move. The time before comes from the CI run of the merge of #252 on `main`, commit a7df15d9. Find that run with `gh run list --branch main`, and read the step "npm test" of its job. (2026-12-16, from the brief of the run)
- Point 6 of the scope updates the bodies of #259, #262 and #263. Change only the mentions of `publish.test.ts` and its line numbers there, and nothing else in those bodies. (2026-12-16, from the brief of the run)
- `cstack publish` runs the old `publish.test.ts` on the new code, which takes about three and a half minutes. The pull request says what `cstack publish` really printed, never a forecast. If some cases fail, it explains each kind of failure in one sentence. (2026-12-16, from the brief of the run)
- When `cstack publish` exits with an error, follow the publish guide, and send the problem to the coordinator before you do anything else. Never fix `cstack` in this branch to get past it, and never publish with the build of this branch. (2026-12-16, from the brief of the run)
- The user leads like a CTO, without micromanagement. A ticket that reaches its pull request with no question is the normal case. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. This ticket only moves tests, so it should have no real question. (2026-12-16, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-16, from the brief of the run)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. Never change `.cstack/settings.json` in this branch. (2026-12-16, from the brief of the run)
- Commit code and documentation separately. A commit that changes tests uses the layer label `tests` as scope, such as `test(tests): ...`, and a fix after a review keeps that scope. (2026-12-16, from the conventions file `CLAUDE.md`)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-16, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-16, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer writes its code and tests in the order it likes, runs the tests of its unit, and commits with plain git, with the trailer `Cstack-Unit: <n>`. (2026-12-16, from the brief of the run)
- Since #252 merged, `main` uses `--run <name>` in place of `--plan <file>`, and its run state is `cstack-run/2`. The installed `cstack` 0.7.0 still takes `--plan`, still writes `cstack-run/1`, and still has `cstack audit`, `cstack plan status` and `cstack plan section`. Follow the installed guides as they are, with `--plan`, including the steps that run these commands. This branch does not change the tool that runs it. Never install a build of `main` while this run is open. (2026-12-16, from the brief of the run)
- A hook of the plugin guards the run. It refuses `git stash`, `git commit --amend`, `git clean`, `git restore .`, `git checkout .` and `git reset --hard` for everyone. It refuses `git push` except for the executor, and it refuses any direct change to the run records. When the hook itself fails, it asks the user. `cstack marker fix` repairs a marker that a stopped command left behind. (2026-12-16, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-16, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-16, from the brief of the run)
- The retrospective lists each refusal or question of the hook, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` 0.7.0 did. The retrospective is written before the push, so each refusal of `cstack publish` goes in the `worker_done` message instead. (2026-12-16, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-16, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-16, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-16, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-16, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable. (2026-12-16, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-16, from the brief of the run)
- Run one action per shell call when an action changes files or commits. (2026-12-16, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-16, from the brief of the run)
- When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-16, from the brief of the run)
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts`. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-16, from the brief of the run)
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-16, from the brief of the run)
- Before a helper reports, it waits until each background task that it started has finished, such as a test run. The same holds for the executor before its report. Say this in the prompt of each helper that runs tests. (2026-12-16, from the brief of the run)
- Never name the folder of the run records, `<git dir>/cstack`, in a shell command, not even to read it or to wait on it. The hook refuses such a command. Use the `cstack` commands that the guides give. (2026-12-16, from the brief of the run)
- If `cstack tracker move` exits with 1 although it printed "Moved", check the label on GitHub and go on. Keep the full standard error output of the command, and copy it into the retrospective with the tag `[cli]`. (2026-12-16, from the brief of the run)
- Never use `git stash` to see a test fail on the old code. The hook refuses it, because the stash is shared by every worktree. (2026-12-16, from the brief of the run)
- Two tickets run on this machine at the same time, #275 and #253, so the machine is busier than usual. If a case passes its five-second timeout of vitest during a full run, run its file alone before you look for a bug. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- Write test code that quotes a path inside the `.git` folder of a temporary test repository with the Edit or Write tool, never with a shell heredoc. The hook took such a heredoc for the run records in the run of #242. (2026-12-16, from the brief of the run)
- If GitHub refuses the pull request of `cstack publish` because its body is over 65,536 characters, stop and tell the coordinator. This is a known bug of `cstack`. Never shorten the section of the checks by hand. (2026-12-16, from the brief of the run)
- If `cstack publish` lists test cases whose titles a loop builds as new cases that prove nothing, it is a known bug of `cstack`. Mention it in the pull request and go on. (2026-12-16, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says, and never answer a question yourself. The stops are the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop. (2026-12-16, from the brief of the run)
- Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-16, from the brief of the run)
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-16, from the brief of the run)
- When the run needs to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of the preamble of Orca. (2026-12-16, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-16, from the brief of the run)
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
- Report with `worker_done` once the run ends, whatever the ending. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do, such as reviewing or merging. Stay available after `worker_done`, because the coordinator may ask to update the branch after another pull request merges. (2026-12-16, from the brief of the run)

## Architecture

The approach is locked by the ticket and the answers of the question round, and the change is small. One commit moves the 20 blocks of `cstack/test/publish.test.ts` into six new test files, moves `run()` and `NO_E2E_LINE` into the shared helper, and deletes the old file. One commit keeps the suite green at every step. It also means that only one unit commit touches the old file, so `cstack publish` runs it only once at the push, in its version from the merge base. No new decision since the question round. The change touches no endpoint, no database query and no outside input, so there is no security surface, skip.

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

No new behaviour: this ticket only moves the test cases of `cstack/test/publish.test.ts` into six smaller test files, unchanged, and changes no source code, so no test can fail on the old code.

### Unit 1: Split the tests of cstack publish into six files
- Minimum code: create `cstack/test/publish-refusals.test.ts`, `cstack/test/publish-github.test.ts`, `cstack/test/publish-gitlab.test.ts`, `cstack/test/publish-update.test.ts`, `cstack/test/publish-old-tests.test.ts` and `cstack/test/publish-new-tests.test.ts`, with the blocks that `## Decisions` gives to each file, copied byte for byte from `cstack/test/publish.test.ts`. Add `run()` and `NO_E2E_LINE` as exports of `cstack/test/helpers/publish-env.ts`, with the same parameters, body and text as in the old file, and keep every other export of that helper unchanged. Delete `cstack/test/publish.test.ts` with `git rm`. Write no new case and change no case. The tests of this unit are the 165 moved cases, which must all pass in their new files.
- Refactor: none
- Commit message: test(tests): split the tests of cstack publish into six files
- Depends on: none

Do the copy with a short script that you write with the Write tool into a temporary folder outside the worktree, made with `mktemp -d`. The script cuts each top-level block of the old file, from its line `describe("...", () => {` to the first line after it that is exactly `});`. It writes the blocks into the new files, in the order of the old file. Never retype a case by hand.

Each new file starts with only the imports that its blocks and helpers use. The new `run()` in `publish-env.ts` needs `publish` from `../../src/commands/publish.js` and `collect()` from `./plan-repo.js`. After the imports, each new file carries the comment line and the line `vi.setConfig({ testTimeout: 30_000 });` of the old file, word for word. Then come its own helpers, then its blocks. `publish-refusals.test.ts` keeps `refused()` near its top, and keeps `MISSING`, `unitText()`, `withUnits()` and `CANNOT_TELL` just above the block "cstack publish refuses while a unit is not done". `publish-update.test.ts` keeps `END_MARK` near its top.

Before you change anything, save two lists of the old file into the temporary folder. First, save the output of `npx vitest list test/publish.test.ts`, run from `cstack/`. Second, run `npx vitest run test/publish.test.ts --reporter=junit --outputFile=<the temporary folder>/before.xml` from `cstack/`. It takes a few minutes.

Before the commit, run these checks from `cstack/`, and keep their results for the executor notes and the pull request:
1. `npm run typecheck` passes.
2. Each new file passes when run alone with `npx vitest run test/<the file>`. Write down the time that vitest prints for each file.
3. `npx vitest list` on the six new files prints the same 160 lines as the saved list, once you remove the file part of each line and sort both sides.
4. A run of the six new files with the JUnit reporter gives the same 165 case names as `before.xml`, sorted, and every case passes.
5. The copy script, or a second script in the same temporary folder, checks that each `describe` block of the new files is equal, byte for byte, to the same block of the old file from `git show HEAD:cstack/test/publish.test.ts`. It also checks that each of the 20 blocks appears exactly once.
6. A search for `.skip`, `.todo`, `.only` and `skipIf` in the six new files finds nothing.
7. The full `npm test` passes. It takes more than two minutes, so give the shell a longer timeout. When one file fails on a busy machine, run it alone before you look for a bug.

Commit with plain git, with the trailer `Cstack-Unit: 1` in the last paragraph of the message. Run one action per shell call. Never use `git stash`, `git commit -a`, `git clean`, `git restore .`, `git checkout .` or `git reset --hard`. Wait until every test run you started has finished before you report.

## Documentation duties

- A new decision record: does not apply. The maintainer decided the split on 2026-12-15, and this ticket decides nothing new about how the tests or `cstack` work.
- The specification page `docs/projects/agents-run-the-ticket.md`: does not apply. It does not name `publish.test.ts` or this ticket.
- The README and the conventions file `CLAUDE.md`: does not apply. Neither names `publish.test.ts`.
- The bodies of the tickets that name the old file: applies, written to GitHub issues #259, #262 and #263. Replace only the mentions of `publish.test.ts` and its line numbers with the new file names and blocks, and change nothing else in those bodies.
- The comment on the ticket and on the ticket that it feeds: applies, written to GitHub issues #275 and #259. It says which block went to which file, and that `run()` and `NO_E2E_LINE` now come from `cstack/test/helpers/publish-env.ts`.
- Release notes: does not apply, because no version is released before A3.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: Six files at the same time

Can the blocks of `cstack/test/publish.test.ts` run in six test files at the same time without sharing a folder, an environment variable or a lock?
- For: the run can check it by reading the code, and the user can challenge the evidence
- Answer: Yes, they share nothing. Vitest runs each file in its own child process, each case makes its own temporary folder and home, and the commit lock lives in the case's own repository. Tested by reading the code, 2026-12-16. The user confirmed this answer, through the coordinator, 2026-12-16

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

**Impact notes.** The branch deletes `cstack/test/publish.test.ts` and adds `run()` and `NO_E2E_LINE` to `cstack/test/helpers/publish-env.ts`. No code, guide, prompt or test outside `docs/plans/` and `docs/retros/` names the old file. `cstack/test/publish-gone-commits.test.ts` imports four names of the helper and keeps its own local `run()`, so it does not clash. The helper changes most often together with `cstack/test/publish.test.ts` and `cstack/src/commands/publish.ts`, and neither source file changed here. No `WHY:` or `DECISION:` comment conflicts with the change.

**Reviewers.** The four reviewers (correctness, security, conventions, simplicity) found nothing at confidence 80 or above, so no fix commit was needed.
- Correctness: a script compared the 20 `describe` blocks byte for byte with the old file, and all match. `npx vitest list` gives 160 lines on both sides.
- Security: no secret, private name or home path. The credential-looking strings are test inputs that the cases assert are hidden.
- Conventions: two commits, docs and tests separate, scope `tests`, no-reply address.
- Simplicity: no unused import, helper or export.
- Negative criterion 1: no test in the repository enforces it for good, because the old file is gone. Both the correctness and security reviewers re-checked it with their own scripts and it holds. The proof goes in the pull request, as the plan says.
- Low-confidence note (about 40, not acted on): `publish-gone-commits.test.ts` could use the shared `run()`, but the ticket says not to change that file.

**Tests.** The implementer ran the typecheck and the full `npm test` (113 files, 1956 tests) on the commit that was reviewed, and the review changed no file.

Independent review: none. The reviewer changed nothing and raised no judgment call that needs a change. It compared each block with the old file with its own script, and it found the same 160 lines in `npx vitest list`. It left two points for after the push: the CI time of each file, and the bodies of #259, #262 and #263.

## Briefing

### What you should know about what was built

The 20 blocks of the old test file of `cstack publish` now live in six files, and the old file is gone. Each block is an exact copy, byte for byte. I checked it again with my own script, and each of the 20 blocks appears exactly once. The full suite passes, so the work does what the ticket asked, except for one point that only the CI can prove.

**What you need to do.** Wait for the comment with the CI times before you merge. The ticket asks that no new file take more than about 60 seconds in the CI, and the pull request description cannot hold that figure yet.

**What to watch.**

- The file of the GitHub tests (`publish-github.test.ts`) took 60 seconds alone on this busy machine, against about 41 seconds expected in the CI. If the CI shows it above 60 seconds, move the block on the waiting comments or the block on the section of the checks into the GitLab file, which takes about 23 seconds.
- The whole `npm test` should go from about 207 seconds to about 170 or 180, not to 60. A smaller gain than the ticket suggests is expected, and it is not a failure.

#### Details

The build matches the plan. Commit 5f833edd creates six files with 6, 4, 1, 5, 1 and 3 top-level blocks: refusals, GitHub, GitLab, update, old tests and new tests, in that order. That makes 20 blocks, as in the old file. The change to `cstack/test/helpers/publish-env.ts` only adds lines. It imports `publish` and `collect` (lines 5 and 8), and it adds `run()` and `NO_E2E_LINE` at the end of the file (lines 221 to 227). No existing export changed. I extracted the 20 top-level blocks of `cstack/test/publish.test.ts` from `origin/main`, and each one appears exactly once, unchanged, in the new files. The review log records the full `npm test` passing, with 113 files and 1956 tests, and 160 lines of `npx vitest list` on both sides. The comparison of the 165 case names of a real run, which `## Decisions` asks for, is not in the review log. It follows from the byte comparison, because the same blocks build the same cases. The pull request should still give it, or say that the byte comparison stands in for it.

The wait before the merge comes from the acceptance of the ticket: "No new test file takes more than about 60 seconds in the CI." `## Decisions` says that the pull request body gives the time before, and that a comment adds the times after the CI run. If you merge on green checks before that comment, the criterion stays unproven. The harm would be small, because the fix is a follow-up move of one block.

The point on the GitHub file comes from `## Executor notes`. That file took 60.16 seconds alone, while #253 ran on the same machine. The code mapping estimated 40.7 seconds in the CI for that file, from the time of each case in the old file. The local figure is not the reference, so I rejected moving a block now. If the CI time of that file is over 60 seconds, the cheapest fix is to move "posts the waiting comments" (5.3 seconds) or "updates the section of the checks at every push" (7.9 seconds) into `publish-gitlab.test.ts` (23.0 seconds). `NO_E2E_LINE` and `run()` now come from the shared helper, so such a move needs no other change.

The point on the total time repeats what the first block of History measured. Vitest runs one worker less than the number of cores, so the sum of all files, about 330 seconds, sets the floor more than the longest file. Read the figure that the CI prints.

The earlier questions are resolved as follows. Blocking question 1, about six files running at the same time, holds in practice: the full suite passed with the six files in parallel. The rule on the exports of the shared helper holds: the diff only adds exports, so the old file still finds `PLAN_PATH`, `RUN_NAME` and `makePublishEnv` when `cstack publish` runs it at the push. The point on the file filter of vitest holds, because the six names are the ones I checked. The point on the CI time stays open until the CI comment.

I checked for hidden coupling on 2026-12-16. `main` has not moved since the branch started. No pull request is open. No remote branch changes `cstack/test/publish.test.ts` or the shared helper, so no branch will meet a conflict between a deleted file and a changed one. The bodies of #259, #262 and #263 already name the new files.

No new question came up after the build. I checked security, the data model, scale, user-facing edge cases, operations and cost, and reversibility, and found nothing, because no source code changed and a revert of the merge undoes the move.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: test(tests): split the tests of cstack publish into six files

````markdown
## What this changes

The one big test file of `cstack publish` is now six smaller files. No case changed. The goal is a shorter CI and a shorter wait at each push of a ticket that touches these tests.

The 20 `describe` blocks went to these files:

- `publish-refusals.test.ts`: refusals before any push, refusals while a unit is not done, input errors, finding the forge, the home folder path and the commit subjects.
- `publish-github.test.ts`: the pull request on GitHub, the wait for the checks, the waiting comments and the section of the checks.
- `publish-gitlab.test.ts`: the block on GitLab.
- `publish-update.test.ts`: the update of the branch, the integration and end-to-end tests, and the three blocks about exit code 5.
- `publish-old-tests.test.ts`: the old tests before the push.
- `publish-new-tests.test.ts`: the new tests on the old code, `--checks-only`, and the block about a git apply that does not end. That last block came from #242 after the ticket was written.

`run()` and `NO_E2E_LINE` moved into `cstack/test/helpers/publish-env.ts`, because several files use them. Every other export of that helper is unchanged. `refused()`, `END_MARK` and the helpers of one block stay in the only file that uses them. `cstack/test/publish.test.ts` is deleted. No source code changed.

## How the move was checked

A script outside the repository did all four checks below. I did not use `git diff --color-moved`.

- Each of the 20 `describe` blocks is equal, byte for byte, to the same block of the old file, and each appears once. Outside the blocks, each new file holds only imports, the timeout line and its own helpers.
- `npx vitest list` prints the same 160 lines before and after, once the file part of each line is removed and both sides are sorted. It prints 160 and not 165 because it shows the template of one `it.each` and of one loop once.
- A real run of the 165 cases gives the same sorted case names before and after, and all pass.
- No `.skip`, `.todo`, `.only` or `skipIf` appears in the new files, and no `expect` changed.

`npm run typecheck` and the full `npm test` pass in `cstack/`.

## CI time

Before the move, the step "npm test" of the CI run of the merge of #252 on `main` took 3 minutes 43 seconds. The old file alone took about 204 seconds in the last pull request run of #252.

The time after the move cannot be in this text, because the text is written before the push. When the CI of this pull request ends, I will add the time of each new file in a comment. On a busy machine, the six files took between 25 and 60 seconds each when run alone. The CI should show about 41 seconds for `publish-github.test.ts`, and none above 60 seconds is expected.

## What `cstack publish` printed at the push

The check of the old tests runs the old `publish.test.ts` on the new code. The check of the new tests does not run, because the plan says "No new behaviour". The result of the push is added in a comment after it ends.

## Reviews

The four reviewers and the independent reviewer found nothing to fix. The independent reviewer raised no judgment call that needs a change.

## Documentation

The comments on #275 and #259 say where each block went. The bodies of #259, #262 and #263 now name the new files in place of `publish.test.ts` and its line numbers. The plan is `docs/plans/2026-12-16-275-split-the-tests-of-cstack-publish-into-several-files.md`.

Fixes #275
````

## Documentation

- Comment on the ticket #275: https://github.com/gambitl/claude-code-stack/issues/275. It says which block went to which file.
- Comment on the dependent ticket #259: https://github.com/gambitl/claude-code-stack/issues/259. It names the new files and the shared helpers.
- Bodies of #259, #262 and #263: https://github.com/gambitl/claude-code-stack/issues/259, https://github.com/gambitl/claude-code-stack/issues/262 and https://github.com/gambitl/claude-code-stack/issues/263. Only the mentions of `publish.test.ts` and its line numbers changed. #262 still names the old file once, to say where the six files came from.
- No decision record, specification page, README or release note applies, as "Documentation duties" says.

## Executor notes

- Nothing this time. The one point to know: `publish-github.test.ts` took 60.16 s alone on a busy machine, against an estimate of about 41 s in the CI, so read its CI time.

## Hand-off log

- 2026-12-16, executor run 1: moved #275 to "in progress", built unit 1 (commit 5f833ed), ran the four reviewers and the independent review with no finding, found the branch up to date, and documented the ticket. The next step is the pull request.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

Nothing here needs your decision: this ticket only moves tests.

**I will do this unless you say no.** I will keep every export of `cstack/test/helpers/publish-env.ts` as it is, and only add `run()` and `NO_E2E_LINE`. At the push, `cstack publish` runs the old `publish.test.ts` on the new code, and that file still imports those names. Accepted by default: the user picked the recommended option, through the coordinator, on 2026-12-16.

**I checked it myself.**

- The six files can run at the same time. Each file gets its own process, and each case gets its own temporary folder, home folder and commit lock.
- The file filter of vitest matches by substring, but the paths `test/new-tests.test.ts` and `test/old-tests.test.ts` do not catch the new `publish-new-tests` and `publish-old-tests` files. I ran the filter code of vitest 5.1.0 on these names.

**Good to know.** The CI will gain less than the ticket suggests. Vitest uses one worker less than the number of cores, so two workers on the macOS machine of GitHub if it has three cores, as GitHub documents. The test files add up to about 330 seconds, so `npm test` should go from about 207 seconds to about 170 or 180, not to 60. The big gain is at the push of the tickets that change these tests, starting with the rewrite of the publish tests (#259).

#### Details

The point on the exports of the shared helper is non-blocking, and the default is safe. ADR-PVL-C (`docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`, line 18) makes `cstack publish` run the deleted `cstack/test/publish.test.ts`, in its version from the merge base, on the new code. That old file imports `PLAN_PATH`, `RUN_NAME`, `makePublishEnv` and two types from the helper (`cstack/test/publish.test.ts`, line 14). Vitest strips the types, so only the three values must stay exported with the same behaviour. The new exports `run` and `NO_E2E_LINE` do not collide with the old file, because it declares its own `run()` and `NO_E2E_LINE` locally and imports only by name (`cstack/test/publish.test.ts`, line 20 and line 27). The same holds for `cstack/test/publish-gone-commits.test.ts`, which has its own `run()` (line 16). If someone renamed or removed an existing export during the move, the old file would fail at the push with an import error, about three and a half minutes into the check, and the push would stop.

Blocking question 1, about six files running at the same time, keeps its answer. It was blocking and the run answered it by reading the code. I checked the evidence it gives. Each case makes a new folder with `mkdtempSync` (`cstack/test/helpers/publish-env.ts`, line 144) and gives the programs it starts a home folder inside it (line 186). The commit lock lives in the git folder of the repository it is given (`cstack/src/commit-lock.ts`, line 144). The default pool of vitest is `forks`, so `vi.stubEnv` only touches the process of one file.

The filter point is non-blocking and answered by a test. The setting `testCommands.file` passes `../{file}` to `npx vitest run` from `cstack/` (`.cstack/settings.json`, line 5). Vitest keeps every test file whose path, relative to `cstack/`, contains the filter or the filter resolved against `cstack/` (`cstack/node_modules/vitest/dist/chunks/index.Di8au7q4.js`, line 6375). So a ticket that changes `cstack/test/new-tests.test.ts` filters on `test/new-tests.test.ts`. I ran that comparison with node on the four names. `test/publish-new-tests.test.ts` and `test/publish-old-tests.test.ts` do not contain `test/new-tests.test.ts` or `test/old-tests.test.ts`, because `publish-` sits between `test/` and the rest. So the checks at the push of a later ticket that changes `new-tests.test.ts` or `old-tests.test.ts` will not also run the new publish files. A future file whose name ends with the full name of another file, after a slash, would break this, but none of the six names does.

The point on the CI time is non-blocking. Vitest 5.1.0 runs `availableParallelism() - 1` workers in run mode (`cstack/node_modules/vitest/dist/chunks/index.Di8au7q4.js`, line 1631). The CI runs on `macos-latest` (`.github/workflows/ci.yml`, line 18). GitHub documents three cores for that standard machine, which gives two workers, but this run did not measure it. The ticket measured about 330 seconds for all test files together, and the code mapping measured 207 seconds for the step "npm test" today. With two workers, the floor is about 165 seconds, and the start-up of each file and the busier machine add some. So the pull request should give the time that the CI really printed, and not promise a cut to the length of the longest file. The acceptance of the ticket still holds whatever the figure, because it asks for no file over about 60 seconds and for the time before and after. I rejected raising `maxWorkers` in a vitest configuration file. That would add a shared file that the ticket does not ask for, and each case starts many processes, so more workers than cores could make each file slower.

The move deletes one file and adds six, and no new file holds more than half of the old one. So git records six new files and no rename, and `git log --follow` on a new file stops at this commit. `git log -S` or `git blame -C -C` still find where a line came from, which helps the reviewers of the rewrite of the publish tests (#259).

These decisions are already locked in `## Decisions` and I did not reopen them: the six files and their blocks, the place of the git apply block, which helpers move, and the line `No new behaviour:`. I checked security and authorization, the data model, user-facing edge cases, operations and cost, and reversibility, and found nothing, because the ticket changes no source code and a revert of the merge undoes it.

### Open questions and answers

The ticket, the brief and the comment from #252 decide almost everything. The few points left had an obvious default, so they went to `## Decisions` as assumptions not asked: the place of the git apply block, which helpers move, the order of the blocks, and how to check the list, the diff and the CI time.

**Blocking question 1** (blocking, because it is about what happens when two processes run at once). Recommended answer: yes, the six files share nothing. I checked it by reading the code:

- Vitest 5.1.0 documents the option `pool` with the default `'forks'`, in `cstack/node_modules/vitest/dist/chunks/config.d.B3YV4t0O.d.ts`. The folder `cstack/` has no vitest configuration file. So each test file runs in its own child process, and a `vi.stubEnv` call changes only the environment of that process. Each case that stubs a variable undoes it.
- `makePublishEnv()` creates a new folder with `mkdtempSync` for each case, and gives the programs it starts a home folder inside it.
- No case of the file uses a fixed temporary path. A search for `tmpdir()` outside `mkdtempSync` finds nothing.
- The commit lock lives in the git folder of the case's own repository.
- `publish-gone-commits.test.ts` already calls `makePublishEnv()` in its own file, at the same time as `publish.test.ts`. The CI passed with both, for example in run 49776862647.

The user answered the round through the coordinator on 2026-12-16. They accepted the checked answer of Blocking question 1 and the negative criterion as they are. They also accepted the advisor's point on the exports of the shared helper, which is now a rule in `## Decisions`.

### Architecture options

There was no real choice, so no blueprint was drawn. No new decision since the question round.
