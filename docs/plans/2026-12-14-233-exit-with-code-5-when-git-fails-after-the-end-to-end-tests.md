# Plan: #233 — P2-3: Exit with code 5 when git fails after the end-to-end tests, and run them only at the push

Format: cstack-plan/3
Written by: cstack 0.6.0
Date: 2026-12-14
Ticket: https://github.com/gambitl/claude-code-stack/issues/233
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/prove-the-ticket-at-the-push.md`), ADRs in `docs/decisions/`
Branch: gambitl/exit-code-five
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-14T14:57:22+01:00
Ready for review at: 2026-12-14T15:33:00+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** `cstack publish` should say "a tool failed" when git breaks during its check of the end-to-end tests, and a run should start those slow tests only once, at the push.

- **What the title means**: `cstack publish` runs the integration and end-to-end tests before it pushes. After they pass, it asks git which tracked files the tests changed. An exit code is the number that a command returns when it stops. Code 1 means that a rule refused the push. Code 5 means that a tool that cstack ran failed. "Only at the push" means that the other moments of a run where the tests run no longer start these slow tests.
- **Why we are doing it**: today a failing git gives code 1. A script or an agent that reads the code then looks for a broken rule, while the real cause is a broken tool. Also, a run starts every command of the `testCommands` setting after the review and after the update of the branch. Since #224, that list can hold the end-to-end tests, so a run could start them three times instead of once.
- **For the user**: the exit code points at the real cause, and a run in a repository with slow end-to-end tests does not wait for them three times.

**Goal.** `cstack publish` exits with code 5, not 1, when git fails after the integration and end-to-end tests, and the review and the update of the branch no longer run `testCommands.endToEnd`.

### Where things are today (read first)

* **The check**: `cstack/src/publish/end-to-end-tests.ts` → `checkEndToEnd()` runs `git diff --name-only -z HEAD --` after the tests (~line 60). When git fails, it returns a result of kind `refused` with the message "git could not list the tracked files that the integration and end-to-end tests changed, so nothing was pushed."
* **The same gap just above**: in the same function, `git rev-parse --verify HEAD` checks that `HEAD` did not move (~line 53). Its result is not checked, so a failing git there gives the message that `HEAD` moved, with code 1.
* **The call site**: `cstack/src/commands/publish.ts` → `publish()` calls `checkEndToEnd()` (~line 252) and returns 1 for every `refused` result.
* **The exit codes**: `cstack/src/manifest.ts`, in the entry of `cstack publish` (~line 238). Code 5 already says "A tool that cstack ran failed, such as a push or a forge call, or an old test could not run." Ticket #223 owns this entry and changes it, so this ticket starts from its final version.
* **The test of the check**: `cstack/test/publish-end-to-end.test.ts` (~line 82) checks the message of the refusal when `git diff` fails.
* **The guides that run every test command**: `cstack/guides/resolve-issue/update-branch.md`, step 5, says "Run the commands of the `testCommands` setting again." `cstack/guides/resolve-issue/review.md` (~line 43) says "Then run the commands of the `testCommands` setting." Neither sentence leaves out `endToEnd`. Ticket #227 also changes `review.md`, in another paragraph.
* **Tests that read the guides**: some tests read the words of every guide, so check each new sentence with `node cstack/scripts/check-wording.ts`, as the conventions file says.

### Scope

1. Let `checkEndToEnd()` tell a failing tool from a refusal, for example with a new kind of result. Use it for the failing `git diff` and for the failing `git rev-parse`.
2. Make `publish()` return 5 for that result, and keep 1 for the other refusals. Do the same in the option of #223 that runs the checks without a push, which also calls `checkEndToEnd()`.
3. If the description of code 5 in the manifest entry of `cstack publish` does not cover this case, add it as an example.
4. Change step 5 of `update-branch.md` and the test paragraph of `review.md` so that they run every command of `testCommands` except `endToEnd`, and say that `cstack publish` runs it.

### Acceptance (TDD)

* `cstack/test/publish-end-to-end.test.ts`: when `git diff` fails, the result says that a tool failed, not that a rule refused. Write this case first and see it fail. The same holds when `git rev-parse` fails.
* `cstack/test/publish.test.ts`: `cstack publish` exits with 5 when git fails after the integration and end-to-end tests, and nothing is pushed. A failing end-to-end test still exits with 1.
* `update-branch.md` and `review.md` say that they skip `testCommands.endToEnd` and that `cstack publish` runs it. A test of the prompts checks both sentences.
* `npm test` and `npm run typecheck` are green, from `cstack/`.

**Size: S** · Blocked by: #223 · Feeds: none.

### Decisions already taken upstream

The parent epic is #221, "Epic: Prove the ticket at the push" (https://github.com/gambitl/claude-code-stack/issues/221). Its specification page is `docs/projects/prove-the-ticket-at-the-push.md`. This ticket follows up on user story US-2, which ticket #224 built, and it sits in milestone P2. The section "Open questions and decisions" of the epic holds this block, copied word for word:

**Decisions taken on 2026-12-11.**

1. The agent writes its code and its tests in the order it wants. The plan keeps its units only to split the work between implementers.
2. The questions about changed tests at the approval gate go away. A changed old test becomes an information line in the summary and in the pull request.
3. Nothing proves any more that each negative test guards its rule. The reviewers become the only safety net for it.
4. An implementer may change files outside its unit.

**Decisions taken on 2026-12-13.**

1. A case that fails on the old code because its code does not exist yet counts as a failure. The summary and the pull request list these cases apart from the cases that fail on an assertion.
2. The plan can say once, with a reason, that the ticket adds no new behaviour. Then the check of the new tests on the old code does not run, and the summary says why.
3. The plan keeps one short list of the negative criteria of the ticket, for the reviewers. `cstack` does not check it.
4. The three sentences about reads in batches go into this step, in the two places that the conclusion of #210 named. The agent recommended a later step, to keep the measure clean.
5. When an integration or end-to-end test fails on the new code, `cstack publish` refuses the push.
6. Both checks run at every push, and the section of the pull request is updated at every push.
7. The blind review ranks the branches of runs 1 to 8.
8. The maintainer decides after reading the results, with no rule written before. The agent recommended writing one alert condition before the runs.
9. Runs 1 to 6 stopped after their retrospective and never ran `cstack publish`, because the sandbox has no forge. The forge is the service that hosts the repository and its pull requests, such as GitHub or GitLab. So `cstack publish` gets an option that runs the checks at the push and stops before it looks for the forge. Runs 7 and 8 use it.

**Open questions.** Section 9 of the specification lists them with a recommendation each: a stop in the middle of a check, going back after P3, runs in progress during the upgrade, the `Cstack-Unit` line of the commits, and the time of a push.

**ADRs to create.**

- ADR-PTP-A, "What proves a ticket at the push", in P1. It replaces ADR-PVL-A and amends ADR-PVL-C.
- ADR-PTP-B, "Plan format version 4", in P2. It replaces ADR-RLC-A.
- ADR-PTP-C, "Results of step 2", in P3.

The block names these ADRs. ADR-MFR-A, "Results of the baseline measure", is accepted, at `docs/decisions/ADR-MFR-A-results-of-the-baseline-measure.md`. ADR-PVL-A, "How cstack checks a changed test", is accepted, at `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`. ADR-PVL-C, "Which old tests the publish step runs", is accepted, at `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`. ADR-RLC-A, "Version 3 of the plan format", is accepted, at `docs/decisions/ADR-RLC-A-plan-format-version-3.md`. ADR-PTP-A, "What proves a ticket at the push", is accepted, at `docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`. Ticket #223 created it in milestone P1. ADR-PTP-B comes with ticket #227 in milestone P2, and ADR-PTP-C comes in milestone P3.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. `cstack publish` exits with 5 when git fails after the integration and end-to-end tests, and nothing is pushed.

## Dependencies

clear

## Code mapping

**Entry points.** `checkEndToEnd()` in `cstack/src/publish/end-to-end-tests.ts` returns an `EndToEndResult`. Its kinds today are `none`, `passed`, `passed before` and `refused`. The two git calls come after the command passes. Line 53 runs `git rev-parse --verify HEAD` and only compares its output with the head. A failing git there gives an empty output, so the message today says that `HEAD` moved to an empty commit. Line 60 runs `git diff --name-only -z HEAD --`, and line 62 already checks `diff.ok`, but it returns the kind `refused`. Both calls go through `runProgram()` of `cstack/src/publish/program.ts`, which gives `ok`, `code`, `stdout`, `stderr` and `missing`. `checkEndToEnd()` does not pass the environment of `publish()` to `runProgram()`, so it uses the environment of the process.

**The call site.** `publish()` in `cstack/src/commands/publish.ts` calls `checkEndToEnd()` once, at line 261, for a real push and for `--checks-only` alike. Line 262 turns every `refused` result into exit code 1, after it prints the message and the summary. So a new kind of result and one more branch at this place cover both paths. The option `--checks-only` stops later, at line 311, after the checks of the new and old tests. Other tool failures in `publish()` throw a `PublishFailure` (from `cstack/src/publish/branch.ts`) with their own exit code. The outer `catch` prints `cstack publish: <message>` and the summary, then returns that code. Exit code 5 is already used in `publish()` for a failed post of a waiting comment and for a section of the pull request that could not be updated.

**The manifest.** The entry of `cstack publish` in `cstack/src/manifest.ts` (line 244) says for code 5: "A tool that cstack ran failed, such as a push or a forge call, or a test file could not run in a check." A git command after the end-to-end tests is a tool that cstack ran, but the examples do not name it. Code 1 says "Refused before any push." `cstack/test/manifest.test.ts` only checks that each meaning is not empty.

**The tests.** `cstack/test/publish-end-to-end.test.ts` loads the module with a dynamic `import()` and uses a real git repository from `makeRepo()`. Its case "refuses when git cannot list the tracked files after testCommands.endToEnd, and runs it in the root" breaks `git diff` with the command `echo broken > .git/index` and expects the kind `refused`. This ticket changes that expected kind, so the plan declares the case with a `- Changes test:` line. A command such as `printf 'x\n' > .git/HEAD` breaks `git rev-parse --verify HEAD` the same way. `cstack/test/publish.test.ts` has the block "cstack publish runs the integration and end-to-end tests" (line 1750), whose first case already proves that a failing command exits with 1 and pushes nothing. The block "cstack publish --checks-only" (line 2143) shows how to run the option. The helper `makePublishEnv()` of `cstack/test/helpers/publish-env.ts` uses the real git and fake `gh` and `glab` programs, with a bare remote whose hook logs each push.

**The guides.** Step 5 of `cstack/guides/resolve-issue/update-branch.md` says "5. Run the commands of the `testCommands` setting again." The test paragraph of `cstack/guides/resolve-issue/review.md` (line 43) says "Then run the commands of the `testCommands` setting." The case "the end of each executor guide points to the close rule > update-branch: step 4 says to replace each commit hash of the logs after a rebase" of `cstack/test/guides/executor-bookkeeping.test.ts` (line 106) expects the exact text of step 5. A new sentence that follows the old one, instead of a rewrite of it, keeps that case green. `cstack/test/guides/independent-review-entry.test.ts` (line 52) only checks that another sentence is absent. The other guides and agent prompts that name `testCommands` (`independent-review.md`, `plan.md`, `agents/executor.md`) do not tell anyone to run the commands, so they stay as they are. Only `cstack publish` reads `testCommands.endToEnd` in the source. `testScript()` of `cstack/src/test-run.ts` returns `testCommands.all` or `testCommands.file`, never `endToEnd`.

**The README.** The section "Integration and end-to-end tests at the push" of `README.md` (line 158) says that `cstack publish` refuses the push with exit code 1 when the command fails, and "It refuses the push too when `HEAD` moves while the command runs, or when git cannot list the changed files." After this ticket, the failing git exits with 5, so this sentence no longer matches.

**Governing decisions.** Line 61 of `end-to-end-tests.ts` holds this comment: "WHY: a git that fails prints no file, so without this refusal a broken check would let the push through." The new kind must still stop the push, and the comment needs new words that do not say "refusal". The decisions of epic #221 apply, in particular decision 5 of 2026-12-13: a failing integration or end-to-end test refuses the push. ADR-PTP-A does not describe the exit codes of the end-to-end check.

**Risks.** `cstack/src/commands/publish.ts` changed six times in the last waves, and ticket #226 changes the same file and the same shared tests now. Keep the change of `publish()` to the lines around the call of `checkEndToEnd()`. Put the new cases of `publish.test.ts` and `prompts.test.ts` in their own `describe` blocks, at the end of each file. The two git calls of `checkEndToEnd()` were each added by a fix after a review of #224, which shows that this area is easy to get wrong.

**Wording checks.** The new sentences of the two guides go through `node cstack/scripts/check-wording.ts` before the plan fixes them. `skill-size.test.ts` counts only `SKILL.md` and `ticket.md`, which this ticket does not change. `cstack/test/e2e/chain.ts` copies the guides into its project, so the end-to-end tests read the new text.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `checkEndToEnd()` has a single kind of result for every stop of the push today, the kind `refused`. Source: `cstack/src/publish/end-to-end-tests.ts`, line 10: "| { kind: "refused"; message: string };"
- `checkEndToEnd()` reads `HEAD` after the command and keeps only the output of git, without checking whether git failed. Source: `cstack/src/publish/end-to-end-tests.ts`, line 53: "const after = runProgram("git", ["rev-parse", "--verify", "HEAD"], { cwd: o.root }).stdout.trim();"
- `checkEndToEnd()` already checks whether `git diff` failed. Source: `cstack/src/publish/end-to-end-tests.ts`, line 62: "if (!diff.ok) {"
- The message of a failing `git diff` says that git could not list the tracked files and that nothing was pushed. Source: `cstack/src/publish/end-to-end-tests.ts`, line 65: "git could not list the tracked files that the integration and end-to-end tests changed, so nothing was pushed."
- `publish()` calls `checkEndToEnd()` once, for a real push and for `--checks-only` alike. Source: `cstack/src/commands/publish.ts`, line 261: "const endToEnd = await checkEndToEnd({ root: located.root, commands: settings.testCommands, head, passedOn: record.endToEndPassed });"
- `publish()` returns 1 for every `refused` result of `checkEndToEnd()`. Source: `cstack/src/commands/publish.ts`, line 264: "return 1;"
- The option `--checks-only` stops only after the end-to-end check and the checks of the new and old tests. Source: `cstack/src/commands/publish.ts`, line 311: "if (checksOnly || detected === undefined) {"
- `publish()` reads `HEAD` before the end-to-end check without checking whether git failed. Source: `cstack/src/commands/publish.ts`, line 260: "const head = runProgram("git", ["rev-parse", "--verify", "HEAD"], options).stdout.trim();"
- The branch of `publish()` where the full suite fails also reads `HEAD` without checking whether git failed. Source: `cstack/src/commands/publish.ts`, line 249: "const commit = runProgram("git", ["rev-parse", "--verify", "HEAD"], options).stdout.trim();"
- The manifest entry of `cstack publish` gives a push and a forge call as the examples of code 5. Source: `cstack/src/manifest.ts`, line 244: "5: "A tool that cstack ran failed, such as a push or a forge call, or a test file could not run in a check."
- An existing case expects the exact text of step 5 of `update-branch.md`. Source: `cstack/test/guides/executor-bookkeeping.test.ts`, line 106: "expect(text).toContain("5. Run the commands of the `testCommands` setting again.");"
- Step 5 of `update-branch.md` tells the reader to run every command of `testCommands`. Source: `cstack/guides/resolve-issue/update-branch.md`, line 16: "5. Run the commands of the `testCommands` setting again."
- The test paragraph of `review.md` tells the reader to run every command of `testCommands`. Source: `cstack/guides/resolve-issue/review.md`, line 43: "Then run the commands of the `testCommands` setting."
- The README says that a failing git after the command refuses the push. Source: `README.md`, line 158: "It refuses the push too when `HEAD` moves while the command runs, or when git cannot list the changed files."
- The publish guide says that exit code 5 means a failed push or forge call, and asks for a failed report. Source: `cstack/guides/resolve-issue/publish.md`, line 51: "Exit code `5` means that a push or a forge call failed."
- The executor prompt tries a command once more after exit code 5, then returns a failed report. Source: `cstack/skills/resolve-issue/agents/executor.md`, line 45: "- Exit code `5`: read the output and try once more. If it fails again, return a failed report."
- The existing case of a failing `git diff` expects the kind `refused`. Source: `cstack/test/publish-end-to-end.test.ts`, line 80: "expect(r.kind).toBe("refused");"
- An existing case already proves that a failing command exits with 1 and pushes nothing. Source: `cstack/test/publish.test.ts`, line 1768: "it("refuses the push with 1 when testCommands.endToEnd fails, and pushes nothing", async () => {"
- `checkEndToEnd()` runs `git diff` with the folder only, without the environment of `publish()`, so git comes from the `PATH` of the process. Source: `cstack/src/publish/end-to-end-tests.ts`, line 60: "const diff = runProgram("git", ["diff", "--name-only", "-z", "HEAD", "--"], { cwd: o.root });"
- The publish tests put their fake programs on the `PATH` of the environment that they pass to `publish()`. Source: `cstack/test/helpers/publish-env.ts`, line 182: "PATH: `${fakes}:${process.env.PATH ?? ""}`,"
- After the refusal branch, `publish()` reads the field `line` of the result, so a new kind without that field fails the type check until `publish()` handles it. Source: `cstack/src/commands/publish.ts`, line 270: "io.stdout(`${endToEnd.line}\n`);"

## Decisions

- When git fails in `cstack publish` after the integration and end-to-end tests, `cstack publish` exits with code 5, the code of a tool that failed, and not with code 1. The user chose this on 2026-12-14, so do not ask it again. (2026-12-14, from the brief of the run) Built by Unit 2: cstack publish exits with 5 when git fails after the integration and end-to-end tests > exits with 5 when git cannot list the tracked files after testCommands.endToEnd, and pushes nothing
- The `review` phase and the `update-branch` phase of a run skip `testCommands.endToEnd`, because only `cstack publish` runs it. The user chose this on 2026-12-14, so do not ask it again. (2026-12-14, from the brief of the run) Built by Unit 3: the guides that skip testCommands.endToEnd > update-branch.md says in step 5 to skip testCommands.endToEnd, because cstack publish runs it
- `cstack publish --checks-only` calls `checkEndToEnd()` through the same code as a real push. It also exits with code 5 when git fails after the integration and end-to-end tests, and a test proves it. (2026-12-14, from the brief of the run) Built by Unit 2: cstack publish exits with 5 when git fails after the integration and end-to-end tests > exits with 5 with --checks-only when git cannot read HEAD after testCommands.endToEnd, and does not say that the checks are done
- Leave `testCommands.endToEnd` unset in the `.cstack/settings.json` of this repository, and never change that file in this branch. Step 9 of the roadmap decides whether this repository needs the field. The tests use a temporary repository. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Change only the files of this ticket. They are `cstack/src/publish/end-to-end-tests.ts`, the code around the call of `checkEndToEnd()` in `cstack/src/commands/publish.ts`, the entry of `cstack publish` in `cstack/src/manifest.ts`, the guides `cstack/guides/resolve-issue/update-branch.md` and `cstack/guides/resolve-issue/review.md`, and their tests. In `README.md`, change only the paragraphs of this ticket. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Ticket #226 runs at the same time as this ticket, in its own worktree and its own pull request. It removes the unit commands and rewrites `build.md`, the implementer prompts, `cstack plan status`, the audit and many shared tests. In `cstack/src/manifest.ts`, it removes the entries of the unit commands and changes the entry of `cstack plan status`, so this ticket changes only the entry of `cstack publish` there. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When this ticket and #226 add checks to the same test file, such as `cstack/test/prompts.test.ts`, put the checks of this ticket in their own `describe` block, so that the change of #226 merges cleanly. When #226 merges first, the `update-branch` phase brings its change into this branch. Before you change a part that #226 owns, ask the coordinator. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Do not change the version in `cstack/package.json` or `cstack/package-lock.json`. Do not add a runtime dependency. Ticket #228 makes the release after milestone P2. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Do not change the plan format, which stays `cstack-plan/3` in this wave. Ticket #227 moves it to version 4. If this ticket seems to need a change of the format, put it to the user as a blocking question. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The run uses the installed `cstack` 0.6.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints, not the guides of this worktree. The units run one after the other, and the plan file stays in format `cstack-plan/3`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The retrospective lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The settings of this repository declare a per-case test report, so the check of the old tests works here. Never change `.cstack/settings.json` in this branch. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says, and never answer a question yourself. Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-14, from the brief of the run) Not a behaviour rule.
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never merge the pull request, because the user merges it. Never push a tag that starts with `v`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-14, from the brief of the run) Not a behaviour rule.
- This branch changes the source of the `cstack` that the user and the other runs use. Never run `npm install -g`, `npm link` or `cstack skills install`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, the plan file and the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, and `python3 -B scripts/private_names.py check <that file>` exits with 0. Never print the private list. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never edit anything under the top-level `skills/` folder, which is frozen. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-14, from the brief of the run) Not a behaviour rule.
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never use `git commit -a` for a fix. Run one action per shell call when an action changes files or commits. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Write the path of the plan file itself in every `cstack` command, never a shell variable. `cstack audit` reads the text of each command. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the run stops on a usage limit, resume the same executor with its context when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before an implementer runs `cstack unit red`, it checks each expected value of its tests against what the code will really give. `cstack unit green` refuses a test file that changed after red, so a wrong expected value costs an escalation and a new red run. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts` of this plan. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-14, from the brief of the run) Not a behaviour rule.
- A `- Changes test:` line takes the bare name of the case, without quotes. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The check of the old tests in `cstack publish` 0.6.0 runs each changed test file in its version on `main`, and also in its version at each unit commit of the branch. A declaration of a whole file covers only the version on `main`. So change each existing test file in one unit when you can, because a later change of the same file needs its own declaration. (2026-12-14, from the brief of the run) Not a behaviour rule.
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Report with `worker_done` once the run ends, whatever the ending. Say the outcome in one sentence, give the path of the retrospective, and say what the user still has to do. Stay available afterwards, because the coordinator may ask for an update of the branch after another pull request merges. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `checkEndToEnd()` gets a new kind of result, `tool failed`, which holds a message. It returns this kind when `git rev-parse --verify HEAD` or `git diff --name-only -z HEAD --` fails after the command passed. The kind `refused` stays for the rules: a failing command, a time limit, a moved `HEAD` and a changed tracked file. (2026-12-14, an assumption not asked) Built by Unit 1: checkEndToEnd > says that a tool failed when git cannot read HEAD after testCommands.endToEnd
- The message of a failing `git diff` keeps its words. The message of a failing `git rev-parse` says that git could not read `HEAD` after the integration and end-to-end tests, so nothing was pushed. Both messages end with the error output of git, with the credentials of a URL hidden. (2026-12-14, an assumption not asked) Built by Unit 1: checkEndToEnd > says that a tool failed when git cannot list the tracked files after testCommands.endToEnd, and runs it in the root
- `publish()` prints a `tool failed` result on the error output like a refusal, as `cstack publish: <message>` followed by the summary, and returns 5. It does not write the commit to `publish.json`, so the next call runs the command again. (2026-12-14, an assumption not asked) Built by Unit 2: cstack publish exits with 5 when git fails after the integration and end-to-end tests > exits with 5 when git cannot list the tracked files after testCommands.endToEnd, and pushes nothing
- The new sentence of both guides reads, word for word: "Skip `testCommands.endToEnd`, because `cstack publish` runs it before the push." It follows the sentence about `testCommands` in step 5 of `update-branch.md` and in the test paragraph of `review.md`. (2026-12-14, an assumption not asked) Built by Unit 3: the guides that skip testCommands.endToEnd > review.md says after the testCommands sentence to skip testCommands.endToEnd, because cstack publish runs it
- In `update-branch.md` and `review.md`, the current sentence about `testCommands` stays as it is, and a new sentence follows it. The new sentence says to skip `testCommands.endToEnd`, because `cstack publish` runs it before the push. (2026-12-14, an assumption not asked) Not a behaviour rule.
- The manifest entry of `cstack publish` names "a git command after the integration and end-to-end tests" among the examples of code 5. Change only that entry of `cstack/src/manifest.ts`. (2026-12-14, the user, through the coordinator) Built by Unit 2: cstack publish exits with 5 when git fails after the integration and end-to-end tests > names a git command after the integration and end-to-end tests among the examples of code 5 in the manifest
- The section "Integration and end-to-end tests at the push" of `README.md` says that a moved `HEAD` refuses the push with exit code 1, and that a failing git after the command exits with 5 and pushes nothing. It also gets one sentence that says the review and the update of the branch of the `resolve-issue` skill do not run the command, because `cstack publish` runs it. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- A test breaks `git rev-parse --verify HEAD` by writing `ref: refs/heads/missing` into `.git/HEAD` from inside the end-to-end command, so that `HEAD` points to a branch that does not exist. It never writes garbage into `.git/HEAD`, because git would then look for a repository in the parent folders. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The two reads of `HEAD` in `publish()` itself, at the lines before the end-to-end check and after a failing full suite, stay as they are. The sentence about exit code 5 in `cstack/guides/resolve-issue/publish.md` stays as it is too. Both go to a follow-up ticket. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The existing case "refuses when git cannot list the tracked files after testCommands.endToEnd, and runs it in the root" of `cstack/test/publish-end-to-end.test.ts` gets a new title that says a tool failed. The plan declares it under its old name with a `- Changes test:` line. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The user accepted the one negative criterion of the ticket. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The user accepted the declared change of the existing case "checkEndToEnd > refuses when git cannot list the tracked files after testCommands.endToEnd, and runs it in the root" of `cstack/test/publish-end-to-end.test.ts`, and approved the plan. (2026-12-14, the user, through the coordinator) Not a behaviour rule.

