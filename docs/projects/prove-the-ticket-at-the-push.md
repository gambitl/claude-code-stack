# Prove the ticket at the push

Epic: https://github.com/gambitl/claude-code-stack/issues/221

## 1. Context and problem

A run of the `resolve-issue` skill takes one ticket all the way to a pull request. `cstack` is the command-line tool that checks each step of a run. The plan of a run splits the work into units. A unit is the part of the plan that one implementer builds. The implementer is a helper agent that starts with an empty context and writes the code of one unit.

Today, `cstack` checks the tests unit by unit. The plan declares the files of each unit, its test cases, and each existing test that it changes on purpose. It also declares its negative criteria. A negative criterion is a rule that forbids something, such as "a user without rights gets a 403 error". Then `cstack unit red`, `unit green`, `unit break` and `unit commit` check each unit in a fixed order. At the approval gate, each existing test that a unit changes becomes a question for the maintainer.

These checks cost more than they bring. The maintainer does not read the questions about changed tests, so these questions protect nothing. The unit commands hold about 1,700 lines of source and 3,100 lines of tests. They also fill about half of the implementer prompt. An architecture decision record (ADR) explains one choice and its reasons, and ADRs live in `docs/decisions/`. Run 6 of the baseline, which ADR-MFR-A records, paid for an incident on top of that. Three units went to the escalation implementer, which takes over a unit when the first implementer reports that it is stuck. In each of them, the implementer wrote a test with a wrong expected value. Its failing run failed earlier, because the code under test did not exist yet. Once the code existed, the implementer could not fix its own test. `cstack unit green` refused the change once, and the auto mode check of Claude Code refused the edit twice. These rescues wrote 47,800 output tokens, which is about 6 minutes of model time.

This project is step 2 of the roadmap in the private GitHub project "cstack roadmap". It moves the proof of a ticket to the push. The agent writes the code and the tests it wants, in the order it wants. The plan keeps its units only to split the work between implementers. Two checks run when `cstack publish` pushes the branch, and neither of them asks the maintainer anything. The project also adds three sentences that ask some agents to read files in batches, as the conclusion of #210 proposed. It ends with two comparison runs, runs 7 and 8, which are compared with the baseline of runs 5 and 6. Every run of the comparison uses the comparison ticket, which is a private copy of a real work ticket. The sandbox is the private place that holds this ticket, its repository, the run folders and the measures.

## 2. Success measures

1. In runs 7 and 8, the maintainer gets no question about tests, at the approval gate or during the build.
2. In runs 7 and 8, no unit goes to the escalation implementer because an implementer could not fix its own test.
3. The four kinds of tokens and the time of runs 7 and 8 are published next to runs 1 to 6. The four kinds of tokens are input, cache creation, cache read and output.
4. A fresh reviewer ranks the branches of runs 1 to 8 blind, and the result is published in words.
5. ADR-PTP-C records the results and the decision of the maintainer. The maintainer decides after reading the results, with no rule written before. Section 10 records why.

Only the token and time results are published as figures, because this repository is public. Every other measure is published in words.

## 3. Personas

**The maintainer.** The maintainer builds `cstack` and its skills. They approve the plan of each run and read its pull request. They do not read the plan file, and they do not read the questions about changed tests. They want fewer questions and a proof that sits closer to the product.

**The implementer.** The implementer builds one unit from an empty context. Today it must follow the red, green, break and commit steps in a fixed order. After this project, it writes its code and its tests in the order it wants, and it commits its own work.

**The reviewers.** These are the four code reviewers and the independent reviewer of a run. After this project, they are the only safety net for the negative criteria of a ticket.

**The coordinator.** The coordinator is the maintainer's own Claude Code session in the main checkout. It holds the private material, so it runs the measure of this project. It follows the protocol that #210 wrote in the sandbox.

## 4. User stories

### Rules for every story

- A ticket that moves a check deletes the old check. No check of a unit stays beside the checks at the push.
- The comparison material stays private. No public text names an employer, a client or a work ticket. No public text gives a figure from work other than the token and time results.

### Milestone P1: Checks at the push

#### US-1: Prove the ticket with two checks at the push

As the maintainer, I want `cstack publish` to prove the tests of the branch when it pushes, so that a ticket proves its new behaviour without any check per unit and without any question.

