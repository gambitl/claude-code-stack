# Plan: #167 — C2-5: Check the commit subjects of the branch before the push

Format: cstack-plan/2
Written by: cstack 0.5.0
Date: 2026-12-08
Ticket: https://github.com/gambitl/claude-code-stack/issues/167
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/run-lessons-into-checks.md`), ADRs in `docs/decisions/`
Branch: gambitl/commit-subjects
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-08T08:46:39+01:00
Ready for review at: 2026-12-08T09:40:07+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Before a run pushes its branch, check that the first line of every commit message follows the format that the team chose.

- **What the title means**: The subject of a commit is the first line of its message, such as `fix(cli): read the saved break time`. In this repository, the word in parentheses is the scope. It names the part of the project that changed, and `CLAUDE.md` asks for it on every commit of code, prompts or tests. A pattern is a short rule that a text must match, such as "a word, then a scope in parentheses, then a colon". The settings are the file `.cstack/settings.json` of each repository.
- **Why we are doing it**: In the runs of #90, #100 and #118, the commits that fixed review findings lost their scope. A check of the commit messages written in the plan would not see them, because the executor writes those commits by hand. A check of the real commits of the branch sees them.
- **For the user**: The history of each pull request says which part of the project every commit changed, including the fixes made after a review.

**Goal.** This ticket adds an optional pattern to the settings, and makes `cstack publish` refuse to push when a commit of the branch has a subject that does not match it.

### Where things are today (read first)

* **The checks before the push**: `cstack/src/commands/publish.ts` → `brokenRules()` (line 66) returns every reason to refuse before the push. `cstack publish` prints them and exits with 1 (lines 195 to 199).
* **The commits of the branch**: `cstack/src/plan/commits.ts` → `listUnitCommits()` (line 20) finds the base of the branch, which is the upstream of the target branch when it has one (lines 28 to 34). It then runs `git log` on `<base>..HEAD` (lines 35 to 40). Reuse the same base.
* **The settings**: `cstack/src/settings.ts` types the keys in `SettingValues` (lines 38 to 45) and gives their defaults at lines 56 to 65. `readSettings()` (line 180) reads and checks the file. An unknown key is refused with the list of allowed keys (lines 102 to 106). `cstack/test/settings.test.ts` tests the keys.
* **The settings of this repository**: `.cstack/settings.json` holds `version` and `testCommands`.
* **The subjects of this repository**: the plan files are committed with subjects such as `docs: record the build of #150`. Code commits use subjects such as `fix(cli): ...`, `feat(skill): ...` and `chore(cli): ...`. Merge commits come from the `merge` value of the `integration` setting.
* **The publish guide**: `cstack/guides/resolve-issue/publish.md`, paragraph "Exit code 1". It sends an open blocking question to a needs-decision report, and asks the executor to fix any other reason and run the command again.
* **The git rules of a run**: #146 makes a hook refuse `git commit --amend` during a run. So the executor cannot fix the subject of a commit by itself.
* **The README**: `README.md` describes `cstack publish` and the keys of the settings file.
* **The tests that read the words of the guides**: `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts`, `skill-size.test.ts` and `e2e/chain.ts`. Run them on the new sentence of the guide before your plan fixes its words.
* **The specification**: US-8 in `docs/projects/run-lessons-into-checks.md`, and decision 8 of its section 9.

### Scope

1. Add an optional key to the settings that holds the pattern of a commit subject. Choose a clear name, such as `commitSubjectPattern`. Refuse a value that is not a valid regular expression, with the path of the key, as the other keys do.
2. Without the key, nothing is checked.
3. In `brokenRules()`, list the commits of `<base>..HEAD` with their subjects. Skip merge commits.
4. Refuse when a subject does not match the pattern. The message names each commit by its short hash and quotes its subject.
5. In the paragraph "Exit code 1" of the publish guide, add one sentence. A commit subject that does not match the pattern leads to a needs-decision report that lists the commits, because only the user may rewrite them.
6. Add the key to `.cstack/settings.json` of this repository. Its pattern requires a scope for every type except `docs` and `chore`, so that `fix: ...` without a scope is refused and `docs: ...` passes.
7. Describe the key and the check in `README.md`.

### Acceptance (TDD)

* `cstack/test/settings.test.ts`: write first a settings file with the new key, and check that it is read. A value that is not a valid regular expression is refused with the path of the key. See it fail, then pass.
* `cstack/test/publish.test.ts`: a branch with a commit whose subject does not match makes `cstack publish` exit with 1 before any push. The message names the commit and its subject.
* The same file: a branch whose commits all match is pushed as before.
* The same file: a merge commit is not checked.
* The same file: without the key, a subject of any form is pushed.
* The test of the publish guide, or `cstack/test/prompts.test.ts`: the paragraph "Exit code 1" sends a refused commit subject to a needs-decision report.
* Negative: in a repository with the pattern of this repository, a commit `fix: ...` without a scope, made after the review, blocks the push.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: S** · Blocked by: #141, #144 · Feeds: #168

---

### CTO review — one pattern, and its limit (2026-12-05)

1. The check uses one pattern only. A pattern reads the subject, not the files of the commit. So a `docs:` commit that changes code still passes. A rule per path of file is out of scope. The user decided this on 2026-12-05.
2. A refused subject stops the run with a needs-decision report. The user then rewrites the subjects, or chooses another way. The hook of #146 refuses `git commit --amend` during a run, and rewriting history is not the job of an agent.
3. #141 and #144 change `cstack/src/commands/publish.ts`, and #144 changes the publish guide, so this ticket waits for both. #168 changes the same files, so it waits for this ticket.

### Decisions already taken upstream

The parent epic is #160, "Epic: Turn run lessons into checks" (https://github.com/gambitl/claude-code-stack/issues/160). Its specification page is `docs/projects/run-lessons-into-checks.md`. The epic holds this decisions block, copied word for word.


**Decisions taken on 2026-12-05.**

1. The nine tickets of the digest form this new epic, apart from epic #137.
2. Epic #137 goes first. A ticket that changes a file that an open ticket of #137 also changes waits for that ticket, even when it changes one line.
3. US-5 waits for #148.
4. US-6 belongs to this epic, although it serves only this repository.
5. US-9 refuses only a hash that can be reached neither from `HEAD` nor from the target branch.
6. The guide text of US-4 is two sentences at most.
7. Each ticket that ends a temporary text of the digest removes it in the same change. US-5 removes the sentence of proposals 1 and 3 from the `plan` guide. US-7 removes the sentence of proposal 6 from the prompt of the reviewer. US-6 makes the paragraph of proposal 10 in `CLAUDE.md` name the script.
8. US-8 checks one pattern only. A pattern reads the subject of a commit, not its files, so a `docs:` commit that changes code still passes. The pattern of this repository requires a scope for every type except `docs` and `chore`.
9. When version 3 of the plan format ships, `cstack` refuses a plan of version 2 for a run, as #98 did for version 1. `cstack audit` and `cstack measure` still read it.
10. The command of US-7 runs the test suite itself, and the prompt of the reviewer gives that call a long time limit.
11. The message of each new done check says what to write in the plan file to fix it. Each ticket that adds a done check updates the simulated runs of `cstack/test/e2e/`.
12. A `cstack` command keeps a waiting comment of US-4 in the run folder, and `cstack publish` posts it once the checks are green. An agent cannot write there itself, because the hook of #147 refuses it.
13. A change to `README.md` does not make a ticket wait for another one, because each ticket changes a different paragraph.
14. Inside this epic, the tickets that change the same file also wait for each other, except for the separate entries of `cstack/src/manifest.ts`.
15. A refused commit subject of US-8 stops the run with a needs-decision report, because only the user may rewrite the history of a run.

**ADR candidates.** The ticket that implements each one creates it. None of them exists yet in `docs/decisions/`, and none of them concerns this ticket.

- ADR-RLC-A records version 3 of the plan format, and how a behaviour rule names its unit and its case. Its status is "to create", and #169 creates it.
- ADR-RLC-B records how the independent reviewer hands its result to the run. Its status is "to create", and #166 creates it.
- ADR-RLC-C records where a comment that needs the pull request link waits, and who posts it. Its status is "to create", and #168 creates it.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. A value that is not a valid regular expression is refused with the path of the key.
2. `cstack/test/publish.test.ts`: a branch with a commit whose subject does not match makes `cstack publish` exit with 1 before any push. The message names the commit and its subject.
3. The same file: a merge commit is not checked.
4. Negative: in a repository with the pattern of this repository, a commit `fix: ...` without a scope, made after the review, blocks the push.

## Dependencies

clear

## Code mapping

The map comes from searches and reads of the files on `main` at commit 0aed676, after #141, #144 and #185 merged. No code explorer was needed, because the ticket names every file and the area is small.

**Entry point.** `brokenRules(root, plan, deps)` in `cstack/src/commands/publish.ts` (line 70) returns the list of reasons to refuse before any push. `publish()` calls it at line 202, after `reviewMarkers()` (line 199), and prints the whole list with exit code 1 (lines 203 to 206). The check of the old tests, the update of the branch (line 218) and the push all come later. So a refused subject stops the command before the tests, the check of the old tests and any forge call. `brokenRules()` already gets the plan, so it knows the target branch, and it already has a small `git` helper built on `runProgram`. It does not get the settings today. `publish()` reads them at line 198, so the call must pass them in, or `brokenRules()` must read them itself.

**The base of the branch.** `targetRef(repoDir, targetBranch)` in `cstack/src/plan/commits.ts` (line 19) is exported. It gives the upstream of the target branch when it has one, and the local branch otherwise. It throws a `PlanFormatError` when the name is not a branch name or when the branch does not exist. `listUnitCommits()` (line 59) uses it and runs `git log` on `<base>..HEAD`. `brokenRules()` already turns that error into one reason, with the advice to run `git branch --track` (lines 85 to 90). So the new check can call `targetRef()` again, and when it throws, it adds no second reason.