## Architecture

The change is small and the approach is locked. Unit 1 gives `checkEndToEnd()` a new kind of result, `tool failed`, for a failing `git rev-parse` or `git diff` after the command. It also teaches `publish()` to treat that kind like a refusal for now, so that the type check stays green. Unit 2 makes `publish()` return 5 for that kind, on a real push and with `--checks-only`, and adds git to the examples of code 5 in the manifest. Unit 3 adds one sentence to each of the two guides. Unit 4 corrects the README.

## Implementation units

<!-- Phase plan writes the units here. Until then this section holds no unit. Every unit has the heading "### Unit <n>: <name>", numbered 1, 2, 3 with no gap. The heading carries no status, because the status comes from git. The lines of a unit come in this order:
- Files: one or more paths in backticks, separated by ", ". A path is relative to the repository root.
- Test: `<test file>`: <the case>   or   - No test: <reason>
  Write one Test line for each new case, one after the other. All the Test lines of a unit name the same test file, and that file also appears in Files. Never name the same case twice in a unit. A line that starts with two spaces after a Test line continues the case of that line.
  Write a case exactly as the JUnit report names it. For vitest, that is the titles of the describe blocks and the title of the test, joined by " > ".
- Negative criterion <k>: <the case that proves it>
  Write one line for each negative criterion that the unit covers, right after the Test lines. <k> is the number of the criterion in "Negative criteria". The case is one of the cases of the Test lines of this unit. A unit with a No test line has none of these lines.