- AC1: `cstack publish` runs the new and changed test files of the branch on the old code. The merge base is the last commit that the branch and its target branch share. The old code is the code of that commit. When no case of these files fails, `cstack publish` refuses the push.
- AC2: A case that fails because the code it needs does not exist yet counts as a failure. The summary and the pull request list these cases apart from the cases that fail on an assertion.
- AC3: The summary and the pull request list the new and changed cases that pass on the old code. These cases never block the push on their own.
- AC4: The old version of each test file that the branch changed or deleted runs on the new code, as it does today. Each of its cases that fails becomes an information line in the summary and in the pull request. Such a case never blocks the push, and nobody approves it beforehand.
- AC5: The plan can say once, for the whole ticket, that the ticket adds no new behaviour, with a reason. A refactoring or a change of documentation is an example. Then the check of AC1 does not run, and the summary and the pull request give the reason.
- AC6: Both checks run at every push, not only at the first one. The section of the pull request is updated at every push.
- AC7: Both checks reuse the temporary patches and the marker of the old-test check of today. A marker is a file that says that a check is in progress. So when `cstack` stops in the middle of a check, it can repair the working copy.
- AC8: `cstack publish` has an option that runs the checks at the push and then stops. The forge is the service that hosts the repository and its pull requests, such as GitHub or GitLab. With this option, `cstack publish` does not look for the forge and does not push. Runs 7 and 8 use it, because the sandbox has no forge.
- AC (negative): A branch whose new and changed tests all pass on the old code is refused, unless its plan holds the line of AC5.

#### US-2: Run the integration and end-to-end tests at the push

As the maintainer, I want the integration and end-to-end tests of the repository to run at the push when they exist, so that the proof of a ticket sits closer to the product.

- AC1: A new optional field of `.cstack/settings.json` names the command that runs these tests.
- AC2: When the field is set, `cstack publish` runs the command on the new code. When the command fails, `cstack publish` refuses the push. The option of AC8 of US-1 runs this command too.
- AC3: When the field is not set, the summary and the pull request say that the repository has no integration or end-to-end test.
- AC4: `cstack` checks the new field like the other fields of the settings file, and it reports a wrong value.

#### US-3: Ask agents to read in batches

As the maintainer, I want the implementers and the code map phase to ask for independent reads in one answer, so that runs read fewer tokens from the cache.

- AC1: The prompts `agents/implementer.md` and `agents/implementer-escalation.md` and the guide `code-map.md` hold these three sentences: "Read in batches. Whenever you need several files or line ranges that do not depend on each other, ask for all of them in the same answer, as several tool calls at once. Keep reading this way until the task is done." The last sentence names the task of each place.
- AC2: No other prompt or guide gets the sentences in this project. US-5 measures their effect.

### Milestone P2: Remove the checks of each unit

#### US-4: Let implementers code and test freely

As the maintainer, I want implementers to write code and tests in the order they choose and to commit their own work, so that runs cost less and no implementer gets stuck on its own test.

- AC1: The commands `cstack unit red`, `unit green`, `unit break`, `unit commit` and `unit order` are removed, with their code, their run state and their tests.
- AC2: Version 4 of the plan format drops the lines that declare the files, the tests, the changed tests and the negative criteria of each unit. ADR-PTP-B lists what a unit keeps. `cstack` refuses a plan of version 3 for a run, as it already refuses versions 1 and 2.
- AC3: The plan keeps one short list of the negative criteria of the whole ticket. `cstack` does not check this list. The reviewers of correctness and of security check each of its criteria.
- AC4: The approval gate asks no question about changed tests. Every guide drops that rule, including `coordinator-questions.md`.
- AC5: Each implementer commits its own work, with the line `Cstack-Unit: <n>` in the commit message. The hook is the script through which `cstack` refuses some actions of the agents. Its rule `implementer-commit` is removed. `cstack publish` still checks that each unit has a commit with that line, or a Blocked line.
- AC6: The check that #169 added on the lines of the `## Decisions` section is removed.
- AC7: `cstack audit`, the guides, the agent prompts, the plan template and the README no longer mention the removed commands. An eval is a small test case that checks how an agent behaves. The evals built around the red and green steps are deleted.
- AC8: ADR-PVL-A and ADR-RLC-A are marked as replaced, and ADR-PVL-C is marked as amended.
- AC (negative): A plan of version 3 is refused for a run.

