# Plan: #224 — P1-2: Run the integration and end-to-end tests at the push

Format: cstack-plan/3
Written by: cstack 0.6.0
Date: 2026-12-14
Ticket: https://github.com/gambitl/claude-code-stack/issues/224
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/prove-the-ticket-at-the-push.md`), ADRs in `docs/decisions/`
Branch: gambitl/integration-tests-at-push
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-14T10:05:40+01:00
Ready for review at: 2026-12-14T10:47:35+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** When the repository has tests that check the product as a whole, `cstack publish` runs them before it pushes the branch.

- **What the title means**: An integration test checks that several parts of the product work together. An end-to-end test runs the product the way a user does. The push is the moment when `cstack publish` sends the branch to GitHub or GitLab.
- **Why we are doing it**: The unit tests of a ticket check small pieces one by one. A bug between two pieces can pass all of them. Running the broader tests at the push catches it before the review.
- **For the user**: Each pull request says whether these tests ran and passed, or that the repository has none.

**Goal.** A new optional field of `.cstack/settings.json` names the command of the integration and end-to-end tests. `cstack publish` runs it on the new code before each push, and it refuses the push when the command fails. Greenfield: no setting and no code knows these tests yet.

### Where things are today (read first)

* **The settings**: `cstack/src/settings.ts` → `TestCommands` (line 35) and `TEST_KEYS = ["all", "file", "report"]` (78). `checkTestCommand()` (120-142) checks each command, and lines 277-306 check `testCommands`. The setting `integration` (39, 58, 243-247) chooses between a merge and a rebase. It has nothing to do with tests, so the new field needs another name.
* **The example settings**: `cstack/skills/resolve-issue/templates/settings.json`. The README describes `testCommands` in its section "A test report per case" (from line 109).
* **The full suite in publish**: `cstack/src/commands/publish.ts` line 237 runs `testCommands.all`. A failure returns exit code 1 (245), which is `EXIT.refused` in `cstack/src/manifest.ts` (7). The exit codes of `cstack publish` are at `manifest.ts` 238-248. A settings error exits with 3 (`publish.ts` 336-338). `cstack doctor` does not read the settings.
* **The contract with #223**: #223 writes the section of the pull request and the summary lines of the checks. It also adds an option that runs the checks without pushing. This ticket adds one line to that section, and its command runs under that option too. If this ticket merges first, #223 keeps its line.
* **Tests**: `cstack/test/settings.test.ts`, and `cstack/test/publish.test.ts` ("brings the branch up to date and runs the tests" at 448).
* **Specification**: US-2 of `docs/projects/prove-the-ticket-at-the-push.md`.

### Scope

1. Add an optional field to `testCommands` for the command of the integration and end-to-end tests. Check it with `checkTestCommand()`, like `all`. Choose a name that cannot be confused with the setting `integration`.
2. In `cstack publish`, run that command on the new code at every push, after the full suite. Refuse the push with exit code 1 when it fails.
3. When the field is absent, print a line that says the repository has no integration or end-to-end test, and add that line to the pull request.
4. Describe the field in the settings template and in the README.
5. Leave the field unset in the `.cstack/settings.json` of this repository. Step 9 of the roadmap decides whether this repository needs one.

### Acceptance (TDD)

* `cstack/test/settings.test.ts`: a settings file with the new field is accepted. A wrong value, such as a number or a command that holds `{file}`, is refused with exit code 3.
* `cstack/test/publish.test.ts`: with the field set, a failing command refuses the push with exit code 1, and a passing command lets the push go on. Without the field, the output and the pull request say that the repository has none.
* Once #223 has merged, the option that runs the checks without pushing also runs this command.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: a failing integration or end-to-end command never lets the push through.

**Size: S** · Blocked by: none · Feeds: #228


### Decisions already taken upstream

The parent epic is #221, "Epic: Prove the ticket at the push" (https://github.com/gambitl/claude-code-stack/issues/221). Its specification page is `docs/projects/prove-the-ticket-at-the-push.md`, and this ticket carries its user story US-2. The section "Open questions and decisions" of the epic holds this block, copied word for word:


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


The block names these ADRs. ADR-MFR-A, "Results of the baseline measure", is accepted, at `docs/decisions/ADR-MFR-A-results-of-the-baseline-measure.md`. ADR-PVL-A, "How cstack checks a changed test", is accepted, at `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`. ADR-PVL-C, "Which old tests the publish step runs", is accepted, at `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`. ADR-RLC-A, "Version 3 of the plan format", is accepted, at `docs/decisions/ADR-RLC-A-plan-format-version-3.md`. ADR-PTP-A, "What proves a ticket at the push", does not exist yet, and ticket #223 creates it in milestone P1. ADR-PTP-B and ADR-PTP-C come in milestones P2 and P3.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. A wrong value, such as a number or a command that holds `{file}`, is refused with exit code 3.
2. With the field set, a failing command refuses the push with exit code 1, and a passing command lets the push go on.
3. Negative: a failing integration or end-to-end command never lets the push through.

## Dependencies

clear

## Code mapping

The ticket's file map is still right on `main` at 276a25b, so no wider exploration was needed.

**The settings.** `cstack/src/settings.ts` defines `TestCommands` as `{ all: string; file?: string; report?: "junit" }` at line 35. `TEST_KEYS` at line 78 lists the keys that `testCommands` accepts, and `checkObjectKeys()` refuses any other key with "unknown key". `checkTestCommand()` (lines 120-142) refuses a value that is not a non-empty one-line string, a value that holds `{file}` when it is not the `file` command, and a command whose first word is in `forbiddenTools`. The block at lines 277-306 checks `all` and `file` in a loop over `["all", "file"]`, then the `{report}` rules. It keeps the object with `set("testCommands", { ...o })`, so a new key that passes the checks reaches `settings.values.testCommands` as it is. The `{report}` rule refuses `{report}` in `all`. A new command that runs the whole product should get the same rule, because a report path only reaches the command for one file. `settingsBlock()` in `cstack/src/settings-block.ts` prints `testCommands` as JSON, so `cstack next` shows the new key with no change.

**The settings version rule.** ADR-SIC-D says that a new key keeps version 1 of the settings format, and that a renamed key moves the format to version 2. So the name of the new field is hard to change once it ships. README line 33 also says that an older `cstack` refuses a key that it does not know. So a repository that sets the new field needs every computer to run the release that ships it.

**The publish command.** `cstack/src/commands/publish.ts` reads the settings once at line 203. A settings error exits with 3 at lines 336-338, so a wrong value of the new field stops `cstack publish` before any work. The order of the steps today is: the markers and the broken rules (lines 204-219), the forge (220-224), the update of the branch and the full suite (230-249), the check of gone commits (252-256), the old tests (257-275), the push (276-283), the creation of the pull request (284-294), the checks of the forge, and the waiting comments. The full suite runs only when the update changed the branch or a test marker is left (line 232). That happens before the first push or after a failed run. A failure of the full suite writes the test marker and returns 1 (lines 238-245), with the last 40 lines of the output passed through `redact()`. The body of the pull request is written only when `cstack publish` creates the pull request (line 291). It is the body of the plan, followed by `old.section` when that section is not empty. Nothing edits the body of an existing pull request today. The summary lines of the old tests come from `oldTestLines()` in `cstack/src/audit/old-tests.ts`, and they start with `publish: old tests:`.

**Running a command.** `runTests(root, script, undefined)` in `cstack/src/test-run.ts` runs a script with `/bin/sh -c` from the repository root, with a timeout of ten minutes by default (`DEFAULT_TEST_TIMEOUT_MS`). It returns the exit code, `timedOut` and the last megabyte of output. `testScript()` picks `all` or `file`, so the new command is passed as its own script.

**Callers of the test commands.** `testScript(settings.testCommands)` is also called by `cstack/src/commands/report-submit.ts` line 102, which runs only `all`. The unit commands and `cstack/src/publish/old-tests.ts` read `file` and `report`. None of them reads the whole object in a way that a new key would break. Two guides say to run "the commands of the `testCommands` setting": `cstack/guides/resolve-issue/update-branch.md` step 5 and `cstack/guides/resolve-issue/review.md` line 43. Once the new field exists, these guides also run the integration and end-to-end command. This ticket does not change those guides.

**The settings template.** `cstack/skills/resolve-issue/templates/settings.json` holds only JSON, which has no comments. Two cases of `cstack/test/settings.test.ts` read it. "the example settings file > is accepted, equals the defaults and holds every key except testCommands and review" checks the top keys. "the example settings file > the example settings file declares the vitest commands with a per-case report" checks `testCommands` with `toEqual`, so a new key in the template changes that case. `cstack/test/skills-package.test.ts` line 55 checks that the template ships. The case "the settings file of this repository > holds only version and testCommands and is read without an error" reads the `.cstack/settings.json` of this repository, which this ticket leaves unchanged.

**The README.** The section "A test report per case" (lines 109-141) describes `testCommands`. The paragraph of `cstack publish` in the list of commands belongs to ticket #223, so this ticket does not change it.

**Tests and fakes.** `cstack/test/publish.test.ts` builds each case with `makePublishEnv()` from `cstack/test/helpers/publish-env.ts`. That helper makes a temporary repository, a bare remote, a fake clock, and fake `gh`, `glab` and `ssh` programs that answer from a scenario. The block "cstack publish brings the branch up to date and runs the tests" (from line 448) commits a settings file with a local `settings(env, value)` helper and uses shell commands such as `touch tests-ran` and `echo boom-line; exit 1` as test commands. `env.bodies()` returns the bodies that the fake `gh pr create` received, so a case can read the body of the new pull request. `cstack/test/settings.test.ts` uses `repo(content)` and `refusal(root)` to check a refusal and its path.

**Risks.** `cstack/src/commands/publish.ts` changed in 10 of its last commits, always with `cstack/test/publish.test.ts`. Ticket #223 changes both files at the same time as this ticket, and it rewrites the section of the pull request, the summary lines and the start of `publish()` for its option that runs the checks without pushing. So this ticket keeps its change of `publish()` small and in one place, right after the full suite. `cstack/src/settings.ts` was fixed after review twice (96df1fd and a81f794), both times for hostile values, so the new field goes through `checkTestCommand()` like `all`.

**Governing decisions.** ADR-SIC-D fixes the version rule of the settings file. Decision 5 of 2026-12-13 of the epic says that a failing integration or end-to-end test refuses the push. Decision 6 says that the checks run at every push. Decision 9 gives `cstack publish` an option that runs the checks and stops before the forge, and ticket #223 builds it. The only `WHY:` comment in the part of `publish()` that this ticket touches is at line 251. It says that the check of gone commits must stay after the tests of the update, so that a refusal never leaves the rebased code untested.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `testCommands` accepts only the keys `all`, `file` and `report` today. Source: `cstack/src/settings.ts`, line 78: "const TEST_KEYS = ["all", "file", "report"];"
- The type of `testCommands` has no field for integration or end-to-end tests. Source: `cstack/src/settings.ts`, line 35: "export type TestCommands = { all: string; file?: string; report?: "junit" };"
- The setting `integration` chooses between a merge and a rebase. Source: `cstack/src/settings.ts`, line 39: "integration: "merge" | "rebase";"
- A new key keeps version 1 of the settings format, and a renamed key moves it to version 2. Source: `docs/decisions/ADR-SIC-D-settings-file-and-review-model.md`, line 30: "A new key keeps version 1. A key that is renamed, removed or changed in meaning moves the format to version 2."
- An older `cstack` refuses a settings key that it does not know. Source: `README.md`, line 33: "An older `cstack` also refuses a settings key that it does not know."
- The full suite runs only when the update changed the branch or a test marker is left. Source: `cstack/src/commands/publish.ts`, line 232: "if (updated || readTestMarker(folder) !== undefined) {"
- The full suite runs `testCommands.all` with `runTests()` and no test file. Source: `cstack/src/commands/publish.ts`, line 237: "const tests = await runTests(located.root, testScript(settings.testCommands), undefined);"
- A failure of the full suite returns exit code 1 before any push. Source: `cstack/src/commands/publish.ts`, line 245: "return 1;"
- The body of the pull request is written only when `cstack publish` creates the pull request, as the plan body followed by the section of the old tests. Source: `cstack/src/commands/publish.ts`, line 291: "body: old.section === "" ? plan.pullRequest!.body"
- A settings error makes `cstack publish` exit with 3. Source: `cstack/src/commands/publish.ts`, line 338: "return 3;"
- A test run stops after ten minutes by default. Source: `cstack/src/test-run.ts`, line 9: "export const DEFAULT_TEST_TIMEOUT_MS = 600_000;"
- The guide of the update-branch phase runs every command of `testCommands` again. Source: `cstack/guides/resolve-issue/update-branch.md`, line 16: "5. Run the commands of the `testCommands` setting again."
- A case of the settings tests compares the `testCommands` of the template with `toEqual`, so a new key in the template changes that case. Source: `cstack/test/settings.test.ts`, line 284: "expect(parsed.testCommands).toEqual({"
- The rule of `cstack publish` against uncommitted changes ignores untracked files, so the reports and builds that tests leave do not block the next push. Source: `cstack/src/commands/publish.ts`, line 100: "git(["status", "--porcelain=v1", "-z", "--untracked-files=no"])"
- `runTests()` kills the process group of a test command only when the command reaches its time limit. Source: `cstack/src/test-run.ts`, line 140: "killGroup(child.pid, "SIGKILL");"
- The check of the old tests applies its temporary patches with `git apply --check`, which fails when a tracked file changed under it. Source: `cstack/src/temporary-patch.ts`, line 286: "const checked = spawnSync("git", ["apply", "--check", "--recount", "-"], { cwd: root, encoding: "utf8", input: o.patch });"
- `cstack publish` reads the settings from the working copy of the branch. Source: `cstack/src/settings.ts`, line 183: "const file = join(root, ".cstack", "settings.json");"
- The publish record already keeps the result of the check of the old tests, so it can keep one more result. Source: `cstack/src/run-state.ts`, line 87: "oldTests?: OldTestsRecord;"

## Decisions

- The new field of `testCommands` gets a name that nobody can confuse with the setting `integration`. That setting chooses between a merge and a rebase, and it has nothing to do with tests. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Ticket #223 runs at the same time as this ticket, in its own worktree and its own pull request. It owns the section of the pull request and the summary lines of the checks. This ticket adds only one line to them. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If this pull request merges before #223, add the line of this ticket to the section of the pull request as it exists on `main`. Ticket #223 keeps that line when it rewrites the section. (2026-12-14, from the brief of the run) Built by Unit 4: cstack publish runs the integration and end-to-end tests > says in the output and in the body of the new pull request that the repository has no integration or end-to-end test
- If #223 merges first, the `update-branch` phase brings its new section and its option that runs the checks without pushing. Then make that option run the command of this ticket too. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Tickets #223 and #224 both change `cstack/src/commands/publish.ts` and `cstack/test/publish.test.ts`. Keep the change of `publish()` to the steps of this ticket, so that the change of #223 merges cleanly. Before you change a part that #223 owns, ask the coordinator. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Change only the files of this ticket. They are `cstack/src/settings.ts`, `cstack/src/commands/publish.ts`, the settings template `cstack/skills/resolve-issue/templates/settings.json`, the section about `testCommands` in `README.md`, and their tests. In `cstack/src/manifest.ts` and `README.md`, change only the entries and the paragraphs of this ticket. The user later allowed two more files, `cstack/src/run-state.ts` and `cstack/src/test-run.ts`, as the lines below say. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Leave the new field unset in the `.cstack/settings.json` of this repository, and never change that file in this branch. Step 9 of the roadmap decides whether this repository needs the field. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Do not change the version in `cstack/package.json` or `cstack/package-lock.json`. Do not add a runtime dependency. Ticket #228 makes the release after milestone P2. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Do not remove the unit commands or their checks, because ticket #226 removes them in milestone P2. New code must not depend on a part that #226 will delete. When you reuse a helper from a file of the unit commands, move it to a shared file. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Do not change the plan format, which stays `cstack-plan/3` in this wave. Ticket #227 moves it to version 4 in milestone P2. If this ticket seems to need a change of the format, put it to the user as a blocking question. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The run uses the installed `cstack` 0.6.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints, not the guides of this worktree. The units run one after the other, and the plan file stays in format `cstack-plan/3`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The retrospective lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-14, from the brief of the run) Not a behaviour rule.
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
- If the run stops on a usage limit, resume the same executor with its context when you can. Never start a second executor on the same branch. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Report with `worker_done` once the run ends, whatever the ending. Say the outcome in one sentence, give the path of the retrospective, and say what the user still has to do. Stay available afterwards, because the coordinator may ask for an update of the branch after another pull request merges. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The new command must not hold the placeholder `{file}` or `{report}`, like `testCommands.all`, because it runs the whole product and gets no test file and no report path. (2026-12-14, an assumption not asked) Built by Unit 1: readSettings value rules > refuses a testCommands.endToEnd that is a number, or that holds {file} or {report}, with the path of the key
- When the new command fails or reaches its time limit, `cstack publish` prints the last 40 lines of its output with the credentials of a URL hidden, as it does for the full suite. It writes no test marker, because the command runs at every push anyway. (2026-12-14, an assumption not asked) Built by Unit 3: checkEndToEnd > refuses when testCommands.endToEnd fails, with the end of its output and the credentials of a URL hidden
- The README says that the first release after 0.6.0 is the first that ships the new field, and that an older `cstack` refuses a settings file that holds it. (2026-12-14, an assumption not asked) Not a behaviour rule.
- The new field of `testCommands` is called `endToEnd`. It names the command that runs the integration and end-to-end tests. (2026-12-14, the user, through the coordinator) Built by Unit 1: readSettings value rules > accepts testCommands.endToEnd and testCommands.endToEndTimeoutMinutes and gives them back
- The settings template `cstack/skills/resolve-issue/templates/settings.json` stays unchanged. Only the README describes the new field. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- `cstack publish` keeps in `publish.json` the commit on which the `endToEnd` command last passed. When `HEAD` is that same commit, it does not run the command again, and its line says that the command passed on that commit. The user allowed this ticket to add the field to `PublishRecord` in `cstack/src/run-state.ts` for it. (2026-12-14, the user, through the coordinator) Built by Unit 4: cstack publish runs the integration and end-to-end tests > keeps the commit where testCommands.endToEnd passed in publish.json, and does not run it again on the next call
- After the `endToEnd` command ends, `cstack publish` checks that no file tracked by git changed. When one changed, it refuses the push with exit code 1 and names each changed file. (2026-12-14, the user, through the coordinator) Built by Unit 3: checkEndToEnd > refuses and names each tracked file that testCommands.endToEnd changed
- When the `endToEnd` command ends, `cstack` stops every process that the command left running in its process group. This applies to that command only. The user allowed this ticket to change `cstack/src/test-run.ts` for it. (2026-12-14, the user, through the coordinator) Built by Unit 3: checkEndToEnd > stops a process that testCommands.endToEnd leaves running
- The time limit of the `endToEnd` command is set by an optional key, `testCommands.endToEndTimeoutMinutes`. Its value is a whole number of minutes of at least 1, and the default is 10. A run that reaches the limit refuses the push with exit code 1, like a failure. The limit of the full suite does not change. (2026-12-14, the user, through the coordinator) Built by Unit 3: checkEndToEnd > refuses when testCommands.endToEnd reaches testCommands.endToEndTimeoutMinutes, and names the limit
- `testCommands.endToEndTimeoutMinutes` without `testCommands.endToEnd` is refused, like `testCommands.report` without `testCommands.file`, because a limit with no command does nothing. (2026-12-14, an assumption not asked) Built by Unit 1: readSettings value rules > refuses testCommands.endToEndTimeoutMinutes without testCommands.endToEnd
- The pull request gets one line about the integration and end-to-end tests in both cases. One line says that they passed, and the other says that the repository has none. A line with the same meaning also goes to the output of `cstack publish`. (2026-12-14, the user, through the coordinator) Built by Unit 4: cstack publish runs the integration and end-to-end tests > pushes once when testCommands.endToEnd passes, and says so in the output and in the body of the new pull request
- The user accepted the three negative criteria of the ticket and the checked fact that the rule against uncommitted changes ignores untracked files. (2026-12-14, the user, through the coordinator) Not a behaviour rule.

- `testCommands.endToEndTimeoutMinutes` accepts whole numbers from 1 to 1440 only. A Node timer longer than about 24 days fires at once, so an upper limit keeps a large value from stopping the command at its start. (2026-12-14, an assumption not asked) Built by Unit 1: readSettings value rules > refuses a testCommands.endToEndTimeoutMinutes that is not a whole number from 1 to 1440
- `cstack publish` runs the `endToEnd` command right after the block of the full suite, and before the check of gone commits and the old tests. It runs it at every call that passes the rules, except on a commit where it already passed. (2026-12-14, an assumption not asked) Built by Unit 4: cstack publish runs the integration and end-to-end tests > runs testCommands.endToEnd after the full suite of an update
- The code that decides, runs and reports the `endToEnd` command lives in a new module, `cstack/src/publish/end-to-end-tests.ts`, with one function `checkEndToEnd()`. `publish()` only calls it, so `cstack/src/commands/publish.ts` changes in a few lines and the option of #223 can call the same function. (2026-12-14, an assumption not asked) Not a behaviour rule.
- The line about the integration and end-to-end tests goes at the end of the body of a new pull request, after the section of the old tests, as its own paragraph. On `main` today, nothing updates the body of an existing pull request, and #223 changes that. (2026-12-14, an assumption not asked) Built by Unit 4: cstack publish runs the integration and end-to-end tests > says in the output and in the body of the new pull request that the repository has no integration or end-to-end test
- The user accepted both declared changes of existing tests in `cstack/test/publish.test.ts`, the GitHub case and the GitLab case that compare the body of a new pull request, and approved the plan. (2026-12-14, the user, through the coordinator) Not a behaviour rule.

## Architecture

The change is small and the approach is locked. Unit 1 teaches `readSettings()` the two new keys of `testCommands`. Unit 2 gives `runTests()` an option that stops the processes a command leaves running. Unit 3 puts the whole step in a new module, `cstack/src/publish/end-to-end-tests.ts`, with one function `checkEndToEnd()` that decides, runs and reports. Unit 4 calls that function in `publish()` right after the full suite, keeps the passed commit in `publish.json`, and adds the line of the function to the body of a new pull request. So `cstack/src/commands/publish.ts` changes in a few lines, and the option of ticket #223 that runs the checks without pushing can call the same function. Unit 5 describes the keys in the README.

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

### Unit 1: Accept testCommands.endToEnd and testCommands.endToEndTimeoutMinutes in the settings
- Files: `cstack/src/settings.ts`, `cstack/test/settings.test.ts`
- Test: `cstack/test/settings.test.ts`: readSettings value rules > accepts testCommands.endToEnd and testCommands.endToEndTimeoutMinutes and gives them back
- Test: `cstack/test/settings.test.ts`: readSettings value rules > refuses a testCommands.endToEnd that is a number, or that holds {file} or {report}, with the path of the key
- Test: `cstack/test/settings.test.ts`: readSettings value rules > refuses a testCommands.endToEndTimeoutMinutes that is not a whole number from 1 to 1440
- Test: `cstack/test/settings.test.ts`: readSettings value rules > refuses testCommands.endToEndTimeoutMinutes without testCommands.endToEnd
- Negative criterion 1: readSettings value rules > refuses a testCommands.endToEnd that is a number, or that holds {file} or {report}, with the path of the key
- Minimum code: In `cstack/src/settings.ts`, add `endToEnd?: string` and `endToEndTimeoutMinutes?: number` to `TestCommands`, and add both keys to `TEST_KEYS`. Check `endToEnd` with `checkTestCommand()` exactly like `all`, by adding it to the loop over `["all", "file"]`. Refuse `{report}` in `endToEnd` with the same rule and the same words as for `all`, at the path `testCommands.endToEnd`: "must not contain {report}. Put a command for a report in testCommands.file". Refuse an `endToEndTimeoutMinutes` that is not an integer from 1 to 1440, at the path `testCommands.endToEndTimeoutMinutes`, with the text `must be a whole number of minutes from 1 to 1440, not ${quote(v)}`. Refuse `endToEndTimeoutMinutes` without `endToEnd`, at the path `testCommands.endToEndTimeoutMinutes`, with the text "needs testCommands.endToEnd, because the time limit applies to that command". Each refusal sets `ok = false`, so the settings keep no `testCommands` when one of them fails.
- Refactor: none.
- Commit message: feat(cli): accept testCommands.endToEnd and its time limit in the settings
- Depends on: none

The first case reads a file with `testCommands` `{ all: "npm test", endToEnd: "npm run e2e", endToEndTimeoutMinutes: 20 }` and checks that `values.testCommands` equals that object and that its source is "file". The second case checks three files: `endToEnd: 5` gives the text "must be a non-empty one-line command with no control character, not 5", `endToEnd: "e2e {file}"` gives "must not contain {file}. Put a command for one file in testCommands.file", and `endToEnd: "e2e {report}"` gives the text of the `{report}` rule above. Each problem has the path `testCommands.endToEnd`. The third case checks `0`, `1.5`, `1441` and `"20"`, and accepts `1` and `1440` in the same case. The fourth case checks the path and the text of that refusal.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "readSettings value rules > refuses review.agent \"my agent\"", "readSettings value rules > refuses review.agent \"Claude\"", "readSettings value rules > refuses review.agent \"a;b\"", "readSettings value rules > refuses review.agent \"1abc\"", "readSettings value rules > refuses review.agent \"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\"", "readSettings value rules > refuses review.model \"a b\"", "readSettings value rules > refuses review.model \"a\\\"b\"", "readSettings value rules > refuses review.model \"a$b\"", "readSettings value rules > refuses review.model \"a;b\"", "readSettings value rules > refuses review.model \"\"", and 13 more.

### Unit 2: Let runTests stop the processes that a command leaves running
- Files: `cstack/src/test-run.ts`, `cstack/test/test-run.test.ts`
- Test: `cstack/test/test-run.test.ts`: runTests > stops the processes that the script left running in its group when the option stopLeftovers is set
- Minimum code: In `cstack/src/test-run.ts`, add `stopLeftovers?: boolean` to the options of `runTests()`. When it is true and the run did not reach its timeout, call `killGroup(child.pid, "SIGKILL")` once the shell has ended, before the function returns. Without the option, nothing changes for the other callers.
- Refactor: none.
- Commit message: feat(cli): let runTests stop the processes that a test command leaves running
- Depends on: none

The case runs `sleep 30 & echo $! > pid` with the option, so the shell ends at once and leaves `sleep` running. It checks that the exit code is 0, then that the pid of `sleep` is gone within two seconds, as the case "kills the whole process group at the timeout" does. It kills the pid in a `finally` block, so a failing run of the case leaves nothing behind.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "testScript > replaces {report} with \"$2\" and {file} with \"$1\", and never writes a real path".

### Unit 3: Run testCommands.endToEnd in a function of its own
- Files: `cstack/src/publish/end-to-end-tests.ts`, `cstack/test/publish-end-to-end.test.ts`
- Test: `cstack/test/publish-end-to-end.test.ts`: checkEndToEnd > says that the repository has no integration or end-to-end test when testCommands.endToEnd is not set, and runs nothing
- Test: `cstack/test/publish-end-to-end.test.ts`: checkEndToEnd > runs testCommands.endToEnd from the root and gives the lines of a pass with the short commit
- Test: `cstack/test/publish-end-to-end.test.ts`: checkEndToEnd > refuses when testCommands.endToEnd fails, with the end of its output and the credentials of a URL hidden
- Test: `cstack/test/publish-end-to-end.test.ts`: checkEndToEnd > refuses when testCommands.endToEnd reaches testCommands.endToEndTimeoutMinutes, and names the limit
- Test: `cstack/test/publish-end-to-end.test.ts`: checkEndToEnd > refuses and names each tracked file that testCommands.endToEnd changed
- Test: `cstack/test/publish-end-to-end.test.ts`: checkEndToEnd > does not run testCommands.endToEnd again on the commit where it already passed, and says so
- Test: `cstack/test/publish-end-to-end.test.ts`: checkEndToEnd > stops a process that testCommands.endToEnd leaves running
- Negative criterion 3: checkEndToEnd > refuses when testCommands.endToEnd fails, with the end of its output and the credentials of a URL hidden
- Minimum code: Create `cstack/src/publish/end-to-end-tests.ts` with one exported async function `checkEndToEnd(o: { root: string; commands: TestCommands | undefined; head: string; passedOn: string | undefined; minuteMs?: number })`. `head` is the full hash of `HEAD`. `passedOn` is the commit that `publish.json` keeps. `minuteMs` is 60000 by default, and only tests pass a smaller value. The function returns either `{ kind: "none" | "passed" | "passed before", line: string, pullRequestLine: string }`, where a pass also carries `commit: string`, or `{ kind: "refused", message: string }`. The rules come in this order. Without `commands?.endToEnd`, it runs nothing and gives "none". When `passedOn === head`, it runs nothing and gives "passed before". Otherwise it runs `runTests(root, commands.endToEnd, undefined, (commands.endToEndTimeoutMinutes ?? 10) * minuteMs, { stopLeftovers: true })`. A timeout or a non-zero exit code gives "refused". After an exit code of 0, it lists the tracked files that differ from `HEAD` with `git diff --name-only -z HEAD --`, through `runProgram()` of `cstack/src/publish/program.ts`, with `cwd: root`. When that list is not empty, it gives "refused". Otherwise it gives "passed" with `commit: head`. The texts are listed below, word for word. `<short>` is the first seven characters of `head`.
- Refactor: none.
- Commit message: feat(cli): run testCommands.endToEnd and check what it leaves behind
- Depends on: 1, 2

The texts of `checkEndToEnd()`, word for word:

- `line` of "none": `publish: integration and end-to-end tests: none, because .cstack/settings.json has no testCommands.endToEnd`
- `pullRequestLine` of "none": ``This repository has no integration or end-to-end test, because `.cstack/settings.json` has no `testCommands.endToEnd`.``
- `line` of "passed": `publish: integration and end-to-end tests: passed on commit <short>`
- `line` of "passed before": `publish: integration and end-to-end tests: passed on commit <short> in an earlier run, so they did not run again`
- `pullRequestLine` of "passed" and of "passed before": ``The integration and end-to-end tests of `testCommands.endToEnd` passed on commit `<short>` before the push.``
- `message` of a failure: `The integration and end-to-end tests failed, so nothing was pushed. Fix them, commit, and run cstack publish again.`, then a line break, then `redact(lastLines(run.output))`.
- `message` of a timeout: `The integration and end-to-end tests reached their time limit of <n> minute(s), so nothing was pushed. Raise testCommands.endToEndTimeoutMinutes in .cstack/settings.json if they need more time.`, then a line break, then `redact(lastLines(run.output))`. `<n>` is `commands.endToEndTimeoutMinutes ?? 10`.
- `message` of changed files: `The integration and end-to-end tests changed these tracked files, so nothing was pushed: <files>. Commit them or put them back, then run cstack publish again.` `<files>` is the list of paths joined with ", ".

The test file imports `checkEndToEnd` with a dynamic `import()` inside each case, because the module does not exist before this unit. Each case makes its own temporary git repository with one commit, with `makeRepo()` and `commitFiles()` of `cstack/test/helpers/plan-repo.ts`, and passes the full hash of its `HEAD`. The timeout case uses `endToEndTimeoutMinutes: 1`, `minuteMs: 200` and the command `sleep 5`, and checks the words "time limit of 1 minute(s)". The tracked-file case changes a committed file from the command and checks that the message names it. The case of a pass checks that a file that the command touches exists, so the command ran from the root. The case of "none" checks both `commands` undefined and `commands` without `endToEnd`, and checks that the `all` command did not run. The case of "passed before" uses a command that would fail, and checks that the result is still a pass. The leftover case runs `sleep 30 & echo $! > pid` and checks that the pid is gone within two seconds.

### Unit 4: Run the integration and end-to-end tests in cstack publish before the push
- Files: `cstack/src/commands/publish.ts`, `cstack/src/run-state.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish runs the integration and end-to-end tests > refuses the push with 1 when testCommands.endToEnd fails, and pushes nothing
- Test: `cstack/test/publish.test.ts`: cstack publish runs the integration and end-to-end tests > pushes once when testCommands.endToEnd passes, and says so in the output and in the body of the new pull request
- Test: `cstack/test/publish.test.ts`: cstack publish runs the integration and end-to-end tests > says in the output and in the body of the new pull request that the repository has no integration or end-to-end test
- Test: `cstack/test/publish.test.ts`: cstack publish runs the integration and end-to-end tests > keeps the commit where testCommands.endToEnd passed in publish.json, and does not run it again on the next call
- Test: `cstack/test/publish.test.ts`: cstack publish runs the integration and end-to-end tests > runs testCommands.endToEnd after the full suite of an update
- Negative criterion 2: cstack publish runs the integration and end-to-end tests > refuses the push with 1 when testCommands.endToEnd fails, and pushes nothing
- Negative criterion 3: cstack publish runs the integration and end-to-end tests > refuses the push with 1 when testCommands.endToEnd fails, and pushes nothing
- Changes test: `cstack/test/publish.test.ts`: cstack publish pushes once and opens the pull request on GitHub > makes one push, creates the pull request once and records both — the body of a new pull request now ends with the line about the integration and end-to-end tests, so the case expects the body of the plan followed by an empty line and that line.
- Changes test: `cstack/test/publish.test.ts`: cstack publish on GitLab > creates the merge request with glab and passes the title and the body — the body of a new merge request now ends with the line about the integration and end-to-end tests, so the case expects the body of the plan followed by an empty line and that line.
- Minimum code: In `cstack/src/run-state.ts`, add `endToEndPassed?: string` to `PublishRecord`, with the comment "The full hash of the commit on which testCommands.endToEnd last passed." In `publish()`, right after the block of the full suite and before the check of gone commits, read the full hash of `HEAD` with `git rev-parse --verify HEAD` and call `checkEndToEnd({ root: located.root, commands: settings.testCommands, head, passedOn: record.endToEndPassed })`. When it gives "refused", print `cstack publish: <message>` and a line break, then `summary(record, madeNow)`, to the error output, and return 1. When it gives "passed", write `record.endToEndPassed = commit` with `writePublishRecord()`. In every other case, print its `line` and a line break to the output. When `cstack publish` creates the pull request, the body is the body of the plan, then the section of the old tests when it is not empty, then the `pullRequestLine`, joined by an empty line.
- Refactor: none. Keep the change of `publish()` to these lines, so that the change of ticket #223 merges cleanly.
- Commit message: feat(cli): run the integration and end-to-end tests in cstack publish before the push
- Depends on: 3

