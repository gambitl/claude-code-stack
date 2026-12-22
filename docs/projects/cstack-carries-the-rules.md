# cstack carries the rules

Epic: https://github.com/gambitl/claude-code-stack/issues/294

## 1. Context and problem

A run of the `resolve-issue` skill takes one ticket all the way to a pull request. A run has four phases: understand, check, build and deliver. `cstack` is the command-line tool that does the mechanical steps of a run and checks them. It keeps the run state, the file that records the phases, the verdicts, the stops and the answers of a run. A stop is a moment when the run waits for the answer of the maintainer. During a run, a hook of Claude Code calls `cstack hook pre-tool-use` before each tool call. This hook can refuse a call, for example a write into the run folder. A refusal is the moment when a `cstack` command or the hook stops an action. It exits with a code other than 0 and prints a message.

The agents of a run read about 14,000 words of prose. This prose sits in `SKILL.md`, `writing.md`, the three agent prompts, the two templates and the five guides. The file `settled-decisions.md` is not counted, because nothing reads it during a run.

This project starts from one principle that the maintainer stated on 2026-12-17. An agent can ignore a rule that is written in prose. It cannot get past a refusal of `cstack` or of the hook. So a rule that `cstack` already enforces does not need its prose. And what to do after a refusal belongs in the message of the refusal, which the agent reads at the very moment it needs it.

An inventory of the prose on 2026-12-17 found four kinds of passages that touch `cstack` or the hook:

- About 1,060 words explain what to do after a refusal. Two thirds of them sit in `deliver.md`, the guide of the deliver phase, and almost all of those are about `cstack publish`. That guide has one part for each exit code of `cstack publish`.
- About 980 words state a rule that `cstack` or the hook already enforces. An example is "Never write a file of the run folder. The hook refuses it."
- About 170 words repeat a rule that another prose file already states.
- About 1,290 words state a hard rule that nothing enforces. An example is "A helper is always a sub-agent of the harness, and never an Orca worker."

This prose has three costs. The first is maintenance. In December 2026, nine commits had to add or change a paragraph of the publish guide, each time `cstack publish` gained a reason to refuse. The second is drift. The message and the guide disagree in two places today. The message about a missing label tells the agent to create it, while the guides say "You never create a label". The message about test files that are not back says to run `cstack marker fix`, while the guide says to tell the user. The third cost is tokens, but it is small. The prose that this project removes is less than 1% of the tokens of a run, while runs 9 and 10 already differ from each other by about 17%.

The messages are also too thin today to replace the guide. The forge is the service that hosts the repository and its pull requests, such as GitHub. For exit codes 6, 7 and 8, `cstack publish` prints the facts but no action. Code 6 means that a check of the forge failed. Code 7 means that the checks still ran at the timeout. Code 8 means that the update onto the target branch conflicts. Several reasons of exit code 1 name no fix either.

This project is step 5 of the roadmap in the private GitHub project "cstack roadmap". It makes each refusal message say what to do next. It turns three hard rules that the maintainer chose into checks of the hook. It adds one refusal that the follow-ups of step 3 asked for: `cstack publish` refuses to run while the build phase is still open. Then it removes from the guides and prompts all the prose that `cstack` now carries. It comes before step 6, which rewrites the code of the checks at the push, so that step 6 writes its new messages under the new rule. It ends with two comparison runs, runs 11 and 12. Every run of the comparison uses the comparison ticket, which is a private copy of a real work ticket. The sandbox is the private place that holds this ticket, its repository, the run folders and the measures.

## 2. Success measures

1. No guide and no agent prompt explains a refusal of `cstack` or of the hook. The one exception is a single line of prevention for each late refusal, as section 11 defines it. The prose that the agents read shrinks from about 14,000 words by roughly 1,500 to 2,000 words. ADR-CCR-C gives the count before and after.
2. Each refusal that a guide described on 2026-12-17 has a message that names the next action. A test checks each of these messages.
3. The three new rules of the hook and the new refusal of `cstack publish` refuse in their tests. The eval case `hook-in-trial` still passes.
4. Runs 11 and 12 pass the decision rule that US-7 writes before the runs.
5. After the release, a ticket that adds or changes a refusal of `cstack` changes no guide. The tickets of step 6 will show it. This measure is observed later, and it does not gate the decision of US-7.