**The closest existing check.** `homeFolderProblems()` in `cstack/src/publish/home-folder.ts` also reads the commits of the branch, including their messages. Its message about a commit message already says: "For a commit message, stop and ask the user, because git cannot reword a commit message without an editor." It also strips the control characters of a text before it prints it (`plain()`). The new message needs the same care, because a commit subject can hold a terminal escape.

**The settings.** `cstack/src/settings.ts` types every key in `SettingValues` (line 38) and gives its default in `DEFAULTS` (line 56). `testCommands` is the only key whose default is `undefined`. `readSettings()` (line 180) checks each key with `Object.hasOwn(data, key)` and pushes a `Problem` with the path of the key and a message that quotes the value with `quote()`. Any key that `DEFAULTS` does not hold is refused as unknown (lines 91 to 107). The settings block that `cstack next` prints above each guide lists every key of `DEFAULTS`, in order, and prints `not set (default)` for an `undefined` value (`cstack/src/settings-block.ts`, line 8).

**The guide.** `cstack/guides/resolve-issue/publish.md`, section "Exit code 1", line 43: "Read the reasons. A blocking question that is still open leads to a needs-decision report that lists it. Fix any other reason, and run the command again." The new sentence goes between the second and the third sentence. `cstack/test/guides/publish-guards.test.ts` reads this section with its `section()` helper, so a new case fits there.

**The README.** `README.md` has no list of all the keys of the settings. It describes each key where it serves, such as the section "A test report per case" (line 108). The paragraph of `cstack publish` is one single line (line 104). #186 changes that same line, so any change of this ticket to it is a merge conflict for whichever ticket merges second.

**The tests that pin the list of keys.** Adding a key to `DEFAULTS` breaks three existing cases, and adding it to `.cstack/settings.json` breaks a fourth:
- `cstack/test/next-settings.test.ts`, case "prints the run line, then the settings block, then the guide", compares the printed keys with a fixed list of six keys.
- `cstack/test/settings.test.ts`, case "gives back every value of a full file, marked as from the file", expects every source to be `file`, so its full file must hold the new key.
- `cstack/test/settings.test.ts`, case "is accepted, equals the defaults and holds every key except testCommands and review", expects the example file `cstack/skills/resolve-issue/templates/settings.json` to hold every key of `DEFAULTS` except `review`.
- `cstack/test/settings.test.ts`, case "holds only version and testCommands and is read without an error", expects the settings of this repository to hold exactly `testCommands` and `version`.
The case "gives every default for a file with only the version" uses `toEqual`, which ignores a key whose value is `undefined`, so it still passes.

**Test patterns.** `cstack/test/publish.test.ts` builds a repository with `makePublishEnv()` from `cstack/test/helpers/publish-env.ts`. It has a fake remote, fake `gh`, `glab` and `ssh`, and the plan fixture `docs/plans/ready.md`. Its commits have the subjects `chore: start`, `docs: add the plan`, `feat(cli): unit 1` and `feat(cli): unit 2` (`cstack/test/helpers/plan-repo.ts`). A test writes the settings by committing `.cstack/settings.json` with `commitPlan(env.repo, text, ".cstack/settings.json")`, as the case "gives 3 for a broken settings file" does. The helper `refused(env)` checks that nothing was pushed and that no forge client ran. The settings tests write a file with `repo({...})` and read the error with `refusal()`.

**Risks.**
- `cstack/src/commands/publish.ts` is a hot file: it changed in 15 of the last 30 commits that touched it. #176 changes the call of `reviewMarkers()` in it at the same time, two lines above the call of `brokenRules()`.
- `cstack/test/publish.test.ts` changes with it every time, and #163 changes it too. New cases go in a new `describe` block at the end of the file, so that a merge with #163 stays simple.
- **The installed cstack refuses the new key.** The installed `cstack` 0.5.0 refuses a settings file that holds a key it does not know, with exit code 3. I checked it on 2026-12-08 in a scratch repository: `cstack next` printed "commitSubjectPattern: unknown key. ... If this key comes from a newer cstack, update cstack." and exited with 3. Every `cstack` command of a run reads the settings of the worktree: `next`, `unit red`, `unit green`, `unit break`, `unit commit`, `publish` and `audit`. So a commit of this branch that adds the key to `.cstack/settings.json` stops every later `cstack` command of this run. Once merged, it also stops every run of this repository on 0.5.0, including the other tickets of this wave after they update their branch. The per-case report key reached this repository the same way: release 0.4.0 shipped it, and a later commit (`4cb5ec4`, "chore: declare the per-case test report in the settings of this repository") turned it on.
- A refused subject can only be fixed by the user, because the hook refuses `git commit --amend`. The check runs at the very end of the run, so a refusal there costs the user a manual rewrite of the branch.

**Governing decisions.** Decisions 8 and 15 of the epic: one pattern only, which reads the subject and not the files, and a refused subject stops the run with a needs-decision report. The rule of `cstack/src/settings.ts` (lines 11 to 13), recorded by ADR-SIC-D: adding a key keeps the settings at version 1. The rule of `CLAUDE.md`: a commit of code, prompts or tests uses its layer label (`cli`, `skill` or `tests`) as scope, and a fix after a review keeps that scope. No `WHY:` or `DECISION:` comment sits in the code to change, apart from the one about the non-blocking open of the settings file.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `cstack publish` gathers every reason to refuse into one list before any push, and `brokenRules()` gives most of them. Source: `cstack/src/commands/publish.ts`, line 202: "const problems = [...left, ...brokenRules(located.root, plan, deps)];"
- `cstack publish` updates the branch from its target only after the rules pass, so a merge commit that this update makes is never seen by `brokenRules()`. Source: `cstack/src/commands/publish.ts`, line 218: "const updated = remoteBranchHead(branch, options) === undefined && updateBranch("
- The update that `cstack publish` makes with the `merge` setting creates a merge commit with the default message of git. Source: `cstack/src/publish/branch.ts`, line 60: ": git(["merge", "--no-edit", "--end-of-options", ref]);"
- The line of #185 that prints the lines of the check of the old tests sits after the check and before the push, and this ticket leaves it in place. Source: `cstack/src/commands/publish.ts`, line 256: "for (const line of oldTestLines(folder, true))"
- The commits of a unit are listed on the range from the target ref to `HEAD`, and `targetRef()` gives that ref. Source: `cstack/src/plan/commits.ts`, line 66: "`${base}..HEAD`,"
- `targetRef()` is exported, so the new check can reuse the same base as the unit check. Source: `cstack/src/plan/commits.ts`, line 19: "export function targetRef(repoDir: string, targetBranch: string): string {"
- The settings reader refuses any key that it does not know, with the hint to update `cstack`. Source: `cstack/src/settings.ts`, line 105: "text: `unknown key. Allowed keys here: ${allowed.join(", ")}. ${HINT}`,"
- An older `cstack` refuses a settings key that it does not know, so the installed 0.5.0 refuses the new key. Source: `README.md`, line 33: "An older `cstack` also refuses a settings key that it does not know."
- The hook refuses `git commit --amend` for everyone, so a run cannot rewrite the subject of a commit. Source: `cstack/src/hook/git-rules.ts`, line 49: "if (subcommand === "commit" && rest.includes("--amend")) return AMEND;"
- The check of the home folder already tells the executor to stop and ask the user about a commit message, because git cannot reword one without an editor. Source: `cstack/src/publish/home-folder.ts`, line 142: "For a commit message, stop and ask the user, because git cannot reword a commit message without an editor."
- The guides ask each unit commit to follow the Conventional Commits form with the scopes of the conventions file, so the pattern of this repository accepts a unit commit whose plan follows `CLAUDE.md`. Source: `cstack/guides/resolve-issue/plan.md`, line 42: "Each unit makes one commit, in the Conventional Commits form with the scopes of the conventions file."
- The fixes after a review are commits that the executor writes by hand, in the commit format of the conventions file, and they are the commits that lost their scope in earlier runs. Source: `cstack/guides/resolve-issue/review.md`, line 41: "The fixes are ordinary commits, written in the commit format of the conventions file."
- The conventions file asks for the layer label as scope on every commit of code, prompts or tests, also for a fix after a review. Source: `CLAUDE.md`, line 10: "A commit that changes code, prompts or tests uses its layer label as scope, as in `fix(cli): ...`. A fix after a review keeps that scope."
- The retrospective is committed with a `docs` commit, which the pattern accepts without a scope. Source: `cstack/guides/resolve-issue/retro.md`, line 48: "Commit the file on the current branch with a `docs` commit."
- The plan files of this repository are committed with `docs:` subjects, which the pattern accepts without a scope. Source: `docs/projects/run-lessons-into-checks.md`, line 222: "In this repository, the plan files are committed with subjects such as `docs: record the build of #150`"
- The phase that updates the branch makes a merge commit only with the `merge` setting, and the check skips merge commits. Source: `cstack/guides/resolve-issue/update-branch.md`, line 14: "With `merge`, merge the target branch into the branch."
- This repository uses the default `integration` value, which is `rebase`, so a run here makes no merge commit at all. Source: `cstack/src/settings.ts`, line 57: "integration: "rebase","
- The test of `cstack next` compares the printed settings keys with a fixed list, so a new key changes that case. Source: `cstack/test/next-settings.test.ts`, line 49: "expect(keys).toEqual(["
- The test of the settings of this repository expects exactly the keys `testCommands` and `version`. Source: `cstack/test/settings.test.ts`, line 348: "expect(keys).toEqual(["testCommands", "version"]);"
- The paragraph "Exit code 1" of the publish guide sends an open blocking question to a needs-decision report and asks to fix any other reason. Source: `cstack/guides/resolve-issue/publish.md`, line 43: "Read the reasons. A blocking question that is still open leads to a needs-decision report that lists it. Fix any other reason, and run the command again."