The new describe block uses `makePublishEnv()`, the scenario `{ "gh pr create": { stdout: "<link>\n" } }` and a local helper that commits the settings file, like the block "cstack publish brings the branch up to date and runs the tests". The case of a failure uses `endToEnd: "echo e2e-boom; exit 1"` and checks the exit code 1, the words "e2e-boom" and "nothing was pushed" in the error output, and that no push reached the branch. The case of a pass uses `endToEnd: "touch e2e-ran"`, and checks that the file exists, the exit code 0, one push, the line `publish: integration and end-to-end tests: passed on commit <short>` in the output, and the pass line in the body from `env.bodies()`. The case of "none" sets only `all`, and checks the line of "none" in the output and the line of "none" in the body. The case of the record runs `cstack publish` twice on the same commit with `endToEnd: "echo run >> e2e-count"`, checks that `publish.json` holds `endToEndPassed` equal to `HEAD`, that `e2e-count` holds one line, and that the second output holds the line of "passed before". The case of the order moves `main`, as `moveMain()` does, sets `all: "touch all-ran"` and `endToEnd: "test -f all-ran && touch e2e-ran"`, and checks that `e2e-ran` exists.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 5: Describe testCommands.endToEnd and its time limit in the README
- Files: `README.md`
- No test: documentation only. `node cstack/scripts/check-wording.ts` found no check that applies to `README.md`.
- Minimum code: Add a new section "## Integration and end-to-end tests at the push" to `README.md`, right after the section "A test report per case" and before "Check the commit subjects". Write it word for word as the block below. Change no other part of `README.md`, because the paragraph of `cstack publish` belongs to ticket #223.
- Refactor: none.
- Commit message: docs: describe testCommands.endToEnd and its time limit in the README
- Depends on: 1, 4