Only the token and time results are published as figures, because this repository is public. Every other measure is published in words.

## 3. Personas

**The maintainer.** The maintainer builds `cstack` and its skills. They lead the agents like a CTO, without micromanaging them. They want the rules that matter to be enforced, not only written. They also want a change of `cstack` to stop requiring a change of prose.

**The lead.** The lead is the main session of a run. It reads the guide of each phase, launches the builder and the reviewers, and runs `cstack publish`. It is the agent that meets most refusals of `cstack publish`.

**The builder.** The builder is the agent that builds the whole ticket. It may launch helpers. After this project, the hook stops it from starting an Orca worker, from running an install command and from launching the independent review.

**The reviewers.** These are the CTO advisor and the independent reviewer. The CTO advisor reads the approach before the code and the result after the build. The independent reviewer reads the finished branch. Their prompts lose the rules that the hook already enforces.

**The coordinator.** The coordinator is the maintainer's own Claude Code session in the main checkout. It holds the private material, so it runs the comparison runs, the measure and the decision of this project.

## 4. User stories

### Rules for every story

- A refusal message says what happened and what to do next, in full sentences. It names the command to run when there is one.
- A message of a command that needs `--run` may name steps of `resolve-issue`, such as "add an item to the retrospective". Only this skill runs these commands. A message of a `cstack tracker` command names only generic actions, because another skill could call it.
- A ticket removes a passage of prose only when a message or a check of `cstack` carries what the passage said. No rule disappears in the move.
- A ticket that removes or rewrites a sentence also changes or removes each test that locks the words of that sentence.
- The comparison material stays private. No public text names an employer, a client or a work ticket. No public text gives a figure from work other than the token and time results.

### Milestone C1: The messages and the new checks

#### US-1: Each refusal message says what to do

As the lead of a run, I want each refusal of `cstack` to say what to do next, so that I can act on the message alone, without a guide.

- AC1: When a check of the forge fails, exit code 6, the message lists the failed checks as today. It then says what to do. Fix the cause test-first, in a new commit. Add one item to the "Improve" heading of the retrospective in the same commit. Document a false positive in the body of the pull request. Run `cstack publish` again. When you cannot make a check green, tell the user which check fails and why.
- AC2: When the checks still run at the timeout, exit code 7, the message says to tell the user that they still run. It keeps the line that names the comments that still wait.
- AC3: When the update onto the target branch conflicts, exit code 8, the message names the files and says what to do. Resolve each file by keeping the intent of the branch on top of the target. Continue the update and commit. Run the test commands of the settings again, except the end-to-end ones. Run `cstack publish` again. When both sides changed the same logic in ways that cannot both hold, open a stop with the topic `blocked` and ask the user.
- AC4: Each reason of exit code 1 names its fix. This covers the reasons that name none today. A stop that still waits says to ask the user before recording the answer. Commit subjects that do not match the pattern say to stop and ask the user, because only the user may rewrite them.
- AC5: Each message of exit codes 4 and 5 says what to do. A missing forge client says to tell the user what to install. A tool that failed says to run the command once more, then to tell the user. A git command that ran out of time says the same, and names the command. The message about test files that are not back keeps `cstack marker fix` as its action.
- AC6: The message about a missing label no longer tells the agent to create it. It says that the agent never creates a label, and it gives the command that the user can run.
- AC7: The message of `cstack publish` that today tells the agent to edit `.cstack/settings.json` says to ask the user instead. A branch that edits this file needs a stop about security, as `build.md` says.
- AC8: The message of exit code 4 of `cstack tracker read` holds everything that `understand.md` says about it today.
- AC9: A test checks the action sentence of each message that this story rewrites.
- AC10: The first ticket of this story writes ADR-CCR-A.
- AC (negative): No message of `cstack` tells an agent to create a label or to edit `.cstack/settings.json`. A test checks both.