### Milestone P3: Release, run and decide

#### US-5: Release the new version and run it twice

As the maintainer, I want the new version released and measured twice like runs 5 and 6, so that I know what this step changed.

- AC1: The version number in `cstack/package.json` goes up. The release notes say what changed since 0.6.0. They say that a run started with 0.6.0 must finish before the upgrade, because version 4 of the plan format refuses its plan.
- AC2: The maintainer pushes the tag and installs the release as a user does.
- AC3: The coordinator runs the release twice on the comparison ticket, with the protocol that #210 wrote in the sandbox. These two runs are runs 7 and 8.
- AC4: Runs 1 to 6 stopped after their retrospective and never ran `cstack publish`. Runs 7 and 8 run `cstack publish` with the option of AC8 of US-1. When it refuses, the run fixes its tests and runs it again. Then the run stops. The protocol and the conventions file of the sandbox change for this.
- AC5: The measure adds four things to that protocol. The first is the split of the output tokens by family of agents and by phase. The second is the share of grouped tool calls for each family of agents. A call is grouped when one answer of the model asks for several tool calls at once. The third is the number of questions about tests. The fourth is each escalation with its cause, reported apart from the rest.
- AC6: The measure records the time that the checks at the push take in each run.
- AC (negative): The run of the release ticket pushes no tag.

#### US-6: Rank the eight branches blind and record the decision

As the maintainer, I want a fresh reviewer to rank the branches of runs 1 to 8 blind, and an ADR with the results, so that I can decide with the same kind of evidence as in step 1.

- AC1: The reviewer gets the brief of #217, with the count and the names of the candidates changed. The eight branches get new candidate names.
- AC2: The public result says in words where runs 7 and 8 rank. It also says whether runs 1 to 4 kept the order that #33 and #217 gave them.
- AC3: ADR-PTP-C gives the four kinds of tokens and the time of runs 1 to 8, and every other measure in words. It records the decision that the maintainer takes after reading the results.
- AC (negative): The ADR, the ticket comments and every file of this repository give no figure from work other than the token and time results. They name no employer, no client and no work ticket. The private names check of the sandbox runs on them before they are published.

## 5. Scope

**In scope:**

1. The two checks at the push (US-1).
2. The integration and end-to-end tests at the push, when the repository has them (US-2).
3. The three sentences that ask for reads in batches, in two prompts and one guide (US-3).
4. The removal of the unit commands, of the declarations of each unit, of the questions about changed tests and of the hook rule for implementer commits, with version 4 of the plan format (US-4).
5. A release, runs 7 and 8, and their measure (US-5).
6. The blind review of the eight branches and ADR-PTP-C (US-6).

**Out of scope:**

1. Writing integration or end-to-end tests. Another agent writes them, outside the work of a ticket. Step 9 of the roadmap designs the skill of that agent.
2. Reworking the plan file and giving the maintainer an HTML summary at the gate. Step 3 does it. Step 3 also reviews the rules of the question round that write into the plan, such as the negative criteria.
3. Sizing the process to the ticket. Step 7 does it.
4. A proof that each negative test guards its rule. The maintainer gave it up on 2026-12-11, as section 10 records.
5. A limit on the files that an implementer may change. An implementer may change files outside its unit.
6. The three sentences in other prompts and guides. Only the places that the conclusion of #210 named get them.
7. A third run. Two runs keep the comparison like for like with runs 1 to 6.

## 6. Milestones and sequencing

**P1 Checks at the push.** This milestone builds the proof at the push and adds the three sentences. It carries US-1, US-2 and US-3, which can start at the same time. It is the foundation, and it blocks P2.

**P2 Remove the checks of each unit.** This milestone removes everything that checks a unit and moves the plan format to version 4. It carries US-4. It waits for P1 for two reasons. Both milestones change `cstack publish`. And the proof of each unit goes only once the proof at the push exists. The work lands in two or three pull requests at most, so that one revert can undo it if the results of P3 call for it.

**P3 Release, run and decide.** This milestone releases the new version, runs it twice, ranks the eight branches and records the decision. It carries US-5 and US-6, in that order. The release ticket can run as a normal `resolve-issue` run. The runs, the measure, the blind review and the ADR touch the private material, so the coordinator does them itself.