- Changes test: `<test file>`: <the case> — <the reason>   or   - Changes test: `<test file>` — <the reason>
  Optional. Write one line for each case of an existing test that the unit changes on purpose, because the unit changes the behaviour that the case checks. Write the case as the test report names it on the target branch, before the change. Name the test file alone, without a case, when the unit deletes or rewrites the whole file. These lines come right after the Test and Negative criterion lines. The test file exists on the target branch, and it also appears in Files. The reason is never empty, and a line that starts with two spaces continues it. Only the lines of the approved plan count. A line added after the approval never counts.
- Minimum code:
- Refactor:
- Commit message: on one line only
- Depends on: unit numbers separated by ", ", or the word none
- Design specification: optional, for user-interface units only
- Blocked: <reason>, optional, written by the executor
- Worktree: <path, with ~/ in place of the home folder>, optional, written by older versions of cstack when a unit ran in a child worktree, never by a person
Free notes come after these lines.
Each unit commit carries the trailer "Cstack-Unit: <n>" in the final paragraph of its message, together with any other trailer such as Co-Authored-By. git does not read a trailer outside the final paragraph. A commit with two Cstack-Unit lines counts for both units. -->

### Unit 1: Tell a failing git from a refusal in checkEndToEnd
- Files: `cstack/src/publish/end-to-end-tests.ts`, `cstack/src/commands/publish.ts`, `cstack/test/publish-end-to-end.test.ts`
- Test: `cstack/test/publish-end-to-end.test.ts`: checkEndToEnd > says that a tool failed when git cannot list the tracked files after testCommands.endToEnd, and runs it in the root
- Test: `cstack/test/publish-end-to-end.test.ts`: checkEndToEnd > says that a tool failed when git cannot read HEAD after testCommands.endToEnd
- Changes test: `cstack/test/publish-end-to-end.test.ts`: checkEndToEnd > refuses when git cannot list the tracked files after testCommands.endToEnd, and runs it in the root — a failing git is now a failing tool, so the result has the new kind `tool failed` instead of `refused`, and the case gets a title that says so.
- Minimum code: In `cstack/src/publish/end-to-end-tests.ts`, add `| { kind: "tool failed"; message: string }` to `EndToEndResult`. Keep the whole result of `git rev-parse --verify HEAD` instead of its output only. When it is not `ok`, return the kind `tool failed` with this message: `git could not read HEAD after the integration and end-to-end tests, so nothing was pushed. Check the repository, then run cstack publish again.\n${redact(<the error output of git>.trim())}`. Only then compare its output with the head, as today. When `git diff` is not `ok`, return the kind `tool failed` instead of `refused`, with the same message as today. Rewrite the `WHY:` comment above that check so that it says "this stop" instead of "this refusal": a git that fails prints no file, so without this stop a broken check would let the push through. In `cstack/src/commands/publish.ts`, make the branch that handles `refused` also handle `tool failed`, with the same output and the same return value 1, so that the type check passes and `publish()` behaves as before.
- Refactor: none.
- Commit message: fix(cli): tell a failing git from a refusal after the integration and end-to-end tests
- Depends on: none

