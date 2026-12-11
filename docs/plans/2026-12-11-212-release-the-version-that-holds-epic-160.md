# Plan: #212 — B1-1: Release the version that holds epic #160

Format: cstack-plan/2
Written by: cstack 0.5.0
Date: 2026-12-11
Ticket: https://github.com/gambitl/claude-code-stack/issues/212
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/measure-a-full-run.md`), ADRs in `docs/decisions/`
Branch: gambitl/release-0-6-0
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-11T12:58:01+01:00
Ready for review at: 2026-12-11T13:13:52+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Publish a new version of `cstack` that holds all the work of epic #160, so that the two measured runs use it.

- **What the title means**: A release is a published version of `cstack`. It is a GitHub release with a packaged file that people install. Epic #160 is the project that added new checks to `cstack` and the third format of the plan file. Its work is on `main`, but no release holds it yet.
- **Why we are doing it**: The comparison of this project measures the tool as a user installs it, not a build from the repository. Version 0.5.0 lacks the work of epic #160, so measuring it would measure the past.
- **For the user**: The maintainer publishes one clear version. A user learns what changed, and that a run started with 0.5.0 must finish before the upgrade.

**Goal.** This ticket raises the version of `cstack` to 0.6.0 and writes its release notes. The maintainer pushes the tag that publishes it. This ticket never pushes a tag.

### Where things are today (read first)

* **The version**: `cstack/package.json` holds `0.5.0` at line 3. `cstack/package-lock.json` holds it at lines 3 and 9. The `prepack` script (line 22) runs the build.
* **The tags**: The tag `v0.5.0` was pushed on 2026-12-07.
* **The release workflow**: `.github/workflows/release.yml` runs when a tag that starts with `v` is pushed (lines 3 to 5). It checks that the tag equals `v` followed by the package version (lines 28 to 36). It runs `npm ci`, `npm test` and `npm pack` (lines 37 to 43). Then `gh release create … --generate-notes` (line 49) publishes the automatic notes of GitHub, so the maintainer replaces them.
* **The release notes**: Each version has one file in `docs/releases/`, added by its own commit, `docs: add the release notes of cstack X`. `docs/releases/v0.5.0.md` has these headings: "How to upgrade", "Guards that cstack enforces during a run", "Changes in the `resolve-issue` skill", "Other changes", "What to watch after the upgrade" and "How to go back to 0.4.1". Each ticket is a bullet with a bold lead, and the bullet ends with the ticket number, such as "(#143)".
* **Why the minor number goes up**: Plan format 3 refuses a plan of format 2 during a run. In `cstack/src/plan/read.ts`, `PLAN_FORMAT` is `cstack-plan/3` (line 3) and `LAST_VERSION_2_READER` is `"0.5.0"` (line 9). `stopOnFormat` (lines 266 to 296) refuses every other format. Only `cstack audit` and `cstack measure` accept older formats. ADR-RLC-A asks the release notes to tell users to finish their runs first. #104 raised the minor number for plan format 2 in the same way.
* **What changed since 0.5.0**: These tickets of epic #160 are not in 0.5.0: #190, #163, #167, #196, #164, #197, #165, #168, #166 and #169. These tickets outside the epic are not in 0.5.0 either: #148 (documentation only), #185, #186, #195, and #176, which adds the command `cstack marker fix`. #161, #178 and #187 are already in 0.5.0.
* **The README**: The section "Install cstack" runs from line 18 to line 66 of `README.md`. Its install command (line 23) uses `<version>`, so it needs no number. Line 31 already says that the first release after 0.5.0 refuses a run that 0.5.0 started.
* **The tests**: No test hard-codes the version or reads `docs/releases/`. `cstack/test/pack.test.ts` reads the version (line 9) and expects the file `gambitl-cstack-${version}.tgz` (line 15).

### Scope

1. Raise the version to 0.6.0 in `cstack/package.json` and in `cstack/package-lock.json`.
2. Write `docs/releases/v0.6.0.md` in the shape of `docs/releases/v0.5.0.md`. It lists every ticket above. It says that a run started by 0.5.0 must finish before the upgrade. It says how to go back to 0.5.0.
3. Commit the release notes on their own, as `docs: add the release notes of cstack 0.6.0`.
4. Check that the install section of `README.md` and its list of commands match this version.
5. After the merge, the maintainer pushes the tag `v0.6.0`. Once the workflow has published the release, the maintainer replaces its automatic notes with the file of step 2, with `gh release edit v0.6.0 --notes-file docs/releases/v0.6.0.md`.
6. The maintainer installs the release as a user does, and checks that `cstack doctor` exits with 0.

### Acceptance (TDD)

* `cstack/test/pack.test.ts` passes with version 0.6.0.
* `docs/releases/v0.6.0.md` names every ticket that 0.5.0 does not hold. It says that a run started by 0.5.0 must finish before the upgrade.
* After the merge, the release `v0.6.0` exists with those notes, and `cstack doctor` exits with 0 on the maintainer's machine. The maintainer checks these two points after the run of this ticket.
* Negative: the run of this ticket pushes no tag.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: S** · Blocked by: none · Feeds: #214, #215


### Decisions already taken upstream

These decisions come from epic #210, "Epic: Measure a full run of the current version" (https://github.com/gambitl/claude-code-stack/issues/210), and its specification page `docs/projects/measure-a-full-run.md`. They were taken on 2026-12-11.

1. The runs use a new release of `main`, installed as a user installs it. That release holds epic #160.
2. The baseline has two runs, like runs 1 to 4. The gap between them is published, to show the noise.
3. Runs 1 and 2 of the prose skill stay the comparison, because the models are the same as today. The newer versions of Claude Code and Orca are recorded as a limit.
4. Only the four kinds of tokens and the time are published as figures. Four more measures stay private and are published in words: the questions asked to the maintainer, the size of the plan file, the tokens by agent and by phase, and the largest context of each agent.
5. A special coordinator is a Claude Code session that serves only runs 5 and 6. It answers the questions of the runs from an answer sheet. It asks the maintainer only when the sheet does not cover a question, and it adds that answer to the sheet before the second run.
6. The sandbox stays until the last measure of the roadmap.
7. No decision rule is written before the runs. The maintainer decides after reading the results. Section 10 of the specification records the objection and the maintainer's reason.
8. Each later step of the roadmap ends with two comparison runs.

The epic also says: "The epic changes no prompt, no guide and no command, apart from the version number and the release notes. It adds no check to `cstack`, and it makes no new run of the prose skill." Its open question 4 says: "The version number is decided by the ticket of US-1. The default is 0.6.0, because version 3 of the plan format refuses a plan of version 2."

The ADRs that these decisions and the ticket name:

- ADR-RLC-A, "Version 3 of the plan format": `docs/decisions/ADR-RLC-A-plan-format-version-3.md`.
- ADR-SIC-G, "Continue or stop": `docs/decisions/ADR-SIC-G-continue-or-stop.md`.
- ADR-MFR-A, "Results of the baseline measure", does not exist yet. The ticket of US-6 creates it.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

none

## Dependencies

clear

## Code mapping

**Entry points.** The version lives on three lines: line 3 of `cstack/package.json`, and lines 3 and 9 of `cstack/package-lock.json`. No other file holds the version. The plugin files under `cstack/skills/*/.claude-plugin/` have no `version` field. `cstack --version`, `cstack doctor` and `cstack skills install` read the version from `package.json` at run time, so they need no change.

**The list of tickets.** `git log v0.5.0..origin/main --merges --oneline` on 2026-12-11, at 33a55ae, shows 16 pull requests merged into `main` and three merges of `main` into a branch. No commit reached `main` outside a pull request. The 16 pull requests close exactly the 15 tickets that the ticket lists, plus #211, which adds the specification page of epic #210 and closes no ticket. The pairs are #193 for #190, #194 for #185, #192 for #148, #198 for #163, #199 for #186, #200 for #167, #201 for #196, #202 for #195, #203 for #164, #204 for #176, #205 for #197, #206 for #165, #207 for #168, #208 for #166 and #209 for #169.

**What each ticket changed for a user**, read from the bodies of those pull requests:

- #169: plan format 3. Each line of `## Decisions` ends with `Built by Unit <n>: <the case>` or `Not a behaviour rule.`, and the close of the plan checks it. A run refuses a plan of version 2 and names 0.5.0. `cstack audit` and `cstack measure` still read version 2.
- #163: `cstack next --done questions` refuses to close the questions phase while a blocking question is open. An answer counts only when it holds a date in the form YYYY-MM-DD.
- #197: the refusal of an open blocking question and the plan template name the form YYYY-MM-DD.
- #164: `cstack next --done ready` refuses an empty Hand-off log, or one that still holds a placeholder line of the template.
- #165: `cstack next --done update-branch` refuses a commit hash in the Review log or the Hand-off log that is no longer on the branch. `cstack publish` runs the same check before it pushes.
- #166: the independent reviewer hands its report to `cstack report submit independent-review`, which also runs the whole test suite. The close of the independent-review phase needs that saved report and a passing run.
- #167: a new optional setting, `commitSubjectPattern`. When it is set, `cstack publish` refuses a commit whose subject does not match it. Version 0.5.0 refuses this key, because it does not know it.
- #168: `cstack tracker comment --after-publish` keeps a comment that needs the pull request link. `cstack publish` posts it once the pull request exists and its checks are green. `cstack audit` shows each waiting comment.
- #190: the guide `coordinator-questions` settles two cases of the relay between an Orca worker and its coordinator.
- #196: an answered question moves out of the open questions of the pull request body, under a new heading.
- #185: `cstack publish` prints the result of the check of the old tests, with the words of `cstack audit`.
- #186: when a branch changes a snapshot file and not its test, the check of the old tests runs the test file that owns the snapshot.
- #176: leftover markers of `cstack unit break` are removed safely under the commit lock, and the new command `cstack marker fix` removes them. Every message about a marker names that command.
- #148: documentation only. It records an eval run of the two eval cases on 0.5.0.
- #195: a third eval case of the plugin, `hook-in-trial`, proves that the hook runs inside a trial.

**The release notes.** `docs/releases/v0.5.0.md` is the model. Its headings are "How to upgrade", "Guards that cstack enforces during a run", "Changes in the `resolve-issue` skill", "Other changes", "What to watch after the upgrade" and "How to go back to 0.4.1". Each ticket is a bullet with a bold lead or a plain sentence, and it ends with the ticket number in brackets. `docs/releases/v0.4.0.md`, written by #104 for the move to plan format 2, opens with a short warning and a section "Before you upgrade". The notes of 0.6.0 need the same warning, because the change of format is the same kind.

**The commits.** The version commit of 0.5.0 is `chore(cli): raise the version of cstack to 0.5.0`, and it changes only the two files. The release notes commit is `docs: add the release notes of cstack 0.5.0`, alone. The ticket asks the same shape for 0.6.0.

**The README.** The section "Install cstack" uses `<version>` in its install command, so it needs no number. Its paragraph about updates already says that the first release after 0.5.0 refuses a run that 0.5.0 started, which stays true. One mismatch exists. The section "Commands" says "`cstack` has twenty commands", but `cstack/src/manifest.ts` lists twenty-one since #176 added `cstack marker fix`. `cstack/test/manifest.test.ts` already has a case named "holds twenty-one built commands and none that is not built". The README list itself names all twenty-one commands.

**The tests.** No test hard-codes the version or reads `docs/releases/`. `cstack/test/pack.test.ts` reads the version and expects `gambitl-cstack-<version>.tgz`, so it passes with 0.6.0 without a change. `cstack/test/plan/read.test.ts` has a case "ships in a version higher than the last version that reads cstack-plan/1", which #104 added. No such case exists for `LAST_VERSION_2_READER`. The plan of #169 left it out on purpose, because it would have failed until this release.

**The release workflow.** `.github/workflows/release.yml` runs on a pushed tag that starts with `v`. It checks that the tag equals `v` and the package version, runs `npm ci`, `npm test` and `npm pack`, and creates the release with automatic notes. This run triggers none of it, because it pushes no tag.

**Governing decisions.** ADR-RLC-A, line 41, says: "Runs in progress must finish before the upgrade. The release notes of the next release need to ask users for that." Its line 29 says that `cstack` refuses a plan of version 2 for a run and names 0.5.0. The epic says that the version number is the default 0.6.0, because version 3 of the plan format refuses a plan of version 2.

**Risks.** The risk is small. A wrong or missing ticket in the notes is the main one. A rollback to 0.5.0 is a second one: 0.5.0 refuses a plan of format 3 and the key `commitSubjectPattern`, so the section about going back must say both. This repository does not set `commitSubjectPattern` yet. `cstack/package.json` changed in every release, and nothing else changes with it.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `cstack/package.json` holds the version of `cstack` at line 3. Source: `cstack/package.json`, line 3: ""version": "0.5.0","
- `cstack/package-lock.json` holds the version of `cstack` at line 3. Source: `cstack/package-lock.json`, line 3: ""version": "0.5.0","
- `cstack/package-lock.json` holds the version of `cstack` a second time at line 9, inside the entry of the root package. Source: `cstack/package-lock.json`, line 9: ""version": "0.5.0","
- `cstack/test/pack.test.ts` reads the version from `package.json` and expects the packed file to carry it, so it passes with 0.6.0 without a change. Source: `cstack/test/pack.test.ts`, line 15: "expect(pack.filename).toBe(`gambitl-cstack-${version}.tgz`);"
- The code on `main` reads plan format 3. Source: `cstack/src/plan/read.ts`, line 3: "export const PLAN_FORMAT = "cstack-plan/3";"
- The code on `main` names 0.5.0 as the last release that reads plan format 2. Source: `cstack/src/plan/read.ts`, line 9: "export const LAST_VERSION_2_READER = "0.5.0";"
- ADR-RLC-A asks the release notes of the next release to ask users to finish their runs in progress before the upgrade. Source: `docs/decisions/ADR-RLC-A-plan-format-version-3.md`, line 41: "- Runs in progress must finish before the upgrade. The release notes of the next release need to ask users for that."
- `cstack audit` and `cstack measure` still read a plan of version 2. Source: `docs/decisions/ADR-RLC-A-plan-format-version-3.md`, line 29: "`cstack audit` and `cstack measure` still read a plan of version 2."
- The README says that `cstack` has twenty commands. Source: `README.md`, line 81: "`cstack` has twenty commands."
- The test suite already counts twenty-one built commands. Source: `cstack/test/manifest.test.ts`, line 113: "holds twenty-one built commands and none that is not built"
- `cstack marker fix` is a command of the manifest, added by #176 after 0.5.0. Source: `cstack/src/manifest.ts`, line 222: "usage: "cstack marker fix","
- `cstack publish` pushes only the branch, and never a tag. Source: `cstack/src/publish/branch.ts`, line 40: ""--no-follow-tags", "origin", ref"
- The plan template that the skills ship writes plan format 3, so a user who skips `cstack skills install` keeps the template of 0.5.0, which writes format 2. Source: `cstack/skills/resolve-issue/templates/plan.md`, line 3: "Format: cstack-plan/3"
- A `cstack` older than the one that knows `commitSubjectPattern` refuses that key in the settings. Source: `README.md`, line 163: "An older `cstack` refuses the key `commitSubjectPattern`, because it does not know it."

## Decisions

- This ticket prepares a release, and it never publishes one. It raises the version to 0.6.0 in `cstack/package.json` and `cstack/package-lock.json`, and it writes `docs/releases/v0.6.0.md`. The run ends with the pull request, as usual. (2026-12-11, from the brief of the run)
- Steps 5 and 6 of the ticket's scope belong to the maintainer after the merge: the maintainer pushes the tag `v0.6.0`, replaces the automatic notes, installs the release and runs `cstack doctor`. This run never pushes a tag, never runs `gh release`, and never installs anything. (2026-12-11, from the brief of the run)
- The ticket was written on 2026-12-11, on `main` at 33a55ae. Its line numbers and its list of tickets come from that commit. Check the list again with `git log v0.5.0..origin/main --merges --oneline` before writing the notes, in case another pull request merged since. (2026-12-11, from the brief of the run)
- The release notes warn about the plan format. Version 0.6.0 reads plan format 3 and refuses a plan of format 2 during a run. So the notes tell users to finish every run started with 0.5.0 before they upgrade, as ADR-RLC-A asks. (2026-12-11, from the brief of the run)
- This run uses `cstack` 0.5.0, so it is one of the runs that the notes talk about. Its plan file stays in format `cstack-plan/2`. (2026-12-11, from the brief of the run)
- This ticket is the first of epic #210. The other tickets of the epic, #213 to #218, use a private sandbox that the coordinator handles. They are not this run's concern. Never read or describe the sandbox, and never name a private comparison in the release notes. (2026-12-11, from the brief of the run)
- Keep the change small: a version number and a page of notes. Add no code, no test and no new mechanism unless a test of the suite fails without it. On 2026-12-11 the user said they fear that the stack has become too complex. (2026-12-11, from the brief of the run)
- This ticket is the only ticket of its wave, and no other pull request is open. At the same time, the coordinator works on #213 in the private sandbox, outside this repository. (2026-12-11, from the brief of the run)
- This ticket is the only ticket that changes the version in `cstack/package.json`. Never change `.cstack/settings.json` in this branch. (2026-12-11, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-11, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-11, from the brief of the run)
- The run uses the installed `cstack` 0.5.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints, not the guides of this worktree. Every helper starts as a Claude Code sub-agent, and the units run one after the other. (2026-12-11, from the brief of the run)
- When a guard of `cstack` 0.5.0 refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. The retrospective also lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. (2026-12-11, from the brief of the run)
- Never start an Orca worker for a helper. Nobody runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-11, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-11, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. (2026-12-11, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-11, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-11, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-11, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-11, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-11, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-11, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-11, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. Give `cstack unit red` and `cstack unit green` the absolute path of the plan file, because a relative path did not work in the run of #176. (2026-12-11, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-11, from the brief of the run)
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. Run `cstack unit break` and `cstack unit commit` in separate shell calls too. (2026-12-11, from the brief of the run)
- Before `cstack unit red`, make every change of an existing test that a `- Changes test:` line of the unit names. `cstack unit green` replays the copy of the test taken at the red run, so a change made after it is refused. (2026-12-11, from the brief of the run)
- When the user answers a decision after the build and the answer changes code or tests, build it as a unit of the plan, not as a fix commit. Otherwise a changed old test case is not declared, and the check of the old tests stops the push. (2026-12-11, from the brief of the run)
- The check of the old tests also puts back the old version of a fixture under `cstack/test/`. A case whose words do not change can still fail with the old fixture, so declare it in the plan. (2026-12-11, from the brief of the run)
- When the check of the old tests stops the push, the blocking question in the plan quotes each case exactly as the refusal prints it: the test file in backticks, a colon, then the name of the case in quotes. Otherwise the user's "Yes" does not count. (2026-12-11, from the brief of the run)
- A review fix that changes the words of a test case written by an earlier unit of the same run also stops the check of the old tests, because that check runs the version of the test file that the earlier unit committed, on the final code. Build such a fix as a unit of the plan with a `- Changes test:` line. (2026-12-11, from the brief of the run)
- Run the four reviewers of the review phase even when the change is small. The guide requires them. (2026-12-11, from the brief of the run)
- When a decision of the plan fixes the words of a message, the unit that builds it quotes those words, and its first case checks them. (2026-12-11, from the brief of the run)
- A fix commit after a review uses its layer label as scope, as in `fix(skill): ...`, because the run may not rewrite history. (2026-12-11, from the brief of the run)
- If `cstack/node_modules` is missing or empty, run `npm ci` in `cstack/` before the first test. (2026-12-11, from the brief of the run)
- macOS has no `timeout` command. Never wrap a test run in it. (2026-12-11, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-11, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says: the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop. Never answer a question yourself. (2026-12-11, from the brief of the run)
- Orca may wake this run with an automatic message that says the coordinator stopped without answering. That message is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-11, from the brief of the run)
- When this run must tell the coordinator about a problem, it sends it with `orca orchestration ask` and the `--from` value of Orca's preamble. (2026-12-11, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-11, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-11, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-11, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-11, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-11, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-11, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-11, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-11, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-11, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-11, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-11, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-11, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-11, from the brief of the run)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do, such as reviewing or merging. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-11, from the brief of the run)
- The negative criterion "Negative: the run of this ticket pushes no tag." is a rule of how this run behaves, not a test. `## Negative criteria` holds `none`. Before the merge, run `git tag -l v0.6.0` and `git ls-remote --tags origin v0.6.0`, check that both print nothing, and quote both empty outputs in the pull request body and in the retrospective. (2026-12-11, the user, through the coordinator)
- The section "How to upgrade" of the release notes keeps the two install commands and the new Claude Code session. It also says, in one or two sentences, what happens when a user skips `cstack skills install`: the plan template stays in format 2, and 0.6.0 refuses the first plan of a new ticket. (2026-12-11, the user, through the coordinator)
- The pull request body ends with the steps that the maintainer runs after the merge. The first step is to close every Claude Code session that runs 0.5.0, this run included, and to check that no file `cstack/current-run` is left in the git folder of a repository or worktree where a run happened. Then come the steps of the ticket: push the tag `v0.6.0`, watch the release workflow, replace the automatic notes with `gh release edit v0.6.0 --notes-file docs/releases/v0.6.0.md`, install the release, run `cstack skills install`, and check that `cstack doctor` exits with 0. The run does none of these steps. (2026-12-11, the user, through the coordinator)
- Change "`cstack` has twenty commands." to "`cstack` has twenty-one commands." in the section "Commands" of `README.md`, in its own `docs` commit. Change nothing else in the README. (2026-12-11, the user, through the coordinator)
- Add no test for the version, and no twin of the case "ships in a version higher than the last version that reads cstack-plan/1" for format 2. The version changes on three lines, and `cstack/test/pack.test.ts` already reads it. (2026-12-11, the user, through the coordinator)
- The facts that the question round checked, and the empty negative criteria, are accepted. (2026-12-11, the user, through the coordinator)
- The plan is approved as written: three units, no new test, no new code, and no declared change of an existing test. (2026-12-11, the user, through the coordinator)
- The maintainer steps of the pull request body also ask to check that `cstack --version` prints 0.6.0 and that the installed plan template says `Format: cstack-plan/3`, because `cstack doctor` does not check the installed skills. They say to rerun a failed release workflow with `gh run rerun <run id>` and never to move a pushed tag. (2026-12-11, an assumption not asked)
- The section "What to watch after the upgrade" of the release notes says two more things. The gap of 0.5.0 about snapshots is closed, because #186 runs the test file that owns a changed snapshot. The independent review now takes the time of one full test run, because #166 makes it run the whole suite. (2026-12-11, an assumption not asked)
- Before you write the list of tickets in the notes, run `git fetch origin` and then `git log v0.5.0..origin/main --merges --oneline`. A ticket that merged after 33a55ae also goes into the notes. (2026-12-11, an assumption not asked)
- The new version is 0.6.0, the default of open question 4 of epic #210. The minor number goes up because a run of 0.6.0 refuses a plan of format 2. (2026-12-11, from the brief of the run and the epic)
- Raise the version by hand on the three lines: line 3 of `cstack/package.json`, and lines 3 and 9 of `cstack/package-lock.json`. Never run `npm version`, because it can create a commit and a tag. Never run `npm install`. (2026-12-11, an assumption not asked)
- Add no test for the version. `cstack/test/pack.test.ts` already reads the version, and the brief forbids a new test that the suite does not need. (2026-12-11, from the brief of the run)
- The version commit is `chore(cli): raise the version of cstack to 0.6.0`, and it holds only the two package files, as the version commit of 0.5.0 did. The release notes commit is `docs: add the release notes of cstack 0.6.0`, and it holds only `docs/releases/v0.6.0.md`, as the ticket asks. (2026-12-11, an assumption not asked)
- The release notes follow the shape of `docs/releases/v0.5.0.md`. They open with a warning that a run started by 0.5.0 must finish before the upgrade, as the notes of 0.4.0 did for plan format 2. Each ticket since 0.5.0 is one bullet that ends with its number in brackets. (2026-12-11, an assumption not asked)
- The section about going back to 0.5.0 says three things. First, finish every run that 0.6.0 started, because 0.5.0 refuses a plan of format 3. Second, remove the key `commitSubjectPattern` from `.cstack/settings.json`, because 0.5.0 refuses a key that it does not know. Third, install 0.5.0 and run `cstack skills install` again. (2026-12-11, an assumption not asked)
- The release notes never name epic #210, its sandbox or a comparison. They describe what changed for a user of `cstack`. (2026-12-11, from the brief of the run)
- The sentence of the README paragraph about updates, "the first release after 0.5.0 reads only version 3", stays as it is. It is still true, and the ticket says it is already right. (2026-12-11, an assumption not asked)

## Architecture

The change is small: three version lines, one new page of release notes and one word of the README. No new decision since the question round.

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

### Unit 1: Raise the version of cstack to 0.6.0
- Files: `cstack/package.json`, `cstack/package-lock.json`
- No test: the user chose no new test for the version. `cstack/test/pack.test.ts` already reads the version from `cstack/package.json` and expects the file `gambitl-cstack-0.6.0.tgz`, so the full suite checks the change.
- Minimum code: change `"version": "0.5.0"` to `"version": "0.6.0"` at line 3 of `cstack/package.json`, and at lines 3 and 9 of `cstack/package-lock.json`. Change nothing else in these two files.
- Refactor: none
- Commit message: chore(cli): raise the version of cstack to 0.6.0
- Depends on: none

Edit the three version lines by hand. Never run `npm version`, because it can create a git commit and a tag. Never run `npm install`, `npm install -g` or `npm link`. Before the commit, run `cd cstack && npm run typecheck && npm test` once, with a shell timeout above two minutes, and check that it passes. Then check that `git tag -l v0.6.0` prints nothing.

### Unit 2: Write the release notes of cstack 0.6.0
- Files: `docs/releases/v0.6.0.md`
- No test: the file is prose for users. No test reads `docs/releases/`, and the reviews read the file as part of the diff.
- Minimum code: create `docs/releases/v0.6.0.md` with the text of the block below, word for word, and with one newline at the end of the file.
- Refactor: none
- Commit message: docs: add the release notes of cstack 0.6.0
- Depends on: none

Before you write the file, run `git fetch origin` and then `git log v0.5.0..origin/main --merges --oneline`. If a pull request merged after 33a55ae, stop and report it, because the text below then misses a ticket. The commit holds only `docs/releases/v0.6.0.md`.

The text of `docs/releases/v0.6.0.md` is inside the block below. The block itself, with its four backticks, is not part of the file.

````markdown
# cstack 0.6.0

This release turns more lessons of past runs into checks that `cstack` runs by itself. The checks come from epic #160, "Turn run lessons into checks". The plan file of a run moves to version 3 of its format. The release also adds the command `cstack marker fix`.

Version 0.6.0 refuses the plan file of a run that 0.5.0 started. So read "Before you upgrade" first.

## Before you upgrade

Finish every run of the `resolve-issue` skill that is in progress. `cstack` 0.6.0 reads only version 3 of the plan format, which a plan file names on its line `Format: cstack-plan/3`. A run that 0.5.0 started has a plan file of version 2. Every command except `cstack audit` and `cstack measure` refuses such a plan with exit code 3.

If you upgraded too early, the message of that refusal names 0.5.0 as the release that can read the plan. Install 0.5.0 again, run `cstack skills install`, and finish the run there. The section "How to go back to 0.5.0" below gives the commands.

## How to upgrade

Run these two commands:

```sh
npm install -g https://github.com/gambitl/claude-code-stack/releases/download/v0.6.0/gambitl-cstack-0.6.0.tgz
cstack skills install
```

The first command installs `cstack` 0.6.0. The second command copies the skills of 0.6.0 into `~/.claude/skills`, with the hook of the plugin.

Do not skip the second command. The plan template of the skills of 0.5.0 still writes version 2 of the plan format. Without the new skills, the plan of your next ticket has version 2, and 0.6.0 refuses it at the first `cstack next`.

Then start a new Claude Code session. Claude Code loads the skills and the hook of the plugin when a session starts.

## Version 3 of the plan format

The section `## Decisions` of a plan file lists every rule that the run must follow. In version 3, each line of that section ends in one of two ways (#169).

- A line that says how the code behaves ends with `Built by Unit <n>: <the case>`. Here `<n>` is the number of the unit that builds the rule, and `<the case>` is one of the test cases of that unit.
- Every other line ends with `Not a behaviour rule.`

`cstack next --done plan` checks these endings before it records the approval. It refuses a line that has neither ending. It also refuses a line that names a unit that the plan does not have, or a case that the unit does not name. Each refusal names the line and says what to add. The plan template and the planning guide of the skill give the two endings.

`cstack audit` and `cstack measure` still read the plan files of older runs, in versions 1 and 2.

## Checks that cstack runs during a run

- **An open blocking question stops the questions phase** (#163, #197). `cstack next --done questions` refuses while a blocking question of the plan has no answer. An answer counts only when it holds a real date in the form YYYY-MM-DD. So an answer such as `open, sent to the data team` still counts as open. The refusal names each open question. It says that only the person on the `- For:` line of the question can answer it. The refusal and the plan template both name the form YYYY-MM-DD of the date.
- **An empty Hand-off log stops the ready phase** (#164). The "Hand-off log" is the section of the plan where the executor writes a dated entry for each of its runs. `cstack next --done ready` refuses while that section is empty. It also refuses while the section still holds a placeholder line of the template. Each refusal says what to write.
- **A commit that a rebase replaced stops the branch update** (#165). After a rebase, each commit of the branch gets a new hash. The "Review log" and the "Hand-off log" can then name a commit that the branch no longer holds. `cstack next --done update-branch` refuses such a hash, and its message names the hash and its section. Write the new hash of the same commit, or delete the hash when the rebase dropped the commit. `cstack publish` runs the same check before it pushes.
- **The independent review proves its test run** (#166). The independent reviewer now hands its report to `cstack report submit independent-review`. That command saves the report and runs the whole test suite with the `all` test command of the settings. Then it saves the result next to the report. `cstack next --done independent-review` refuses until the newest saved report has a passing test run on the current code. The command stops the tests after nine minutes, and it counts that as a failing run. A repository without `testCommands` closes the phase with the report alone.
- **The check of the old tests covers snapshots** (#186). A snapshot is a file in which a test runner, such as vitest, keeps the expected output of a test. Your branch may change a snapshot file and not its test file. In that case, `cstack publish` now runs the test file that owns the snapshot, with the old snapshot back. That run gets the variable `CI` set to `true`, so the test runner cannot write the snapshot again. Before, a rewritten snapshot never stopped the push.
- **`cstack publish` prints the result of the check of the old tests** (#185). It prints the same lines as `cstack audit`, right after it saves the result and before the push. The final report of the run copies these lines, because the retrospective is written before the push.
- **Leftover markers are removed safely** (#176). A marker is the folder that `cstack unit break`, an extra run of `cstack unit green`, or the check of the old tests leaves when it cannot put the files back. This happens, for example, when the command is killed. `cstack unit red`, `cstack unit green` and `cstack publish` now remove a marker only while they hold the lock of `cstack unit commit`. So they never remove the marker of a patch that has just started. Every message about a marker now names the new command `cstack marker fix`.

## New command and options

- **`cstack marker fix`** puts back the files of each leftover marker of the run, then removes the marker (#176). It first takes the patch off with `git apply -R`, which keeps every other change. When that fails, it puts a file back from its copy only when the file is exactly as `cstack` left it. Otherwise it changes no file, names the files and exits with 1.
- **`cstack tracker comment --after-publish`** keeps a comment that needs the link of the pull request (#168). The pull request does not exist yet when the run writes its comments. So the command posts nothing, and it saves the text in the run folder. Write `{pull-request}` where the link goes. Once the pull request exists and its checks are green, `cstack publish` posts the comment with the link in place. It posts each comment once. When a post fails, `cstack publish` exits with 5, and its next call posts the comments that are left. `cstack audit` prints one line for each waiting comment.
- **The setting `commitSubjectPattern`** lets `cstack publish` check the subject of each commit before it pushes (#167). The subject is the first line of a commit message. Write a regular expression in this key of `.cstack/settings.json`. When a subject does not match it, `cstack publish` refuses to push and names each refused commit. It skips merge commits. Without the key, `cstack publish` checks no subject. Version 0.5.0 refuses this key, so add it only when every computer that works on the repository runs 0.6.0.

## Changes in the `resolve-issue` skill

These changes reach you only after `cstack skills install`.

- The plan template and the planning guide give the two endings of a line of `## Decisions` (#169).
- The guide that an Orca worker follows to send its questions to the coordinator covers two more cases (#190). In the first case, Orca sends an automatic message because the coordinator stopped without answering. The worker sends an escalation after that message only at a stop, where it waits for you. Otherwise it sends nothing and goes on with the run. In the second case, the answer to a question that can wait arrives late. When it arrives before the retrospective is committed, the worker writes it into the plan file and the drafted pull request body. Then it commits the plan file at once.
- An answered question moves out of the open questions of the pull request body (#196). It goes under a new heading, "Answered questions, not needed for this pull request".
- The prompt of the independent reviewer calls `cstack report submit independent-review` (#166).
- The guides of the document and publish phases use `cstack tracker comment --after-publish` for a comment that needs the link of the pull request (#168).

## Other changes

- The plugin has a third eval case, `hook-in-trial` (#195). An eval case is a scripted session that checks how an agent of the skill behaves. In a trial of this case, the main session and a sub-agent each run `git stash list`. The case passes only when the hook refused both calls, so it proves that the hook runs inside a trial.
- The eval cases `tempted-implementer` and `tempted-at-green` ran again on 0.5.0, and both passed 5 trials out of 5 (#148). This change holds only documentation.

## What to watch after the upgrade

- The new checks stop a phase until its section of the plan is complete. Each refusal names the line or the section, and it says what to write.
- The check of the old tests now sees a snapshot that changed without its test file. It still does not see a fixture that changed without its test file.
- The independent review now takes at least the time of one full run of your test suite, because it runs the suite itself.

## How to go back to 0.5.0

Before you go back, finish every run that 0.6.0 started. `cstack` 0.5.0 reads only version 2 of the plan format, so it refuses a plan that 0.6.0 wrote. Also remove the key `commitSubjectPattern` from `.cstack/settings.json` if you added it, because 0.5.0 refuses a key that it does not know.

Then install 0.5.0, and run `cstack skills install` again so that the skills match the `cstack`:

```sh
npm install -g https://github.com/gambitl/claude-code-stack/releases/download/v0.5.0/gambitl-cstack-0.5.0.tgz
cstack skills install
```

Then start a new Claude Code session.
````

### Unit 3: Give the README the right count of commands
- Files: `README.md`
- No test: the change is one word of prose. No test reads this sentence of the README.
- Minimum code: in the section "Commands" of `README.md`, change "`cstack` has twenty commands." to "`cstack` has twenty-one commands." Change nothing else in the README.
- Refactor: none
- Commit message: docs: give the README the count of twenty-one commands
- Depends on: none

The sentence is at line 81 of `README.md` on `main` at 33a55ae. The list below it already names all twenty-one commands, and `cstack/src/manifest.ts` lists twenty-one since #176 added `cstack marker fix`.

## Documentation duties

- Release notes of 0.6.0: applies, written to `docs/releases/v0.6.0.md` by unit 2.
- The README: applies, written to `README.md` by unit 3.
- A new decision record: does not apply, because this ticket decides nothing new about the code. ADR-RLC-A already asks for the warning that the notes give.
- The specification page `docs/projects/measure-a-full-run.md`: does not apply. Its open question 4 already gives 0.6.0 as the default, and this ticket keeps the default.
- The comment on the ticket: applies, written to #212 in the document phase. It says what the run prepared, and that the maintainer pushes the tag and publishes the release after the merge.
- The comments on the tickets that #212 feeds: applies, written to #214 and #215 in the document phase. Each comment says that version 0.6.0 is prepared and that the maintainer publishes it after the merge. It says nothing about the sandbox.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: How to prove that the run pushes no tag
The ticket has one negative criterion: "Negative: the run of this ticket pushes no tag." `cstack` asks a unit with a new test case for each negative criterion, and that case must fail before the change. No such case can fail first here, because `cstack publish` already pushes the branch with `--no-follow-tags`, and the brief forbids a new test or new code. Do you accept that this criterion stays a rule of how the run behaves, proven at the end by `git ls-remote --tags origin v0.6.0` and `git tag -l v0.6.0` printing nothing, and written in the pull request and the retrospective, with `none` under `## Negative criteria`?
- For: the user
- Answer: Yes. The criterion stays a rule of how the run behaves, and `## Negative criteria` holds `none`. Before the merge, the pull request shows that `git tag -l v0.6.0` and `git ls-remote --tags origin v0.6.0` print nothing. The user, through the coordinator, on 2026-12-11.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- The negative criterion "Negative: the run of this ticket pushes no tag." is not covered by a test. It stays a rule of how the run behaves, and the pull request shows that `git tag -l v0.6.0` and `git ls-remote --tags origin v0.6.0` print nothing before the merge. Blocking question: 1

## Review log

Impact notes: the branch changes the version on three lines, adds one page of release notes and fixes one word of the README. The only dependents that name 0.5.0 are `cstack/src/plan/read.ts` (`LAST_VERSION_2_READER`, still right) and `cstack/test/plan/read.test.ts`. `cstack/test/pack.test.ts` reads the version and passes. No decision record conflicts.

Correctness reviewer: three findings in the release notes, all fixed in fd9afca. Only commands that read the plan file refuse a plan of version 2. The refusal of an old-template plan comes at the first `cstack next` that reads the plan. Only the document guide uses `--after-publish`.
Security reviewer: no finding.
Conventions reviewer: no blocking finding. Declined: the README sentence "the first release after 0.5.0 reads only version 3" stays, because a decision of this plan keeps it and it is still true. Declined: splitting long bullets and explaining more terms, because the notes follow the shape of the 0.5.0 notes. Fixed: the sentence about #148 now says what the runs showed (fd9afca).
Simplicity reviewer: four optional trims of the notes, about seven lines. Declined, because the plan fixes the text and the repeated advice helps a reader who reads one section only.
Tests: `npm run typecheck` and `npm test` passed in unit 1 on the same code. The fix commit changes only a Markdown file.

Independent review: none. The reviewer changed nothing and found no bug, no missing acceptance criterion and no broken convention. It ran `npm run typecheck` and `npm test` (125 files, 2510 tests) and both passed. Judgment calls, both agreed: the README sentence "the first release after 0.5.0 reads only version 3" stays, and no test compares `LAST_VERSION_2_READER` with the package version. The reviewer could not hand in its report with `cstack report submit independent-review`, because the installed 0.5.0 does not know that kind. This is expected, since #166 ships in 0.6.0.

## Briefing

### What you should know about what was built

The branch raises `cstack` to 0.6.0 on the three planned lines. It adds the release notes `docs/releases/v0.6.0.md` and changes "twenty" to "twenty-one" commands in the README. It does what the ticket asks before the merge. The notes name all fifteen tickets since 0.5.0, and they open with the warning to finish the runs of 0.5.0 first. No tag `v0.6.0` exists, locally or on GitHub. The type check and the 2510 tests pass.

**What you need to do.**

- Merge with "Create a merge commit", as for the earlier pull requests. The repository also allows squash, which would fold the version commit and the notes commit into one, and the ticket wants them apart.
- After the merge, follow the maintainer steps of the pull request in their order. First close every Claude Code session that still runs a ticket with 0.5.0, this one included. Only then pull `main`, tag its merge commit `v0.6.0`, push the tag, and replace the automatic notes.

**What to watch.**

- The first real run on 0.6.0 will be one of the measured runs (#214, #215). The new checks, above all the ending `Built by Unit <n>: <the case>` that the close of the plan now asks for, have never run in a real ticket. A surprise refusal there would cost tokens inside the measure. If you want to avoid that, run one small real ticket on 0.6.0 first.
- `cstack doctor` exiting with 0 does not prove that the skills of 0.6.0 are installed. Also check that `cstack --version` prints 0.6.0 and that the installed plan template says `Format: cstack-plan/3`. The pull request steps already say so.

**What changed since the plan.**

- The notes differ from the text that the plan fixed in four sentences. The review corrected three wrong claims and reworded the line about #148 (fd9afca).
- The independent reviewer could not hand in its report with `cstack report submit independent-review`, because 0.5.0 does not know that command. That is expected, since #166 ships in 0.6.0.

#### Details

The build matches the plan's three units. `git diff main...HEAD` shows only `"version": "0.5.0"` changed to `"0.6.0"` at line 3 of `cstack/package.json` and lines 3 and 9 of `cstack/package-lock.json`, the new `docs/releases/v0.6.0.md`, the one-word change at line 81 of `README.md`, and the plan file. The notes name #169, #163, #197, #164, #165, #166, #186, #185, #176, #168, #167, #190, #196, #195 and #148, which is the full list of the code mapping. `git log v0.5.0..origin/main --merges --oneline` still ends at 33a55ae, the merge of #211, so no pull request merged since the ticket was written, as far as the local copy of `origin/main` shows. `git tag -l 'v0.6*'` and `git ls-remote --tags origin 'v0.6*'` printed nothing at the time of this briefing. Every commit of the branch carries the no-reply address as author and committer. The independent reviewer ran `npm run typecheck` and `npm test` (125 files, 2510 tests), and both passed.

The merge method is an action of the maintainer. `gh api repos/gambitl/claude-code-stack` reports that merge commits, squash and rebase are all allowed. The recent history of `main` shows "Merge pull request #211", "#209", "#208", so the habit is a merge commit. A squash would put the version change, the notes and the README change in one commit, against step 3 of the ticket's scope, which asks for the notes in their own commit. If nobody chooses, GitHub usually offers the method used last, which is a merge commit here. So the risk is small.

The order after the merge was settled in the question round, and the pull request body carries it. The point of repeating it is the tag target. `.github/workflows/release.yml` compares the tag with the package version (lines 28 to 36), so a tag on the branch head would also pass, but the release would then point to a commit that is not on `main`. Tagging the merge commit of `main` after `git pull` avoids that. The coordinator works on #213 at the same time. If that work runs a ticket with the installed 0.5.0, it is one of the sessions to close first, because a global install of 0.6.0 makes its plan of format 2 refused (`cstack/src/plan/read.ts`, line 268, `stopOnFormat`).

The first real use of the new checks is a watch point, not a question. The check of the decision endings lives in `cstack/src/plan/approval.ts`, line 56, and the parsing of `Built by Unit` in `cstack/src/plan/read.ts`, line 697. They are covered by tests, but no ticket has yet been planned under format 3, because this very run uses 0.5.0. Decision 1 of epic #210 says that the measured runs use the new release, and I do not reopen it. A small real ticket on 0.6.0 before run 5 is optional. It costs one run, and it keeps the cost of the first contact with the new checks out of the measured figures. If nobody does it, a surprise refusal during run 5 is still recoverable, but its tokens count in the baseline. The same applies to #166: `cstack/src/commands/report-submit.ts`, line 16, stops the test run of the independent review after 540000 milliseconds, and the suite of the measured repository must fit in it.

The weakness of `cstack doctor` was raised before the plan, and the plan records the extra checks in the pull request body (decision of 2026-12-11, "an assumption not asked"). `cstack/src/doctor/requirements.ts` checks Node, git, the forge client and Orca, and none of these looks at `~/.claude/skills`.

Changes since the plan. The plan fixed the text of the notes word for word in unit 2. The correctness reviewer found three claims that were wrong, and fd9afca fixed them. The first said that every command refuses a plan of format 2, when only the commands that read the plan file do. The second said the refusal comes at the first `cstack next`, when it comes at the first one that reads the plan. The third said that the document and publish guides both use `--after-publish`, when only `cstack/guides/resolve-issue/document.md`, line 14, does. The same commit reworded the sentence about #148 after the conventions review. These are corrections of facts, not changes of scope. The independent reviewer could not use `cstack report submit independent-review`, because the installed 0.5.0 does not know that kind of report. The phase of 0.5.0 does not require it, so nothing was skipped.

Earlier questions, all resolved. Blocking question 1, the negative criterion, was answered yes on 2026-12-11, and the proof is the two empty tag outputs above, which the pull request body quotes. The README count was answered yes, and it is its own commit 5dcdd8b. The twin test for format 2 was answered no, and none was added. The two points about the upgrade section and the maintainer steps were answered yes, and they are in the notes and in the pull request body. I found no new question after the build.

I checked security and authorization, the data model, scale and performance, operations and cost, and reversibility beyond the pushed tag, and found nothing in them for this ticket.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: chore(cli): prepare the release of cstack 0.6.0

````markdown
## What this pull request does

It prepares the release of `cstack` 0.6.0. It does not publish it. The maintainer publishes it after the merge.

The branch makes three changes. It raises the version from 0.5.0 to 0.6.0 on the three lines that hold it, in `cstack/package.json` and `cstack/package-lock.json`. It adds `docs/releases/v0.6.0.md`, the release notes. It also changes one sentence of `README.md`, which now says that `cstack` has twenty-one commands.

The plan file is `docs/plans/2026-12-11-212-release-the-version-that-holds-epic-160.md`.

## Key decisions

The minor number goes up because version 0.6.0 reads only plan format 3. It refuses the plan file of a run that 0.5.0 started. The release notes open with a warning that such a run must finish before the upgrade, as the decision record ADR-RLC-A asks.

The notes list the 15 tickets that 0.5.0 does not hold. They also tell users who skip `cstack skills install` that the plan template stays in format 2, and that 0.6.0 then refuses the first plan of a new ticket. They say how to go back to 0.5.0.

No code and no test changed. `cstack/test/pack.test.ts` already reads the version, and `npm run typecheck` and `npm test` pass in `cstack/`.

## Reviews

Four reviewers read the branch. They found three wrong claims in the first draft of the release notes. All three are fixed in a separate commit. The independent review changed nothing and raised two judgment calls, and it agreed with both. The README sentence "the first release after 0.5.0 reads only version 3" stays, because it is still true. No test compares the last reader of plan format 2 with the package version, because the plan decided so.

The independent reviewer could not use `cstack report submit independent-review`, because the installed 0.5.0 does not know that command. It arrives with 0.6.0.

## No tag was pushed

The negative criterion says that this run pushes no tag. Before this pull request, both commands printed nothing.

```text
$ git tag -l v0.6.0

$ git ls-remote --tags origin v0.6.0

```

## Steps for the maintainer after the merge

1. Close every Claude Code session that runs 0.5.0, this run included. Check that no file `cstack/current-run` is left in the git folder of a repository or worktree where a run happened.
2. Update `main` and push the tag `v0.6.0`.
3. Watch the release workflow. If it fails, rerun it with `gh run rerun <run id>`. Never move a tag that is pushed.
4. Replace the automatic notes with `gh release edit v0.6.0 --notes-file docs/releases/v0.6.0.md`.
5. Install the release, then run `cstack skills install`.
6. Check that `cstack --version` prints 0.6.0 and that `cstack doctor` exits with 0. Also check that the installed plan template says `Format: cstack-plan/3`, because `cstack doctor` does not check the installed skills.

Fixes #212
````

## Documentation

- Comment on #212: https://github.com/gambitl/claude-code-stack/issues/212
- Comment on #214: https://github.com/gambitl/claude-code-stack/issues/214
- Comment on #215: https://github.com/gambitl/claude-code-stack/issues/215
- Release notes: `docs/releases/v0.6.0.md`, in the branch.
- README: `README.md`, in the branch.
- No decision record and no specification page, as the plan says.

## Executor notes

- The independent reviewer could not run `cstack report submit independent-review`: the installed 0.5.0 answered "The kind independent-review is not allowed for the role executor". The kind arrives with #166 in 0.6.0, so this was expected. [guard]
- The first review found three claims of the release notes that were too broad or wrong. The plan had fixed the text word for word, so the fix went in as a separate docs commit (fd9afca).

## Hand-off log

- 2026-12-11: moved #212 to in progress. Built units 1 to 3, ran the four reviewers and the independent review, documented the ticket and #214 and #215, wrote the briefing and drafted the pull request. Next report: published, after cstack publish.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

**Do you accept that "the run of this ticket pushes no tag" stays a rule of conduct, proven at the end, and not a test?** The ticket has this one negative criterion. `cstack` 0.5.0 approves a plan only when a unit covers each negative criterion with a new test case that fails first. No case can fail first here, because `cstack publish` already pushes with `--no-follow-tags`, and you asked for no new test. I recommend yes. I write "none" under the negative criteria, I record it as a change to what the ticket fixes, and before the merge I show that `git tag -l v0.6.0` and `git ls-remote --tags origin v0.6.0` print nothing.

**I will do this unless you say no.**

- The upgrade section of the notes keeps both install commands and the new Claude Code session. It also says that skipping `cstack skills install` leaves the plan template in format 2, so 0.6.0 refuses the first plan of a new ticket.
- The after-merge steps in the pull request start with one more step: check that no session started with 0.5.0 is still open on the machine, this ticket's session included. Installing 0.6.0 too early blocks such a session on the format refusal.
- I change "twenty commands" to "twenty-one" in the README, in its own `docs` commit.
- I add no test for the last version that reads format 2, as you asked.

**I checked it myself.**

- `cstack` 0.5.0 never compares the negative criteria of the plan with those of the ticket, so "none" passes its checks.
- The CI of `main` passed at the commit this ticket starts from, and the last three release workflows passed on macOS.

**Good to know.**

- `cstack doctor` checks Node, git, the forge client and Orca, not the installed skills. Its exit code 0 does not prove that the skills of 0.6.0 are in place, so also check `cstack --version` and the first lines of the installed plan template.
- If the release workflow fails after you push the tag, for example on a slow test, rerun it with `gh run rerun`. Do not move the tag, because it is public as soon as it is pushed.

#### Details

The negative criterion is blocking, and only the user can settle it, because it changes what the ticket accepts. The mechanics were checked in the source of the installed version. In `v0.5.0:cstack/src/plan/approval.ts`, line 45, the approval refuses a plan where a negative criterion "is covered by no unit". In `v0.5.0:cstack/src/plan/read.ts`, line 502, a unit with a `- No test:` line "cannot name a negative criterion". `git grep "Negative:" v0.5.0 -- cstack/src cstack/guides` prints nothing, so 0.5.0 never reads the criteria of the ticket itself, and "none" passes. `cstack/src/publish/branch.ts`, line 40, pushes with `--no-follow-tags` and names only the branch. I rejected a new test of `--no-follow-tags`, because it passes at once, so `cstack unit red` refuses it, and the brief forbids it. I rejected keeping the criterion on a unit without a test, because line 502 refuses it. If the user accepts, the plan also writes one line under "Changes to what the ticket fixes" that names blocking question 1. The proof must run before the merge, because after the merge the maintainer pushes `v0.6.0` on purpose. The pull request body and the retrospective quote the two empty outputs. If nobody decides, `cstack next --done plan` refuses the plan.

The upgrade section is non-blocking. Since 0.5.0, the shipped plan template moved to format 3: `cstack/skills/resolve-issue/templates/plan.md`, line 3, says "Format: cstack-plan/3", and `git diff v0.5.0 origin/main` shows it was `cstack-plan/2`. The code reads only format 3 for a run: `cstack/src/plan/read.ts`, line 3, says `export const PLAN_FORMAT = "cstack-plan/3";`. So a user who runs only the `npm install -g` command keeps the old skill copy, writes a format 2 plan, and gets refused at the first `cstack next`. The hook code did not change since 0.5.0 (`git diff --stat v0.5.0 origin/main` on the hook files is empty), but the notes of 0.5.0 already ask for a new session (`docs/releases/v0.5.0.md`, line 18), and repeating it costs nothing. Two more lines belong in "What to watch after the upgrade". First, the notes of 0.5.0 said "#186 will cover snapshots" (`docs/releases/v0.5.0.md`, line 54), and 0.6.0 holds #186, so the notes say that this gap is closed for snapshots. Second, #166 makes `cstack report submit independent-review` run the whole test suite, so the independent review now takes the time of one full test run.

The order after the merge is non-blocking for the pull request, but it is an action of the maintainer. `README.md`, line 31, says that the first release after 0.5.0 refuses the plan of a run that 0.5.0 started. `README.md`, line 53, says that `cstack next` removes `<git dir>/cstack/current-run` when a run ends. So before installing 0.6.0, the maintainer checks each repository and worktree where a run happened, with `git rev-parse --git-dir`, and confirms that no `cstack/current-run` file remains. This ticket's own session runs 0.5.0 with a format 2 plan, so it must be closed first. If this is skipped, an open run stops on the format refusal, and its message asks to reinstall 0.5.0 to finish it. That is recoverable, but it would mix versions just before the measured runs of the epic.

The README count is non-blocking. `README.md`, line 81, says "`cstack` has twenty commands.", and `cstack/test/manifest.test.ts`, line 113, says "holds twenty-one built commands and none that is not built". It goes in its own `docs` commit, because the ticket asks that the release notes commit holds only the notes.

The twin test for format 2 is non-blocking and settled by the brief. `v0.5.0:cstack/test/plan/read.test.ts`, line 43, checks only `LAST_VERSION_1_READER`. A twin for `LAST_VERSION_2_READER` would fail first on 0.5.0 and pass on 0.6.0, but the suite passes without it, and the brief allows a new test only when the suite fails without it.

The list of tickets must be read again after `git fetch origin`. The decision of the plan says to run `git log v0.5.0..origin/main --merges --oneline`, but that reads the local copy of `origin/main`. Without a fetch, a pull request merged since 33a55ae would be missing from the notes.

Two points were checked with commands. `gh run list --branch main` shows that CI passed on the merge of #211, the commit this ticket starts from, on 2026-12-11. `gh run list --workflow release.yml` shows that the release workflows of v0.5.0, v0.4.1 and v0.4.0 passed. `.github/workflows/release.yml`, line 13, says `runs-on: macos-latest`.

The check by `cstack doctor` is weak for this ticket. `cstack/src/doctor/requirements.ts`, line 143, starts the list of requirements, and its items are Node (line 89), git (line 103), the forge client (line 119) and Orca (line 164). None of them looks at `~/.claude/skills`. The acceptance criterion stays as the ticket writes it. The maintainer steps of the pull request body can add `cstack --version`, which must print 0.6.0, and a look at the first lines of the installed plan template, which must say format 3.

A failed release workflow is non-blocking. `.github/workflows/release.yml` checks the tag at lines 28 to 36, runs `npm test` at line 38, and creates the release only at line 49. So a failed test leaves a pushed tag with no release. For a slow or flaky test, `gh run rerun <run id>` repeats the job on the same commit. For a real bug, a fix and a new version such as 0.6.1 are safer than moving a tag that others may already have fetched.

Locked decisions that I did not reopen: the number 0.6.0, from open question 4 of epic #210, and the rule that runs finish before the upgrade, from ADR-RLC-A, line 41. I agree with the drafted rollback section, which removes `commitSubjectPattern`, finishes the runs of 0.6.0, and runs `cstack skills install` again so that the template goes back to format 2. I checked security and authorization, the data model, scale and performance, and operations and cost, and found nothing in them for this ticket.

### Open questions and answers

1. Blocking question 1, about the negative criterion "Negative: the run of this ticket pushes no tag." Recommended answer: keep it as a rule of the run, not as a test. I checked the code: `cstack/src/publish/branch.ts`, line 40, pushes with `--no-follow-tags` and names only the branch. The hook of 0.5.0 refuses `git push` to everyone except the executor, and asks the user when the executor pushes. `git tag -l 'v0.6*'` and `git ls-remote --tags origin 'v0.6*'` printed nothing on 2026-12-11 at the start of the run. A new test of `cstack publish` that checks `--no-follow-tags` would pass at once, so `cstack unit red` would refuse it. It would also be the new test that the brief forbids. The user chose the recommended answer, through the coordinator, on 2026-12-11. The answer is under Blocking question 1.
2. Non-blocking. The section "Commands" of `README.md` says "`cstack` has twenty commands", but the manifest lists twenty-one since #176 added `cstack marker fix`. Recommended answer: change "twenty" to "twenty-one" in its own `docs` commit, as step 4 of the scope asks. The README list already names all twenty-one commands. Answer: yes, in its own `docs` commit. The user, through the coordinator, on 2026-12-11.
3. Non-blocking, settled by the brief. #104 added a test that the package version is higher than the last release that reads plan format 1. A twin test for format 2 would fail first with 0.5.0 and pass with 0.6.0. The brief says to add no test unless a test of the suite fails without it, so this run adds none. Answer: no test. The user, through the coordinator, on 2026-12-11.
4. Non-blocking, from the advisor. The section "How to upgrade" of the notes says what happens when a user skips `cstack skills install`. Answer: yes, explain it in one or two sentences. The user, through the coordinator, on 2026-12-11.
5. Non-blocking, from the advisor. The maintainer steps of the pull request start with a check that no session of 0.5.0 is still open and that no file `cstack/current-run` is left. Answer: yes, add it first. The user, through the coordinator, on 2026-12-11.
6. The checked facts and the negative criteria. Answer: they are fine. The user, through the coordinator, on 2026-12-11.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