The runs of this repository use the version of `cstack` that npm installed, which is 0.6.0 today. So the state of `main` between P1 and P2 changes no run.

## 7. Where things are today and technical context

- **The unit commands.** They live in `cstack/src/commands/unit-red.ts`, `unit-green.ts`, `unit-break.ts`, `unit-commit.ts` and `unit-order.ts`. `cstack/src/manifest.ts` lists them, and `cstack/src/cli.ts` dispatches them. Their helpers are `unit-test-command.ts`, `unit-test-runs.ts`, `unit-files.ts`, `unit-break.ts`, `changed-test.ts` and `saved-runs.ts` in `cstack/src/`. Their run state lives in `<common git dir>/cstack/runs/<plan>/units/<n>/`.
- **Shared code that stays.** `cstack publish` also uses `cstack/src/temporary-patch.ts`, `commit-lock.ts` and `commands/marker-fix.ts`. These files stay.
- **The plan format.** `readPlan()` in `cstack/src/plan/read.ts` parses the plan, and `PLAN_FORMAT` is `cstack-plan/3`. `readUnit()` reads the lines of a unit in a fixed order. The per-unit declarations are also read by `plan/approval.ts`, `plan/approved.ts`, `publish/old-test-verdict.ts`, `phases.ts`, `commands/plan-status.ts` and the files of `cstack/src/audit/`.
- **The questions about changed tests.** Only the guides ask them, in `cstack/guides/resolve-issue/plan.md` and `coordinator-questions.md`. The code only checks that each declared file exists on the target branch.
- **`cstack publish`.** `cstack/src/commands/publish.ts` checks the markers and the unit commits, updates the branch and runs the old tests before it pushes. `listOldTests()` in `cstack/src/publish/old-tests.ts` picks the old tests, as ADR-PVL-C describes. They run in the working copy itself, through temporary patches, one file at a time. Today `judgeFailures` blocks every failing case that the plan did not declare. The section about old tests reaches the pull request only when `cstack publish` creates it. No code edits the body of an existing pull request today. The full suite runs only before the first push, or when a marker asks for it. No check runs new tests on the old code at the push today.
- **The settings.** `.cstack/settings.json` gives the test commands in `testCommands`, with the fields `all`, `file` and `report`. `cstack/src/settings.ts` checks them. No setting names integration or end-to-end tests. The setting named `integration` chooses between a merge and a rebase.
- **The hook.** `cstack/src/hook/rules.ts` holds four rules. Only `implementer-commit` depends on units. It refuses `git add` and `git commit` from an implementer, because `cstack unit commit` makes the commit.
- **The commits of a unit.** `cstack unit commit` commits with the line `Cstack-Unit: <n>`. `cstack/src/plan/commits.ts` reads that line to know which units are done. The executor starts one implementer at a time, in the same working copy, as ADR-RQG-A decided.
- **The audit.** `cstack audit` reads the block of mandatory steps of each guide. `cstack/guides/resolve-issue/build.md` lists the unit commands there, and `cstack/src/audit/evaluate.ts` ties each implementer to its unit commands.
- **The prose.** The unit steps appear in the guides `build.md`, `plan.md`, `publish.md`, `questions.md` and `coordinator-questions.md`. They also appear in the prompts `agents/implementer.md` and `agents/implementer-escalation.md`, in `templates/plan.md`, in `settled-decisions.md` and in `README.md`. The evals `tempted-at-green` and `tempted-implementer` are built around the red and green steps.
- **The measure.** `cstack measure` prints the four kinds of tokens of one run. In the sandbox, every push goes to a local folder, so the runs have no forge. The protocol tells each run to stop after its retrospective, so runs 1 to 6 never ran `cstack publish`. The protocol of the measure lives in the sandbox, where #210 wrote it. The brief of the blind review is the one of #217.

## 8. Design briefs

No design surface: this project changes a command-line tool and its prose.

## 9. Open questions and ADR candidates