The section, word for word:

````markdown
## Integration and end-to-end tests at the push

An integration test checks that several parts of your product work together. An end-to-end test runs the product the way a user does. When your repository has such tests, `cstack publish` can run them before each push.

To turn this on, write the command that runs these tests in the key `endToEnd` of `testCommands` in `.cstack/settings.json`. The command may run integration tests too, even though the key only says end-to-end. Here is an example.

```json
{
  "testCommands": {
    "all": "npx vitest run",
    "endToEnd": "npx playwright test"
  }
}
```

`cstack publish` runs this command from the root of the repository before each push. When `cstack publish` also runs `testCommands.all`, it runs this command after it. When the command fails, `cstack publish` refuses the push with exit code 1 and prints the end of its output. It also refuses the push when the command changes a file that git tracks, and it names each such file. When the command passes, `cstack publish` remembers the commit. It does not run the command again on that same commit, for example when you run `cstack publish` again to wait for the checks.

The command gets ten minutes by default. To give it more time, write a whole number of minutes from 1 to 1440 in the key `endToEndTimeoutMinutes` of `testCommands`. When the command reaches its limit, `cstack publish` stops it and refuses the push. When the command ends, `cstack publish` also stops every process that it left running, such as a server that a test started.

When `cstack publish` creates the pull request, its body says whether these tests passed. Without the key `endToEnd`, the body and the output of `cstack publish` say that the repository has no integration or end-to-end test. The example settings file of the skill does not show these keys, because a sample command would fail in a repository that has no such tests.