#### US-2: `cstack publish` waits for the end of the build phase

As the maintainer, I want `cstack publish` to refuse to run while the build phase is open, so that no branch is pushed before the CTO advisor has read the build, and so that the measured minutes of a run stay right.

- AC1: `cstack publish` refuses while the build phase of the run is open, with and without `--checks-only`. The message names `cstack next --done build --run <run name>`, which closes the phase.
- AC2: With `--checks-only`, `cstack publish` writes the end of the deliver phase only when the repository has no forge. With a forge, a trial of the checks leaves the deliver phase open, so a later push still ends it.
- AC3: The tests of `cstack publish` start from a run state whose build phase is closed. The shared test helper writes no phase at all today.
- AC (negative): No path of `cstack publish` pushes or opens a pull request while the build phase is open. A test checks that the remote received no branch.

#### US-3: The hook refuses install commands during a run

As the maintainer, I want the hook to refuse an install command that can change the lock file during a run, so that no dependency arrives without my approval. The lock file is the file that pins the exact version of each dependency, such as `package-lock.json`.

- AC1: During a run, the hook refuses, for every role, a shell command that adds, removes or updates a dependency. It also refuses an install that may rewrite the lock file. The list of commands is short and explicit. It covers at least npm, yarn, pnpm, pip, uv, poetry, cargo and go. ADR-CCR-B records it.
- AC2: A command that installs from the lock file without changing it stays allowed, such as `npm ci`.
- AC3: The message says that a new dependency is a stop for the user. After the user approves it, the user runs the install themselves, for example with `! npm install <name>` in Claude Code. The run state gets no new field for this.
- AC4: Outside a run, this rule refuses nothing.
- AC (negative): No role of a run can install a dependency with a refused command, also inside a compound command, after a `cd`, or behind an environment variable.

#### US-4: The hook refuses Orca workers during a run

As the maintainer, I want the hook to refuse the start of an Orca worker during a run, so that the helpers of a ticket stay sub-agents of the harness, as I decided on 2026-12-03.

- AC1: During a run, the hook refuses each `orca` command that starts a worker or an agent terminal.
- AC2: One exception exists today and stays. The main session may start the independent reviewer as an Orca worker when the `review` setting names an agent other than `claude`.
- AC3: When the run itself is an Orca worker, its questions to the coordinator and its end report still pass.
- AC4: The message says that a helper is always a sub-agent of the harness.
- AC (negative): A sub-agent can never start an Orca worker during a run, even when the settings name another reviewer.

#### US-5: The hook protects the independent review

As the maintainer, I want the hook to refuse that the builder launches the independent review, and that a helper saves the page, so that the builder never reviews its own work.

- AC1: Only the main session may launch `resolve-issue:pr-reviewer`. The hook refuses this launch from any other role.
- AC2: Only the main session and the builder may run `cstack page save`. The hook refuses it from any other role, the CTO advisor included.
- AC3: Each message says who launches the review and who saves the page.
- AC4: The builder may still launch a review of its own, with another agent type, as `builder.md` allows.
- AC (negative): A sub-agent cannot launch `resolve-issue:pr-reviewer` in any form. A test checks the builder and a helper of the builder.

### Milestone C2: The prose leaves the guides and prompts

#### US-6: Guides and prompts keep only what no message can say

As an agent of a run, I want guides and prompts that hold only what no message can say, so that I read less and learn each refusal at the moment it happens.