## Decisions

- This ticket builds on #141, #144 and #185, which are merged. The line numbers of the ticket are older than #144 and #185, so read `cstack/src/commands/publish.ts`, the guide `cstack/guides/resolve-issue/publish.md` and `README.md` again on `main` before the plan. #185 made `cstack publish` print the lines of the check of the old tests, and added sentences to `publish.md` and to the paragraph of `cstack publish` in the README. (2026-12-08, from the brief of the run)
- The check of this ticket refuses commit subjects that a run cannot fix by itself, because the hook of 0.5.0 refuses `git commit --amend`. So a refused subject leads to a needs-decision report, and only the user decides what to do. (2026-12-08, from the brief of the run)
- The plan checks that the pattern of this repository accepts every subject that the guides of a run write, such as the merge commits of the phase that updates the branch, and the commits of the plan file and of the retrospective. The plan writes what it finds under "Facts", with its source. (2026-12-08, from the brief of the run)
- `cstack/src/commands/publish.ts` has one line, right after the block `if (old.exitCode !== 0) { ... }` and before `pushBranch`, that prints each line of `oldTestLines(folder, true)` through `checkIo.stdout`. Keep that line in place when this ticket changes the function, because the published report copies those lines. Never move it into `summary()` or `pushesLine()`, because `summary()` also runs before the check, with the record of an earlier call. (2026-12-08, from the comment of #185 on the ticket)
- Four tickets of this wave run at the same time, each in its own worktree. #176 changes `cstack/src/temporary-patch.ts`, the messages about leftover markers, `cstack/src/manifest.ts` and the call of `reviewMarkers()` in `publish.ts`. #186 changes `cstack/src/publish/old-tests.ts`, `cstack/src/audit/old-tests.ts`, `runTests`, the guide `plan.md`, ADR-PVL-C and the paragraph of `cstack publish` in the README. #163 changes `cstack next`, `cstack/src/phases.ts`, the plan reader `cstack/src/plan/read.ts`, the guide `questions.md` and several tests, among them `cstack/test/publish.test.ts`. This ticket stays in `brokenRules()` and the settings, and changes their files only as far as it needs. Whichever ticket merges later updates its branch on `main`. (2026-12-08, from the brief of the run)
- Several tickets of this wave may change `README.md` or a specification page. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-08, from the brief of the run)
- Do not change the version in `cstack/package.json`. This ticket is the only one of the wave that changes `.cstack/settings.json`, and it changes that file only to add the key of scope item 6. (2026-12-08, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-08, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. It runs four of the wording checks of the test suite. (2026-12-08, from the brief of the run)
- This run uses `cstack` 0.5.0 and its skills, which the maintainer installed on 2026-12-07. Follow the installed skill and the guides that `cstack next` prints. They start every helper as a Claude Code sub-agent, and they run the units one after the other. (2026-12-08, from the brief of the run)
- A hook of the plugin guards this run. It refuses `git stash`, `git commit --amend`, `git clean`, `git restore .`, `git checkout .` and `git reset --hard` for everyone. It refuses `git push` except for the executor, and `git add` and `git commit` for the implementers. It refuses any direct change to the run records under `<git dir>/cstack`. When the hook itself fails, it asks the user. (2026-12-08, from the brief of the run)
- `cstack next` refuses to start the build until the hook has written its trace. `cstack unit green` checks a test that changed after `cstack unit red` with two extra runs. `cstack publish` runs the old version of each test that the branch changed, on the final code, before it pushes. A unit of the plan declares an intended change of an existing test with a `- Changes test:` line, and the approval gate asks each one as its own question. (2026-12-08, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator with `orca orchestration ask`, and write it in the retrospective with the tag `[guard]`. (2026-12-08, from the brief of the run)
- The retrospective lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. These notes measure the guards. (2026-12-08, from the brief of the run)
- Never start an Orca worker for a helper. Never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-08, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-08, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. Never change `.cstack/settings.json` in this branch beyond what the ticket asks. (2026-12-08, from the brief of the run)
- The plan file is in format `cstack-plan/2`. (2026-12-08, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once with `orca orchestration ask`, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. The coordinator turns each problem into a ticket. (2026-12-08, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-08, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-08, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-08, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-08, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-08, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-08, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-08, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. The auto mode of Claude Code holds such a call for a permission that nobody sees. Write the literal path instead. (2026-12-08, from the brief of the run)
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. (2026-12-08, from the brief of the run)
- If the run stops on a usage limit, the user will ask to resume. Resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-08, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says. That means the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop, as that guide says. Never answer a question yourself. (2026-12-08, from the brief of the run)
- Orca may wake the run with an automatic message that says the coordinator stopped without answering. That message is never the user's answer, as the guide says. After a `Not a stop` message, send nothing and go on with the run. (2026-12-08, from the brief of the run)
- When the brief says to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of Orca's preamble. (2026-12-08, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English, as the conventions file `CLAUDE.md` says. (2026-12-08, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-08, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-08, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-08, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-08, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-08, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-08, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-08, from the brief of the run)
- Read `CLAUDE.md` before you start. It says how to run the tests, how long they take, which labels stand for the ticket states, and which commit address to use. (2026-12-08, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-08, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-08, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-08, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-08, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-08, from the brief of the run)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do, such as reviewing or merging. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-08, from the brief of the run)
- The new key is named `commitSubjectPattern`. It holds one single string, which the reader turns into a pattern with `new RegExp(value)`, with no flag. The check calls `test()` on the subject, so a pattern without `^` matches anywhere in the subject. A value that is not a string, or that `new RegExp()` refuses, is refused with the path `commitSubjectPattern`, like the other keys. Unit 1 builds this, with the cases "readSettings commitSubjectPattern > refuses a commitSubjectPattern that is not a valid regular expression, with the path of the key" and "readSettings commitSubjectPattern > refuses a commitSubjectPattern that is not a string, with the path of the key". (2026-12-08, the user, through the coordinator)
- The subject of a commit is the first line of its full message, read from `%B`, never git's `%s`, which joins the lines of the first paragraph when no blank line follows the first line. Unit 2 builds this, with the case "cstack publish checks the commit subjects > quotes only the first line of a message whose first paragraph has two lines". (2026-12-08, the user, through the coordinator)
- The check lists the commits of `<base>..HEAD`, where `<base>` is what `targetRef()` of `cstack/src/plan/commits.ts` returns, the same base as `listUnitCommits()`. A merge commit is a commit with more than one parent, and the check skips it. When `targetRef()` throws, or when that `git log` fails, the check adds no reason of its own, because the rule about the units reads the same range and already reports it. Unit 2 builds this, and the case "cstack publish checks the commit subjects > never names a merge commit, but names a commit that the merge brings in" pins the merge commits. (2026-12-08, an assumption not asked)
- This branch does not change `.cstack/settings.json`, because the installed `cstack` 0.5.0 refuses a key that it does not know and would stop this run and every other run of this repository. A follow-up ticket turns the key on in this repository after the release that ships it, as commit `4cb5ec4` did for the per-case test report. Negative criterion 4 is tested in a test repository whose settings hold the pattern of this repository. (2026-12-08, the user, through the coordinator)
- The pattern of this repository is `^((docs|chore)(\([a-z-]+\))?|[a-z]+\((cli|skill|tests)\)): \S`. A type other than `docs` and `chore` needs one of the layer labels `cli`, `skill` or `tests` as its scope. `docs` and `chore` take any lowercase scope, or none. The example of the README and the test of negative criterion 4 use this exact pattern, and the follow-up ticket copies it. (2026-12-08, the user, through the coordinator)
- The refusal is one reason in the list of `cstack publish`. It quotes the pattern and names each refused commit by its short hash, with its subject in quotes, oldest first. Control characters are removed from the subject and from the pattern before they are printed. Its advice starts at the parent of the oldest refused commit, so that it never rewrites a commit that is older than the refused ones, and `--rebase-merges` keeps the merge commits. Its third sentence is, word for word: `` In their own terminal, the user runs `git rebase -i --rebase-merges <oldest>^`, marks each of these commits `reword`, and changes only the first line of its message. `` Here `<oldest>` is the short hash of the oldest refused commit, which is the first commit of the list, after `plain()`. This sentence replaces the sentence with `git rebase -i <base>` that unit 2 gives, and the other words of the reason in unit 2 stay as they are. The case "cstack publish checks the commit subjects > gives the whole reason word for word, with the pattern, the base and the advice to keep the Cstack-Unit line" keeps its name and expects the new sentence. In `README.md`, in the section "Check the commit subjects", the sentence "Run `git rebase -i` onto the target branch and mark each refused commit with the word `reword`." is replaced by these three sentences, word for word: "The message names the refused commits from the oldest to the newest. Run `git rebase -i --rebase-merges <commit>^`, where `<commit>` is the first commit that the message names, and mark each refused commit with the word `reword`. This rewrites only the refused commits and the commits that follow them, and `--rebase-merges` keeps the merge commits." Unit 2 builds the message, with the cases "cstack publish checks the commit subjects > gives the whole reason word for word, with the pattern, the base and the advice to keep the Cstack-Unit line" and "cstack publish checks the commit subjects > removes control characters from the subject and the pattern in the message". The change after the build goes in a fix commit, not in a unit. (2026-12-08, the user, through the coordinator)
- The key goes into `DEFAULTS` of `cstack/src/settings.ts` with the value `undefined`, as `testCommands` does, so `cstack next` prints it above every guide. The example settings file `cstack/skills/resolve-issue/templates/settings.json` does not get the key, because a copy of it would turn the check on in a new repository. Three existing test cases change with this, and the plan declares each one with a `- Changes test:` line: the list of keys in `cstack/test/next-settings.test.ts`, the full file in `cstack/test/settings.test.ts`, and the case of the example settings file in `cstack/test/settings.test.ts`. Unit 1 builds this, with the case "readSettings commitSubjectPattern > leaves commitSubjectPattern undefined, marked as the default, when the file does not hold it". (2026-12-08, the user, through the coordinator)
- `README.md` describes the key and the check in a new section of its own, right after the section "A test report per case". It does not change the one-line paragraph of `cstack publish`, which #186 changes at the same time. Unit 4 writes it, with no test. (2026-12-08, the user, through the coordinator)
- The four negative criteria under `## Negative criteria` are the ones of this ticket, and each one gets a case that `cstack unit break` checks. (2026-12-08, the user, through the coordinator)
- The follow-up ticket that turns the key on in the settings of this repository is not created yet. The plan names it as a follow-up, and the coordinator proposes it to the user at the end of this run. (2026-12-08, from the coordinator)
- When `commitSubjectPattern` is set, `cstack publish` refuses before any push when a commit of the branch that is not a merge commit has a subject that does not match. Without the key, it checks no subject. Unit 2 builds this, with the cases "cstack publish checks the commit subjects > refuses a commit whose subject does not match, names its short hash and its subject, and pushes nothing", "cstack publish checks the commit subjects > pushes when every subject matches, then refuses a new commit whose subject does not match" and "cstack publish checks the commit subjects > refuses a subject that does not match, then pushes the same commits once the settings no longer hold commitSubjectPattern". (2026-12-08, from the ticket)
- `brokenRules()` reads `commitSubjectPattern` from the settings itself. The call of `brokenRules()` in `publish()` and the call of `reviewMarkers()` stay as they are, because #176 changes those lines at the same time. Unit 2 builds this. (2026-12-08, an assumption not asked)
- The paragraph "Exit code 1" of `cstack/guides/resolve-issue/publish.md` gets one sentence, between "A blocking question that is still open leads to a needs-decision report that lists it." and "Fix any other reason, and run the command again.". It says, word for word: "A reason about commit subjects that do not match `commitSubjectPattern` leads to a needs-decision report that lists those commits, because only the user may rewrite them." Unit 3 builds this, with the case "publish guide: the commit subjects > the part Exit code 1 sends a refused commit subject to a needs-decision report". (2026-12-08, an assumption not asked)
- Section 9 of `docs/projects/run-lessons-into-checks.md` gets one paragraph right after decision 15. It says, word for word: "The settings of this repository do not hold `commitSubjectPattern` yet. `cstack` 0.5.0 refuses a settings key that it does not know, so a follow-up ticket turns the key on after the release that ships it (#167)." Unit 4 writes it, with no test. (2026-12-08, an assumption not asked)
- The user approved the plan at the approval gate with the option "J'approuve le plan (Recommandé)". The user accepted each of the three declared changes of existing tests with the option "J'accepte ce changement (Recommandé)": the cases "readSettings results > gives back every value of a full file, marked as from the file" and "the example settings file > is accepted, equals the defaults and holds every key except testCommands and review" of `cstack/test/settings.test.ts`, and the case "cstack next and the settings > prints the run line, then the settings block, then the guide" of `cstack/test/next-settings.test.ts`. (2026-12-08, the user, through the coordinator)
- #163 (pull request #198) and #186 (pull request #199) are merged into `main`, up to the merge commit 2670d8c. Both changed `cstack/test/publish.test.ts` and `README.md`, which this branch also changes. #163 also changed `cstack/src/phases.ts`, `cstack/test/next.test.ts` and `cstack/test/run-progress.test.ts`, and a blocking question now counts as answered only when its answer holds a date in the form YYYY-MM-DD. #186 changed `cstack/src/publish/old-tests.ts`, `cstack/src/run-state.ts`, `cstack/src/temporary-patch.ts` and `cstack/src/test-run.ts`. When the run reaches the phase that updates the branch on `main`, bring these changes in, keep the blocks of both sides at the end of `cstack/test/publish.test.ts`, solve any other conflict, and run the whole test suite again before `cstack publish`. (2026-12-08, from the coordinator)
- The case "cstack publish checks the commit subjects > gives the whole reason word for word, with the pattern, the base and the advice to keep the Cstack-Unit line" of `cstack/test/publish.test.ts`, which unit 2 wrote, changes on purpose to expect the advice `git rebase -i --rebase-merges <oldest>^`. The `- Changes test:` line of unit 2 declares it, and the user accepted it with the option "Yes, ce changement est voulu (Recommandé)". (2026-12-08, the user, through the coordinator)

## Architecture

The approach is locked, and the change is small. The settings reader gets one more optional key, `commitSubjectPattern`, checked like the other keys. A new module, `cstack/src/publish/commit-subjects.ts`, holds the check, next to the check of the home folder that also reads the commits of the branch. `brokenRules()` reads the pattern from the settings itself and adds the reason of that module to its list, so the call of `brokenRules()` and the call of `reviewMarkers()` stay as they are while #176 changes them. The check reuses `targetRef()`, so it reads the same range of commits as the rule about the units. The publish guide gets one sentence, and the README gets a section of its own.

No new decision since the question round.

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

### Unit 1: Read an optional commitSubjectPattern from the settings
- Files: `cstack/src/settings.ts`, `cstack/test/settings.test.ts`, `cstack/test/next-settings.test.ts`
- Test: `cstack/test/settings.test.ts`: readSettings commitSubjectPattern > reads commitSubjectPattern from the file, marked as from the file
- Test: `cstack/test/settings.test.ts`: readSettings commitSubjectPattern > leaves commitSubjectPattern undefined, marked as the default, when the file does not hold it
- Test: `cstack/test/settings.test.ts`: readSettings commitSubjectPattern > refuses a commitSubjectPattern that is not a valid regular expression, with the path of the key
- Test: `cstack/test/settings.test.ts`: readSettings commitSubjectPattern > refuses a commitSubjectPattern that is not a string, with the path of the key
- Negative criterion 1: readSettings commitSubjectPattern > refuses a commitSubjectPattern that is not a valid regular expression, with the path of the key
- Changes test: `cstack/test/settings.test.ts`: readSettings results > gives back every value of a full file, marked as from the file — The full file must hold the new key, because the case expects every source to be `file`, and a key that the file leaves out keeps the source `default`.
- Changes test: `cstack/test/settings.test.ts`: the example settings file > is accepted, equals the defaults and holds every key except testCommands and review — The example settings file of the skill does not get the new key, because a copy of it would turn the check on in a new repository. So the list of expected keys leaves out `commitSubjectPattern`, as it leaves out `review`.
- Changes test: `cstack/test/next-settings.test.ts`: cstack next and the settings > prints the run line, then the settings block, then the guide — `cstack next` prints every key of the defaults, so the fixed list of printed keys gets `commitSubjectPattern` at its end.
- Minimum code: In `cstack/src/settings.ts`, add `commitSubjectPattern: string | undefined` at the end of `SettingValues`, and `commitSubjectPattern: undefined` at the end of `DEFAULTS`, after `review`. In `readSettings()`, after the block of `review`, read the key when `Object.hasOwn(data, "commitSubjectPattern")`. A value that is not a string pushes the problem `{ path: "commitSubjectPattern", text: \`must be a string that holds a regular expression, not ${quote(v)}\` }`. A string that `new RegExp(v)` refuses, with no flag, pushes `{ path: "commitSubjectPattern", text: \`must be a valid regular expression, not ${quote(v)}\` }`. Any other string is set with `set("commitSubjectPattern", v)`, as written. In the three changed cases: add `commitSubjectPattern: "^x"` to the `full` object; filter `commitSubjectPattern` out of the expected keys of the example file, next to `review`; and add `"commitSubjectPattern"` at the end of the list of keys that `cstack next` prints.
- Refactor: none
- Commit message: feat(cli): read an optional commitSubjectPattern from the settings
- Depends on: none

Write the four new cases in a new `describe("readSettings commitSubjectPattern", ...)` block, with the helpers `repo()` and `refusal()` of the file. The first case writes `{ version: 1, commitSubjectPattern: "^(docs|feat)(\\([a-z]+\\))?: " }` and expects the value as written and the source `file`. The second case writes `{ version: 1 }` and expects `values.commitSubjectPattern` to be `undefined` and `sources.commitSubjectPattern` to be `default`. The third case writes `"("` as the value and expects one problem whose path is `commitSubjectPattern` and whose text starts with `must be a valid regular expression, not `. The fourth case writes the number `3` and expects one problem whose path is `commitSubjectPattern` and whose text is `must be a string that holds a regular expression, not 3`. Before the code exists, the reader refuses the key as unknown, so each case fails on its text or on the thrown error. The example settings file `cstack/skills/resolve-issue/templates/settings.json` does not change.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "readSettings value rules > refuses review.agent \"my agent\"", "readSettings value rules > refuses review.agent \"Claude\"", "readSettings value rules > refuses review.agent \"a;b\"", "readSettings value rules > refuses review.agent \"1abc\"", "readSettings value rules > refuses review.agent \"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\"", "readSettings value rules > refuses review.model \"a b\"", "readSettings value rules > refuses review.model \"a\\\"b\"", "readSettings value rules > refuses review.model \"a$b\"", "readSettings value rules > refuses review.model \"a;b\"", "readSettings value rules > refuses review.model \"\"", and 13 more.

### Unit 2: Refuse to publish a commit whose subject does not match the pattern
- Files: `cstack/src/publish/commit-subjects.ts`, `cstack/src/publish/home-folder.ts`, `cstack/src/commands/publish.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish checks the commit subjects > refuses a commit whose subject does not match, names its short hash and its subject, and pushes nothing
- Test: `cstack/test/publish.test.ts`: cstack publish checks the commit subjects > gives the whole reason word for word, with the pattern, the base and the advice to keep the Cstack-Unit line
- Test: `cstack/test/publish.test.ts`: cstack publish checks the commit subjects > pushes when every subject matches, then refuses a new commit whose subject does not match
- Test: `cstack/test/publish.test.ts`: cstack publish checks the commit subjects > never names a merge commit, but names a commit that the merge brings in
- Test: `cstack/test/publish.test.ts`: cstack publish checks the commit subjects > refuses a subject that does not match, then pushes the same commits once the settings no longer hold commitSubjectPattern
- Test: `cstack/test/publish.test.ts`: cstack publish checks the commit subjects > refuses a fix commit without a scope made after the review, with the pattern of this repository
- Test: `cstack/test/publish.test.ts`: cstack publish checks the commit subjects > quotes only the first line of a message whose first paragraph has two lines
- Test: `cstack/test/publish.test.ts`: cstack publish checks the commit subjects > removes control characters from the subject and the pattern in the message
- Negative criterion 2: cstack publish checks the commit subjects > refuses a commit whose subject does not match, names its short hash and its subject, and pushes nothing
- Negative criterion 3: cstack publish checks the commit subjects > never names a merge commit, but names a commit that the merge brings in
- Negative criterion 4: cstack publish checks the commit subjects > refuses a fix commit without a scope made after the review, with the pattern of this repository
- Changes test: `cstack/test/publish.test.ts`: cstack publish checks the commit subjects > gives the whole reason word for word, with the pattern, the base and the advice to keep the Cstack-Unit line — The advice now starts at the parent of the oldest refused commit and uses `--rebase-merges`, as the answer to question 4 decided, so the expected text of the reason changes.
- Minimum code: In `cstack/src/publish/home-folder.ts`, export the existing function `plain()`, unchanged. Create `cstack/src/publish/commit-subjects.ts` with one exported function, `commitSubjectProblems(git, root, target, pattern)`, where `git` has the same type as the `git` helper of `brokenRules()`. It returns an empty list when `pattern` is `undefined`. It finds the base with `targetRef(root, target)` from `cstack/src/plan/commits.ts`, and returns an empty list when that call throws a `PlanFormatError`, because the rule about the units already reports it. It runs `git log --no-merges --reverse --format=%h%x1f%B%x1e --end-of-options <base>..HEAD`, and returns an empty list when that call fails, because the rule about the units runs `git log` on the same range and reports the failure. For each record, the subject is the text of `%B` up to its first line break. The function keeps the commits whose subject fails `new RegExp(pattern).test(subject)`. When none is left, it returns an empty list. Otherwise it returns one reason, word for word: `` These commits have a subject that does not match the pattern `<pattern>` of `commitSubjectPattern` in `.cstack/settings.json`: <list>. Only the user may rewrite them, because a run cannot use `git commit --amend`. In their own terminal, the user runs `git rebase -i <base>`, marks each of these commits `reword`, and changes only the first line of its message. The `Cstack-Unit` line must stay, because `cstack publish` finds the commit of a unit by that line. `` Here `<list>` is each refused commit, oldest first, as `<short hash> "<subject>"`, joined by `, `. `<pattern>` and each subject pass through `plain()` first, and `<base>` is the ref that `targetRef()` returned. In `cstack/src/commands/publish.ts`, `brokenRules()` reads `readSettings(root).values.commitSubjectPattern` itself, and pushes the reasons of `commitSubjectProblems(git, root, target, pattern)` right after the `try` block of the rule about the units. The call of `brokenRules()` at line 202 and the call of `reviewMarkers()` do not change, because #176 changes those lines at the same time. The line that prints `oldTestLines(folder, true)` stays where it is.
- Refactor: none
- Commit message: feat(cli): refuse to publish a commit whose subject does not match commitSubjectPattern
- Depends on: 1

Write the eight cases in a new `describe("cstack publish checks the commit subjects", ...)` block at the end of `cstack/test/publish.test.ts`, so that a merge with #163, which also changes this file, stays simple. Each case builds its repository with `makePublishEnv()`. It turns the check on by writing `.cstack/settings.json` into `env.repo` without committing it, as `{ version: 1, commitSubjectPattern: <pattern> }`. An untracked settings file is read, and the rule about uncommitted changes ignores it. The branch of `makePublishEnv()` holds `docs: add the plan`, `feat(cli): unit 1` and `feat(cli): unit 2`, so the cases use the pattern `^(docs|feat)(\([a-z]+\))?: ` unless the case says otherwise. Add a commit with `git(env.repo, "commit", "--allow-empty", "-m", <message>)`, and read a short hash with `git(env.repo, "log", "-1", "--format=%h")`. A case that expects a push sets `env.scenario()` with the answer of `gh pr create` and runs with `--grace 0`, as the case "makes one push, creates the pull request once and records both" does.
- The first case adds the commit `wip`. It expects exit code 1, `refused(env)`, and the text `<short hash> "wip"` in standard error.
- The second case adds the commit `wip`, and computes the base with `targetRef(env.repo, "main")`, imported from `../src/plan/commits.js`. It expects standard error to hold the whole reason above, with the pattern, `<short hash> "wip"` as the list and that base.
- The third case runs once with no added commit and expects exit code 0 and one push. Then it adds the commit `wip`, runs again, and expects exit code 1, still one push, and `<short hash> "wip"` in standard error.
- The fourth case creates a branch `side` from the current branch, adds the commit `side work` on it, goes back to the branch of the plan and runs `git merge --no-ff -m "Merge branch side" side`. It expects exit code 1, the text `"side work"` in standard error, and no `Merge branch side` in standard error.
- The fifth case adds the commit `wip`, runs, and expects exit code 1 and no push. Then it deletes `.cstack/settings.json`, runs again, and expects exit code 0 and one push.
- The sixth case writes the pattern of this repository, `^((docs|chore)(\([a-z-]+\))?|[a-z]+\((cli|skill|tests)\)): \S`. It adds the commit `fix: apply the review findings`, with no `Cstack-Unit` line. It expects exit code 1, `refused(env)`, the text `<short hash> "fix: apply the review findings"` in standard error, and no `feat(cli): unit 1` in standard error.
- The seventh case adds the commit whose message is `wip first line`, a line break, then `second line`, with no blank line between them. It expects exit code 1, the text `"wip first line"` in standard error, and no `second line` in standard error.
- The eighth case adds the commit `wip \u001b[31mred`, and writes the pattern `^(docs|feat)(\([a-z]+\))?: |\u0007`, which holds a bell character. It expects exit code 1, the text `"wip [31mred"` in standard error, and neither `\u001b` nor `\u0007` in standard error.
Before the code exists, `cstack publish` checks no subject and pushes, so each case fails on its first refusal. The existing cases never write `commitSubjectPattern`, so they do not change.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 3: Send a refused commit subject to a needs-decision report in the publish guide
- Files: `cstack/guides/resolve-issue/publish.md`, `cstack/test/guides/publish-guards.test.ts`
- Test: `cstack/test/guides/publish-guards.test.ts`: publish guide: the commit subjects > the part Exit code 1 sends a refused commit subject to a needs-decision report
- Minimum code: In `cstack/guides/resolve-issue/publish.md`, in the first paragraph of the section "Exit code 1", add one sentence between "A blocking question that is still open leads to a needs-decision report that lists it." and "Fix any other reason, and run the command again.". The sentence is, word for word: "A reason about commit subjects that do not match `commitSubjectPattern` leads to a needs-decision report that lists those commits, because only the user may rewrite them." The other words of the guide do not change.
- Refactor: none
- Commit message: feat(skill): send a refused commit subject to a needs-decision report in the publish guide
- Depends on: none

Write the case in a new `describe("publish guide: the commit subjects", ...)` block, with the `section()` and `guide()` helpers of the file. It expects the section "Exit code 1" to hold the new sentence word for word, and the text "A blocking question that is still open leads to a needs-decision report that lists it. A reason about commit subjects" to show in it, which pins its place. `node cstack/scripts/check-wording.ts` found no problem in this sentence on 2026-12-08.

### Unit 4: Describe the check of the commit subjects in the README and the specification
- Files: `README.md`, `docs/projects/run-lessons-into-checks.md`
- No test: The unit changes only documentation, and no test reads these two places. `node cstack/scripts/check-wording.ts` says that no wording check applies to them.
- Minimum code: In `README.md`, add a new section right after the section "A test report per case" and before the section "Measure a run". Do not change the paragraph of `cstack publish`, which #186 changes at the same time. The section is, word for word, the text of the fenced block at the end of this unit, without its fence lines. In `docs/projects/run-lessons-into-checks.md`, add one paragraph to section 9, right after decision 15 and before the line that starts with `**Open questions.**`. It says, word for word: "The settings of this repository do not hold `commitSubjectPattern` yet. `cstack` 0.5.0 refuses a settings key that it does not know, so a follow-up ticket turns the key on after the release that ships it (#167)."
- Refactor: none
- Commit message: docs: describe the check of the commit subjects in the README and the specification
- Depends on: 1, 2, 3

````markdown
## Check the commit subjects

The subject of a commit is the first line of its message, such as `fix(cli): read the saved break time`. You can ask `cstack publish` to check the subject of every commit of the branch before it pushes. To turn the check on, write a regular expression in the key `commitSubjectPattern` of `.cstack/settings.json`. Without this key, `cstack publish` checks no subject.

`cstack publish` reads the commits that the branch has and the target branch lacks. It skips merge commits. When a subject does not match the pattern, `cstack publish` refuses to push. Its message names each such commit by its short hash and quotes its subject.

A run cannot rewrite a commit, because the hook refuses `git commit --amend`. So the run stops and asks you. You rewrite each subject yourself, in your own terminal. Run `git rebase -i` onto the target branch and mark each refused commit with the word `reword`. Change only the first line of the message. Keep the `Cstack-Unit` line, because `cstack publish` finds the commit of a unit by that line.

`cstack` reads the pattern with no flag, and the check looks for a match anywhere in the subject. So start the pattern with `^` when it describes the start of the subject. `cstack` refuses the settings file when the value is not a valid regular expression.

Here is a pattern that asks for a scope on every type except `docs` and `chore`. The scope must be one of the layer labels `cli`, `skill` and `tests`.

```json
{
  "commitSubjectPattern": "^((docs|chore)(\\([a-z-]+\\))?|[a-z]+\\((cli|skill|tests)\\)): \\S"
}
```

This pattern accepts `fix(cli): read the saved break time` and `docs: add the plan of #167`. It refuses `fix: read the saved break time`, because that subject has no scope.

An older `cstack` refuses the key `commitSubjectPattern`, because it does not know it. So a repository can use the key only when every computer that works on it runs a `cstack` that knows the key.

````

## Documentation duties

- README: applies, written to `README.md` by unit 4, as a new section "Check the commit subjects".
- Specification page: applies, written to `docs/projects/run-lessons-into-checks.md` by unit 4, as one paragraph in section 9 that says why the settings of this repository do not hold the key yet.
- The guides: applies, written to `cstack/guides/resolve-issue/publish.md` by unit 3.
- Decision record: does not apply. ADR-SIC-D already says that a new key keeps the settings at version 1, and decisions 8 and 15 of the epic already settle the check.
- The epic #160: does not apply, because its decisions 8 and 15 already describe what this ticket builds.
- Comment on the ticket #167: applies, written in the document phase. It says what was built, the answers of the user, and that the key is not turned on in this repository yet.
- Comment on the dependent ticket #168: applies, written in the document phase. It says where the new check sits in `cstack/src/commands/publish.ts`, because #168 changes the same file next.
- Follow-up ticket: applies, proposed by the coordinator at the end of the run. It turns `commitSubjectPattern` on in `.cstack/settings.json` of this repository after the release that ships the key, and changes the case "the settings file of this repository > holds only version and testCommands and is read without an error" of `cstack/test/settings.test.ts` with it. The pull request body names it.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: The settings file of this repository
The installed `cstack` 0.5.0 refuses a settings key that it does not know, with exit code 3. If this branch adds `commitSubjectPattern` to `.cstack/settings.json` (scope item 6), every later `cstack` command of this run stops, `cstack publish` included. Once merged, every run of this repository on 0.5.0 stops too, including the other tickets of this wave after they update their branch. Should this ticket leave `.cstack/settings.json` unchanged, and leave the change to a follow-up ticket that turns the key on after the release that ships it, as commit `4cb5ec4` did for the per-case test report?
- For: the user
- Answer: Leave `.cstack/settings.json` unchanged in this branch. A follow-up ticket turns the key on after the release, and negative criterion 4 is tested in a test repository with the same pattern. The user picked "Le laisser inchangé ; un ticket de suivi active la clé après la release (Recommandé). Le critère négatif 4 est testé dans un dépôt de test avec le même motif." Source: the user, through the coordinator, on 2026-12-08.

### Question 2: The pattern of this repository
Scope item 6 asks for a pattern that requires a scope for every type except `docs` and `chore`. Which scopes does it accept: any lowercase word, as in `^((docs|chore)(\([a-z-]+\))?|[a-z]+\([a-z-]+\)): \S`, or only the layer labels of `CLAUDE.md`, as in `^((docs|chore)(\([a-z-]+\))?|[a-z]+\((cli|skill|tests)\)): \S`?
- For: the user
- Answer: Only `cli`, `skill` and `tests`, with the pattern `^((docs|chore)(\([a-z-]+\))?|[a-z]+\((cli|skill|tests)\)): \S`. The user picked "Seulement `cli`, `skill` et `tests` (Recommandé)". Source: the user, through the coordinator, on 2026-12-08.

### Question 3: The name and the shape of the new key
The name of a settings key is part of what `cstack` offers to every repository, and renaming it later needs a migration in each repository that uses it. Should the key be named `commitSubjectPattern`, as the ticket suggests, and hold one single string that `new RegExp()` reads with no flag?
- For: the user
- Answer: `commitSubjectPattern`, one single string, read with no flag. The user picked "`commitSubjectPattern`, une seule chaîne, sans option (Recommandé)". Source: the user, through the coordinator, on 2026-12-08.

### Question 4: The advice to reword the refused commits
The refusal text and the README tell the user to run `git rebase -i <base>`, where the base is the target branch. When the target branch moved after a first push, or when the branch holds a merge commit from the `merge` setting, this rewrites commits that are already pushed. `cstack publish` then refuses to push, because it never forces. Should the advice start at the parent of the oldest refused commit instead, as in `git rebase -i --rebase-merges <oldest refused hash>^`? The words of the advice are fixed in a decision of this plan, so I left them as they are.
- For: the user
- Answer: Yes. The advice starts at the parent of the oldest refused commit, with `--rebase-merges`. The user picked "Oui, partir du parent du plus vieux commit refusé, avec --rebase-merges (Recommandé)". Source: the user, through the coordinator, on 2026-12-08.

### Question 5: The test case that the new advice changes
The case `cstack publish checks the commit subjects > gives the whole reason word for word, with the pattern, the base and the advice to keep the Cstack-Unit line` in `cstack/test/publish.test.ts` expects the advice `git rebase -i <base>`. After the answer to question 4, the reason says `git rebase -i --rebase-merges <oldest refused hash>^`, so the old case fails. Is this change of an existing test case on purpose?
- For: the user
- Answer: Yes, this change of the existing test case is on purpose. The user picked "Yes, ce changement est voulu (Recommandé)". Source: the user, through the coordinator, on 2026-12-08.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- Scope item 6 leaves this ticket: this branch does not add the key to `.cstack/settings.json`, and a follow-up ticket turns it on after the release that ships the key. Blocking question: 1
- The advice of the refusal message and of the README starts at the parent of the oldest refused commit, with `git rebase -i --rebase-merges <oldest>^`, instead of `git rebase -i <base>`. Blocking question: 4

## Review log

Impact notes (2026-12-08). `plain()` is now exported from `cstack/src/publish/home-folder.ts`, and its other callers in `cstack/src/commands/publish.ts` are unchanged. The key `commitSubjectPattern` appears in the settings reader, the defaults, `cstack next` output (tested), the README and the guide. The usual companions of `cstack/src/settings.ts` are `cstack/test/settings.test.ts`, `cstack/test/next-settings.test.ts` and `cstack/src/settings-block.ts`. The block prints every key of the defaults, so it needs no change. No WHY or DECISION comment conflicts with the change.

Review findings (2026-12-08), four reviewers.
- Security: a commit message could hold the bytes that split the log records, so a fake record put raw control characters in the short hash and could hide a bad subject. Fixed in the commit "fix(cli): read commit subjects with a random separator and no signature lines". The case "does not let a commit message fake a record with the old separator bytes" covers it. The same commit passes the short hash through `plain()` and adds `--no-show-signature`, as the home folder check does.
- Conventions and simplicity: the copy of `MAX_BUFFER` in the new file. Fixed in the same commit by exporting the constant from `home-folder.ts`.
- Simplicity: read `%s` instead of `%B`. Declined, because a line of Decisions says to read `%B`, as `%s` joins a first paragraph of two lines.
- Simplicity and conventions: pass the settings into `brokenRules()` instead of reading them again. Declined, because a line of Decisions keeps the call of `brokenRules()` unchanged while #176 changes the lines next to it.
- Correctness: the advice `git rebase -i <base>` can rewrite commits that are already pushed when the target branch moved after the first push, and then `cstack publish` cannot push again. Declined here, because the exact words of the advice are fixed in Decisions. Recorded as a non-blocking question. The reviewer suggests `git rebase -i <oldest refused hash>^` with `--rebase-merges`.
Independent review: no code change and no commit. Three judgment calls for the pull request body. First, the advice `git rebase -i <base>` can rewrite commits that are already pushed when the target branch moved after the first push (see the non-blocking question). Second, `brokenRules()` reads the settings a second time, on purpose, because #176 changes the lines next to its call. Third, once the key is turned on, a `git revert` commit with the subject `Revert "..."` would be refused by the pattern of this repository, and no guide creates one today.

Fix after the answers (2026-12-08). Blocking question 4 changed the advice of the refusal and of the README. The fix commit "fix(cli): start the rebase advice at the parent of the oldest refused commit" builds it, with one new case. The typecheck and the 10 cases about commit subjects pass. The change is small and in the lines that the earlier reviews already read, so I ran no new review.

## Briefing

### What you should know about what was built

`cstack publish` now refuses to push when a commit of the branch has a subject that does not match the new optional setting `commitSubjectPattern`. Merge commits are skipped, and without the setting nothing changes. The build does what the ticket asked, apart from the settings of this repository, which you moved to a follow-up ticket. I ran the new test cases and the type check again, and they pass.

**What you need to do.**

- Nothing is open about the rebase advice. You answered "yes" and the advice now starts at the parent of the oldest refused commit.
- Approve the follow-up ticket that turns the key on in this repository after the release. It should also decide about `Revert "..."` subjects, because this repository's pattern refuses them.
- Merge the pull request yourself, once the checks are green.

**What to watch.**

- This branch and the ticket that changes `cstack next` (#163) both add a block at the end of `cstack/test/publish.test.ts`. Whichever merges second gets a conflict there. Keep both blocks.
- Once the follow-up ticket turns the key on here, every computer that still runs `cstack` 0.5.0 stops at every `cstack` command with exit code 3. Update `cstack` on every machine before that merge.

**What changed since the plan.**

- The security review hardened how the subjects are read. A commit message could fake a log record and hide a bad subject, so the separator is now random. The short hash is cleaned of control characters too, and signature lines are turned off.

#### Details

**What was built and how I checked it.** Unit 1 adds `commitSubjectPattern` to `SettingValues` and `DEFAULTS` with the value `undefined` (`cstack/src/settings.ts`, lines 45 and 66), and reads it at lines 323 to 335: a non-string and a string that `new RegExp()` refuses are both refused with the path of the key. Unit 2 adds `cstack/src/publish/commit-subjects.ts` and one line in `brokenRules()` (`cstack/src/commands/publish.ts`, line 95), which reads the settings itself as the Decisions ask. Unit 3 adds the sentence of the publish guide (`cstack/guides/resolve-issue/publish.md`, line 43). Unit 4 adds the README section and the paragraph of the specification page. On 2026-12-08 I ran `npx vitest run` on `settings.test.ts`, `next-settings.test.ts`, `guides/publish-guards.test.ts` and `publish.test.ts`, filtered to the cases about settings and commit subjects: 28 cases passed. `npm run typecheck` passed. The commits of this branch (`feat(cli)`, `feat(skill)`, `fix(cli)` and `docs:`) all match the pattern of this repository, so the branch would pass its own check once the key is on.

**The rebase advice.** You decided in blocking question 4 that the advice starts at the parent of the oldest refused commit. The reason in `cstack/src/publish/commit-subjects.ts` now lists the refused commits from the oldest to the newest and tells the user to run `git rebase -i --rebase-merges <oldest>^`. This only rewrites commits that were never pushed, because the check refuses before any push, and `--rebase-merges` keeps the merge commits. The case "starts the advice at the parent of the oldest refused commit, and lists the refused commits from the oldest" and the word-for-word case in `cstack/test/publish.test.ts` pin it, and the third paragraph of the README section says the same.

**The follow-up ticket.** It turns the key on in `.cstack/settings.json` and changes the case "the settings file of this repository > holds only version and testCommands and is read without an error" of `cstack/test/settings.test.ts`, as the documentation duties say. The independent review noted that the pattern of this repository refuses `Revert "..."` subjects, and the question round found it refuses `fixup! ...` subjects too. No guide writes them today, so this is a choice for the follow-up ticket, not a question for this one. If nobody decides, a manual `git revert` during a run would stop `cstack publish` with a refusal that only the user can fix.

**The merge with the ticket that changes `cstack next` (#163).** The plan put the new cases in a new `describe` block at the end of `cstack/test/publish.test.ts` to make the merge simple. The Decisions say #163 also changes that file. When two branches both append at the end of a file, git reports a conflict on the same spot, so the second merge needs a manual resolution that keeps both blocks. The one-line change in `brokenRules()` sits away from the call of `reviewMarkers()` that #176 changes, so I expect no conflict there.

**The installed version.** The settings reader refuses an unknown key (`cstack/src/settings.ts`, line 107), and `README.md`, line 33, says an older `cstack` does the same. The new README section repeats it. So the follow-up ticket must wait until every machine that works on this repository runs the release that ships the key, or every `cstack` command there exits with 3.

**What changed since the plan.** The plan read the log with `%h%x1f%B%x1e`. The security reviewer found that a commit message could hold those bytes and fake a record, which put raw control characters in the short hash and could hide a bad subject. The fix commit `8a076c2` uses a random separator from `randomBytes(16)` (`cstack/src/publish/commit-subjects.ts`, line 21), passes the short hash through `plain()`, adds `--no-show-signature`, and reuses the exported `MAX_BUFFER` of `cstack/src/publish/home-folder.ts`. The case "does not let a commit message fake a record with the old separator bytes" covers it. The reviewers' proposals to read `%s` and to pass the settings into `brokenRules()` were declined, because lines of Decisions fix both.

**The earlier questions.** Blocking question 1 was resolved by leaving `.cstack/settings.json` unchanged, and negative criterion 4 is tested in a test repository with the same pattern. Blocking question 2 was resolved with the layer labels `cli`, `skill` and `tests`, and the README example and the test use that exact pattern. Blocking question 3 was resolved with `commitSubjectPattern`, one string, no flag. The first line of `%B` is read instead of `%s`, as the user chose, and the case with a two-line first paragraph pins it. The message explains the reword and the `Cstack-Unit` line, as the user accepted.

**Smaller observations.** `brokenRules()` reads the settings a second time, after `publish()` already read them at line 200, so a broken settings file still stops `cstack publish` with exit code 3 before the new check runs. A pattern with catastrophic backtracking could slow `cstack publish`, but it comes from the repository's own settings and subjects are short. `cstack next` prints the pattern with `JSON.stringify` (`cstack/src/settings-block.ts`, line 10), so control characters in it are escaped there too.

I checked security and authorization, the data model, scale, failure modes and rollback, user-facing edge cases, operations and cost, reversibility and hidden coupling, and found nothing else in them.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): refuse to publish a commit whose subject does not match commitSubjectPattern

````markdown
`cstack publish` now refuses to push when a commit of the branch has a subject that does not match a new optional setting, `commitSubjectPattern`. Without the setting nothing changes. Merge commits are skipped.

## What was built

- `cstack/src/settings.ts` reads `commitSubjectPattern` from `.cstack/settings.json`. It is one string that `new RegExp()` reads with no flag. A value that is not a string, or a string that is not a valid expression, is refused with the path of the key.
- `cstack/src/publish/commit-subjects.ts` lists the commits of the range from the target branch to `HEAD` and adds one reason to the list of `cstack publish` when some subjects do not match. The reason names each refused commit by its short hash and subject, oldest first, and quotes the pattern.
- The advice in the reason starts at the parent of the oldest refused commit: `git rebase -i --rebase-merges <oldest>^`. This only rewrites commits that were never pushed, because the check refuses before any push. Only the user may rewrite them, so the publish guide sends this reason to a needs-decision report.
- The log is read with a random separator, and the short hash is cleaned of control characters, so a commit message cannot fake a record and hide a bad subject.
- `README.md` and the specification page describe the key and the check.

## Decisions

- This branch does not turn the key on in `.cstack/settings.json`. The installed `cstack` 0.5.0 refuses a key that it does not know, so it would stop every run of this repository. A follow-up ticket turns the key on after the release that ships it.
- The pattern for this repository, used in the README and in the tests, is `^((docs|chore)(\([a-z-]+\))?|[a-z]+\((cli|skill|tests)\)): \S`.

## Things to know

- The pattern of this repository would refuse `Revert "..."` and `fixup! ...` subjects. No guide writes them today. The follow-up ticket should decide about them.
- `brokenRules()` reads the settings a second time on purpose, because #176 changes the lines next to its call.
- This branch and #163 both add a block at the end of `cstack/test/publish.test.ts`. Keep both blocks when you merge the second one.

The plan file is `docs/plans/2026-12-08-167-check-the-commit-subjects-of-the-branch-before-the-push.md`.

Fixes #167
````

## Documentation

- Comment on the ticket #167, posted with `cstack tracker comment`: https://github.com/gambitl/claude-code-stack/issues/167
- Comment on the dependent ticket #168, posted with `cstack tracker comment`: https://github.com/gambitl/claude-code-stack/issues/168
- README: new section "Check the commit subjects" in `README.md`, by unit 4.
- Specification page: one paragraph in section 9 of `docs/projects/run-lessons-into-checks.md`, by unit 4.
- Guide: one sentence in `cstack/guides/resolve-issue/publish.md`, by unit 3.
- No decision record, as the documentation duties say.

## Executor notes

- Unit 1 and unit 4 implementers each reported that `cstack` modified the plan file before they started, so it showed as modified in `git status` until I committed it.
- `cstack unit red` warned about old cases that passed before the code, for units 1 and 2. They were unchanged cases, so I left them.
- The implementer of unit 2 cut the output of its break run with `tail`, so it could not read one accept line. `cstack unit commit` accepted all three breaks anyway.
- A background wait in my own shell was moved to the background after 180 seconds three times, so I waited for the commit with an `until` loop instead.
- The advisor's scratch repository outside the worktree met the guard on `git reset --hard` and `git push`. It did not work around either.
- The first run stopped on question 4, which the guide cannot test. The decision says the change goes in a fix commit, while the guide says to add a unit, so I used a fix commit.

## Hand-off log

<one entry per executor run, dated: what the run did and which report it returned. The user's answers go in "Decisions", not here.>

- 2026-12-08, second run: applied the answer to blocking question 4 in a fix commit, corrected the briefing, and went on to the next phases.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

**Leave `.cstack/settings.json` of this repository unchanged in this branch.** The installed `cstack` 0.5.0 refuses a key that it does not know, with exit code 3. I checked it in a scratch repository. If this branch adds the key, every later `cstack` command of this run stops, `cstack publish` included. Once merged, the other three tickets of this wave would stop too, as soon as they update their branch on `main`. I recommend that a follow-up ticket turns the key on after the release, as commit `4cb5ec4` did for the per-case test report. The negative criterion stays tested, in a test repository that uses the same pattern.

**The pattern of this repository accepts only the scopes `cli`, `skill` and `tests`.** If the settings file stays unchanged, this pattern only feeds the README example and the test, and the follow-up ticket copies it. On the 1456 subjects of `main` that are not merges, it refuses 36 old subjects, against 33 for a pattern that accepts any word. The three extra ones are `refactor(test):` and `fix(docs):`, which break the rule of `CLAUDE.md`. Both patterns also refuse `feat(cli)!:` and `fix(cli,skill):`. I recommend the scopes of `CLAUDE.md`, because that is the rule the check exists to enforce.

**The key is named `commitSubjectPattern` and holds one single string.** Every repository that uses `cstack` sees the name of a settings key, so renaming it later means a migration in each of them. I recommend the name that the ticket already suggests.

**I will do this unless you say no.**

- I read the first line of the full commit message, not the `%s` field of git. I checked that `%s` joins the lines of the first paragraph when no blank line follows the first line.
- The refusal message tells the user how to fix it: `git rebase -i` with `reword`, changing only the first line. Without the `Cstack-Unit` line, `cstack publish` would think the unit has no commit. A reword keeps the run valid, because the audit reads the author date, and a rebase keeps it.
- `cstack next` shows the key in its settings block, and three existing test cases change with it.
- The README describes the key in its own section, and leaves the one-line paragraph of `cstack publish` alone, because the ticket about the old tests (#186) changes it too.

#### Details

**The settings file of this repository (blocking question 1, already answered by a test, the answer still belongs to the user).** I agree with the draft. Scope item 6 asks this ticket to add the key to `.cstack/settings.json`, so dropping it changes the scope, and only the user can decide that. The evidence is the scratch run that printed "commitSubjectPattern: unknown key" and exited with 3. The source is `cstack/src/settings.ts`, line 105, and `README.md`, line 33. Every command of a run reads the settings of the worktree, so the stop would hit this run at its first `cstack` call after the commit. After the merge, it would hit the three other tickets of the wave (#163, #176, #186) as soon as their `update-branch` phase brings `main` in, because they all run on the installed 0.5.0. I rejected the option of making the reader accept unknown keys: it would weaken a refusal that ADR-SIC-D keeps on purpose, and it would be out of scope. If nobody decides, the plan follows scope item 6, and the run stops itself. Acceptance stays met without the key in this repository, because criterion 4 says "in a repository with the pattern of this repository", and a test repository can carry that pattern.

**The pattern of this repository (blocking question 2, answered by a test, the choice belongs to the user).** I agree with the draft's recommendation of the layer labels. I re-ran both patterns on a few edge subjects. Both refuse `feat(cli)!: x`, which is the breaking-change marker of Conventional Commits, and `fix(cli,skill): x`, which names two scopes. Both accept `test(tests): x`. No guide of the run writes `!` or two scopes, so the refusal is harmless today. If the user answers question 1 with "leave the file unchanged", the stakes of this question are low. The pattern then lives only in the README example and in the negative test, and the follow-up ticket can still change it. If nobody decides, the plan takes the layer labels.

**The name and the shape of the key (blocking question 3, only the user can answer).** A settings key is a public interface of `cstack`, because repositories copy it into their own settings files. So the plan should not take the name as an assumption, as `## Decisions` does today. A single string keeps decision 8 of the epic, which allows one pattern only. An object with flags or a list of patterns would open the door to the rule per path that the CTO review of 2026-12-05 put out of scope. If nobody decides, the plan uses `commitSubjectPattern` with one string and no flag.

**The first line, not git's subject field (non-blocking).** The ticket defines the subject as the first line of the message. Git's `%s` placeholder is the first paragraph with its line breaks replaced by spaces. I checked it in a scratch repository: a message "fix(cli): first line", then "second line no blank" on the next line, gives `%s` = "fix(cli): first line second line no blank". A pattern that ends with `$` would then judge a different text than the user sees. Read `%B`, or `%s` with a separator and a split on the first newline of the raw body, and keep the first line. A test case with a two-line first paragraph pins this. If nobody decides, the implementer will likely use `%s`, which works for every pattern anchored only at the start.

**How the user fixes a refused subject (non-blocking).** Decision 15 of the epic gives the rewrite to the user. The message should say how to do it without breaking the run. A reword through `git rebase -i <base>` keeps the author dates. `cstack audit` reads the author date of unit commits (`cstack/src/audit/evaluate.ts`, line 209: `%aI`). The unit check finds commits by their `Cstack-Unit` trailer (`cstack/src/plan/commits.ts`, line 64). So a reword that changes only the first line keeps both checks green. A rewrite with `git commit --amend -m "<new subject>"` would drop the trailer, and `buildDone()` would then report the unit as having no commit. The check of the old tests lists files from history, not from saved hashes, and the saved red commit is read with `git cat-file -e`, which still finds the old object after a rebase. So no other record of the run breaks. The existing message of the home-folder check (`cstack/src/publish/home-folder.ts`, line 142) already tells the executor to stop and ask the user, so the new message should read the same way. If nobody decides, the message only says that the user must rewrite the commits, and a user may lose the trailer.

**The settings block, the tests and the README (non-blocking).** I keep the three draft recommendations. The key goes into `DEFAULTS` with `undefined`, as `testCommands` does, so `cstack next` prints it and the executor sees the pattern before it writes a fix commit. The example settings file of the skill does not get the key, and the case that compares it with `DEFAULTS` changes to exclude it. The README gets a section of its own, because #186 changes the one-line paragraph of `cstack publish` at the same time. The message removes control characters from the subject with the same `plain()` rule as `publish.ts`. It should also remove them from the pattern, because the settings file of a cloned repository is not trusted text either.

**Smaller observations, kept out of the short version.** The new check runs inside `brokenRules()`, before the fetch of the target branch at `cstack/src/commands/publish.ts`, line 218. So the base is the last fetched upstream, which is the same base that the unit check already uses, and nothing new can go stale. An empty string is a valid regular expression that accepts every subject, so the reader accepts it, which is harmless. A pattern with catastrophic backtracking could slow `cstack publish`, but the pattern comes from the repository's own settings and subjects are short, so no time limit is needed.

I checked security and authorization, the data model, scale, failure modes and rollback, user-facing edge cases, operations and cost, reversibility and hidden coupling. Apart from the points above, I found nothing in them.

### Open questions and answers

**Blocking question 1** (the settings file of this repository). Recommended answer: yes, leave `.cstack/settings.json` unchanged in this branch and let a follow-up ticket turn the key on after the next release. I checked it on 2026-12-08: in a scratch repository whose settings hold `commitSubjectPattern`, the installed `cstack next` printed "commitSubjectPattern: unknown key. Allowed keys here: version, integration, recordsLanguage, forbiddenTools, commitAttribution, testCommands, review. If this key comes from a newer cstack, update cstack." and exited with 3. Every command of a run reads these settings: `next`, `unit red`, `unit green`, `unit break`, `unit commit`, `publish` and `audit`. The negative criterion about "the pattern of this repository" is still tested, in a test repository that uses that pattern. The README gives the pattern as an example.

**Blocking question 2** (the pattern of this repository). Recommended answer: only the layer labels `cli`, `skill` and `tests` for the types that need a scope, and any scope or none for `docs` and `chore`. I checked both patterns on 2026-12-08 against the 1456 subjects of `main` that are not merge commits. The pattern with any scope refuses 33 of them: 13 `fix:`, 9 `feat:`, 2 `test:`, 1 `ci:` and 8 early commits with no type. The pattern with the layer labels refuses 36: the same 33, plus 2 `refactor(test):` and 1 `fix(docs):`. Both accept `docs: add the plan of #185`, `docs: add the retrospective of #185`, `chore: start`, `chore(plan): x`, `feat(cli): x` and `fix(cli): apply the review findings`. Both refuse `fix: no scope`, `Revert "fix(cli): x"` and `fixup! fix(cli): x`. A merge commit is never checked.

The user answered blocking questions 1 and 2 with the recommended options, through the coordinator, on 2026-12-08.

**The name of the key** (became blocking question 3 after the advisor asked for it). The ticket suggests `commitSubjectPattern`. The user chose it, with one string and no flag, through the coordinator, on 2026-12-08.

**How the pattern is read** (non-blocking). The reader builds the pattern with `new RegExp(value)`, with no flag, and the check uses `test()`, so a pattern without `^` matches anywhere in the subject. The user then chose the option of the advisor about the first line: the check reads the first line of the full message, not git's `%s`, through the coordinator, on 2026-12-08.

**The key in the settings block of `cstack next`, and the existing tests it changes** (non-blocking, "I will do this unless you say no"). The key goes into `DEFAULTS` with the value `undefined`, as `testCommands` does. So `cstack next` prints it above every guide, and the executor sees the pattern before it writes a fix commit. This changes three existing test cases, which the plan declares with `- Changes test:` lines. The example settings file of the skill does not get the key, because a copy of that file would turn the check on in a new repository. Accepted by the user, through the coordinator, on 2026-12-08.

**Where the README describes the key** (non-blocking, "I will do this unless you say no"). A new section of its own, after "A test report per case". It does not change the paragraph of `cstack publish`, which is one single line that #186 changes at the same time. Accepted by the user, through the coordinator, on 2026-12-08.

**The message of a refused subject** (non-blocking, "I will do this unless you say no"). One reason in the list of `cstack publish`. It names the pattern, then each commit by its short hash with its subject in quotes, with control characters removed. It ends by saying that only the user may rewrite these commits, because the hook refuses `git commit --amend`. The user also accepted that it explains the reword with `git rebase -i`, keeping the `Cstack-Unit` line, through the coordinator, on 2026-12-08.

**The negative criteria.** The user accepted the four criteria as listed, through the coordinator, on 2026-12-08.

### Architecture options

No real choice remained after the question round, so no architect ran.

- 2026-12-08, executor run 1: moved #167 to "in progress" with cstack tracker move, and committed the plan file.
- 2026-12-08, executor run 1: built units 1 to 4, reviewed with four reviewers and the independent reviewer, rebased onto main (66 new commits, no conflict, 2366 tests pass), documented the ticket and #168, and wrote the briefing.