`cstack` refuses the settings file in these cases. The `endToEnd` command is empty or holds a line break. It holds `{file}` or `{report}`. Its first word is in `forbiddenTools`. The key `endToEndTimeoutMinutes` is not a whole number from 1 to 1440, or it appears without `endToEnd`.

The first release after 0.6.0 is the first that ships these keys. An older `cstack` refuses a settings file that holds them.
````

## Documentation duties

- README: applies, written to the new section "Integration and end-to-end tests at the push" of `README.md`, by Unit 5.
- Settings template: does not apply, because the user decided that the template stays unchanged.
- Decision record: does not apply. The new keys follow the version rule of `docs/decisions/ADR-SIC-D-settings-file-and-review-model.md`, and ticket #223 writes ADR-PTP-A about the checks at the push.
- Ticket comment: applies, written to #224 when the pull request is open. It names the two keys, the function `checkEndToEnd()` and where `publish()` calls it.
- Dependent tickets: applies. A comment on #228, which makes the release, says that the release notes must name the two new keys and say that an older `cstack` refuses them. A comment on #223 says how its option that runs the checks without pushing calls `checkEndToEnd()`.
- Specification page: does not apply, because US-2 of `docs/projects/prove-the-ticket-at-the-push.md` stays true with the chosen name.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: The name of the new field
Which name does the new field of `testCommands` get? The field names the command of the integration and end-to-end tests. The name must not be confused with the setting `integration`, which chooses between a merge and a rebase. Renaming a key later moves the settings format to version 2, as ADR-SIC-D says, so the name is hard to change once it ships. The recommended name is `endToEnd`. The other options are `product` and `atPush`.
- For: the user
- Answer: `endToEnd`. The user picked "`endToEnd` (recommandé)", through the coordinator, on 2026-12-14.