The first case is the existing case with its new title. It keeps the command `touch ran-here && echo broken > .git/index`. It checks that `ran-here` exists, that the kind is `tool failed`, and that the message contains "git could not list the tracked files that the integration and end-to-end tests changed, so nothing was pushed." The second case uses the command `touch ran-here && echo 'ref: refs/heads/missing' > .git/HEAD`, so that `HEAD` points to a branch that does not exist. Never write garbage into `.git/HEAD`, because git would then look for a repository in the parent folders. The case checks that `ran-here` exists, that the kind is `tool failed`, that the message contains "git could not read HEAD after the integration and end-to-end tests, so nothing was pushed.", and that it does not contain "HEAD moved". Replace the old case in place, at its line, and add the new case right after it.

### Unit 2: Exit with code 5 when git fails after the integration and end-to-end tests
- Files: `cstack/src/commands/publish.ts`, `cstack/src/manifest.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish exits with 5 when git fails after the integration and end-to-end tests > exits with 5 when git cannot list the tracked files after testCommands.endToEnd, and pushes nothing
- Test: `cstack/test/publish.test.ts`: cstack publish exits with 5 when git fails after the integration and end-to-end tests > exits with 5 with --checks-only when git cannot read HEAD after testCommands.endToEnd, and does not say that the checks are done
- Test: `cstack/test/publish.test.ts`: cstack publish exits with 5 when git fails after the integration and end-to-end tests > names a git command after the integration and end-to-end tests among the examples of code 5 in the manifest
- Negative criterion 1: cstack publish exits with 5 when git fails after the integration and end-to-end tests > exits with 5 when git cannot list the tracked files after testCommands.endToEnd, and pushes nothing
- Minimum code: In `publish()` of `cstack/src/commands/publish.ts`, give the kind `tool failed` its own branch right after the call of `checkEndToEnd()`. It prints `cstack publish: <message>` and the summary on the error output, exactly like the branch of `refused`, and returns 5. The branch of `refused` goes back to handling `refused` alone and still returns 1. Neither branch writes `publish.json`. In the entry of `cstack publish` in `cstack/src/manifest.ts`, change the start of the meaning of code 5 to "A tool that cstack ran failed, such as a push, a forge call or a git command after the integration and end-to-end tests, or a test file could not run in a check." Keep the rest of that meaning as it is, and change no other entry.
- Refactor: none.
- Commit message: fix(cli): exit with code 5 when git fails after the integration and end-to-end tests
- Depends on: 1

Put the three cases in a new `describe` block named "cstack publish exits with 5 when git fails after the integration and end-to-end tests", at the end of `cstack/test/publish.test.ts`, so that the change of ticket #226 merges cleanly. Give the block its own small helper, built like the helper `settings` of the block "cstack publish runs the integration and end-to-end tests": it commits `src/feature.txt`, `test/proves.test.ts` and a `.cstack/settings.json` that holds `{ ...env.runner.commands, all: "true", endToEnd: <the command> }`. The first case sets the scenario `{ "gh pr create": { stdout: "https://github.com/o/r/pull/7\n" } }` and the command `touch e2e-ran && echo broken > .git/index`, then runs `["--grace", "0"]`. It checks that the code is 5, that `e2e-ran` exists, that the error output contains "cstack publish: git could not list the tracked files that the integration and end-to-end tests changed, so nothing was pushed.", that no push reached `refs/heads/gambitl/units`, and that `gh pr create` was never called. The second case uses the command `echo 'ref: refs/heads/missing' > .git/HEAD` and runs `["--checks-only"]`. It checks that the code is 5, that the error output contains "cstack publish: git could not read HEAD after the integration and end-to-end tests, so nothing was pushed.", that the output does not contain "the checks are done", that no push happened, and that neither `gh` nor `glab` was called. The third case imports `COMMANDS` from `../src/manifest.js` with a dynamic `import()`, finds the entry whose usage starts with "cstack publish", and checks that its meaning of code 5 contains "a git command after the integration and end-to-end tests" and still contains "A tool that cstack ran failed". Before `cstack unit red`, check each expected text against the code that Unit 1 and this unit write.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 3: Skip testCommands.endToEnd in the review and the update of the branch
- Files: `cstack/guides/resolve-issue/update-branch.md`, `cstack/guides/resolve-issue/review.md`, `cstack/test/prompts.test.ts`
- Test: `cstack/test/prompts.test.ts`: the guides that skip testCommands.endToEnd > update-branch.md says in step 5 to skip testCommands.endToEnd, because cstack publish runs it
- Test: `cstack/test/prompts.test.ts`: the guides that skip testCommands.endToEnd > review.md says after the testCommands sentence to skip testCommands.endToEnd, because cstack publish runs it
- Minimum code: In `cstack/guides/resolve-issue/update-branch.md`, make step 5 read "5. Run the commands of the `testCommands` setting again. Skip `testCommands.endToEnd`, because `cstack publish` runs it before the push." In `cstack/guides/resolve-issue/review.md`, insert "Skip `testCommands.endToEnd`, because `cstack publish` runs it before the push." right after "Then run the commands of the `testCommands` setting." and before "Review tools of the harness may run in addition, and never instead." Change no other sentence of either guide.
- Refactor: none.
- Commit message: feat(skill): skip testCommands.endToEnd in the review and the update of the branch
- Depends on: none

Put the two cases in a new `describe` block named "the guides that skip testCommands.endToEnd", at the end of `cstack/test/prompts.test.ts`, so that the change of ticket #226 merges cleanly. The first case checks that `update-branch.md` contains "5. Run the commands of the `testCommands` setting again. Skip `testCommands.endToEnd`, because `cstack publish` runs it before the push." The second case checks that `review.md` contains "Then run the commands of the `testCommands` setting. Skip `testCommands.endToEnd`, because `cstack publish` runs it before the push. Review tools of the harness may run in addition, and never instead." The case "the end of each executor guide points to the close rule > update-branch: step 4 says to replace each commit hash of the logs after a rebase" of `cstack/test/guides/executor-bookkeeping.test.ts` keeps passing, because the old sentence of step 5 stays. Before the commit, run `npx vitest run test/e2e test/guides test/check-wording.test.ts test/skill-size.test.ts` from `cstack/`, because those tests read the words of every guide.

### Unit 4: Say in the README that a failing git exits with 5 and that the run skips the end-to-end tests
- Files: `README.md`
- No test: the unit changes documentation only, and no test reads this section of the README.
- Minimum code: In the section "Integration and end-to-end tests at the push" of `README.md`, replace the sentence "It refuses the push too when `HEAD` moves while the command runs, or when git cannot list the changed files." with two sentences: "It refuses the push too when `HEAD` moves while the command runs. When git fails after the command, for example when it cannot read `HEAD` or list the changed files, `cstack publish` exits with code 5 and pushes nothing." After the paragraph that starts with "At every push, the section of the checks", add this paragraph: "The `resolve-issue` skill runs this command only through `cstack publish`. Its review and its update of the branch skip `endToEnd` when they run the commands of `testCommands`." Change no other paragraph.
- Refactor: none.
- Commit message: docs: say that a failing git after the end-to-end tests exits with code 5
- Depends on: 2, 3

## Documentation duties

- README: applies, written to the section "Integration and end-to-end tests at the push" of `README.md`, by Unit 4.
- Manifest: applies, written to the meaning of code 5 in the entry of `cstack publish` in `cstack/src/manifest.ts`, by Unit 2.
- Decision record: does not apply. The exit codes follow the common meanings of `cstack/src/manifest.ts`, and no new structural decision comes with this ticket.
- Ticket comment: applies, written to #233 when the pull request is open. It names the new kind `tool failed`, the exit code 5, and the two guides that skip `testCommands.endToEnd`.
- Dependent tickets: applies. A comment on #228, which makes the release, says that the release notes must name the new exit code 5 of `cstack publish` when git fails after the integration and end-to-end tests.
- Specification page: does not apply, because US-2 of `docs/projects/prove-the-ticket-at-the-push.md` stays true.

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

Impact notes. `checkEndToEnd` and `EndToEndResult` are used only in `cstack/src/publish/end-to-end-tests.ts`, `cstack/src/commands/publish.ts` and `cstack/test/publish-end-to-end.test.ts`, all in the diff. No other caller or fixture depends on the result kinds. The manifest meaning of code 5 is checked only for non-empty text. The guides are read by the guide tests, which the unit 3 run covered. No `WHY:` or `DECISION:` comment conflicts with the change.

Reviewers. Correctness, security and conventions found nothing at confidence 80 or above. Simplicity found one cut: the two branches of `tool failed` and `refused` in `publish()` repeated the same output. It was fixed by merging them, with the same exit codes. Two older reads of `HEAD` without a check stay as a follow-up (see the non-blocking questions).

Independent review: none. The reviewer changed nothing and the whole test suite passed. It raised two judgment calls for the pull request body, both already follow-ups of this plan. First, `cstack/guides/resolve-issue/publish.md` still says that exit code 5 means that a push or a forge call failed, and it should also name a failing git after the end-to-end tests. Second, `publish()` reads `HEAD` before the end-to-end check without checking that git succeeded, so a failing read gives a "HEAD moved" message and exit code 1 instead of 5.

## Briefing

### What you should know about what was built

The branch does what the ticket asks. When git fails after the integration and end-to-end tests, `cstack publish` now exits with code 5 instead of 1 and pushes nothing, with `--checks-only` too. The review and update-branch guides now skip `testCommands.endToEnd`, and the README and the manifest say the same thing. I ran the four changed test files again (252 cases) and the type check, and everything passes. You have nothing more to decide before the pull request.

**What to watch.**

- In the pull request, the check of the old tests will show one old case that fails. It is the case "refuses when git cannot list the tracked files…", which the plan declares. Its version on `main` still expects a refusal. This is an information line, not a problem.
- The two new guide sentences only reach real runs with the next release (the ticket that makes the release, #228). Until then, runs read the guides of the installed cstack 0.6.0, so they can still start the end-to-end tests during the review and the update of the branch.
- One gap stays open, as planned. When git fails just before the check, the message still says that `HEAD` moved, with code 1. The follow-up ticket that you already accepted covers it.

**What changed since the plan.**

- After the review, the two stop paths in `publish()` became one, which returns 1 for a refusal and 5 for a failing git. The behaviour is the same as the plan.

#### Details

The build matches the approved plan in four units (29de4a2, 7a144fc, 211f8ca, 6b06d71), plus one review fix (ed75b66). `checkEndToEnd()` in `cstack/src/publish/end-to-end-tests.ts` now returns the kind `tool failed` when `git rev-parse --verify HEAD` or `git diff --name-only -z HEAD --` fails after the command passed. The message of the `rev-parse` failure is new, and the message of the `diff` failure keeps its words. Both end with the error output of git, passed through `redact()`. `publish()` in `cstack/src/commands/publish.ts` returns 5 for that kind, on a real push and with `--checks-only`, and still does not write the commit to `publish.json`. The manifest entry of `cstack publish` names "a git command after the integration and end-to-end tests" among the examples of code 5. Step 5 of `update-branch.md` and the test paragraph of `review.md` each gained the sentence "Skip `testCommands.endToEnd`, because `cstack publish` runs it before the push.", and the old sentences stayed, so `executor-bookkeeping.test.ts` stays green. On 2026-12-14 I ran `npx vitest run test/publish-end-to-end.test.ts test/publish.test.ts test/prompts.test.ts test/guides/executor-bookkeeping.test.ts` from `cstack/`: 4 files and 252 cases passed. `npm run typecheck` exited with 0. `origin/main` has not moved since the branch started, so no update of the branch is needed today.

The check of the old tests in `cstack publish` runs the `main` version of `cstack/test/publish-end-to-end.test.ts` on the new code. Its case "checkEndToEnd > refuses when git cannot list the tracked files after testCommands.endToEnd, and runs it in the root" expects `refused` and will fail there. The approved plan declares this case with a `- Changes test:` line in Unit 1, so the failure is reported as information and does not stop the push. If the developer sees any other old case fail in that section, it is a real problem.

Unit 1 also changed two type guards in existing cases of the same file, from `r.kind !== "refused"` to `r.kind === "none"` and `r.kind === "passed before"`. The new kind has no `line` field, so the type check needed the narrower guard. Vitest does not type-check, and the assertions did not change, so the `main` version of these cases still passes on the new code. They need no declaration.

The guides that a run follows come from the installed `cstack`, as the decision about the installed 0.6.0 says. So the two new guide sentences only take effect when the release of milestone P2 ships, through the ticket that makes the release (#228). The dependent-ticket comment on #228 names the new exit code 5. It does not name the guide change, but the release notes will list the merged pull request anyway. If nobody acts, runs before that release may still run `testCommands.endToEnd` up to three times, which is the slowness this ticket removes.

The read of `HEAD` at `cstack/src/commands/publish.ts` line 260, just before `checkEndToEnd()`, still keeps only the output of git. When it fails, `head` is empty and the slow tests still run. If git is still broken afterwards, `checkEndToEnd()` gives code 5. If git works again by then, it gives "HEAD moved from  to …" with code 1. The read after a failing full suite at line 249 has the same gap. Both stay for the follow-up that the user accepted on 2026-12-14, and they are already listed under "Non-blocking questions".

The review fix ed75b66 merged the two branches of `refused` and `tool failed` in `publish()` into one, which prints the same output and returns `endToEnd.kind === "refused" ? 1 : 5`. Unit 2 had asked for a separate branch. The exit codes, the output and the tests are the same, so this is a change of shape only.

Most questions of the question round are now resolved. Questions 1 to 3 were built as assumed. The result has the new kind `tool failed`. The `rev-parse` message has the shape of the `diff` message. The commit is not written to `publish.json`. Question 4 was built in the manifest, and question 5 in the README section "Integration and end-to-end tests at the push". The test of a failing `git rev-parse` uses `ref: refs/heads/missing` in `.git/HEAD`, as the user accepted, and the renamed case is declared under its old name. Questions 6 and 7, the two reads of `HEAD` in `publish()` and the sentence about code 5 in `cstack/guides/resolve-issue/publish.md` line 51, stay open and non-blocking, as follow-ups. The executor prompt (`cstack/skills/resolve-issue/agents/executor.md` line 45) tries once more after code 5, then returns a failed report, which fits a broken git. I found no new question after the build.

I checked security, data model lock-in, scale, failure modes and rollback, user-facing edge cases, operations and cost, reversibility and hidden coupling. I found nothing in security, data model lock-in, scale, operations and cost, reversibility or hidden coupling: `checkEndToEnd()` has no other caller, and a revert undoes every change.

## Non-blocking questions

- `publish()` reads `HEAD` twice without checking whether git failed: just before the end-to-end check, and after a failing full suite. A failing git there gives a wrong commit, not exit code 5. Should a follow-up ticket check both reads and exit with 5? For: the maintainer. Open, not needed for this ticket.
- The publish guide `cstack/guides/resolve-issue/publish.md` says that exit code 5 means that a push or a forge call failed. Its step, a failed report, also fits a failing git after the end-to-end tests, but the sentence names neither this case nor the other causes of code 5. Should a follow-up ticket list them? For: the maintainer. Open, not needed for this ticket.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: fix(cli): exit with code 5 when git fails after the integration and end-to-end tests

````markdown
## What this changes

`cstack publish` now exits with code 5, not 1, when git fails after the integration and end-to-end tests. This covers a failing `git rev-parse` of `HEAD` and a failing `git diff`. Nothing is pushed in that case. Code 1 stays for real refusals, such as a failing end-to-end command, a time limit, a moved `HEAD` or a changed tracked file.

To tell the two cases apart, `checkEndToEnd()` has a new kind of result named `tool failed`. It works the same way with `--checks-only`. The manifest entry of `cstack publish` and the README now name this case among the examples of code 5.

The review and the update of the branch of the `resolve-issue` skill no longer run `testCommands.endToEnd`. The guides `update-branch.md` and `review.md` each get one sentence that says to skip it, because `cstack publish` runs it before the push.

## Things to know

- The check of the old tests will show one old case as failing: "checkEndToEnd > refuses when git cannot list the tracked files after testCommands.endToEnd, and runs it in the root". Its version on `main` expects a refusal. The plan declares this change on purpose. It is information, not a problem.
- The two new guide sentences reach real runs only with the next release. Until then, runs read the guides of the installed `cstack`.
- After the review, the two stop branches in `publish()` became one. It returns 1 for a refusal and 5 for a failing tool.
- The plan file is `docs/plans/2026-12-14-233-exit-with-code-5-when-git-fails-after-the-end-to-end-tests.md`.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- `publish()` reads `HEAD` twice without checking whether git failed: just before the end-to-end check, and after a failing full suite. A failing git there gives a wrong commit, not exit code 5. Should a follow-up ticket check both reads and exit with 5? For: the maintainer.
- The publish guide `cstack/guides/resolve-issue/publish.md` says that exit code 5 means that a push or a forge call failed. Should a follow-up ticket list the other causes of code 5, including this one? For: the maintainer.

Fixes #233
````

## Documentation

- README: section "Integration and end-to-end tests at the push" of `README.md` (Unit 4).
- Manifest: meaning of code 5 in the entry of `cstack publish` in `cstack/src/manifest.ts` (Unit 2).
- Ticket comment on #233: saved as a waiting comment, posted by `cstack publish` once the pull request is open and green.
- Dependent ticket: comment on #228, https://github.com/gambitl/claude-code-stack/issues/228
- Decision record and specification page: do not apply.

## Executor notes

- The results of the independent reviewer and of the CTO advisor reached the coordinator instead of this executor, and the executor had to hand back an interim report each time before they were relayed.

## Hand-off log

- 2026-12-14, executor, build phase: moved #233 to in progress, built units 1 to 4 (29de4a2, 7a144fc, 211f8ca, 6b06d71).
- 2026-12-14, executor, ready phase: reviews, independent review, documentation and briefing done, pull request drafted. Executor notes: the coordinator relayed the results of the independent reviewer and the CTO advisor twice, because their reports did not reach this executor, and the plan file change of the advisor was committed by the executor.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

Nothing needs your answer before the plan. The two main choices are already taken, and the rest can be settled without you.

**I will do this unless you say no.**

- I add "a git command after the integration and end-to-end tests" to the examples of code 5 in the manifest entry of `cstack publish`. Today the text names only a push and a forge call, and nobody would think of git.
- I correct the sentence of the README (line 158) that says a failing git refuses the push, because it would become wrong. I add one sentence that says the review and the update of the branch no longer run these tests.
- In the tests, I break `git rev-parse` by pointing `HEAD` to a branch that does not exist, and not by writing garbage into `.git/HEAD`. I checked it: with a garbage `.git/HEAD`, git looks for a repository in the parent folders. When the temporary folder sits inside a repository, the command succeeds and the test checks the wrong case.
- I leave the two other reads of `HEAD` in `publish()` and the publish guide for a follow-up ticket. The reads come before the end-to-end tests, and the guide already gives the right step for code 5, a failed report.
- I rename the existing case that starts with "refuses when git cannot list", because it will no longer check a refusal. I declare it under its old name.

**I checked it myself.**

- `echo broken > .git/index` makes `git diff` fail but not `git rev-parse`, so each failure can be tested on its own.

**Good to know.**

- `checkEndToEnd()` runs git without the environment of `publish()`. A fake `git` on the `PATH` of the test is never called, so the test of `cstack publish` must break the repository from inside the end-to-end command.
- After code 5, the executor prompt tries once more. The commit is not remembered, so that second try runs the whole end-to-end suite again, up to ten minutes by default. This is correct, but slow.
- A new kind of result fails the type check until `publish()` handles it, so a forgotten branch cannot ship.

#### Details

All the main choices are locked. On 2026-12-14, the user decided that a failing git after the integration and end-to-end tests gives exit code 5. The user also decided that the review and update-branch guides skip `testCommands.endToEnd`. The brief asks for the same code 5 with `--checks-only`. Decision 5 of 2026-12-13 in epic #221 (a failing integration or end-to-end test refuses the push) still holds, because the new kind still stops the push. None of this is reopened. I keep the seven draft recommendations of "Open questions and answers" below, all non-blocking, with one refinement on the test command and one on the case title. No point of this block is blocking, and no question goes to anyone outside the conversation.

The draft recommendation 4, adding git to the examples of code 5 in the manifest, stands. The text at `cstack/src/manifest.ts` line 244 names a push, a forge call and a test file that could not run. `cstack/test/manifest.test.ts` only checks that each meaning is not empty, so the change is free. Ticket #226 changes other entries of the same file, so the change stays inside the entry of `cstack publish`. If nobody decides, the code still returns 5 and only the help text lags.

The draft recommendation 5, correcting `README.md` line 158, stands. The sentence "It refuses the push too when `HEAD` moves while the command runs, or when git cannot list the changed files." sits in a paragraph where a refusal means exit code 1. After this ticket the second half is wrong. The brief allows a change of the paragraphs of this ticket in the README. The new wording should keep the moved `HEAD` as a refusal with code 1 and give the failing git its own sentence with code 5. The sentence about the review and the update of the branch belongs to the same section, because that section is where a reader of `testCommands.endToEnd` looks.

The test command for a failing `git rev-parse` changes from the code mapping's `printf 'x\n' > .git/HEAD`. I checked in a scratch folder that a garbage `.git/HEAD` makes git treat `.git` as no repository, so it walks up the parent folders. Inside an outer repository, `git rev-parse --verify HEAD` then exited with 0 and printed the outer commit. Outside one, it exited with 128 and "not a git repository". So the result of the test would depend on where the temporary folder lives. Inside an outer repository, the check would see a moved `HEAD` and return `refused`, and the test would check the wrong case. Writing `ref: refs/heads/missing` into `.git/HEAD` keeps the repository valid, and `git rev-parse --verify HEAD` then fails with 128 and "Needed a single revision" wherever the folder is. I rejected setting `GIT_CEILING_DIRECTORIES`, because `checkEndToEnd()` ignores the environment that a test could pass.

I agree with draft recommendation 6, leaving the reads of `HEAD` at `cstack/src/commands/publish.ts` lines 249 and 260 for a follow-up. When line 260 fails, `head` is empty and the slow tests still run. If line 53 fails too, the new check gives code 5. If git works again by then, line 53 gives "HEAD moved from  to …" with code 1. That second case is rare, and the fix touches lines that ticket #226 may also move. I agree with draft recommendation 7 too. `cstack/guides/resolve-issue/publish.md` line 51 says "Exit code `5` means that a push or a forge call failed." and asks for a failed report, which is the right step for a broken git. The executor prompt (`cstack/skills/resolve-issue/agents/executor.md` line 45) says to try once more first, which is an existing difference between the two texts and not part of this ticket.

The existing case "refuses when git cannot list the tracked files after testCommands.endToEnd, and runs it in the root" of `cstack/test/publish-end-to-end.test.ts` (line 75, assertion at line 80) will expect the new kind. Its title should stop saying "refuses", or it will mislead the next reader. The `- Changes test:` line names the case as the report names it on `main`, so it keeps the old title, and the new title appears only in the Test line of the unit. The old-tests check of `cstack publish` then runs the `main` version of the file on the new code, and its old assertion fails there. That failure is information only, as `README.md` line 105 says, and it does not stop the push.

I checked in a scratch repository that `echo broken > .git/index` leaves `git rev-parse --verify HEAD` working (exit 0) and makes `git diff --name-only -z HEAD --` fail with 128 and "index file smaller than expected". So the existing break of the index tests the `git diff` path alone, and the new `HEAD` break tests the `git rev-parse` path alone.

`checkEndToEnd()` calls `runProgram()` with `{ cwd: o.root }` only (`cstack/src/publish/end-to-end-tests.ts` lines 53 and 60). `runProgram()` passes `options.env` to `spawnSync`, which is undefined here, so git comes from the process environment. `makePublishEnv()` puts its fake programs on the `PATH` of the environment that it passes to `publish()` (`cstack/test/helpers/publish-env.ts` line 182). A fake failing `git` placed there would never reach the end-to-end check, and the case would push or fail for another reason. The new case of `cstack/test/publish.test.ts` should therefore set `testCommands.endToEnd` to a command that breaks the repository, as the unit test does, and then check the exit code 5, the message and the empty push log of the bare remote.

A result of the new kind is not written to `publish.json`, as the draft recommendation 3 says. So when the executor retries once after code 5, as its prompt says, the whole end-to-end suite runs again before git fails a second time. The default time limit is ten minutes. That cost is right, because the earlier run did not finish its check, and a broken git is rare.

`publish()` reads `endToEnd.line` at `cstack/src/commands/publish.ts` line 270 and `endToEnd.pullRequestLine` later, after it handles only the `refused` kind. A new kind that holds only a message makes `npm run typecheck` fail until `publish()` handles it before those lines. `checkEndToEnd()` has no other caller in `cstack/src` or `cstack/test`, so nothing else needs the new kind.

The git error output that the new messages carry goes through `redact()`, as the message of `git diff` does today, so a URL with credentials does not leak. I checked security, data model lock-in, scale, failure modes and rollback, user-facing edge cases, operations and cost, reversibility and hidden coupling. I found nothing in data model lock-in, scale, operations and cost, or reversibility. The change is a local exit code, an internal result kind and two guide sentences, and a revert undoes all of them.

### Open questions and answers

The two main choices of this ticket were made by the user on 2026-12-14, before the run: exit code 5 for a failing git after the integration and end-to-end tests, and a review and an update of the branch that skip `testCommands.endToEnd`. The brief also asks that `cstack publish --checks-only` exits with 5 in the same case. None of these is asked again.

1. **How does `checkEndToEnd()` tell a failing tool from a refusal?** Non-blocking, answered as an assumption not asked. The ticket proposes a new kind of result. I recommend the kind `tool failed`, because the other kinds of `EndToEndResult` are short phrases too, such as `passed before`. Throwing a `PublishFailure` with code 5 would also work, but the test file checks the kind of the result, and a kind keeps `checkEndToEnd()` free of exit codes.
2. **What does the message of a failing `git rev-parse` say?** Non-blocking, answered as an assumption not asked. Today it says that `HEAD` moved to an empty commit, which is wrong. I recommend a message in the shape of the message of `git diff`, which says what git could not do and that nothing was pushed.
3. **Does the commit go to `publish.json` when git fails after the command passed?** Non-blocking, answered as an assumption not asked. I recommend no, as for a refusal today. The check did not finish, so the next call must run the command again.
4. **Does the description of code 5 in the manifest entry of `cstack publish` need the new case?** Non-blocking. The ticket asks to add it only when the text does not cover the case. The text names a push and a forge call as examples, and a reader would not think of git after the tests. I recommend adding "a git command after the integration and end-to-end tests" to the examples. I will do this unless the user says no.
5. **Does the README change?** Non-blocking. Line 158 of `README.md` says that a failing git refuses the push, and a refusal exits with 1 in that paragraph. After this ticket, the sentence is wrong. I recommend correcting it, and adding one sentence that the review and the update of the branch of the `resolve-issue` skill skip the command. I will do this unless the user says no.
6. **Do the two reads of `HEAD` in `publish()` itself change too?** Non-blocking. Line 260 reads `HEAD` just before the end-to-end check, and line 249 reads it after a failing full suite. Neither checks whether git failed. They come before the end-to-end tests, so they are outside this ticket. I recommend leaving them for a follow-up ticket. Open, not needed for this ticket.
7. **Does the publish guide change?** Non-blocking. Line 51 of `publish.md` says that exit code 5 means a failed push or forge call. The step it gives, a failed report, also fits a failing git, and the sentence already leaves out other causes of code 5. Ticket #226 may change this guide too. I recommend leaving it for a follow-up. Open, not needed for this ticket.

The ticket has one negative criterion, about the push that never happens, and no blocking question.

**Answers of the user.** The question round went to the user through the coordinator on 2026-12-14, with six questions. The user picked the recommended option of each one. Question 4 above is "accepted": the manifest names the new example of code 5. Question 5 is "accepted": the README sentence is corrected, and one sentence about the review and the update of the branch is added. Questions 6 and 7 are "accepted": both stay for a follow-up ticket. The advisor added two points, and the user accepted both. A test breaks `git rev-parse` with `ref: refs/heads/missing` in `.git/HEAD`, and the existing case of a failing `git diff` gets a new title and a declaration under its old name. The user also accepted the list of negative criteria. Questions 1 to 3 stay as assumptions not asked, because the user did not object to the short version that described them.

### Architecture options

There was no real choice of architecture, so no blueprint was drawn. The approach is written under `## Architecture`. No new decision since the question round, apart from the word-for-word sentences and texts that the units give.