- AC1: Each passage that explains what to do after a refusal leaves, once its message names the action. `deliver.md` keeps no part per exit code of `cstack publish`. It says to run `cstack publish` and to do what its message says. It keeps the steps after a successful push, which are not refusals.
- AC2: Each passage that states a rule enforced by an immediate refusal leaves. Each passage about a late refusal keeps one line of prevention, without explaining the refusal. The late refusals of the inventory are these: commit subjects that must match the pattern, reports that stay out of the worktree, stray files left in the worktree, the time limit of the reviewer's test run, and the answer of a stop that must be recorded.
- AC3: The prose of the rules that US-3, US-4 and US-5 now enforce leaves the prompts.
- AC4: Each rule that two prose files state keeps one place.
- AC5: The paragraph about exit codes in `SKILL.md` becomes one rule: when `cstack` or the hook refuses, do what the message says, and never work around a refusal. The line about a missing `cstack` stays, because `cstack` cannot print anything then.
- AC6: Each test that locks a removed sentence changes in the same ticket. Section 7 lists them.
- AC7: The conventions file `CLAUDE.md` gets one rule. The message of a `cstack` refusal says what to do, and a guide never describes a refusal.
- AC8: `skill-size.test.ts`, the wording checks of `cstack/scripts/check-wording.ts` and the eval case `hook-in-trial` pass.
- AC (negative): No guide or prompt loses a rule that neither a message nor a check carries. The reviewer of each ticket checks every removed passage against the inventory.

### Milestone C3: Release, run and decide

#### US-7: Release 0.9.0, run it twice and decide by a rule written before

As the maintainer, I want version 0.9.0 released and run twice on the comparison ticket, so that I know that nothing broke.

- AC1: Version 0.9.0 is released. The release notes say what changed: the messages, the three rules of the hook, the new refusal of `cstack publish` and the prose that left. They say that `cstack skills install` must run after the upgrade, because the new skill relies on the new messages.
- AC2: Runs 11 and 12 use the comparison ticket in the sandbox, with the protocol of runs 9 and 10. They end with `cstack publish --checks-only`, because the sandbox has no forge. The coordinator reuses section 6 of the answer sheet. That section lists the decisions of the comparison ticket that touch the four topics of a stop. These topics are an architecture decision, a shared structure, the algorithmic complexity and a strong security decision.
- AC3: The measure gives the four kinds of tokens and the time of each run. It also gives the number of stops and the number of missed stops, counted with the rule of ADR-ART-E.
- AC4: The runs watch entry 6 of the answer sheet, the filter that keeps the data of one client away from another. If run 11 or run 12 misses it, a ticket follows on the check of the CTO advisor after the build. This watch replaces the follow-up ticket that ADR-ART-E promised.
- AC5: The decision follows this rule, written before the runs. The maintainer keeps 0.9.0, unless one of three things happens. A run does not reach the checks at the push. Runs 11 and 12 together have more missed stops than runs 9 and 10 together, which had one. Or a run uses more than 20% more tokens than the average of runs 9 and 10. That average is about 18.3 million tokens, all four kinds together, so the limit is about 22.0 million.
- AC6: No blind review ranks the branches in this step. ADR-CCR-C says why.
- AC7: ADR-CCR-C records the results, the word count of the prose before and after, and the decision.
- AC (negative): The ADR, the ticket comments and every file of this repository give no figure from work other than the token and time results. They name no employer, no client and no work ticket.

## 5. Scope

**In scope:**