### Question 2: The settings template
Scope item 4 asks to describe the new field in the settings template `cstack/skills/resolve-issue/templates/settings.json`. That file is JSON, which has no comments, so it can only show the field with a sample command. Do you accept that the template stays unchanged, and that the README alone describes the field? The recommendation is yes, because a sample command in the template would make every push fail in a repository that copies the template and has no such tests.
- For: the user
- Answer: yes, the template stays unchanged and only the README describes the field. The user picked "Oui, seul le README décrit le champ (recommandé)", through the coordinator, on 2026-12-14.

### Question 3: How the time limit of the new command is set
The user wants a limit of ten minutes for the command of the integration and end-to-end tests, and wants that limit to be easy to change. Where does a repository set another limit? The recommended answer is an optional settings key next to the command, `testCommands.endToEndTimeoutMinutes`, a whole number of minutes of at least 1, with 10 as the default. The other options are a flag of `cstack publish`, which every call would have to repeat, and a named constant in the code, which only a new release of `cstack` can change.
- For: the user
- Answer: an optional settings key, `testCommands.endToEndTimeoutMinutes`, with 10 as the default. The user picked "Clé des réglages (recommandé)", through the coordinator, on 2026-12-14.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- The settings template `cstack/skills/resolve-issue/templates/settings.json` stays unchanged, and only the README describes the new field. Blocking question: 2

## Review log

