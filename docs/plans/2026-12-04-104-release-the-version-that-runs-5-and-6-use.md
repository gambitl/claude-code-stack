# Plan: #104 — R3-7: Release the version that runs 5 and 6 use

Format: cstack-plan/1
Written by: cstack 0.3.2
Date: 2026-12-04
Ticket: https://github.com/gambitl/claude-code-stack/issues/104
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/refocus-and-quality-guards.md`), ADRs in `docs/decisions/`
Branch: gambitl/release-0-4-0
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-04T11:24:03+01:00
Ready for review at: 2026-12-04T11:41:06+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Prepare the new version of `cstack`, with its release notes, so that the maintainer can publish it and runs 5 and 6 can use it.

- **What the title means**: A release is a published version of `cstack`. Each release is a GitHub release with a packaged file that people install. Runs 5 and 6 are the two final comparison runs of this project. They must use the released version, installed as a user installs it.
- **Why we are doing it**: This project removes commands, adds new ones and changes the format of the plan. People who use `cstack` need a version number that says so, and notes that tell them what changed and what to do.
- **For the user**: The maintainer publishes one clear version. A user knows what left, what replaces it, and how to go back to the previous version.

**Goal.** This ticket raises the version of `cstack` to 0.4.0 and writes its release notes. The maintainer pushes the tag that publishes it. This ticket never pushes a tag.

### Where things are today (read first)

* **The version**: `cstack/package.json` is at version `0.3.2`. Its `prepack` script runs the build.
* **The tags**: the tags `v0.1.0` to `v0.3.2` exist.
* **The release workflow**: pushing a tag that starts with `v` runs `.github/workflows/release.yml`. It checks that the tag matches the version (lines 28 to 36). It runs `npm ci`, `npm test` and `npm pack` (lines 39 to 43). Then it runs `gh release create … --generate-notes` (line 49), so the notes are only GitHub's automatic notes.
* **No changelog**: the repository has no CHANGELOG file.
* **The install**: `README.md` describes the install at lines 18 to 45, with the install command at line 23.
* **The package**: `cstack/test/pack.test.ts` checks the content of the package.
* **The settings rule**: `docs/decisions/ADR-SIC-D-settings-file-and-review-model.md` explains that an older `cstack` refuses a new settings key. The per-case report option of #99 can be used only after this release.
* **What changed in this project**: #95 removed six commands, #97 removed the `setupCommand` key, #94 added `--ready`, #89 added `cstack audit`, #101 added the command that breaks a rule, and #98 changed the plan format to version 2.

### Scope

1. Raise the version to 0.4.0 in `cstack/package.json` and its lock file. The minor number goes up because commands were removed.
2. Write the release notes in the description of the pull request of this ticket. They say what left and what replaces it, what is new, and that plan format 2 refuses a plan written by 0.3.x.
3. The notes say that every run in progress must finish before the upgrade. They also say how to go back to the previous release.
4. Check that the README install section and the command list match this version.
5. Once the pull request is merged, the maintainer pushes the tag `v0.4.0`. After the workflow publishes the release, the maintainer replaces its automatic notes with the notes of step 2, with `gh release edit`.
6. The maintainer installs the release as a user does, and checks that `cstack doctor` exits with 0.

### Acceptance (TDD)

* `cstack/test/pack.test.ts` passes with version 0.4.0.
* The description of the pull request holds the release notes of steps 2 and 3.
* After the merge, the release `v0.4.0` exists with those notes, and `cstack doctor` passes on the maintainer's machine.
* Negative: the run of this ticket pushes no tag.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: S** · Blocked by: #103, #95, #97, #94, #114, #132, #134, #154 · Feeds: #105, #140, #142, #150

### Decisions already taken upstream

This is the decisions block of epic #84, "Refocus and quality guards" (https://github.com/gambitl/claude-code-stack/issues/84). Its specification is `docs/projects/refocus-and-quality-guards.md`.

**Decisions taken during the design.** An architecture decision record (ADR) explains one technical choice and its reasons. These ADRs are still to create, in `docs/decisions/`.

- ADR-RQG-A, how helpers and units run inside a ticket, is to create. The design chose sub-agents that the ticket's session starts one after the other. It replaces ADR-SIC-A. The ticket of US-3 writes it.
- ADR-RQG-B, version 2 of the plan format, is to create. The design chose a fixed "Facts" list that `cstack` checks, and named test cases in each unit. The ticket of US-8 writes it.
- ADR-RQG-C, how the audit knows the expected steps, is to create. The design chose a block of mandatory steps at the top of each phase guide. The ticket of US-1 writes it.

**Rules for every ticket of this epic.** Orchestration stays with Orca, so no ticket adds a `cstack` command that starts an agent, waits for it or sends it a message. Inside a ticket, the helpers are Claude Code sub-agents. The only exception is a review agent other than Claude, which runs as an Orca worker. Every `cstack` command works without Orca. `cstack` never stores a credential. This repository is public, so no text names an employer or a client, quotes a ticket key from work, or gives a count from work retrospectives. The token and time results of the comparison are the only figures from work that are published.

**What the specification says about this release.** Section 6 says that milestone R3 ends with the release that runs 5 and 6 use. Open question 4 of section 9 says what happens to a run in progress during an upgrade. The recommendation is to finish every run in progress before an upgrade, and to say so in the release notes. To go back, a user installs the previous release, then runs `cstack skills install` again so that the skills match the `cstack`. Section 1 says that the ten runs that epic #6 counts for reliability are counted after the release that this project ships.

The ADRs that this block names:

- [ADR-RQG-A: How helpers and units run inside a ticket](../decisions/ADR-RQG-A-helpers-and-units-inside-a-ticket.md). #93 wrote it, so it is no longer "to create".
- [ADR-RQG-B: Version 2 of the plan format](../decisions/ADR-RQG-B-plan-format-version-2.md). #98 wrote it, so it is no longer "to create".
- [ADR-RQG-C: How the audit knows the expected steps](../decisions/ADR-RQG-C-expected-steps-of-a-run.md). #86 wrote it, so it is no longer "to create".
- [ADR-SIC-A: How the helpers run](../decisions/ADR-SIC-A-helpers.md), which ADR-RQG-A replaces.
- [ADR-SIC-B: Where the run state lives and how its formats are versioned](../decisions/ADR-SIC-B-run-state.md), which still names version 1 of the plan format.
- [ADR-SIC-D: The settings file and the model of the review agent](../decisions/ADR-SIC-D-settings-file-and-review-model.md), which explains that an older `cstack` refuses a new settings key.
- [ADR-SIC-G: Continue or stop](../decisions/ADR-SIC-G-continue-or-stop.md), which decided this epic and its three guards.

## Dependencies

clear

## Code mapping

**The version.** `cstack/package.json` holds `"version": "0.3.2"` at line 3. `cstack/package-lock.json` holds the same version twice, at line 3 for the top level and at line 9 for the `""` package. The three earlier releases changed exactly these three lines in one commit, for example `1d824f2 chore(cli): raise the version of cstack to 0.3.2`. Nothing else in `cstack/src/` or `cstack/test/` writes the version of the package by hand. `cstack --version` reads it from `package.json` in `cstack/src/commands/version.ts`, lines 5 to 8. `cstack/src/run-state.ts`, lines 60 and 61, reads it the same way for the `Written by` line of a plan and the `writtenBy` field of the run state.

**The version 1 refusal.** `cstack/src/plan/read.ts`, line 4, sets `LAST_VERSION_1_READER = "0.3.2"`. Line 256 builds the sentence "cstack 0.3.2 is the last version that reads cstack-plan/1." for a version 1 plan that names no writer. Lines 255 and 262 name the writer of the plan instead when the plan has a `Written by: cstack <version>` line. `cstack/test/plan/read.test.ts`, lines 35 to 51, checks both messages word for word. This refusal only makes sense when the released version is higher than 0.3.2, as the comment of the run of #98 on #104 says. No test checks that today.

**The pack test.** `cstack/test/pack.test.ts`, line 9, reads the version from `package.json`, and line 15 expects the file name `gambitl-cstack-<version>.tgz`. So it passes with 0.4.0 without any change. It checks the paths of the package at lines 17 to 55. It does not list `skills/resolve-issue/templates/plan.md` or `skills/resolve-issue/templates/settings.json`.

**The release workflow.** `.github/workflows/release.yml` runs on a pushed tag that starts with `v` (lines 3 to 5). Lines 28 to 36 refuse a tag that differs from `v` plus the version of `cstack/package.json`. Lines 37 and 38 run `npm ci` and `npm test`. Lines 39 to 43 run `npm pack`. Line 49 runs `gh release create "$TAG" "$PACKED_FILE" --title "$TAG" --generate-notes`. So the release gets GitHub's automatic notes, and the maintainer replaces them afterwards with `gh release edit`. The release `v0.3.2` holds only these automatic notes.

**The README.** `README.md` lines 18 to 45 describe the install. Line 23 gives the install command with `<version>`, and line 24 runs `cstack skills install`. Line 29 says how to update, and line 31 says how to go back to an older release, with `cstack skills install` again. Nothing in the README says to finish every run in progress before an update, or that a newer `cstack` refuses a plan of format `cstack-plan/1`. Lines 47 to 57 explain the setup hook in `orca.yaml` and the removed keys `setupCommand` and `watchIntervalMinutes`. Line 61 says that `cstack` has nineteen commands, which matches the nineteen entries of `cstack/src/manifest.ts`. Line 80 says which six commands left. Line 114 says that a repository can use the per-case report "only after the release that ships it", without naming that release.

**The settings.** `cstack/skills/resolve-issue/templates/settings.json` now holds a vitest example with `"report": "junit"`. This repository's own `.cstack/settings.json` declares no per-case report, so a run in this repository after the upgrade stops at `cstack unit break` with exit code 3. This branch must not change `.cstack/settings.json`, and the installed 0.3.2 refuses the key `testCommands.report`.

**ADR-SIC-B.** `docs/decisions/ADR-SIC-B-run-state.md`, line 3, reads "Status: accepted, 2026-11-18." Line 29 says that the plan file starts with `Format: cstack-plan/1`. `docs/decisions/ADR-RQG-B-plan-format-version-2.md`, line 6, says that it replaces that line. `docs/decisions/ADR-SIC-A-helpers.md`, line 3, shows the convention of this repository for an ADR that another ADR replaces or changes in part: its Status line names the newer ADR with a link and a date.

**Risks.** The release notes are the main output, and they depend on a complete reading of the 30 merges since `v0.3.2`. The ticket body lists only six of the changes. The installed 0.3.2 runs this ticket, so this run cannot try the new version as a user does. The maintainer does that after the merge.

**Governing decisions.** ADR-RQG-B decided version 2 of the plan format and the refusal of a version 1 plan. ADR-SIC-D decided that an older `cstack` refuses a new settings key, so a repository can add `testCommands.report` only after it runs 0.4.0. ADR-SIC-C decided how `cstack` ships its skills, which is why a user runs `cstack skills install` again after each install. Open question 4 of the specification decided that users finish every run in progress before an upgrade, and that going back means installing the previous release and running `cstack skills install` again.

**The inventory of user-visible changes since `v0.3.2`.** `git log v0.3.2..origin/main --merges` lists 30 merged pull requests. A fresh code explorer read each description and the 25 retrospectives written since the tag. Five pull requests change only documentation or CI, so they need no line in the notes. They are #85, #109, #128, #138 and #152. The 25 others change something that a user sees, sometimes only in the skill. Grouped by what a user meets, they are these.

- Removed commands, from #127. `cstack wave`, `cstack helper start`, `cstack helper wait`, `cstack helper done`, `cstack unit collect` and `cstack report check` left, with the variable `CSTACK_ORCA_WORKERS` and the flag `--child-worktree`. `cstack wave` and `cstack helper` now print `cstack: unknown command "<word>"` and exit with 2 (`cstack/src/cli.ts`, line 106). `cstack unit collect` and `cstack report check` print the usage line of their group and exit with 2. `cstack doctor` no longer prints the Orca lines about workers, child worktrees and linked worktrees. Orca's orchestration starts the workers and the workspaces, and Claude Code runs the sub-agents.
- Removed settings keys, from #130. `cstack/src/settings.ts`, lines 68 to 72, refuses `setupCommand` and `watchIntervalMinutes` with exit code 3 and the two messages that the comment of #97 on #104 quotes. The settings template of 0.3.2 held `watchIntervalMinutes`. A workspace setup now goes into `scripts.setup` of `orca.yaml`.
- Plan format 2, from #122. Every command except `cstack measure` and `cstack audit` refuses a `cstack-plan/1` plan with exit code 3. For a plan that 0.3.2 wrote, the message is "This plan file has the format cstack-plan/1. This cstack reads cstack-plan/2. cstack 0.3.2 can read it. To finish this run, install that release, then run `cstack skills install` again." (`cstack/src/plan/read.ts`, lines 251 to 259). The plan template of the skill writes version 2, with the sections `## Negative criteria`, `## Facts` and `## Changes to what the ticket fixes`.
- New commands and options. `cstack audit`, from #113, #115, #117, #121, #123 and #136, says which steps of a run were done, skipped or done out of order. `cstack unit break`, from #149, proves a negative test by breaking its rule with a patch. `cstack tracker list --ready`, from #116, keeps only the tickets that can start.
- New refusals. `cstack next --done plan` checks the facts, the negative criteria and the changes to what the ticket fixes before it records the approval, from #126 (`cstack/src/plan/approval.ts`). `cstack next --done independent-review` refuses a Review log with no line that starts with `Independent review:`, from #135 (`cstack/src/phases.ts`, line 68). `cstack publish` refuses a unit with no commit and no `- Blocked:` line, and it needs a local copy of the target branch, from #120 (`cstack/src/commands/publish.ts`, lines 87 and 88). `cstack unit red` and `cstack unit green` check each named case when the settings declare a per-case report, from #133. `cstack unit red` refuses a named case that ended with an error, from #151. `cstack unit commit` refuses a unit whose files differ from the saved passing run, or whose passing run holds no hash of the files, from #151. `cstack unit commit` also refuses a negative criterion with no accepted break, from #149.
- The per-case report, from #119. The settings accept `testCommands.report`, whose only value is `"junit"`, with the placeholder `{report}` in `testCommands.file`. A 0.3.2 `cstack` refuses that key as unknown. Without it, `cstack unit break` exits with 3 and says "The settings declare no per-case report, so cstack cannot see which case fails under the patch. Add {report} to testCommands.file and "report": "junit" to testCommands in .cstack/settings.json." (`cstack/src/commands/unit-break.ts`, line 76). So a ticket with a negative criterion cannot finish without the report.
- The skill. From #124, every helper inside a ticket runs as a Claude Code sub-agent, and the units run one after the other in the ticket's workspace. From #125 and #129, a ticket that Orca started asks its questions in its own chat and reports its pull request with one `worker_done`. From #131, the executor reads the plan one section at a time. From #153 and #155, the guides and the agent prompts apply the three quality guards. From #121, the retrospective gets a `## Steps` section with the lines of `cstack audit`. From #110 and #111, each guide starts with a block of mandatory steps that `cstack guide` and `cstack next` leave out. Every one of these reaches a user only after `cstack skills install`. Without it, the old implementer prompt calls `cstack helper done`, which is now unknown, and the old plan template writes version 1.