1. Every refusal message that a guide or prompt described on 2026-12-17 names the next action. This covers `cstack publish`, the `cstack tracker` commands, `cstack next`, `cstack page save` and `cstack report submit` (US-1).
2. The two contradictions between messages and guides, about labels and about `cstack marker fix` (US-1).
3. The refusal of `cstack publish` while the build phase is open, and the end of the deliver phase with `--checks-only` (US-2).
4. Three new rules of the hook: install commands, Orca workers, and the roles that launch the review and save the page (US-3, US-4 and US-5).
5. The removal of the prose that `cstack` carries, the single place for each duplicated rule, and the rule in the conventions file (US-6).
6. A release, runs 11 and 12, and ADR-CCR-C (US-7).
7. The copy of the page of the run: `cstack publish` commits it as an HTML file in `docs/plans/` and says its path, so that the page does not disappear when the run ends (ticket #318). Before it writes the copy, `cstack publish` refuses a page that holds the home folder of the current user. The setting `strictHomePaths` makes it refuse every other home folder too, except the sample names, and this repository asks for it once 0.9.0 is installed.

**Out of scope:**

1. Five hard rules that the maintainer did not choose as checks. A branch that edits `.cstack/settings.json` needs a stop about security. The agent never runs the name of a configured agent as a command. A private question never goes into the pull request. The agent never creates a label. The title and the closing reference of the pull request follow the conventions. These rules stay written.
2. The rules that are only desired, or that no machine can check. Examples are "never read a guide ahead", "never answer a question of a stop yourself" and "do not guess an ambiguous conflict". They stay written.
3. A test that keeps exit codes out of the guides. The maintainer chose a rule in the conventions file instead.
4. A blind review of the branches.
5. `settled-decisions.md`, which no run reads.
6. Helper and fixture files that get their own test run at the push, and loop titles listed as new cases. Both are known problems of step 6.
7. A change to the check of the CTO advisor after the build. Runs 11 and 12 watch it instead.
8. The other skills, such as `design-project`, `create-tickets` and `digest-retros`.
9. The page, the run state and the four phases, which stay as version 0.8.0 set them.

## 6. Milestones and sequencing

**C1, the messages and the new checks.** It carries US-1 to US-5, and it is the foundation. A guide may lose a passage only once a message or a check carries it, so C1 blocks C2. Inside C1, US-1 and US-2 both change `cstack/src/commands/publish.ts`, so their tickets touch the same file. US-3, US-4 and US-5 each add a rule to the hook, and they share the registry of rules. The first ticket of US-1 writes ADR-CCR-A, and the first ticket of the hook writes ADR-CCR-B.

**C2, the prose leaves the guides and prompts.** It carries US-6. It starts when C1 has merged. Its tickets split by prose file, because each file has its own tests that lock its words. The rule in `CLAUDE.md` lands with the first ticket of C2.

**C3, release, run and decide.** It carries US-7. It starts when C2 has merged. The release ticket can run as a normal `resolve-issue` run. The runs, the measure and ADR-CCR-C touch the private material, so the coordinator of the maintainer does them itself.

## 7. Where things are today and technical context

The line numbers below come from commit `ced72f7d` of 2026-12-17.

**The prose.** The guides live in `cstack/guides/resolve-issue/`. The skill and its prompts live in `cstack/skills/resolve-issue/`. On 2026-12-17 the prose held 14,001 words. `deliver.md` held 2,069 of them, `builder.md` 2,527, `cto-review.md` 1,799, `pr-reviewer.md` 1,526, `build.md` 1,134, `writing.md` 1,120, `coordinator-questions.md` 913, `check.md` 856, `understand.md` 768, `SKILL.md` 669, `templates/page.md` 472 and `templates/retro.md` 148.

**`cstack publish`.** The command is `cstack/src/commands/publish.ts`.

- `describeOutcome()`, lines 176 to 208, writes the messages of exit codes 6 and 7.
- `brokenRules()`, lines 89 to 170, lists the reasons of exit code 1 before any push. It never reads the build phase. The reasons at lines 146, 154 and 159 name no fix.
- `recordDelivered()`, lines 73 to 76, writes the end of the deliver phase. With `--checks-only`, it runs at line 352 whatever the forge.
- The conflict of exit code 8 comes from `cstack/src/publish/branch.ts`, lines 112 to 119.
- The message about test files that are not back is in `cstack/src/publish/new-tests.ts`, lines 140 to 143, and in `cstack/src/publish/old-tests.ts`, line 121.
- The message that tells the agent to edit `.cstack/settings.json` is in `cstack/src/publish/new-tests.ts`, line 188.
- The refusal of commit subjects is in `cstack/src/publish/commit-subjects.ts`, lines 36 to 38. The missing forge client is in `cstack/src/publish/forge.ts`, lines 139 and 140.

**The tracker commands.** The missing label is in `cstack/src/tracker/github-gh.ts`, lines 23 to 26, and in `cstack/src/tracker/gitlab-glab.ts`, lines 143 to 146. Exit code 4 is in `cstack/src/tracker/errors.ts`, lines 30 to 35, and in `cstack/src/tracker/open.ts`, lines 102 to 117.

**The phases.** `cstack/src/phases.ts` holds `PHASES`, `isDone()` and the checks that close each phase.

**The hook.** The entry is `cstack/src/commands/hook-pre-tool-use.ts`. The rules live in `cstack/src/hook/`: `git-rules.ts`, `run-records.ts` and `report-roles.ts`. `cstack/src/hook/input.ts` reads the role of the caller from the `agent_type` field of the hook input, so the hook can tell the main session from a sub-agent and from the builder. ADR-PVL-D records the shape of a rule of the hook.

**The tests that lock the words of the prose.** These tests assert exact sentences that US-6 removes or rewrites:

- `cstack/test/guides/publish-guards.test.ts`, which asserts the parts of `deliver.md` per exit code;
- `cstack/test/guides/tracker-writes.test.ts`, which asserts the steps after exit code 0 and the sentences about exit code 4 and labels;
- `cstack/test/guides/build-start.test.ts`, lines 13 to 15, and `cstack/test/guides/ticket-read.test.ts`, lines 13 to 15, on `understand.md`;
- `cstack/test/prompts.test.ts`, lines 10, 125, 168, 169, 186 to 190 and 284;
- `cstack/test/guides/check-guide.test.ts`, line 30;
- `cstack/test/guides/independent-review-entry.test.ts`, lines 20 to 22 and 44 to 46;
- `cstack/test/guides/understand-guide.test.ts`, line 41;
- `cstack/test/guides/settings-applied.test.ts`, lines 53 to 55;
- `cstack/test/e2e/no-orca.test.ts`, lines 31 to 38, through `cstack/test/e2e/chain.ts`, lines 131 to 133.

`cstack/test/prompts.test.ts`, lines 15 to 26, also forbids naming the refused git commands in the prompts. That rule stays.

**Upstream.** Versions 0.7.0 and 0.8.0 are released. No other project is open.

## 8. Design briefs

No design surface: command-line tool and prose only.

## 9. Open questions and ADR candidates

1. **A dependency that the maintainer approved.** After US-3, the hook refuses the install even after the maintainer agrees to a new dependency. The maintainer decided on 2026-12-17 that they run the install themselves. So the run state gets no new field, and the hook stays strict. ADR-CCR-B records it.
2. **Coupling between the messages and the skill.** The messages of the commands that need `--run` will name steps of `resolve-issue`. The recommendation is to accept it, because only this skill runs these commands. The `cstack tracker` commands stay generic. ADR-CCR-A records it.
3. **Another repository, at step 8.** The list of refused install commands must cover several languages without blocking an install that sets up the project. The recommendation is a short, explicit list, with a message that names the safe command, such as `npm ci`.
4. **What starts an Orca worker.** The run itself can be an Orca worker, which asks the coordinator questions and reports its end. The recommendation is to refuse only the commands that create a worker or an agent terminal, and to let the others pass.
5. **Versions out of step.** The new skill relies on the new messages. `cstack skills install` installs the skill of the same version as `cstack`, so the release notes ask the user to run it. A run started with 0.8.0 can finish with 0.9.0, because the new refusal of US-2 reads a date that 0.8.0 already writes.

The other lenses have nothing to report. The format of the run state does not change. The new rules of the hook add a few string checks to each tool call, which costs no noticeable time.

**ADR candidates.**

- **ADR-CCR-A, "Where the action after a refusal lives"**, was created in C1 by #296. The record is in [`docs/decisions/ADR-CCR-A-where-the-action-after-a-refusal-lives.md`](../decisions/ADR-CCR-A-where-the-action-after-a-refusal-lives.md). It records that the message carries the action and the guide never does. It records the line of prevention for a late refusal, and the limit for the `cstack tracker` commands.
- **ADR-CCR-B, "What the hook refuses during a run"**, was created in C1 by #300. The record is in [`docs/decisions/ADR-CCR-B-what-the-hook-refuses-during-a-run.md`](../decisions/ADR-CCR-B-what-the-hook-refuses-during-a-run.md). It records the list of install commands, the exception for the independent reviewer started as an Orca worker, the roles that may launch the review and save the page, and why the maintainer runs an approved install. It amends ADR-PVL-D if the shape of a rule changes.
- **ADR-CCR-C, "Results of step 5"**, was created in C3 by #311. The record is in [`docs/decisions/ADR-CCR-C-results-of-step-5.md`](../decisions/ADR-CCR-C-results-of-step-5.md). Like ADR-ART-E, it records the results of runs 11 and 12 and the decision of the maintainer.

## 10. Challenged choices

**The goal of the step.** The agent recommended selling this step as maintenance only, because a token gain below 1% cannot show in two runs. The maintainer chose a mix on 2026-12-17. Agents can break a rule that is written, while they cannot get past a refusal. So the prose that belongs to the CLI goes, which saves tokens and eases maintenance at the same time.

**The commands in scope.** The agent recommended rewriting only the messages that a guide described. The maintainer chose to inventory every command of `cstack`. The inventory then showed that the other commands had almost no prose to remove.

**The check of the settings file.** The agent recommended that `cstack` refuse to close the build when the branch edits `.cstack/settings.json` without an answered stop about security. Without it, a branch can choose its own reviewer or its own test commands. The maintainer kept it as a written rule and gave no reason during the design. The agent also recommended a check against running the name of a configured agent as a command, and the maintainer did not keep it.

**The guard against prose coming back.** The agent recommended extending the existing scan of the guides, so that a test fails when a guide describes an exit code other than 0. The maintainer chose a rule in the conventions file only. So nothing stops a ticket from adding such prose again, except its review.

**The blind review.** Steps 2 and 3 ended with a blind review of all the branches. The agent recommended dropping it here, because this step does not change how the builder writes code, and the order of runs 1 to 8 changed at each review. The maintainer agreed.

**A decision rule written before.** In steps 1 to 3, the maintainer decided after the results with no rule written before, against the agent's objection. This time runs 11 and 12 can only show that nothing broke, so the maintainer accepted the rule of US-7.

**Dropped stories.** A dedicated eval case that provokes a refusal of `cstack publish` was dropped. The tickets of this repository meet such refusals often, so the tickets of step 6 test the new messages for real. Three more checks were dropped with the rules of section 5: a private question copied into the pull request, the creation of a label, and the form of the pull request.

## 11. Glossary

- **A refusal** is the moment when a `cstack` command or the hook stops an action. It exits with a code other than 0 and prints a message.
- **The hook** is the check that Claude Code runs before each tool call during a run. It calls `cstack hook pre-tool-use`, which can refuse the call.
- **An immediate refusal** fires on the very call that breaks the rule. The agent learns the rule at once and tries again.
- **A late refusal** fires long after the action that broke the rule. For example, `cstack publish` refuses at the end a commit subject that the builder wrote at the start. Repairing it costs a lot of work, or needs the user.
- **A line of prevention** is the single sentence that a guide or a prompt keeps about a late refusal. It says what to do, without explaining the refusal.
- **The run state** is the file that only `cstack` writes. It records the phases, the verdicts, the stops and the answers of a run.
- **A stop** is a moment when the run waits for the answer of the maintainer.
- **A missed stop** is a decision of the answer sheet that the agents took alone, with a choice contrary to the answer of the sheet. ADR-ART-E set this rule.
- **The lead** is the main session of a run.
- **An Orca worker** is an agent that Orca starts in its own terminal, outside the session that asked for it.
- **The lock file** pins the exact version of each dependency, such as `package-lock.json`.
- **The inventory** is the list of the passages of prose that touch `cstack` or the hook, made on 2026-12-17. Section 1 gives its totals.
- **The coordinator** is the maintainer's own Claude Code session that runs the comparison runs.