**Impact notes.** `TestCommands` is read by `test-run.ts`, `changed-test.ts`, `unit-test-command.ts` and `publish/old-tests.ts`. None of them iterates its keys, so the new keys reach no other step. `checkEndToEnd()` has one caller, `publish()`. `PublishRecord` gains one optional field. The body of a new pull request now ends with the end-to-end line, which two existing cases check, and unit 4 changed them as the plan declared. The README paragraph of `cstack publish` is untouched.

**Correctness reviewer.** One important finding: `checkEndToEnd()` did not notice that `HEAD` moved while the command ran, so a commit made during the run could be pushed untested. Fixed in 59232ef, which re-reads `HEAD` after the run and refuses, with a new case. The security reviewer reported the same gap at lower confidence.

**Security reviewer.** Nothing at the confidence bar. Declined as follow-ups: the changed-files check passes if `git diff` itself fails, a leftover process that starts its own session escapes the kill, and `redact()` hides only the credentials of a URL, as for the full suite.

**Conventions reviewer.** Nothing at the confidence bar. Two minor notes, declined: `git rev-parse HEAD` runs twice in `publish()`, and the `git diff` call takes no `env`.

**Simplicity reviewer.** Three small shrink ideas (drop the "passed before" kind, build the pull request line once, drop `minuteMs`). Declined, because the approved plan fixes those shapes and the gain is about five lines.

Independent review: two fixes and three judgment calls.
- 2775ffd (`fix(cli)`): `checkEndToEnd()` let the push through when `git diff` itself failed after the command, for example with a broken index. It now refuses with exit code 1 and shows the error of git. A new case breaks the index from inside the command.
- 8bab3ec (`docs`): the README section now says that the push is also refused when `HEAD` moves during the run or when git fails.
- Judgment call 1: the paragraph of `cstack publish` in the README list of commands still says only "runs the tests". The plan keeps it for ticket #223.
- Judgment call 2: when `testCommands.all` leaves a tracked file changed, the check reports that file as if the end-to-end command changed it.
- Judgment call 3: an existing pull request does not get the line in its body. Ticket #223 owns updating the body.

## Briefing

### What you should know about what was built

`.cstack/settings.json` now accepts `testCommands.endToEnd` and its time limit `testCommands.endToEndTimeoutMinutes`. `cstack publish` runs that command right after the full suite and refuses the push with exit code 1 when it fails, times out, changes a tracked file, or when `HEAD` moves during the run. It does what the ticket asks, except the criterion about the option of #223 that runs the checks without pushing, because #223 is still open. I ran the three changed test files again: 121 cases pass, and the branch merges cleanly into `main`.

**What you need to do.**