**What the README still gets wrong for this version.** These are the gaps that the explorer found, checked by hand.

- `README.md`, line 77, names only `cstack tracker list --milestone <name>`. The usage line at `cstack/src/manifest.ts`, line 237, also has `--epic <key>`. The README of 0.3.2 named `--epic` only in the bullet of `cstack wave`, which left.
- `README.md`, line 66, gives `cstack helper start executor` as a call that only the main conversation makes. `cstack/src/audit/main-session.ts`, line 7, still accepts that call, but only a run of an older version makes it.
- `README.md`, line 124, describes a child worktree named by a `- Worktree:` line as a current case. Only older versions of `cstack` wrote that line, as `cstack/skills/resolve-issue/templates/plan.md`, line 71, says.
- `README.md`, line 114, says that a repository can use the per-case report "only after the release that ships it", without naming 0.4.0.
- The README says nothing about plan format 2, and nothing about finishing a run before an update.

Flags that were already missing from the README in 0.3.2, such as `--timeout` and `--poll`, stay out of this ticket, because the README points to `cstack` with no argument for the full usage.

## Decisions

- This ticket raises the version of `cstack` from 0.3.2 to 0.4.0, in `cstack/package.json` and in `cstack/package-lock.json`. It is the only ticket that changes the version. It adds no runtime dependency, and it changes no command of `cstack`. (2026-12-04, from the brief of the run)
- The release notes go in the description of the pull request, in their own clearly marked section, so that the maintainer can copy them as they are. (2026-12-04, from the brief of the run)
- At the end of the pull request description come the exact commands that the maintainer runs after the merge, in this order. First the maintainer pushes the tag `v0.4.0`. Then the maintainer replaces the automatic notes of the release with `gh release edit`. Then the maintainer installs the release as a user does, runs `cstack skills install` again, and checks that `cstack doctor` exits with 0. (2026-12-04, from the brief of the run)
- The run of this ticket never pushes a tag, and never runs `gh release create` or `gh release edit`. The maintainer does steps 5 and 6 of the scope after the merge. (2026-12-04, from the brief of the run)
- Do not change `.github/workflows/release.yml`, unless the user agrees to it in the question round. (2026-12-04, from the brief of the run)
- The release notes are read by users. Write them in plain English, with complete sentences, as `CLAUDE.md` and the user's writing rules ask. Explain what left, what replaces it, and what a user must do. The notes say at least these four things. A user finishes every run in progress before the upgrade. A user runs `cstack skills install` again after the upgrade. A user removes `watchIntervalMinutes` and `setupCommand` from an old settings file. A user declares a per-case report in the settings before `cstack unit break` can run. (2026-12-04, from the brief of the run)
- To go back to the previous release, the notes use the corrected comment of 2026-11-24 on #104. A user installs the previous release, and then runs `cstack skills install` again, so that the skills match the `cstack`. (2026-12-04, from the brief of the run and the comments on #104)
- Add one line to `docs/decisions/ADR-SIC-B-run-state.md` that points to ADR-RQG-B. ADR-SIC-B still says at line 29 that the plan file starts with `Format: cstack-plan/1`, and ADR-RQG-B replaces that line with version 2. (2026-12-04, from the brief of the run and the comment of the run of #98 on #104)
- The release notes miss nothing that a user sees or must do. Their sources are the comments on #104, `git log v0.3.2..main --merges` and the retrospectives in `docs/retros/` written since the tag `v0.3.2`. The ticket body does not list every change. The spike of #139, pull request #152, changed only documentation, so it needs no line. (2026-12-04, from the brief of the run)
- This ticket is the only ticket of its wave. Every ticket that blocks #104 is merged on `main`, including #154. (2026-12-04, from the brief of the run)
- Do not change the plan format. #98 defined version 2 in ADR-RQG-B. This plan file stays in format `cstack-plan/1`, because the installed `cstack` 0.3.2 writes and reads it. (2026-12-04, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` reads every guide, skill and agent prompt. It refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. When the README or the release notes mention Orca, they describe what Orca does, and they never tell a ticket to start an Orca worker. (2026-12-04, from the brief of the run, confirmed by the user on 2026-12-03)
- Never change `.cstack/settings.json` in this branch, because the independent review refuses a branch that changes it. (2026-12-04, from the brief of the run)

- Start every helper with `CSTACK_ORCA_WORKERS=off` in front of the command, for example `CSTACK_ORCA_WORKERS=off cstack helper start executor --plan <plan file>`. The README of 0.3.2 describes this switch at line 63. With it, `cstack helper start` never asks Orca. It exits with 6 and names the sub-agent to start, with its inputs, as step 3 of the build guide says. (2026-12-04, from the brief of the run)
- Never add `--child-worktree`. Run the units one at a time, in the order that `cstack unit order` prints: start one implementer, wait for it with `cstack helper wait`, then start the next one. (2026-12-04, from the brief of the run)
- Never pipe `cstack helper start` or `cstack helper wait` into another command, such as `grep`. Read their whole output instead. (2026-12-04, from the brief of the run)
- The executor starts the implementers, so it follows the same three rules above about `CSTACK_ORCA_WORKERS=off`, `--child-worktree` and pipes. The main conversation puts those three rules, word for word, in the prompt of the executor. (2026-12-04, from the brief of the run)
- Nobody runs `orca orchestration`, `orca worktree create` or `orca worktree rm` during this run, except the main conversation, which uses `orca orchestration` only to ask the coordinator about coordination and to send the final `worker_done`. (2026-12-04, from the brief of the run)

- Each new test case fails first. After `cstack unit red` saves a failing run, the implementer reads its output and checks that every new test case of the unit is among the failures. When a new test case already passes before the code exists, the implementer changes the test so that it fails first, for example by checking the exact message or exit code. Then it runs `cstack unit red` again. A test file that fails as a whole is not enough. (2026-11-24, from the coordinator of the wave)
- A negative test proves its rule by breaking it. For each refusal that the unit adds, the implementer breaks that rule in the code on purpose, for example by commenting out the check. A refusal is any new error message or exit code, not only a check of user input. The implementer breaks one refusal at a time, runs the test with a time limit, and sees it fail. Then it restores the code exactly, and `git diff` shows nothing left from the break. It writes in its report which rule it broke and which test failed. When no test fails, it adds a test that does, and breaks the rule again. It never commits the break, and it never uses `git stash`. (2026-11-24, from the coordinator of the wave)
- A fact in the plan names its source. A line of `## Decisions` that states a fact about the code names the file and the line that show it. A change to something that the ticket fixes, such as a function signature or a message, is a blocking question for the user, never an assumption accepted by default. (2026-11-24, from the coordinator of the wave)
- The main conversation puts the text of the three guards above, word for word, in the prompt of the executor. In the same prompt, it tells the executor to paste those three guards, word for word, into the prompt of every implementer that it starts. They come after the inputs that `cstack helper start` prints. They add to those inputs and do not replace them. (2026-12-04, from the brief of the run)
- The executor writes in "Executor notes", for each unit, which refusals the implementer broke and which test failed for each. A unit with no refusal says so in one line. (2026-12-04, from the brief of the run)
- The executor stops before the review phase and returns a needs-decision report when an implementer did not break a refusal of its unit. The user decides in the chat. (2026-12-04, from the brief of the run)

- A line of `## Decisions` that says what a function must not do needs a test case of its own. Otherwise nothing fails when a later unit breaks it. (2026-12-04, from the brief of the run, after the retrospective of #86)
- When the `Test` line of a unit lists several refusals, each refusal needs its own test case. The implementer checks this before it runs `cstack unit red`. (2026-12-04, from the brief of the run, after the retrospective of #86)
- Never use `git commit -a` for a fix. Commit the code and the documentation separately, because `cstack plan status` refuses a commit that mixes them under one `Cstack-Unit` trailer. (2026-12-04, from the brief of the run, after the retrospective of #86)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-04, from the brief of the run, after the retrospective of #86)
- An implementer saves the failing run with `cstack unit red` before it writes any source file of the unit. (2026-12-04, from the brief of the run, after the retrospective of #89)
- `cstack helper wait` takes no `--plan`. The executor waits for the notification that the sub-agent finished, and only then runs `cstack helper wait`. (2026-12-04, from the brief of the run, after the runs of #89, #95, #96 and #102)
- A rule that depends on the order of the calls in a run must be checked against the real order of one run in the same mode, before the approval gate. (2026-12-04, from the brief of the run, after the retrospective of #89)
- A decision about a placeholder, such as `<n>`, needs a test case for each place where the placeholder can stand. (2026-12-04, from the brief of the run, after the retrospective of #89)
- Before `cstack publish`, run `cstack plan status`, and check that every unit is done or has a `- Blocked:` line. The installed 0.3.2 does not make this check itself. (2026-12-04, from the brief of the run, after the retrospective of #89)
- Run each deliberate break of the code with a time limit, for example `perl -e 'alarm 300; exec @ARGV' npx vitest run <test file>`, because a break can make a test loop forever. If a vitest process of this worktree still runs after that, stop it. Never stop a process of another worktree. (2026-12-04, from the brief of the run, after the runs of #91, #99 and #114)
- When the plan asks a test to check a message, the plan gives the exact words of that message. Otherwise the implementer chooses its own words. (2026-12-04, from the brief of the run, after the runs of #91, #99 and #114)
- A question for the user reaches a ticket only after the user saw it, word for word, in the chat. (2026-12-04, from the brief of the run, after the runs of #91, #99 and #114)
- If a result of a sub-agent reaches the main conversation instead of the executor that started it, the main conversation sends it to the executor in a message. (2026-12-04, from the brief of the run, after the run of #91)
- Several runs share this machine. If the full `npm test` fails on a 5-second timeout, run the failing test file alone before you conclude that the code is wrong. (2026-12-04, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-04, from the brief of the run)
- A line of `## Decisions` that says how a function behaves needs a test case of its own too, not only a line that says what it must not do. (2026-12-04, from the brief of the run, after the runs of #98 and #118)
- When a unit has several refusals, the implementer breaks each refusal on its own, one at a time, and sees its own test fail. (2026-12-04, from the brief of the run, after the runs of #98 and #118)
- A fix commit after a review keeps the scope of the commit messages, such as `fix(cli):` or `fix(skill):`. (2026-12-04, from the brief of the run, after the runs of #98 and #118)
- Before an implementer commits, it reads every line of `## Decisions` that names one of its files, and it checks that the code follows each one. (2026-12-04, from the brief of the run, after the run of #102)
- When `## Decisions` fixes the text of a comment for another ticket, the document phase posts that text word for word. (2026-12-04, from the brief of the run, after the runs of #95, #96 and #102)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-04, from the brief of the run)
- `## Decisions` gives the exact text of every new message, so that each refusal test checks its own words. (2026-12-04, from the brief of the run, after the run of #101)
- A unit that adds a refusal writes its exact text at once, never a placeholder refusal. (2026-12-04, from the brief of the run, after the run of #101)
- When a line of `## Decisions` describes a behaviour that a later unit builds, the line names that unit. Otherwise an earlier unit may build it, and the later unit can never fail first. (2026-12-04, from the brief of the run, after the run of #108)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-04, from the brief of the run, after the run of #108)
- The lines of a unit in the plan have a fixed order. A `- Blocked:` line comes after the `Depends on` line, or `cstack helper start` exits with 3. (2026-12-04, from the brief of the run, after the run of #108)
- Only one agent changes a file at a time, and no agent writes a temporary copy of a file inside the worktree. (2026-12-04, from the brief of the run, after the run of #101)

- Every stop of the skill goes to the user in the chat. These stops are a blocked ticket, the question round, the approval gate and the questions after the build. Nobody answers them on the user's behalf, and they never go to the coordinator. A French "oui", "ok" or "go" counts as approval at the gate. (2026-12-04, from the brief of the run)
- The conversation with the user is in French. Everything written in the repository and on GitHub is in English. (2026-12-04, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-04, from the brief of the run)
- A helper that may read session files, such as the CTO advisor or a reviewer, gets this line in its prompt: it may read only the session files of this run. Never read the private work data of the comparison runs or their session files. (2026-12-04, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-04, from the brief of the run)
- Never run `cstack wave` or `cstack wave --watch` for real. Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-04, from the brief of the run)
- Never install the new version on this machine. That means no `npm install -g`, no `npm link` and no `cstack skills install`, and no change to the installed skills. The user and other workers use the installed 0.3.2 right now. To try the code, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. The changes of this branch do not change the guides that this run reads, because they come from the installed 0.3.2. (2026-12-04, from the brief of the run)
- When the skill or the installed `cstack` 0.3.2 does something wrong during this run, do not patch it in place. Work around it, tell the user, and write it in the retrospective with the tag `[skill]`. (2026-12-04, from the brief of the run)
- The public text rule of `CLAUDE.md` covers files, commits, the pull request, ticket comments, this plan file and the retrospective. No text names an employer or a client, quotes a work ticket key, gives a count from work retrospectives, or gives a path from this machine. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-04, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-04, from the brief of the run)
- Before the pull request opens, the update-branch phase rebases this branch on `main`, as the settings say. After the pull request is open, wait until the coordinator asks for an update. Then merge `origin/main` into this branch with a merge commit, keep every change of both sides, and push with a plain `git push`, without force. (2026-12-04, from the brief of the run)
- Before you commit a rebase or a merge, search every file that had a conflict for a leftover conflict marker. Keep the author dates of the commits, so never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-04, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Skill files go under `cstack/skills/` and `cstack/guides/`. Never push a tag that starts with `v`. (2026-12-04, from the brief of the run)
- If the `cstack` check on GitHub is cancelled with "The job was not acquired by Runner", it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-04, from the brief of the run)
- The release notes live in the new file `docs/releases/v0.4.0.md`. The pull request description repeats that file word for word, between the marker lines `<!-- release notes v0.4.0: start -->` and `<!-- release notes v0.4.0: end -->`. `.github/workflows/release.yml` stays as it is. After the merge, the maintainer runs `gh release edit v0.4.0 --notes-file docs/releases/v0.4.0.md`. (2026-12-04, from the user in the question round)
- The per-case report of this repository is the last step of the maintainer in the pull request description, with its two exact lines. The maintainer adds them by hand to `.cstack/settings.json` in a small pull request of its own, once every run of 0.3.2 is over, and before runs 5 and 6 and the tickets #105, #140, #142 and #150 start. The two lines are `"file": "cd cstack && npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} ../{file}"` and `"report": "junit"`. This branch does not change `.cstack/settings.json`, and no new ticket is opened. (2026-12-04, from the user in the question round)
- The three version lines change by hand, as in the earlier releases, without `npm version`, because that command can create a commit and a tag. Before publish, `git tag -l v0.4.0` must print nothing. (2026-12-04, accepted by default in the question round)
- A new test case fails while the version of `cstack/package.json` is not higher than `LAST_VERSION_1_READER` of `cstack/src/plan/read.ts`. It compares the three numbers of each version, with no new dependency. (2026-12-04, accepted by default in the question round)
- The README gets five fixes. The install section gets a paragraph that says to finish every run in progress before an update or a way back. The line of `cstack tracker list` adds `--epic <key>`. The line of `cstack audit` says that only a run of an older version calls `cstack helper start executor`. The line of `cstack measure` says that only older versions wrote a `- Worktree:` line. The paragraph of the per-case report names 0.4.0 as the first release that reads it. Flags that were already missing in 0.3.2 stay out. (2026-12-04, accepted by default in the question round)
- The Status line of `docs/decisions/ADR-SIC-B-run-state.md` becomes "Status: accepted, 2026-11-18. [ADR-RQG-B](ADR-RQG-B-plan-format-version-2.md) changed it in part on 2026-11-23." This follows `docs/decisions/ADR-SIC-A-helpers.md`, line 3, which gives the date on which the newer ADR was accepted. ADR-RQG-B was accepted on 2026-11-23. (2026-12-04, accepted by default in the question round)
- The way back is complete in the notes and in the README. 0.3.2 refuses a plan that 0.4.0 wrote, and it refuses the key `testCommands.report`. So going back to 0.3.2 also means finishing every run that 0.4.0 started and removing `testCommands.report` from the settings. (2026-12-04, accepted by default in the question round)
- The commands of the maintainer after the merge start with a check that no run of `resolve-issue` is in progress on the machine. They end with `cstack --version` and the `.cstack-managed` file of the installed `resolve-issue` skill, which must both say 0.4.0, because `cstack doctor` does not check the skills. If the release workflow fails after the tag push, the maintainer reruns it with `gh run rerun <run id>` and keeps the tag. (2026-12-04, accepted by default in the question round)
- The pull request description has a section headed "Release notes", which holds the text of `docs/releases/v0.4.0.md` word for word, as the branch holds it at the pull-request phase. That text sits between the marker lines `<!-- release notes v0.4.0: start -->` and `<!-- release notes v0.4.0: end -->`. The description ends with the block "After the merge: the commands for the maintainer", copied word for word from the notes of unit 2. (2026-12-04, from the brief of the run and the answers of the question round)
- Before `cstack publish`, `git tag -l v0.4.0` and `git ls-remote --tags origin v0.4.0` both print nothing. This proves the negative criterion of the ticket that its run pushes no tag. (2026-12-04, from the ticket and the question round)
- The document phase posts this comment, word for word, on each of #105, #140, #142 and #150, with the link of the pull request in place of `<pull request link>`: "The release 0.4.0 is prepared in <pull request link>, which closes #104. A ticket of this repository can start only after the maintainer has merged it, published the release, installed 0.4.0 and run `cstack skills install` again. The maintainer must also declare the per-case report in `.cstack/settings.json`. Without it, a ticket that has a negative criterion stops at `cstack unit break` with exit code 3. The section "After the merge" of that pull request lists every step." (2026-12-04, from the main conversation, for the document phase)
- The user approved this plan, with its four units, at the approval gate by answering "go". (2026-12-04, from the user in the conversation)

## Architecture

The change is small, and the question round locked the approach. Unit 1 raises the three version lines by hand and adds the one test that guards them. Units 2 to 4 write prose only: the release notes file, the README fixes, and the Status lines of ADR-SIC-B and of open question 4 of the specification. No new decision since the question round.

## Implementation units

<!-- Phase plan writes the units here. Until then this section holds no unit. Every unit has the heading "### Unit <n>: <name>", numbered 1, 2, 3 with no gap. The heading carries no status, because the status comes from git. The lines of a unit come in this order:
- Files: one or more paths in backticks, separated by ", ". A path is relative to the repository root.
- Test: `<test file>`: <the failing case it checks>   or   - No test: <reason>
  The test file of a Test line also appears in Files.
- Minimum code:
- Refactor:
- Commit message: on one line only
- Depends on: unit numbers separated by ", ", or the word none
- Design specification: optional, for user-interface units only
- Blocked: <reason>, optional, written by the executor
- Worktree: <path, with ~/ in place of the home folder>, optional, written by cstack when a unit runs in a child worktree, never by a person
Free notes come after these lines.
Each unit commit carries the trailer "Cstack-Unit: <n>" in the final paragraph of its message, together with any other trailer such as Co-Authored-By. git does not read a trailer outside the final paragraph. A commit with two Cstack-Unit lines counts for both units. -->

### Unit 1: Raise the version of cstack to 0.4.0
- Files: `cstack/test/plan/read.test.ts`, `cstack/package.json`, `cstack/package-lock.json`
- Test: `cstack/test/plan/read.test.ts`: a new case "ships in a version higher than the last version that reads cstack-plan/1", inside the existing `describe("the format version")` block. It fails while the version of `cstack/package.json` is not higher than `LAST_VERSION_1_READER`.
- Minimum code: change `"version": "0.3.2"` to `"version": "0.4.0"` at line 3 of `cstack/package.json`, and at lines 3 and 9 of `cstack/package-lock.json`. Change nothing else in these two files.
- Refactor: none
- Commit message: chore(cli): raise the version of cstack to 0.4.0
- Depends on: none

The test case reads the `version` field of `cstack/package.json`, the same way `cstack/test/pack.test.ts` does at line 9. It imports `LAST_VERSION_1_READER` from `../../src/plan/read.js`. That constant already exists at line 4 of `cstack/src/plan/read.ts`, so a static import is fine here. The case splits both versions on `.`, turns each part into a number, and finds the first part where they differ. It expects such a part to exist, and it expects the part of the package version to be the higher one. With 0.3.2 the two versions are equal, so the case fails first on its own assertion, not on an error. Add no dependency, such as `semver`.

Edit the three version lines by hand. Never run `npm version`, because it can create a git commit and a tag. Never run `npm install`, `npm install -g` or `npm link`. Before the commit, run the full `cd cstack && npm run typecheck && npm test` once, because `cstack/test/pack.test.ts` reads the version and expects the file name `gambitl-cstack-0.4.0.tgz`. Then check that `git tag -l v0.4.0` prints nothing.

This unit adds no refusal, so it has no rule to break.

### Unit 2: Write the release notes of cstack 0.4.0
- Files: `docs/releases/v0.4.0.md`
- No test: the file is prose for users. No test reads it, and the reviews read it as part of the diff.
- Minimum code: create `docs/releases/v0.4.0.md` with the text of the first block below, word for word, and with one newline at the end of the file.
- Refactor: none
- Commit message: docs: add the release notes of cstack 0.4.0
- Depends on: none

The text of `docs/releases/v0.4.0.md`, inside the first block below. The block itself, with its four backticks, is not part of the file.

````markdown
# cstack 0.4.0

This release makes `cstack` smaller and stricter. Six commands left, because Orca and Claude Code already do their work. The plan file of a run moves to version 2 of its format. New checks make each run prove its tests and the facts of its plan.

This release refuses the plan files of runs that 0.3.2 started. So read "Before you upgrade" first.

## Before you upgrade

Finish every run of the `resolve-issue` skill that is in progress. `cstack` 0.4.0 reads only version 2 of the plan format, which a plan file names on its line `Format: cstack-plan/2`. A run that 0.3.2 started has a plan file of version 1. Every command except `cstack measure` and `cstack audit` refuses such a plan with exit code 3.

If you upgraded too early, the message of that refusal names the release that can read the plan. Install that release, run `cstack skills install` again, and finish the run there. The section "How to go back to 0.3.2" below gives the commands.

## How to upgrade

Run these two commands:

```sh
npm install -g https://github.com/gambitl/claude-code-stack/releases/download/v0.4.0/gambitl-cstack-0.4.0.tgz
cstack skills install
```

The first command installs `cstack` 0.4.0. The second command copies the skills of 0.4.0 into `~/.claude/skills`. Do not skip it, because most changes of this release live in the skills, in their guides, agent prompts and templates. Without it, the old skills call commands that no longer exist, such as `cstack helper done`. The old plan template also writes version 1 of the plan format, which 0.4.0 refuses.

Then check the settings file of each repository, `.cstack/settings.json`, as the next two sections explain.

## Remove `watchIntervalMinutes` and `setupCommand` from your settings file

`cstack` now refuses a settings file that holds the key `watchIntervalMinutes` or the key `setupCommand`. It exits with code 3, and its message tells you to remove the key. A settings file copied from the template of 0.3.2 holds `watchIntervalMinutes`, so you probably need to delete that line.

`watchIntervalMinutes` served `cstack wave`, which left. `setupCommand` named the command that prepares a new workspace, such as `npm ci`. Orca now runs that command when it creates a workspace. Declare the command under the key `scripts.setup` of a file named `orca.yaml`, at the root of your repository. The README section "Set up a new workspace" explains that file.

## Declare a per-case report before you use `cstack unit break`

A negative test checks that the code refuses something, such as a wrong argument. A negative criterion is a line of the plan that names such a rule. In 0.4.0, the skill proves each negative test with the new command `cstack unit break`. That command takes a patch that breaks the rule on purpose. It applies the patch, runs the test file, checks that the test case of that rule fails, and then restores the code. `cstack unit commit` refuses a unit when one of its negative criteria has no accepted break.

To see which test case failed, `cstack unit break` needs a per-case report. This report is a JUnit XML file that your test runner writes during the run. Without it, `cstack unit break` exits with code 3 and prints this message:

> The settings declare no per-case report, so cstack cannot see which case fails under the patch. Add {report} to testCommands.file and "report": "junit" to testCommands in .cstack/settings.json.

So add two things to `testCommands` in `.cstack/settings.json` before the first ticket that has a negative criterion. First, put the placeholder `{report}` in the `file` command, at the place where your test runner takes the path of its JUnit file. Second, add the key `"report": "junit"`. For vitest, the two lines look like this:

```json
"file": "npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} {file}",
"report": "junit"
```

The settings template of the skill holds this example. The README section "A test report per case" gives an example for pytest as well. `cstack` 0.3.2 refuses the key `report`, because it does not know it. So add these lines only when every computer that works on the repository runs 0.4.0.

## What left, and what replaces it

Six commands left `cstack`. They are `cstack wave`, `cstack helper start`, `cstack helper wait`, `cstack helper done`, `cstack unit collect` and `cstack report check`. The environment variable `CSTACK_ORCA_WORKERS` and the flag `--child-worktree` left with them.

`cstack wave` and `cstack helper` are now unknown commands. They print `cstack: unknown command "<word>"` and exit with code 2. `cstack unit collect` and `cstack report check` print the usage of their group and exit with code 2. `cstack doctor` no longer prints its lines about Orca workers and child worktrees.

Orca and Claude Code now do this work. To start the tickets of a wave, each in its own workspace, use the orchestration of Orca. Inside a ticket, Claude Code starts each helper as a sub-agent. A helper is a second Claude that does one job of the run, such as building one unit of the plan. The units now run one after the other, in the workspace of the ticket. The helper that runs the build still sends its final report with `cstack report submit`. `cstack unit order` still prints the order in which the units run.

The plan file of an older run can still hold a `- Worktree:` line under a unit, and `cstack measure` still reads that line.

## Version 2 of the plan format

A plan file now starts with `Format: cstack-plan/2`. The plan template of the skill writes this format, so you never write it by hand. The format adds three sections.

- `## Negative criteria` lists what the change must refuse or must never do.
- `## Facts` lists the facts about the code that the plan relies on. Each fact quotes the line of code that shows it, with its file and its line number. A fact that comes from the user names the user and the date instead.
- `## Changes to what the ticket fixes` lists each change to something that the ticket fixes, such as a message or a function signature. Each change names the blocking question where the user decided it.

A unit can now have several `- Test:` lines, one for each test case. It also has one `- Negative criterion <k>:` line for each negative criterion that it covers. That line names the test case that proves the criterion.

## New commands and options

- `cstack audit <plan file>` says which phases, which required commands and which helper checks of one run were done, skipped or done out of order. It reads the guides of the `cstack` that you installed. For a run that another version made, add `--guides <folder>` with the guides of that version. The audit exits with code 3 on a guide that has no block of mandatory steps, and the guides of 0.3.2 have no such block.
- `cstack unit break <n> --criterion <k> --patch <file>` proves that a negative test fails when its rule is broken. The section about the per-case report above explains it.
- `cstack tracker list --ready` keeps only the tickets that are open, not in progress, and whose blockers are all finished. The output keeps the same format. When `--ready` cannot be sure that a ticket is ready, it leaves the ticket out and prints one line on standard error that names it. It still exits with 0.

## New checks that can stop a run

- `cstack next --done plan` now checks the plan before it records the approval. Each fact must quote a real line of a real file of the repository, or name the user and a date. Each change to what the ticket fixes must name a blocking question that has an answer. Each negative criterion must be named by a unit.
- `cstack next --done independent-review` refuses to close the phase when the Review log of the plan has no line that starts with `Independent review:`. Write that line, followed by the findings of the independent review or by the word `none`.
- `cstack publish` refuses a plan in which a unit has no commit and no `- Blocked:` line. It also needs a local copy of the target branch. When that copy is missing, its message tells you to run `git branch --track <target> origin/<target>`, with the name of your target branch.
- When the settings declare a per-case report, `cstack unit red` and `cstack unit green` check each test case that the unit names, not only the test file as a whole.
- `cstack unit red` refuses a named test case that ended with an error instead of a failure. pytest reports an error when a fixture breaks, for example. With a runner such as JUnit for Java, any exception that is not an assertion is an error too, so a named case must fail on an assertion.
- `cstack unit commit` refuses a unit whose files changed after its saved passing run. It also refuses a passing run that holds no hashes of the files, which is what a passing run saved by an older `cstack` looks like. When a unit stops on one of these refusals, run `cstack unit green` again for that unit.
- `cstack unit commit` refuses a unit when one of its negative criteria has no accepted break from `cstack unit break`.

## Changes in the `resolve-issue` skill

These changes reach you only after `cstack skills install`.

- Each helper inside a ticket runs as a Claude Code sub-agent. The units run one after the other, in the workspace of the ticket.
- A ticket that the orchestration of Orca started asks its questions in its own chat. At the end, it sends its pull request to the coordinator in one `worker_done` message.
- The executor reads the plan one section at a time, so it reads less.
- The guides and the agent prompts apply three quality guards. Each new test case must fail before the code exists. Each negative test must prove its rule by breaking it. Each fact of the plan must name its source.
- The plan guide asks for one early `cstack next --done plan` before the approval gate. That call checks the plan, and its refusal "Status is not `approved`." is expected at that moment.
- The implementer prompt says what to do when `cstack unit commit` refuses changed files. It also says to run every break of the unit again after a new passing run.
- The retrospective has a new `## Steps` section, which holds the lines of `cstack audit`.
- Each guide starts with a block of mandatory steps. `cstack guide` and `cstack next` leave that block out when they print the guide.
- The settings template holds a vitest example with a per-case report.

## How to go back to 0.3.2

Before you go back, finish every run that 0.4.0 started. `cstack` 0.3.2 reads only version 1 of the plan format, so it refuses a plan that 0.4.0 wrote. Also remove the key `report` and the placeholder `{report}` from `testCommands` in `.cstack/settings.json`, because 0.3.2 refuses the key `report`.

Then install 0.3.2, and run `cstack skills install` again so that the skills match the `cstack`:

```sh
npm install -g https://github.com/gambitl/claude-code-stack/releases/download/v0.3.2/gambitl-cstack-0.3.2.tgz
cstack skills install
```
````

The second block below is not part of the file. It is the end of the pull request description, and the pull-request phase copies it word for word. This unit never writes it into a file.

````markdown
## After the merge: the commands for the maintainer

Run these steps in this order, once this pull request is merged. The run of this ticket pushed no tag and created no release, so each step below is still to do.

1. Check that no run of `resolve-issue` is in progress on this computer, in any repository. `cstack` 0.4.0 refuses the plan file of a run that 0.3.2 started. So every such run must reach its pull request first.

2. Tag the merge commit and push the tag. The push starts the release workflow. That workflow checks that the tag matches the version, runs the tests and packs `cstack`. Then it creates the release with GitHub's automatic notes.

   ```sh
   git switch main
   git pull --ff-only
   git log -1 --format='%h %s'
   git tag -l v0.4.0
   git tag -a v0.4.0 -m "cstack 0.4.0: cstack refocused on resolve-issue, with quality guards. Six commands left, because Orca and Claude Code do their work. The plan file moves to version 2 of its format, and new checks make each run prove its tests. Finish every run of 0.3.2 before you upgrade."
   git push origin v0.4.0
   ```

   The `git log` line must show the merge commit of this pull request. The `git tag -l` line must print nothing. Then follow the workflow until it ends:

   ```sh
   gh run list --workflow release.yml --limit 1
   gh run watch <run id> --exit-status
   ```

   If the workflow fails, for example on a slow test of the macOS runner, the tag stays but no release is created. Rerun the workflow with `gh run rerun <run id>`. Do not delete the tag.

3. Replace the automatic notes of the release with the notes of this pull request:

   ```sh
   gh release edit v0.4.0 --notes-file docs/releases/v0.4.0.md
   ```

4. Install the release as a user does:

   ```sh
   npm install -g https://github.com/gambitl/claude-code-stack/releases/download/v0.4.0/gambitl-cstack-0.4.0.tgz
   ```

5. Copy the skills of 0.4.0 into `~/.claude/skills`:

   ```sh
   cstack skills install
   ```

6. Check that `cstack doctor` exits with 0:

   ```sh
   cstack doctor; echo "exit code: $?"
   ```

7. Check that the command and the skills both have version 0.4.0. `cstack doctor` checks only Node, git, the forge client and Orca, so it does not prove that the skills are current. Both commands below must print `0.4.0`.

   ```sh
   cstack --version
   cat ~/.claude/skills/resolve-issue/.cstack-managed
   ```

8. Declare the per-case report in the settings of this repository, in a small pull request of its own. Without it, a ticket of this repository that has a negative criterion stops at `cstack unit break` with exit code 3. Do this step only when no computer that works on this repository still runs 0.3.2, because 0.3.2 refuses the key `report`. Do it before runs 5 and 6 start, and before the tickets #105, #140, #142 and #150 start. In `.cstack/settings.json`, replace the `file` line of `testCommands` with the first line below, and add the second line after it:

   ```json
   "file": "cd cstack && npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} ../{file}",
   "report": "junit"
   ```
````

This unit adds no refusal, so it has no rule to break.

### Unit 3: Make the README match cstack 0.4.0
- Files: `README.md`
- No test: the change is prose. `cstack/test/readme-requirements.test.ts` reads only the section "Requirements", which this unit does not change.
- Minimum code: make the six changes below, with the exact words given, and change nothing else in `README.md`.
- Refactor: none
- Commit message: docs: make the README match cstack 0.4.0
- Depends on: none

Change 1, in the section "Install cstack". After the paragraph that starts with "To update, run the same two commands", add this new paragraph:

"Before you update, finish every run of `resolve-issue` that is in progress. A newer `cstack` can refuse the plan file of a run that an older version started. For example, `cstack` 0.4.0 reads only version 2 of the plan format, so it refuses the plan of a run that 0.3.2 started. When a run stops on that refusal, its message names the release that can read the plan. Install that release, run `cstack skills install` again, and finish the run."

Change 2, in the same section. Replace the paragraph "To go back to an older release, install it the same way. Then run `cstack skills install` again." with this paragraph:

"To go back to an older release, first finish every run that the newer release started, because an older `cstack` refuses its plan file. An older `cstack` also refuses a settings key that it does not know. So remove such a key from `.cstack/settings.json` first. For example, remove the key `report` and the placeholder `{report}` from `testCommands` when you go back to 0.3.2. Then install the older release the same way, and run `cstack skills install` again."

Change 3, in the bullet of `cstack tracker read`, which starts with "`cstack tracker read '<key>'`". Replace "`cstack tracker list --milestone <name>`," with "`cstack tracker list --milestone <name>`, `cstack tracker list --epic '<key>'`,". The usage line at line 237 of `cstack/src/manifest.ts` has both options.

Change 4, in the bullet of `cstack audit`. Replace the sentence "Such a file holds a call that only the main conversation makes, such as `cstack next --done plan` or `cstack helper start executor`." with these two sentences: "Such a file holds a call that only the main conversation makes, such as `cstack next --done plan`. A run of a version before 0.4.0 also made the call `cstack helper start executor` there." Line 7 of `cstack/src/audit/main-session.ts` still accepts that call, so the sentence stays true.

Change 5, in the section "A test report per case". Replace the sentence "A repository can use this option only after the release that ships it." with these two sentences: "The first release that ships this option is 0.4.0. A repository can use it only when every computer that works on it runs 0.4.0 or later." Keep the sentence that follows it.

Change 6, in the section "Measure a run". Replace the sentence "A session also counts when its working folder is a child worktree that a `- Worktree:` line of the plan names." with these three sentences: "Versions of `cstack` before 0.4.0 could build a unit in a child worktree, which is a second worktree of the repository. They wrote a `- Worktree:` line under that unit in the plan. A session also counts when its working folder is a child worktree that such a line names."

Changes 1 and 2 together are the first of the five fixes that the question round accepted, because both concern the install section.

This unit adds no refusal, so it has no rule to break.

### Unit 4: Record the release in ADR-SIC-B and in the specification
- Files: `docs/decisions/ADR-SIC-B-run-state.md`, `docs/projects/refocus-and-quality-guards.md`
- No test: the change is prose in two documentation files.
- Minimum code: change line 3 of `docs/decisions/ADR-SIC-B-run-state.md`, and add one answer under open question 4 of `docs/projects/refocus-and-quality-guards.md`, with the exact words below.
- Refactor: none
- Commit message: docs: point ADR-SIC-B to ADR-RQG-B and answer the upgrade question of the specification
- Depends on: 2

In `docs/decisions/ADR-SIC-B-run-state.md`, replace line 3, "Status: accepted, 2026-11-18.", with this line:

"Status: accepted, 2026-11-18. [ADR-RQG-B](ADR-RQG-B-plan-format-version-2.md) changed it in part on 2026-11-23. Since then, a plan file starts with `Format: cstack-plan/2`, not with the line `Format: cstack-plan/1` that this record names below."

Change nothing else in that file. Line 29 stays as it is, because the record keeps what was decided on 2026-11-18.

In `docs/projects/refocus-and-quality-guards.md`, open question 4 is the item that starts with "4. **Runs in progress during an upgrade.**" in section 9. Add one line right after it, indented with three spaces, as the answer of open question 1 is:

"   Answer, 2026-12-04: the release notes of 0.4.0 follow the recommendation, in [`docs/releases/v0.4.0.md`](../releases/v0.4.0.md). They add two points. `cstack` 0.3.2 refuses a plan that 0.4.0 wrote, and it refuses the settings key `testCommands.report`. So going back also means finishing the runs that 0.4.0 started and removing that key first. Ticket #104 wrote them."

The link works because unit 2 creates the file first.

This unit adds no refusal, so it has no rule to break.

## Documentation duties

- Release notes of 0.4.0: applies, written to `docs/releases/v0.4.0.md` by unit 2, and repeated word for word in the pull request description.
- The README: applies, written to `README.md` by unit 3.
- The Status line of the run state record: applies, written to `docs/decisions/ADR-SIC-B-run-state.md` by unit 4.
- The specification page: applies, written to `docs/projects/refocus-and-quality-guards.md` by unit 4, as the answer of open question 4.
- A new decision record: does not apply, because this ticket decides nothing new about the code.
- The comment on the ticket: applies, written to #104 in the document phase.
- The comments on the tickets that #104 feeds: applies, written to #105, #140, #142 and #150 in the document phase.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: Where the release notes live
The ticket asks for the release notes in the description of the pull request. Should they also live in a file of the repository, `docs/releases/v0.4.0.md`, that the pull request description repeats word for word? With the file, the code reviews read the notes as part of the diff. The maintainer then runs `gh release edit v0.4.0 --notes-file docs/releases/v0.4.0.md` and copies nothing by hand. Without the file, the maintainer copies the marked section of the pull request description into a file first. In both cases `.github/workflows/release.yml` stays as it is, and the maintainer replaces the automatic notes after the workflow ran.
- For: the user
- Answer: yes. The notes live in `docs/releases/v0.4.0.md`, and the pull request description repeats them word for word between two marker lines. `.github/workflows/release.yml` stays as it is. The user answered "go pour le plan" to the question round, which recommended exactly this. (2026-12-04, from the user in the conversation)

### Question 2: The per-case report of this repository after the upgrade
This repository's `.cstack/settings.json` declares no per-case report. After the maintainer installs 0.4.0, the next ticket here that has a negative criterion stops at `cstack unit break` with exit code 3. This branch cannot add the report: the installed 0.3.2 refuses the key `testCommands.report`, and the independent review refuses a branch that changes the settings file. Should the pull request description list that change as the last step of the maintainer, after `cstack doctor`, with the exact lines to write? The other choice is a new ticket.
- For: the user
- Answer: the last step of the maintainer. The pull request description lists the change with its two exact lines. The maintainer makes it by hand in a small pull request of its own, once every run of 0.3.2 is over and before runs 5 and 6 start. There is no new ticket. The user answered "go pour le plan" to the question round, which recommended exactly this. (2026-12-04, from the user in the conversation)

## Review log

Review (phase review), 2026-12-04.

Impact notes: the only symbol of the branch that other files depend on is the version of `cstack/package.json`. `cstack/test/pack.test.ts` reads it and expects `gambitl-cstack-0.4.0.tgz`, and the full test run passed. Other files that mention 0.3.2 are older plan files and the README, where it names an old release on purpose. The usual companions of `README.md` are `cstack/src/manifest.ts` and `cstack/src/commands/audit.ts`. The README changes were checked against both.

Correctness reviewer: one finding. The release notes said that `cstack doctor` no longer prints its lines about Orca workers and child worktrees, but 0.3.2 also printed "Worktrees linked to tickets". Fixed in commit 382735c. It also noted that "reads only version 2" is loose, because `measure` and `audit` still read version 1. The next sentence of the notes already says so, so nothing changed.
Security reviewer: no finding. Conventions reviewer: no finding. Simplicity reviewer: nothing to cut.
Tests: the unit 1 run passed typecheck and the full `npm test` (111 files, 2016 tests). Later commits changed only prose.

Independent review: the reviewer changed no file and found nothing to fix. Typecheck passed, and the full `npm test` passed (111 files, 2016 tests). Every claim of `docs/releases/v0.4.0.md` matched the code. No tag exists, locally or on the remote. Criterion 2 of the ticket, the release notes in the pull request description, is left to the pull-request phase.
Judgment call 1: the notes say that every command except `cstack measure` and `cstack audit` refuses a version 1 plan. Commands that never read a plan refuse nothing, so "every command that reads the plan" would be more exact. The earlier review kept the sentence, and it is kept here.
Judgment call 2: a run made with 0.3.2 cannot be audited at all, because the 0.3.2 guides have no block of mandatory steps. The notes say this only by implication. A plain sentence could help a user, but the text of the notes is fixed by the plan, so it is left as it is.


## Briefing

### What you should know about what was built

The branch prepares cstack 0.4.0, and it does what the ticket asked. It raises the version in the three usual lines and adds a test that fails if a release ever ships at 0.3.2 or below. It writes the release notes in `docs/releases/v0.4.0.md`, and it fixes the README, ADR-SIC-B and the specification. No tag `v0.4.0` exists, locally or on GitHub, and the type check and the 2016 tests pass. The rest of the acceptance, the published release and `cstack doctor`, is yours after the merge.

**What you need to do**

- Before you push the tag, make sure that no run of 0.3.2 is still active on this machine, this one included. That covers a run whose pull request is open but whose checks still fail. Such a run needs `cstack publish` again, and 0.4.0 refuses its plan. If it happens anyway, the notes explain how to go back to 0.3.2 to finish it.
- Do step 8, the per-case report in `.cstack/settings.json`, in its own small pull request, after the install and before the first ticket of runs 5 and 6. If you do it too late, the first ticket with a negative criterion stops at `cstack unit break`. If you do it too early, a 0.3.2 run that merges `main` stops on the unknown key `report`.

**What to watch**

- The release workflow runs the 2016 tests again on a macOS runner. If one test times out, rerun the job with `gh run rerun` and keep the tag.
- `cstack doctor` does not look at the skills. Read `~/.claude/skills/resolve-issue/.cstack-managed` after `cstack skills install`. It must say 0.4.0, otherwise the old skills still call `cstack helper done`, which no longer exists.

**What changed since the plan**

- The review fixed one sentence of the notes: `cstack doctor` lost three lines, not two, including "Worktrees linked to tickets". The pull request description must copy the file as it is now, not the older copy in unit 2 of this plan.
- The Status line of ADR-SIC-B gives 2026-11-23, the date ADR-RQG-B was accepted, and not 2026-11-24 as an earlier draft answer said.

#### Details

What was built. Unit 1 changed `cstack/package.json` line 3 and `cstack/package-lock.json` lines 3 and 9 to 0.4.0, by hand, in commit 93240e2. It added the case "ships in a version higher than the last version that reads cstack-plan/1" to `cstack/test/plan/read.test.ts`, which compares the package version with `LAST_VERSION_1_READER` (`cstack/src/plan/read.ts`, line 4) part by part. The executor notes say it failed first on its own assertion while the version was 0.3.2. That constant is the only hand-written old version left in `cstack/src/`. Unit 2 wrote `docs/releases/v0.4.0.md` (commit 987f283). I compared it with the text that unit 2 fixed in this plan, and the only difference is the sentence that commit 382735c corrected after the review. Unit 3 changed `README.md` (commit 24f9ee9). Unit 4 changed the Status line of `docs/decisions/ADR-SIC-B-run-state.md` (commit 1971ecb). The same commit added the answer under open question 4 of `docs/projects/refocus-and-quality-guards.md`. The branch does not touch `.cstack/settings.json` or `.github/workflows/release.yml`. Every commit of the branch carries the no-reply address as author and committer. `git tag -l v0.4.0` prints nothing, and the independent review checked the remote too. The package ships `dist`, `skills` and `guides` (the `files` field of `cstack/package.json`), so the new templates reach users. Acceptance items 1, 4 and 5 are met. Item 2, the notes in the pull request description, belongs to the pull-request phase. Item 3, the release and `cstack doctor`, belongs to the maintainer after the merge.

The upgrade check covers more than "reach its pull request". Step 1 of the maintainer's commands says that every 0.3.2 run must reach its pull request first. But the `publish` guide of 0.3.2 runs `cstack publish --plan <plan file>` again when a check fails or the target branch moved. Lines 25 and 33 of `guides/resolve-issue/publish.md` in the installed package say so. With 0.4.0 installed, that call reads a `cstack-plan/1` plan and exits with 3. So a run that is past its pull request but still fixing a red check also counts as in progress. The run of this ticket is one of them until its pull request is green and handed over. Nothing in the text needs to change, because the notes already explain how to go back to 0.3.2 and finish. I put it in the short version so that the maintainer checks for open, failing pull requests of 0.3.2 runs before the tag push. If nobody checks, such a run stops with exit code 3 and the maintainer reinstalls 0.3.2 for it.

The timing of step 8. The current `.cstack/settings.json` holds only `testCommands.all` and `testCommands.file`. In 0.4.0, `cstack unit break` exits with 3 without a per-case report (`cstack/src/commands/unit-break.ts`, line 76), and `cstack unit commit` refuses a negative criterion with no accepted break. The 0.3.2 settings reader refuses `testCommands.report` as an unknown key, and that refusal stops every command that reads the settings. A 0.3.2 run that merges `origin/main` after step 8 lands would therefore stop on every `cstack` call. Step 8 already says to wait until no computer runs 0.3.2, so this is a reminder of the window, not a change.

The release workflow. `.github/workflows/release.yml` runs `npm ci` and `npm test` on `macos-latest` with `node-version: lts/*`, before `npm pack` and `gh release create`. A slow case can hit the five-second vitest timeout there, as the conventions file warns for a busy machine. Then no release is created, but the tag stays, and `gh run rerun <run id>` builds the same commit. Step 2 of the maintainer's commands already says this.

The skills check. `cstack/src/commands/skills.ts` writes the version followed by a newline into `.cstack-managed` in each installed skill folder (around line 199). `cstack doctor` only checks Node, git, the forge client and Orca. Step 7 of the maintainer's commands reads that file, which is the only proof that the skills match the binary.

The sentence fixed after the review. The correctness reviewer found that 0.3.2's `cstack doctor` also printed "Worktrees linked to tickets", and commit 382735c added it to `docs/releases/v0.4.0.md`. The copy of the notes inside unit 2 of this plan still has the older sentence. Decision 209 says the pull request description copies the file as the branch holds it at the pull-request phase, so the description must be taken from the file. If it were taken from the plan, the description and the published notes would differ by one clause, which is harmless for users but breaks the "word for word" promise of acceptance item 2.

The date of ADR-SIC-B. Item 5 of "Open questions and answers" says 2026-11-24, while decision 206 and the file say 2026-11-23. `docs/decisions/ADR-RQG-B-plan-format-version-2.md`, line 3, reads "Status: accepted, 2026-11-23.", so the file is right and the earlier answer was a slip.

The earlier questions. Blocking question 1, where the notes live, is resolved: the notes are in `docs/releases/v0.4.0.md`, and `release.yml` is unchanged. Blocking question 2, the per-case report of this repository, is resolved: it is step 8 of the maintainer's commands, with the two exact lines, and the branch does not change `.cstack/settings.json`. Non-blocking items 3 to 6 are all built as accepted: the README fixes, the version test, the Status line of ADR-SIC-B, and the first step of the maintainer.

Two smaller observations, not in the short version. The independent review's second judgment call is right that a run made with 0.3.2 cannot be audited with `cstack audit`, because the 0.3.2 guides have no block of mandatory steps. Runs 5 and 6 use 0.4.0, so the comparison is not affected. The executor note about `cstack helper wait` exiting with 1 for unit 4 while its commit exists is a 0.3.2 skill problem for the retrospective, not a problem of this branch.

No new question came up after the build, for the user or for anyone else.

I checked security and authorization, data model lock-in, scale and performance, UX edge cases, operations and cost, and hidden coupling, and found nothing that this ticket touches beyond the points above.

## Non-blocking questions

- For the user: the release notes say that every command except `cstack measure` and `cstack audit` refuses a version 1 plan. Commands that never read a plan refuse nothing. Should the sentence say "every command that reads the plan" instead? The work is complete either way.
- For the user: a run made with 0.3.2 cannot be audited, because the 0.3.2 guides have no block of mandatory steps. The notes say this only by implication. Should a plain sentence say it? The work is complete either way.
- For the main conversation: the comments on #105, #140, #142 and #150 need the pull request link, so they are not posted yet. Post them word for word from "Decisions" after `cstack publish`.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: docs: prepare the release 0.4.0 of cstack

````markdown
Fixes #104

This pull request prepares the release 0.4.0 of `cstack`. It raises the version, adds the release notes, and fixes the README and two records so that they match this release. It changes no command and adds no dependency.

## What was built

The version goes from 0.3.2 to 0.4.0 in `cstack/package.json` and `cstack/package-lock.json`. I changed the three lines by hand, because `npm version` can create a commit and a tag. One new test case in `cstack/test/plan/read.test.ts` fails while the version is not higher than the last version that reads plan format 1.

The release notes are in `docs/releases/v0.4.0.md`. This description repeats them word for word below. After the merge, the maintainer can publish the file with `gh release edit`, so nobody copies the text by hand.

`README.md` gets five fixes. The install section tells you to finish every run in progress before an update or a way back. The way back names the settings key that 0.3.2 refuses. The line of `cstack tracker list` names `--epic`. The lines of `cstack audit` and `cstack measure` say that only older versions made the calls that they still accept. The per-case report paragraph names 0.4.0 as the first release that reads it.

The Status line of `docs/decisions/ADR-SIC-B-run-state.md` now points to ADR-RQG-B, which replaced its plan format line. Open question 4 of `docs/projects/refocus-and-quality-guards.md` has its answer.

## Key decisions

- The release notes live in a file of the repository and in this description. The release workflow stays as it is.
- This pull request pushes no tag and creates no release. The maintainer does both after the merge, with the commands at the end of this description.
- The per-case report of this repository is the last step of the maintainer. This branch does not change `.cstack/settings.json`.

## Judgment calls from the independent review

Neither is a bug, and the independent review changed no file.

- The notes say that every command except `cstack measure` and `cstack audit` refuses a version 1 plan. Commands that never read a plan refuse nothing, so "every command that reads the plan" would be more exact. The text is kept.
- A run made with 0.3.2 cannot be audited, because the 0.3.2 guides have no block of mandatory steps. The notes say this only by implication.

## Review

The review found one error in the notes. They named two of the three lines that `cstack doctor` no longer prints, and the fix names all three. The security, conventions and simplicity reviews found nothing. Typecheck and the full `npm test` pass, with 2016 tests. No tag exists, locally or on the remote.

## Open questions, not needed for this pull request

You can merge this pull request without their answers.

- For the user: should the notes say "every command that reads the plan" instead of "every command except `cstack measure` and `cstack audit`"?
- For the user: should the notes say in one plain sentence that a run made with 0.3.2 cannot be audited?

The plan file is `docs/plans/2026-12-04-104-release-the-version-that-runs-5-and-6-use.md`.

## Release notes

<!-- release notes v0.4.0: start -->
# cstack 0.4.0

This release makes `cstack` smaller and stricter. Six commands left, because Orca and Claude Code already do their work. The plan file of a run moves to version 2 of its format. New checks make each run prove its tests and the facts of its plan.

This release refuses the plan files of runs that 0.3.2 started. So read "Before you upgrade" first.

## Before you upgrade

Finish every run of the `resolve-issue` skill that is in progress. `cstack` 0.4.0 reads only version 2 of the plan format, which a plan file names on its line `Format: cstack-plan/2`. A run that 0.3.2 started has a plan file of version 1. Every command except `cstack measure` and `cstack audit` refuses such a plan with exit code 3.

If you upgraded too early, the message of that refusal names the release that can read the plan. Install that release, run `cstack skills install` again, and finish the run there. The section "How to go back to 0.3.2" below gives the commands.

## How to upgrade

Run these two commands:

```sh
npm install -g https://github.com/gambitl/claude-code-stack/releases/download/v0.4.0/gambitl-cstack-0.4.0.tgz
cstack skills install
```

The first command installs `cstack` 0.4.0. The second command copies the skills of 0.4.0 into `~/.claude/skills`. Do not skip it, because most changes of this release live in the skills, in their guides, agent prompts and templates. Without it, the old skills call commands that no longer exist, such as `cstack helper done`. The old plan template also writes version 1 of the plan format, which 0.4.0 refuses.

Then check the settings file of each repository, `.cstack/settings.json`, as the next two sections explain.

## Remove `watchIntervalMinutes` and `setupCommand` from your settings file

`cstack` now refuses a settings file that holds the key `watchIntervalMinutes` or the key `setupCommand`. It exits with code 3, and its message tells you to remove the key. A settings file copied from the template of 0.3.2 holds `watchIntervalMinutes`, so you probably need to delete that line.

`watchIntervalMinutes` served `cstack wave`, which left. `setupCommand` named the command that prepares a new workspace, such as `npm ci`. Orca now runs that command when it creates a workspace. Declare the command under the key `scripts.setup` of a file named `orca.yaml`, at the root of your repository. The README section "Set up a new workspace" explains that file.

## Declare a per-case report before you use `cstack unit break`

A negative test checks that the code refuses something, such as a wrong argument. A negative criterion is a line of the plan that names such a rule. In 0.4.0, the skill proves each negative test with the new command `cstack unit break`. That command takes a patch that breaks the rule on purpose. It applies the patch, runs the test file, checks that the test case of that rule fails, and then restores the code. `cstack unit commit` refuses a unit when one of its negative criteria has no accepted break.

To see which test case failed, `cstack unit break` needs a per-case report. This report is a JUnit XML file that your test runner writes during the run. Without it, `cstack unit break` exits with code 3 and prints this message:

> The settings declare no per-case report, so cstack cannot see which case fails under the patch. Add {report} to testCommands.file and "report": "junit" to testCommands in .cstack/settings.json.

So add two things to `testCommands` in `.cstack/settings.json` before the first ticket that has a negative criterion. First, put the placeholder `{report}` in the `file` command, at the place where your test runner takes the path of its JUnit file. Second, add the key `"report": "junit"`. For vitest, the two lines look like this:

```json
"file": "npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} {file}",
"report": "junit"
```

The settings template of the skill holds this example. The README section "A test report per case" gives an example for pytest as well. `cstack` 0.3.2 refuses the key `report`, because it does not know it. So add these lines only when every computer that works on the repository runs 0.4.0.

## What left, and what replaces it

Six commands left `cstack`. They are `cstack wave`, `cstack helper start`, `cstack helper wait`, `cstack helper done`, `cstack unit collect` and `cstack report check`. The environment variable `CSTACK_ORCA_WORKERS` and the flag `--child-worktree` left with them.

`cstack wave` and `cstack helper` are now unknown commands. They print `cstack: unknown command "<word>"` and exit with code 2. `cstack unit collect` and `cstack report check` print the usage of their group and exit with code 2. `cstack doctor` no longer prints its lines about Orca workers, child worktrees and worktrees linked to tickets.

Orca and Claude Code now do this work. To start the tickets of a wave, each in its own workspace, use the orchestration of Orca. Inside a ticket, Claude Code starts each helper as a sub-agent. A helper is a second Claude that does one job of the run, such as building one unit of the plan. The units now run one after the other, in the workspace of the ticket. The helper that runs the build still sends its final report with `cstack report submit`. `cstack unit order` still prints the order in which the units run.

The plan file of an older run can still hold a `- Worktree:` line under a unit, and `cstack measure` still reads that line.

## Version 2 of the plan format

A plan file now starts with `Format: cstack-plan/2`. The plan template of the skill writes this format, so you never write it by hand. The format adds three sections.

- `## Negative criteria` lists what the change must refuse or must never do.
- `## Facts` lists the facts about the code that the plan relies on. Each fact quotes the line of code that shows it, with its file and its line number. A fact that comes from the user names the user and the date instead.
- `## Changes to what the ticket fixes` lists each change to something that the ticket fixes, such as a message or a function signature. Each change names the blocking question where the user decided it.

A unit can now have several `- Test:` lines, one for each test case. It also has one `- Negative criterion <k>:` line for each negative criterion that it covers. That line names the test case that proves the criterion.

## New commands and options

- `cstack audit <plan file>` says which phases, which required commands and which helper checks of one run were done, skipped or done out of order. It reads the guides of the `cstack` that you installed. For a run that another version made, add `--guides <folder>` with the guides of that version. The audit exits with code 3 on a guide that has no block of mandatory steps, and the guides of 0.3.2 have no such block.
- `cstack unit break <n> --criterion <k> --patch <file>` proves that a negative test fails when its rule is broken. The section about the per-case report above explains it.
- `cstack tracker list --ready` keeps only the tickets that are open, not in progress, and whose blockers are all finished. The output keeps the same format. When `--ready` cannot be sure that a ticket is ready, it leaves the ticket out and prints one line on standard error that names it. It still exits with 0.

## New checks that can stop a run

- `cstack next --done plan` now checks the plan before it records the approval. Each fact must quote a real line of a real file of the repository, or name the user and a date. Each change to what the ticket fixes must name a blocking question that has an answer. Each negative criterion must be named by a unit.
- `cstack next --done independent-review` refuses to close the phase when the Review log of the plan has no line that starts with `Independent review:`. Write that line, followed by the findings of the independent review or by the word `none`.
- `cstack publish` refuses a plan in which a unit has no commit and no `- Blocked:` line. It also needs a local copy of the target branch. When that copy is missing, its message tells you to run `git branch --track <target> origin/<target>`, with the name of your target branch.
- When the settings declare a per-case report, `cstack unit red` and `cstack unit green` check each test case that the unit names, not only the test file as a whole.
- `cstack unit red` refuses a named test case that ended with an error instead of a failure. pytest reports an error when a fixture breaks, for example. With a runner such as JUnit for Java, any exception that is not an assertion is an error too, so a named case must fail on an assertion.
- `cstack unit commit` refuses a unit whose files changed after its saved passing run. It also refuses a passing run that holds no hashes of the files, which is what a passing run saved by an older `cstack` looks like. When a unit stops on one of these refusals, run `cstack unit green` again for that unit.
- `cstack unit commit` refuses a unit when one of its negative criteria has no accepted break from `cstack unit break`.

## Changes in the `resolve-issue` skill

These changes reach you only after `cstack skills install`.

- Each helper inside a ticket runs as a Claude Code sub-agent. The units run one after the other, in the workspace of the ticket.
- A ticket that the orchestration of Orca started asks its questions in its own chat. At the end, it sends its pull request to the coordinator in one `worker_done` message.
- The executor reads the plan one section at a time, so it reads less.
- The guides and the agent prompts apply three quality guards. Each new test case must fail before the code exists. Each negative test must prove its rule by breaking it. Each fact of the plan must name its source.
- The plan guide asks for one early `cstack next --done plan` before the approval gate. That call checks the plan, and its refusal "Status is not `approved`." is expected at that moment.
- The implementer prompt says what to do when `cstack unit commit` refuses changed files. It also says to run every break of the unit again after a new passing run.
- The retrospective has a new `## Steps` section, which holds the lines of `cstack audit`.
- Each guide starts with a block of mandatory steps. `cstack guide` and `cstack next` leave that block out when they print the guide.
- The settings template holds a vitest example with a per-case report.

## How to go back to 0.3.2

Before you go back, finish every run that 0.4.0 started. `cstack` 0.3.2 reads only version 1 of the plan format, so it refuses a plan that 0.4.0 wrote. Also remove the key `report` and the placeholder `{report}` from `testCommands` in `.cstack/settings.json`, because 0.3.2 refuses the key `report`.

Then install 0.3.2, and run `cstack skills install` again so that the skills match the `cstack`:

```sh
npm install -g https://github.com/gambitl/claude-code-stack/releases/download/v0.3.2/gambitl-cstack-0.3.2.tgz
cstack skills install
```
<!-- release notes v0.4.0: end -->

## After the merge: the commands for the maintainer

Run these steps in this order, once this pull request is merged. The run of this ticket pushed no tag and created no release, so each step below is still to do.

1. Check that no run of `resolve-issue` is in progress on this computer, in any repository. `cstack` 0.4.0 refuses the plan file of a run that 0.3.2 started. So every such run must reach its pull request first.

2. Tag the merge commit and push the tag. The push starts the release workflow. That workflow checks that the tag matches the version, runs the tests and packs `cstack`. Then it creates the release with GitHub's automatic notes.

   ```sh
   git switch main
   git pull --ff-only
   git log -1 --format='%h %s'
   git tag -l v0.4.0
   git tag -a v0.4.0 -m "cstack 0.4.0: cstack refocused on resolve-issue, with quality guards. Six commands left, because Orca and Claude Code do their work. The plan file moves to version 2 of its format, and new checks make each run prove its tests. Finish every run of 0.3.2 before you upgrade."
   git push origin v0.4.0
   ```

   The `git log` line must show the merge commit of this pull request. The `git tag -l` line must print nothing. Then follow the workflow until it ends:

   ```sh
   gh run list --workflow release.yml --limit 1
   gh run watch <run id> --exit-status
   ```

   If the workflow fails, for example on a slow test of the macOS runner, the tag stays but no release is created. Rerun the workflow with `gh run rerun <run id>`. Do not delete the tag.

3. Replace the automatic notes of the release with the notes of this pull request:

   ```sh
   gh release edit v0.4.0 --notes-file docs/releases/v0.4.0.md
   ```

4. Install the release as a user does:

   ```sh
   npm install -g https://github.com/gambitl/claude-code-stack/releases/download/v0.4.0/gambitl-cstack-0.4.0.tgz
   ```

5. Copy the skills of 0.4.0 into `~/.claude/skills`:

   ```sh
   cstack skills install
   ```

6. Check that `cstack doctor` exits with 0:

   ```sh
   cstack doctor; echo "exit code: $?"
   ```

7. Check that the command and the skills both have version 0.4.0. `cstack doctor` checks only Node, git, the forge client and Orca, so it does not prove that the skills are current. Both commands below must print `0.4.0`.

   ```sh
   cstack --version
   cat ~/.claude/skills/resolve-issue/.cstack-managed
   ```

8. Declare the per-case report in the settings of this repository, in a small pull request of its own. Without it, a ticket of this repository that has a negative criterion stops at `cstack unit break` with exit code 3. Do this step only when no computer that works on this repository still runs 0.3.2, because 0.3.2 refuses the key `report`. Do it before runs 5 and 6 start, and before the tickets #105, #140, #142 and #150 start. In `.cstack/settings.json`, replace the `file` line of `testCommands` with the first line below, and add the second line after it:

   ```json
   "file": "cd cstack && npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} ../{file}",
   "report": "junit"
   ```
````

## Documentation

- Comment on #104: posted on 2026-12-04 with `cstack tracker comment` (https://github.com/gambitl/claude-code-stack/issues/104).
- Comments on #105, #140, #142 and #150: not posted yet. The text of "Decisions" needs the link of the pull request, and the pull request does not exist before the publish phase. The main conversation posts them word for word after `cstack publish`.
- Files of the repository: `docs/releases/v0.4.0.md`, `README.md`, `docs/decisions/ADR-SIC-B-run-state.md` and `docs/projects/refocus-and-quality-guards.md`. No new decision record, because this ticket decides nothing new about the code.

## Executor notes

- Unit 1: the unit adds no refusal, so no rule was broken. The new test case failed first on its own assertion ("expected -1 to be >= 0") while the version was 0.3.2.
- Unit 2: no refusal, no rule broken. It is a No test unit.
- Unit 3: no refusal, no rule broken. It is a No test unit.
- Unit 4: no refusal, no rule broken. It is a No test unit.
- [skill] `cstack helper wait` for the unit 4 implementer exited with 1 ("finished without an accepted report"), yet commit 1971ecb exists and `cstack plan status` shows unit 4 done. I checked the diff of the commit myself and did not relaunch the unit.
- The prompt of this run left out my own helper id, and the first run ended without a `cstack helper done` report. The coordinator sent the id later, in a message.
- The reports of the independent reviewer did not reach me. The agent said it was waiting on its own background work, and I had to ask the coordinator for its report. [skill]
- The document phase asks for the comments on the dependent tickets, but the decision text needs the pull request link, which exists only after `cstack publish`. I posted only the comment on #104 and left the four others to the main conversation.

## Hand-off log

2026-12-04: The executor started the build phase. It moved #104 to "in progress" with `cstack tracker move` (exit 0). The branch `gambitl/release-0-4-0` was already checked out. It then ran the four units one after the other as sub-agents: units 1 to 4 are done, in commits 93240e2, 987f283, 24f9ee9 and 1971ecb. The run goes on to the next phase.

2026-12-04 (second run, after the coordinator's messages): the independent review changed nothing. The target branch had not moved, so the update phase needed no rebase. The run documented #104, wrote the briefing and the non-blocking questions, and drafted the pull request. It returned a done report.


## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan**

1. **Do the release notes also live in a file, `docs/releases/v0.4.0.md`?** With the file, the code reviews read the notes like the rest of the diff, and the private names check covers them too. After the merge, you run `gh release edit v0.4.0 --notes-file docs/releases/v0.4.0.md` and copy nothing by hand. I recommend the file, repeated word for word in the pull request description, and no change to the release workflow.

2. **The per-case report of this repository: a last step for you after the merge, or a new ticket?** After the upgrade to 0.4.0, every ticket here with a negative criterion stops at `cstack unit break`, because `.cstack/settings.json` declares no per-case report. That hits runs 5 and 6 directly. This branch cannot add it, because the installed 0.3.2 refuses the key. I recommend a last step for you in the pull request description, with the two exact lines. You make that change in a small pull request by hand, once every 0.3.2 run is over and before runs 5 and 6 start.

**I will do this unless you say no**

- I change the three version lines by hand, as the earlier releases did, without `npm version`. At the end I check that no local tag `v0.4.0` exists. Accepted by default (2026-12-04).
- I add a test that fails while the version is not higher than 0.3.2, the last version that reads plan format 1. Accepted by default (2026-12-04).
- I make the five README fixes, and the Status line of ADR-SIC-B points to ADR-RQG-B, as ADR-SIC-A does for its successor. Accepted by default (2026-12-04).
- The notes complete the way back. 0.3.2 refuses a plan that 0.4.0 wrote, and it refuses the key `testCommands.report`. So going back also means finishing the runs that 0.4.0 started and removing that key. Accepted by default (2026-12-04).
- Your commands after the merge start with a check that no run is in progress. They end with `cstack --version` and the `.cstack-managed` file of the installed skill, which must both say 0.4.0. `cstack doctor` only checks Node, git, the forge client and Orca, so it does not prove that the skills are current. Accepted by default (2026-12-04).

**I checked it myself**

- The vitest command with the JUnit report runs in this repository (94 cases in the file), and the settings reader of 0.4.0 accepts the two proposed lines.

**Good to know**

- If the release workflow fails after the tag push, for example on a slow test of the macOS runner, the tag stays without a release. Rerun the job with `gh run rerun`, and do not delete the tag.

#### Details

Where the release notes live. This is blocking, because it changes which files the ticket writes and how the maintainer runs `gh release edit`. No test can answer it, so the user decides. I keep the draft recommendation: write `docs/releases/v0.4.0.md` and repeat it word for word between two marker lines in the pull request description. The file puts the notes into `git log -p`, so the private names check of the publish step covers them, and the code reviews read them. I rejected changing `.github/workflows/release.yml` to pass `--notes-file docs/releases/$TAG.md` to `gh release create`. It would remove the manual edit, but the workflow only runs on a pushed tag, so a mistake there shows up only at release time, and the run's decisions forbid changing it without the user's agreement. If nobody decides, the notes live only in the pull request description, and the maintainer copies them into a file by hand.

The per-case report of this repository. This is blocking, because it changes the last steps of the pull request description, and it decides whether runs 5 and 6 can finish a ticket with a negative criterion. No test can answer it, so the user decides. I keep the draft recommendation and sharpen the timing. `.cstack/settings.json` holds only `all` and `file`. In 0.4.0, `cstack unit commit` refuses a negative criterion with no accepted break (#149), and `cstack unit break` exits with 3 without a report (`cstack/src/commands/unit-break.ts`, line 76). The installed 0.3.2 refuses the key `testCommands.report` as unknown, through `unknownKeys` in its `cstack/src/settings.ts`. That refusal stops every command that reads the settings. So the change can land on `main` only after every checkout that reads this file runs 0.4.0. It must also land before runs 5 and 6 start, and before the tickets that #104 feeds (#105, #140, #142, #150) start. The independent review stops for a decision when a branch changes `.cstack/settings.json` (`cstack/guides/resolve-issue/independent-review.md`, line 14), so a small pull request by hand is simpler than a ticket run. If nobody decides, the first ticket after the upgrade with a negative criterion stops at `cstack unit break`.

The version lines. This is non-blocking. The three lines are `cstack/package.json`, line 3, and `cstack/package-lock.json`, lines 3 and 9. Earlier releases changed them by hand in one commit. `npm version` can create a git commit and a tag when it finds a git repository, so I avoid it, and the negative criterion "pushes no tag" is checked with `git tag -l v0.4.0`, which must print nothing, in addition to the remote.

The version test. This is non-blocking. I keep the draft recommendation: a test case that fails while the version of `cstack/package.json` is not higher than `LAST_VERSION_1_READER` (`cstack/src/plan/read.ts`, line 4). It fails today with 0.3.2, so the version change has a test that fails first. The comparison is numeric on the three parts, with no new dependency.

The README and ADR-SIC-B. Both are non-blocking. I keep the five README fixes of the draft and the Status line change of ADR-SIC-B, modelled on `docs/decisions/ADR-SIC-A-helpers.md`, line 3.

The way back. This is non-blocking, but the upstream decision of 2026-11-24 on #104 describes only half of it. The 0.3.2 code (`stopOnFormat` in `cstack/src/plan/read.ts` at the tag `v0.3.2`) refuses any format other than `cstack-plan/1` and names the writer, so it refuses a format 2 plan with "cstack 0.4.0 can read it." It also refuses the settings key `testCommands.report`. So the notes, and README line 31, say that going back also means finishing every run that 0.4.0 started and removing `testCommands.report` from the settings. The run state format is still `cstack-run/1` in both versions, so it needs no line. This adds to the locked decision and does not reopen it.

The maintainer's checks after the install. This is non-blocking. `cstack/src/commands/doctor.ts` loops over `cstack/src/doctor/requirements.ts`, which checks only Node, git, the forge client and Orca. So `cstack doctor` exits with 0 even when the skills are still those of 0.3.2. `cstack skills install` writes the version into the `.cstack-managed` file of each skill folder (`cstack/src/commands/skills.ts`, lines 26 and 200), so the maintainer's commands read that file of the installed `resolve-issue` skill, and run `cstack --version`. The commands start with the check that no run of `resolve-issue` is in progress, as the draft recommends, because the upgrade is machine-wide and a running 0.3.2 session would call the new binary.

What I checked. On 2026-12-04, from `cstack/`, `npx vitest run --reporter=default --reporter=junit --outputFile.junit=<temporary file> ../cstack/test/plan/read.test.ts` passed and wrote a JUnit file with 94 `<testcase>` entries, which confirms the draft's evidence. I then compiled `cstack/src/` into a temporary folder outside the repository and called `readSettings` on a temporary repository whose settings hold `"file": "cd cstack && npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} ../{file}"` and `"report": "junit"`. It accepted them.

The release workflow. This is good to know. `.github/workflows/release.yml` runs `npm test` on a macOS runner after the tag is pushed. If a test times out there, no release is created, but the tag stays. Rerunning the job with `gh run rerun <run id>` builds the same commit, so the tag does not need to be deleted. The workflow's `node-version: lts/*` resolves to Node 26 at this date, which matches `engines.node`.

Locked decisions I did not reopen: the version 0.4.0 and its three lines, the notes in the pull request description, no tag and no `gh release` command in this run, no change to `.github/workflows/release.yml` without the user's agreement, and no change to `.cstack/settings.json` in this branch.

I checked security and authorization, data model lock-in, scale and performance, and UX edge cases, and found nothing that this ticket touches beyond the points above.

### Open questions and answers

1. Blocking question 1, where the release notes live. Recommended answer: yes, add the file `docs/releases/v0.4.0.md`, and repeat it word for word in the pull request description between two marker lines. Keep `.github/workflows/release.yml` as it is. Answer: yes, from the user, 2026-12-04.
2. Blocking question 2, the per-case report of this repository. Recommended answer: list it as the last step of the maintainer, as a small pull request of its own once every run of 0.3.2 on this machine is over. I checked that the command works with this repository's vitest. From `cstack/`, `npx vitest run --reporter=default --reporter=junit --outputFile.junit=<temporary file> ../cstack/test/plan/read.test.ts` passed and wrote a JUnit file with 94 `<testcase>` entries on 2026-12-04. So the lines are `"file": "cd cstack && npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} ../{file}"` and `"report": "junit"`. Answer: yes, from the user, 2026-12-04.
3. Non-blocking: which README fixes this ticket makes. Recommended answer: five fixes, because scope step 4 asks that the README match this version. The install section gets a paragraph that says to finish every run in progress before an update, because 0.4.0 refuses a plan of format 1. Line 77 adds `--epic <key>` to `cstack tracker list`. Line 66 says that only a run of an older version calls `cstack helper start executor`. Line 124 says that only older versions wrote a `- Worktree:` line. Line 114 names 0.4.0 as the first release with the per-case report. The flags that were already missing in 0.3.2 stay out. Answer: accepted by default, 2026-12-04.
4. Non-blocking: a test for the version. Recommended answer: add a test case that fails while the version of `cstack/package.json` is not higher than `LAST_VERSION_1_READER` of `cstack/src/plan/read.ts`. It fails today with 0.3.2, so the version change has a test that fails first. It also keeps the refusal of a version 1 plan honest in later releases. Answer: accepted by default, 2026-12-04.
5. Non-blocking: how ADR-SIC-B points to ADR-RQG-B. Recommended answer: change its Status line, as `docs/decisions/ADR-SIC-A-helpers.md`, line 3, does for the ADR that replaced it. The line reads that ADR-RQG-B changed it in part on 2026-11-24, with a link. Answer: accepted by default, 2026-12-04.
6. Non-blocking: the first step of the maintainer. Recommended answer: the commands after the merge start with a check that no run of `resolve-issue` is in progress on this machine, because 0.4.0 refuses their plans. Answer: accepted by default, 2026-12-04.

### Architecture options

No real choice remained after the question round, so no code architect ran.