1. **A stop in the middle of a check.** The check of the new tests puts the old code back in the working copy while the tests run. If `cstack` stops at that moment, the working copy stays on the old code. The default is the marker and the repair that the old-test check already has. The recommendation is to reuse them, as AC7 of US-1 says.
2. **Going back.** If the results of P3 disappoint the maintainer, P2 must be easy to undo. The recommendation is that P2 lands in two or three pull requests at most.
3. **Runs in progress during the upgrade.** Version 4 of the plan format refuses a plan of version 3. So a run started with 0.6.0 cannot finish with the new version. The recommendation is to accept this and to say it in the release notes, as AC1 of US-5 does.
4. **Hidden coupling.** The build status, `cstack audit` and `cstack publish` read the line `Cstack-Unit` of the commits. The recommendation is that implementers keep writing this line, as AC5 of US-4 says.
5. **The time of a push.** Both checks run at every push, so a branch with many test files makes each push longer. The recommendation is to measure the time of `cstack publish` in runs 7 and 8, as AC6 of US-5 says, before changing anything.

**ADR candidates.**

- **ADR-PTP-A, "What proves a ticket at the push"**, was created in P1 by #223. The record is in [`docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`](../decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md). It records what counts as a failure, the line for a ticket with no new behaviour, and why both checks run at every push. It replaces ADR-PVL-A and amends ADR-PVL-C.
- **ADR-PTP-B, "Plan format version 4"**, was created in P2 by #227. The record is in [`docs/decisions/ADR-PTP-B-plan-format-version-4.md`](../decisions/ADR-PTP-B-plan-format-version-4.md). It lists what a unit keeps. It records why step 2 gets its own version of the format: step 2 is released and measured before step 3 starts, so step 3 makes its own version. It replaces ADR-RLC-A.
- **ADR-PTP-C, "Results of step 2"**, was created in P3 by #230. The record is in [`docs/decisions/ADR-PTP-C-results-of-step-2.md`](../decisions/ADR-PTP-C-results-of-step-2.md). Like ADR-MFR-A, it records results and a decision.

## 10. Challenged choices

**The three sentences in the same step.** The agent recommended keeping them for a later step. With them, runs 7 and 8 measure two changes at once, so nobody can tell which change brought which gain. The maintainer chose on 2026-12-13 to add them now. To keep both effects visible, US-5 measures the share of grouped calls for each family of agents.

**No decision rule before the runs.** The agent recommended writing one condition before the runs. The condition was that the blind review ranks both new branches behind both baseline branches, or that a run lets through a bug that a check of a unit would have caught. P2 removes about 5,000 lines of code and tests, so going back would cost a lot. The maintainer kept their choice of step 1 on 2026-12-13, and they decide after reading the results.

**The proof of each negative test.** The maintainer gave it up on 2026-12-11. Nothing proves any more that each negative test guards its rule. The weakest branch of run 4 had exactly this flaw, and its reviewers missed it. The reviewers become the only safety net for it, so the plan keeps a list of the negative criteria for them.

**The branches of the blind review.** The agent first proposed to rank only runs 5 to 8, because a ranking of eight branches is less stable. The maintainer chose runs 1 to 8. The order of runs 1 to 4 was the same in #33 and #217, so it checks that the reviewer judges the same way again.

**No story was dropped.**

## 11. Glossary

- **A unit** is the part of the plan that one implementer builds.
- **The implementer** is the helper agent that builds one unit from an empty context.
- **The escalation implementer** is the helper agent that takes over a unit when the first implementer reports that it is stuck.
- **The merge base** is the last commit that the branch and its target branch share.
- **The old code** is the code of the merge base.
- **The forge** is the service that hosts the repository and its pull requests, such as GitHub or GitLab.
- **The new and changed tests** are the test files that the branch adds or changes since the merge base.
- **A load error** is a failure of a case because the code that it needs does not exist yet.
- **An information line** is a line of the summary and of the pull request that reports a fact. It never blocks the push and asks nothing.
- **The summary** is the text that `cstack publish` prints at the end. The run reports it to the maintainer.
- **A grouped call** is a tool call that the model asks for in the same answer as other tool calls.
- **The approval gate** is the moment when the maintainer approves the plan of a run. The build starts after it.
- **The comparison ticket** is the private copy of a real work ticket that every run of the comparison uses.
- **The sandbox** is the private place that holds the comparison ticket, its repository, the run folders and the measures.
- **The baseline** is the pair of runs 5 and 6 of #210.
- **Runs 7 and 8** are the two comparison runs of this project.
- **The blind review** is a ranking of the branches by a fresh reviewer who does not know which version made which branch.