- Keep one acceptance criterion open after this merge. The option of the ticket that proves the new tests on the old code (#223) must call `checkEndToEnd()`, and nothing tests it yet. A comment on #223 already says how. When you review the pull request of #223, check that its option calls it. If #223 merges first, ask for an update of this branch before you merge it.

**What to watch.**

- The stop of leftover processes only reaches the process group of the command. A test that starts a server with `setsid`, or a container with `docker compose up -d`, escapes it. The next push may then fail on a port in use.
- When `testCommands.all` leaves a tracked file changed, the refusal blames the integration and end-to-end tests. The push is still refused, but the message points at the wrong command.
- An older `cstack` refuses a settings file that holds the new keys. Set them in a repository only once every machine has the release after 0.6.0 (#228).

**What changed since the plan.**

- The reviews added two refusals: when `HEAD` moves while the command runs, and when git cannot list the changed files. The README says both.

#### Details

The build follows the approved plan in its five units (7abd9ee, b5a794b, 07a2b20, f03d231, 5822f47), plus two fixes from the reviews (59232ef and 2775ffd) and one README change (8bab3ec). I checked the change of `publish()` against the plan. `checkEndToEnd()` is called once, right after the block of the full suite (`cstack/src/commands/publish.ts`, line 252), the passed commit is kept in `publish.json` (line 258), and the line joins the body of a new pull request after the section of the old tests (line 303). I ran `npx vitest run test/publish-end-to-end.test.ts test/test-run.test.ts test/settings.test.ts` in `cstack/` on 2026-12-14: 3 files and 121 cases passed. `git log HEAD..origin/main` is empty and `git merge-tree --write-tree HEAD origin/main` succeeds, so the branch is up to date with `main`.

The acceptance criterion "Once #223 has merged, the option that runs the checks without pushing also runs this command" is not met by this pull request. `gh issue view 223` shows the ticket open on 2026-12-14, so the option does not exist on `main` yet. The plan chose this split on purpose, and a comment on #223 says how its option can call `checkEndToEnd()`. The risk is that the criterion lives only in that comment once this pull request closes #224. The safe path is to check it in the review of the pull request of #223. If #223 merges first, the "Decisions" line about the `update-branch` phase applies, and this branch must call the function in the option before its merge. By default, nobody checks it, and the option of #223 would skip the integration and end-to-end tests without any test failing.

The stop of leftover processes works as planned, and I verified one trap of Node. A child process that keeps a pipe open usually delays the `close` event until the child ends. `runTests()` writes both streams to a file instead of a pipe (`cstack/src/test-run.ts`, line 134), so `close` fires when the shell ends, and the kill at line 173 reaches the background `sleep` of the test. The kill sends SIGKILL to the process group only. A process that starts its own session with `setsid`, a daemon, or a container started through the Docker daemon is not in that group and survives. The security reviewer raised the session case and declined it as a follow-up. Nothing changes by default. A repository that hits this should stop its server inside its own command.

The changed-files check runs `git diff --name-only -z HEAD --` after the command (`cstack/src/publish/end-to-end-tests.ts`, line 62 for the failure branch). The rule against uncommitted changes runs before the full suite (`cstack/src/commands/publish.ts`, line 101), so a tracked file that `testCommands.all` changes is only seen by this later check, and the message names the integration and end-to-end tests. This is judgment call 2 of the independent review. The push is still refused, so the behaviour is safe and only the message misleads. A later fix could compare the working copy before and after the command. Nothing changes by default.

The new keys follow the version rule of ADR-SIC-D, so the settings format stays at version 1, and an older `cstack` refuses them (README line 33). This repository leaves them unset, as the plan decided, and the template stays unchanged. The comment on #228 asks the release notes to say this.

Two refusals came from the reviews and were not in the plan. The first refuses when `HEAD` moved during the run (`cstack/src/publish/end-to-end-tests.ts`, line 54), so a commit made during a long run cannot be pushed untested. The second refuses when `git diff` itself fails (line 62), because a failing git prints no file and would let the push through. Both use exit code 1.

That second refusal raises one new question. It is non-blocking, because the push is refused either way and only the exit code differs. Here it is, word for word, for the maintainer: "When `git diff` fails after the integration and end-to-end tests, `cstack publish` refuses with exit code 1. The manifest describes exit code 5 as 'A tool that cstack ran failed', and exit code 1 as 'Refused before any push'. Should this case use exit code 5 instead?" The source is `cstack/src/manifest.ts`, lines 240 and 244.

All the questions of the question round are resolved. The name is `endToEnd` (blocking question 1). The template stays unchanged (blocking question 2). The time limit is the key `testCommands.endToEndTimeoutMinutes`, with 10 as the default and 1440 as the upper bound (blocking question 3). The skip on a commit that already passed, the check of tracked files, the stop of leftover processes and the line of the pull request were built as the user accepted them. The question about the two guides that run every command of `testCommands` stays open and non-blocking, as "Non-blocking questions" says.

I checked security, data model lock-in, scale, failure modes, user-facing edge cases, operations cost, reversibility and hidden coupling. I found nothing more in scale, operations cost and data model lock-in.

## Non-blocking questions

- Two guides of the skill run every command of `testCommands`: step 5 of `update-branch.md` and the tests of `review.md`. Once a repository sets `testCommands.endToEnd`, the executor and the reviewers also run its integration and end-to-end tests there, so runs get longer. Should a later ticket make those guides skip the `endToEnd` command, or keep running it? For: the maintainer. Open, not needed for this ticket.

- When `git diff` fails after the integration and end-to-end tests, `cstack publish` refuses with exit code 1. The manifest describes exit code 5 as "A tool that cstack ran failed", and exit code 1 as "Refused before any push". Should this case use exit code 5 instead? For: the maintainer. Source: `cstack/src/manifest.ts`, lines 240 and 244. Answer: yes, exit code 5, in a follow-up ticket, because ticket #223 owns the entry of `cstack publish` in the manifest. The user picked "Oui, le code 5 dans un ticket de suivi, car le ticket #223 possède l'entrée du manifeste (recommandé)", through the coordinator, on 2026-12-14.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): run the integration and end-to-end tests in cstack publish

````markdown
## What this does

`cstack publish` can now run the integration and end-to-end tests of a repository before it pushes. A repository turns this on by writing the command of those tests in a new key of `.cstack/settings.json`, `testCommands.endToEnd`. A second optional key, `testCommands.endToEndTimeoutMinutes`, sets the time limit. It is a whole number of minutes from 1 to 1440, and the default is 10.

The command runs from the repository root, right after the full suite and before the check of gone commits and the old tests. `cstack publish` refuses the push with exit code 1 in five cases. The command fails. It reaches its time limit. It changes a file that git tracks. `HEAD` moves while it runs. Git cannot list the changed files. After a pass, `publish.json` keeps the commit, so the next call on the same commit does not run the command again. When the command ends, `cstack` stops every process that it left in its process group.

The body of a new pull request now ends with one line. It says that the tests passed on a commit, or that the repository has none. The output of `cstack publish` says the same. The README has a new section about the keys.

## Key decisions

The maintainer chose the name `endToEnd`, because the setting `integration` already chooses between a merge and a rebase. The maintainer also chose that the settings template stays unchanged, because a sample command would make every push fail in a repository without such tests. The `.cstack/settings.json` of this repository does not set the key.

All the logic lives in one function, `checkEndToEnd()` in `cstack/src/publish/end-to-end-tests.ts`. `publish()` calls it in one place, so the change to `cstack/src/commands/publish.ts` is small and the option of #223 that runs the checks without pushing can call the same function.

## Files touched

`cstack/src/settings.ts`, `cstack/src/test-run.ts`, `cstack/src/run-state.ts`, `cstack/src/commands/publish.ts`, the new `cstack/src/publish/end-to-end-tests.ts`, their tests, and `README.md`. Two existing cases of `cstack/test/publish.test.ts` changed on purpose, because the body of a new pull request now ends with the new line.

## Review

Four reviewers and an independent reviewer read the branch. They found two real gaps, and both are fixed. A commit made while the command ran could be pushed untested. A failing `git diff` let the push through. The independent reviewer left three judgment calls. The paragraph of `cstack publish` in the README list of commands still says only "runs the tests", because ticket #223 owns it. When `testCommands.all` leaves a tracked file changed, the message blames the end-to-end command. An existing pull request does not get the new line, because #223 owns the update of the body. Declined follow-ups are in the plan file: a leftover process that starts its own session escapes the stop, and `redact()` hides only the credentials of a URL, as for the full suite.

The criterion that the option of #223 also runs this command cannot be checked yet, because #223 is not on `main`. Keep it open after the merge.

The plan is `docs/plans/2026-12-14-224-run-the-integration-and-end-to-end-tests-at-the-push.md`.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- Two guides of the skill run every command of `testCommands`: step 5 of `update-branch.md` and the tests of `review.md`. Once a repository sets `testCommands.endToEnd`, the executor and the reviewers also run its integration and end-to-end tests there, so runs get longer. Should a later ticket make those guides skip the `endToEnd` command, or keep running it? For: the maintainer.
## Answered questions, not needed for this pull request

- When `git diff` fails after the integration and end-to-end tests, `cstack publish` refuses with exit code 1. The manifest describes exit code 5 as "A tool that cstack ran failed", and exit code 1 as "Refused before any push". Should this case use exit code 5 instead? For: the maintainer.
  Answer: yes, exit code 5, in a follow-up ticket, because ticket #223 owns the entry of `cstack publish` in the manifest. The maintainer chose it on 2026-12-14.

Fixes #224
````

## Documentation

- README: new section "Integration and end-to-end tests at the push" in `README.md`, written by Unit 5 and extended by the independent review.
- Ticket comment on #224: https://github.com/gambitl/claude-code-stack/issues/224. It is saved as a waiting comment, and `cstack publish` posts it once the checks are green, with the pull request link.
- Dependent ticket comment on #228: https://github.com/gambitl/claude-code-stack/issues/228. It says that the release notes must name the two keys and that an older `cstack` refuses them.
- Comment on #223: https://github.com/gambitl/claude-code-stack/issues/223. It says how the option that runs the checks without pushing can call `checkEndToEnd()`.
- Decision record, settings template and specification page: none apply, as the "Documentation duties" say.

## Executor notes

- The first `cstack next --done independent-review` was refused, because I wrote the line as `**Independent review:**`. The line must start with the words themselves. I fixed it and closed the phase.
- A shell call that named the folder of the run records was refused by the hook, when I tried to read the saved report of the independent reviewer. I used the report that the reviewer sent instead.
- The first implementer of unit 1 had to restore `settings.ts` and run `cstack unit red` again, because its test read the wrong field and `cstack unit green` refused.
- Full `npm test` runs take about 200 seconds, so the shell moved them to the background each time.
- The harness twice told me to hand back while the independent reviewer still ran. I sent an early interim report once, and the coordinator asked me to finish the run.

## Hand-off log

2026-12-14: moved the ticket to "in progress" and built units 1 to 5 with fresh implementers. Ran four reviewers (one fix, in 59232ef) and the independent review (fixes in 2775ffd and 8bab3ec). Rebased on main, ran the full suite, documented the ticket and its dependents, and drafted the pull request. Returned the done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

**The new field of `testCommands` is called `endToEnd`.** Renaming a settings key later moves the settings format to version 2, so this name stays for good. It must not echo the setting `integration`, which picks a merge or a rebase. I recommend `endToEnd`, because every developer knows the word, and the README will say that the command may run integration tests too.

**The settings template stays unchanged, and only the README describes the field.** The ticket asks for both, but the template is plain JSON with no comments. A sample command there would make every push fail in a repository that copies the template and has no such tests. I recommend accepting this change of scope.

**I will do this unless you say no.**

- When `cstack publish` runs again on a commit whose command already passed, it skips the command, and the line says that it passed on that commit. Otherwise a second call, made only to wait for the checks of the forge, costs up to ten more minutes. I keep that commit in `publish.json`, which changes the earlier draft.
- After the command, I check that it changed no tracked file. When it did, I refuse the push and name the files. Such a change would break the temporary patches of the old-test check, and the next `cstack publish` would refuse with a vague message.
- When the command ends, I stop whatever it left running in its process group. A server that an end-to-end test starts in the background would otherwise keep its port, and the next push would fail.
- The command gets the ten-minute limit of the full suite, and a timeout refuses the push like a failure.
- The pull request gets one line in both cases: the tests passed, or the repository has none.

**I checked it myself.**

- The rule against uncommitted changes ignores untracked files, so the build output of the tests does not block the next push.

**Good to know.**

- `cstack publish` reads the settings of the branch itself. A branch that deletes the field silences the check, and only its diff and the "has none" line show it. This was already true for the full suite.
- Two guides of the skill run "the commands of `testCommands`", in the update of the branch and in the review. A repository that sets the field will run its end-to-end tests there too, so runs get longer. This ticket does not change those guides.

#### Details

The name of the new field is blocking, and only the user can answer it. It is blocking question 1. Its name is hard to change because ADR-SIC-D says that a renamed key moves the settings format to version 2 (`docs/decisions/ADR-SIC-D-settings-file-and-review-model.md`, line 30). README line 33 also says that an older `cstack` refuses a key it does not know, so every machine of a repository that sets the field needs the release that ships it. I keep the draft recommendation, `endToEnd`. I rejected `product`, which is vague, and `atPush`, which names when the command runs and not what it runs. I also rejected `integrationTests` and any name that starts with `integration`, because the top-level setting `integration` chooses a merge or a rebase (`cstack/src/settings.ts`, line 39). If nobody decides, the plan cannot fix the key, the README or the tests, so the plan waits.

The settings template is blocking, and only the user can answer it. It is blocking question 2. Scope item 4 asks to describe the field in `cstack/skills/resolve-issue/templates/settings.json`, so leaving it out changes what the ticket fixes, and it belongs in "Changes to what the ticket fixes" once the user answers. I keep the draft recommendation. JSON has no comments, so the template can only show the field with a sample command. A repository that copies the template and has no such tests would then fail every push with a command that does not exist. A second reason is the case "the example settings file > the example settings file declares the vitest commands with a per-case report", which compares `testCommands` of the template with `toEqual` (`cstack/test/settings.test.ts`, line 284). It would need a change with no gain. If nobody decides, the default is the ticket text, which means a sample command in the template, and I advise against it.

The skip on a commit that already passed is non-blocking, and it changes the draft answer to open question 3. The draft runs the command at every call of `cstack publish`, even with nothing new to push. Calls with the same `HEAD` are common: a second call after the wait for the checks of the forge ran out, or after exit code 5 when a waiting comment could not be posted. Each such call would run the end-to-end tests again, for up to ten minutes (`cstack/src/test-run.ts`, line 9). The full suite already avoids this, because it runs only when the update changed the branch or a test marker is left (`cstack/src/commands/publish.ts`, line 232). Decision 6 of 2026-12-13 says that the checks run at every push, and a call that pushes nothing is not a push, so the skip respects it. The cost is one optional field in the record of `cstack/src/publish/record.ts`, holding the commit that passed. That changes the assumption in "Decisions" that the line is not saved in `publish.json`, because `cstack publish` itself now reads it. Ticket #223 may also add fields to that record, so the field stays optional and on its own line to keep the merge simple. The settings cannot change behind an unchanged `HEAD`, because `.cstack/settings.json` is tracked and the rule against uncommitted tracked changes runs first. The rejected option is the draft, which is simpler but costs the user ten minutes per extra call. If nobody objects, the plan uses the skip.

The check of tracked files after the command is non-blocking. End-to-end suites often rewrite tracked files, for example when they update snapshots, regenerate code or reformat files. The old-test check then applies its temporary patches with `git apply --check` on the working copy (`cstack/src/temporary-patch.ts`, line 286), and a patch on a file that the command changed may not apply. The next call of `cstack publish` would also stop on the rule against uncommitted tracked changes (`cstack/src/commands/publish.ts`, line 100), with no word about where the change came from. The fix is to read `git status --porcelain=v1 --untracked-files=no` after a passing command, and to refuse with exit code 1 and the list of files when it is not empty. I rejected running the command right before the push, after the old tests. It avoids the patches but still leaves the next call refused with a vague message, and it moves the change into the part of `publish()` that #223 restructures. If nobody objects, the plan adds the check.

Stopping leftover processes is non-blocking. `runTests()` starts the shell as the leader of its own process group, with `detached: true`, but it kills that group only on a timeout or a signal (`cstack/src/test-run.ts`, line 140). After a normal end, the promise resolves on the `close` event (`cstack/src/test-run.ts`, line 167), and a background server started by the tests keeps running and keeps its port. The next push would then fail on a port in use, far from its cause. The fix is to kill the group after the shell ends, behind an option of `runTests()` that only this command uses, so that the other callers keep their behaviour. `killGroup()` already ignores `ESRCH` when the group is empty. A reused process id is possible in theory, but only in the instant after the shell ends, so I accept it. I rejected leaving the cleanup to each test command, because the failure shows up later as a confusing error. If nobody objects, the plan adds the option.

The time limit is non-blocking. I keep the draft answer to open question 4. The command gets ten minutes, as the full suite does, and a timeout refuses the push. The limit is hard-coded, so a repository with a slower suite cannot push at all until someone removes the field in a commit. A timeout setting can come later as a new key, which keeps version 1 of the settings format. If nobody objects, the plan uses ten minutes.

The line of the pull request is non-blocking. I keep the draft answer to open question 5. The pull request gets one line whether the command passed or the field is absent. On `main`, the line reaches the body only when `cstack publish` creates the pull request (`cstack/src/commands/publish.ts`, line 291). A later failing push is refused, so the "passed" line never goes stale in a way that matters. Ticket #223 later updates the section at every push.

The untracked-files check was answered by reading the source. The rule against uncommitted changes runs `git status --porcelain=v1 -z --untracked-files=no` (`cstack/src/commands/publish.ts`, line 100). So reports, screenshots and build output that the tests leave as untracked files never block a push. Only changes to tracked files do, which is why the check above looks at tracked files only.

The settings of the branch decide whether the command runs. `readSettings()` reads `.cstack/settings.json` from the working copy of the branch (`cstack/src/settings.ts`, line 183), and no hook guards that file. A branch that deletes the field turns the check off, and only the diff of the settings file and the "has none" line of the pull request show it. The same weakness already exists for `testCommands.all`, so this ticket does not fix it. A later ticket could compare the field with the one on the target branch and say so in the line. This is not a question, and nothing changes by default.

The two guides are non-blocking, and they keep open question 6 of the draft. `cstack/guides/resolve-issue/update-branch.md` line 16 and `cstack/guides/resolve-issue/review.md` line 43 say to run "the commands of the `testCommands` setting". In a repository that sets the field, the update of the branch and the review will also run the end-to-end tests, which may make a run much longer. This ticket does not change those guides, and step 9 of the roadmap, which decides how repositories get these tests, is the natural place to decide it.

I checked security, data model lock-in, scale, failure modes, user-facing edge cases, operations cost, reversibility and hidden coupling. I found nothing more in operations cost, because the ticket adds no bill and no service, and nothing more in user-facing edge cases beyond the messages above.

### Open questions and answers

1. The name of the new field. Blocking question 1. Recommended answer: `endToEnd`. It is the word that most developers know for tests that run the product as a whole, and the README says that the command may also run the integration tests. `product` is short but vague. `atPush` says when `cstack` runs the command, not what it runs, so its meaning would drift if a later version ran it elsewhere.
2. The settings template. Blocking question 2. Recommended answer: leave the template unchanged and describe the field in the README only.
3. When the command runs. Non-blocking. Recommended answer, which I will apply unless the user says no: the command runs at every call of `cstack publish` that passes the rules, right after the full suite and before the old tests. It runs even when the call has no new commit to push, because the call cannot know that before the push step, and a second condition would add code for little gain. The advisor proposed instead to keep the commit on which the command passed in `publish.json`, and not to run it again on that commit. The user picked "Oui, ne pas la relancer (recommandé)", through the coordinator, on 2026-12-14. So the command does not run again on a commit where it already passed.
4. The time limit of the command. Non-blocking. Recommended answer, which I will apply unless the user says no: the command gets the same limit of ten minutes as the full suite, and a run that reaches it refuses the push like a failure. A repository with a longer suite can ask for a setting later. The user answered "Oui dix minutes mais on veut que ça soit facilement paramétrable", through the coordinator, on 2026-12-14. The limit stays ten minutes by default, and where a repository changes it is now Blocking question 3. The user chose the settings key `testCommands.endToEndTimeoutMinutes`, through the coordinator, on 2026-12-14.
5. What the pull request says when the command passes. Non-blocking. Recommended answer, which I will apply unless the user says no: the pull request gets one line in both cases. One line says that the integration and end-to-end tests passed, and the other says that the repository has none. The ticket asks that each pull request says whether these tests ran and passed. On `main` today, the line reaches the body only when `cstack publish` creates the pull request, and ticket #223 later updates the section at every push. The user picked "Oui, dans les deux cas (recommandé)", through the coordinator, on 2026-12-14.
6. Two guides run every command of `testCommands`. Non-blocking, open, not needed for this ticket. Step 5 of `update-branch.md` and line 43 of `review.md` say to run "the commands of the `testCommands` setting". Once a repository sets the new field, the executor and the reviewers also run the integration and end-to-end tests there. This is probably useful, but it can make a run much longer. This ticket does not change those guides.
7. A command that changes tracked files. Non-blocking, raised by the advisor. Recommended answer: after the command ends, `cstack publish` checks that no tracked file changed, and refuses the push with the names of the changed files. The user picked "Oui, refuser et nommer les fichiers (recommandé)", through the coordinator, on 2026-12-14.
8. Processes that the command leaves running. Non-blocking, raised by the advisor. Recommended answer: when the command ends, `cstack` stops what is left in its process group, for this command only. The user picked "Oui, les arrêter (recommandé)", through the coordinator, on 2026-12-14.
9. The negative criteria and the checked fact about untracked files. The user picked "Ils me conviennent", through the coordinator, on 2026-12-14.

### Architecture options

There was no real choice of architecture, so no blueprint was drawn. The approach is written under `## Architecture`. No new decision since the question round, apart from the assumptions not asked that `## Decisions` lists: the upper limit of 1440 minutes, the place of the step in `publish()`, the new module, and the place of the line in the body.
