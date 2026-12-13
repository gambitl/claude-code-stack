# Measure a full run of the current version

Epic: https://github.com/gambitl/claude-code-stack/issues/210

## 1. Context and problem

A run of the `resolve-issue` skill takes one ticket all the way to a pull request. `cstack` is the command-line tool that checks each step of a run and records it. The prose skill is the version of `resolve-issue` from before `cstack`, when the whole process lived in prompts.

Since `cstack` exists, the maintainer has measured a full run only once. ADR-SIC-G records that measure. It compared four runs on the comparison ticket, which is a private copy of a real work ticket, in a private sandbox. Runs 1 and 2 used the prose skill. Runs 3 and 4 used `cstack` 0.3.1. On average, runs 3 and 4 read 32.6 million tokens from the cache, against 25.7 million for runs 1 and 2. They took 21 minutes from the approval of the plan to "ready for review", against 15.5 minutes. The quality was about the same, but version 0.3.1 made both the best branch and the weakest one.

Since then, epics #84, #137 and #160 added many checks to `cstack`. Epic #84 planned two more runs, runs 5 and 6, to measure version 0.4.0. The maintainer closed them as not planned on 2026-12-08, because version 0.5.0 had already moved on. So nobody has measured a full run since 0.3.1. The eval of #148 measured only the implementer, which is the agent that writes the code of one unit.

On 2026-12-11, the maintainer set a roadmap of nine steps in the private GitHub project "cstack roadmap". Steps 2 to 7 change how a run works, so that it costs less and asks the maintainer fewer questions. Each of these steps ends with two comparison runs. They are compared with the previous measure, to show what the step brought, and with the measure of step 1, to show the total gain. This project is step 1. It makes the first two comparison runs, on a new release that holds epic #160. These two runs are runs 5 and 6, and they become the baseline of the roadmap.

At the end, the maintainer knows the tokens, the time and the quality of a full run of the current version, compared with the prose skill. They also know where the tokens go, agent by agent and phase by phase. The maintainer decides what to do next after reading the results. The protocol of the measure is written down, so that each later step repeats it without designing it again.

## 2. Success measures

1. A released version of `cstack` that holds epic #160 runs twice on the comparison ticket. The four kinds of tokens and the time of both runs are published next to runs 1 to 4. The four kinds of tokens are input, cache creation, cache read and output.
2. A fresh reviewer ranks the branches of runs 1 to 6 without knowing which version made which. The result is published in words.
3. Four more measures are recorded for each run, in the private sandbox only. They are described in US-4.
4. The coordinator of step 2 can repeat the measure from the written protocol alone.
5. An architecture decision record (ADR) records the results and the decision of the maintainer. An ADR explains one choice and its reasons, and ADRs live in `docs/decisions/`.

This project writes no decision rule before the runs. The maintainer decides after reading the results. Section 10 records why.

Only the token and time results are published as figures, because this repository is public. Every other measure is published in words.

## 3. Personas

**The maintainer.** The maintainer builds `cstack` and its skills, and they chose the roadmap. They want to know whether a full run is worth its cost, and where to cut. During runs 5 and 6, they answer only the questions that the answer sheet does not cover.

**The coordinator.** The coordinator is the maintainer's own Claude Code session in the main checkout. It holds the private material, so it runs every ticket of this project that touches the sandbox. A ticket worker of this repository never runs them.

**The coordinator of a later step.** Months later, the coordinator of steps 2 to 7 repeats the measure. It reads the written protocol and needs nothing else.

## 4. User stories

### Rules for every story

- The comparison material stays private. It includes the ticket copy, the code of the comparison repository, the session files, the answers and every measure other than tokens and time.
- No public text names an employer, a client or a work ticket. No public text gives a figure from work other than the token and time results.

### Milestone B1: Release and prepare

#### US-1: Release the current version

As the maintainer, I want `main` published as a new version of `cstack`, so that runs 5 and 6 measure what a user installs.

- AC1: The version number in `cstack/package.json` goes up. The release notes say what changed since 0.5.0, including every ticket of epic #160.
- AC2: The maintainer pushes the tag, and the release workflow publishes the release.
- AC3: The maintainer installs the release as a user does, and `cstack doctor` exits with 0.
- AC (negative): The run of this ticket pushes no tag.

#### US-2: Prepare the sandbox and the answer sheet

As the maintainer, I want the sandbox ready for the new version, so that runs 5 and 6 can be compared with runs 1 to 4.

- AC1: Each new run gets a fresh folder at the same starting commit, with the same ticket text, as runs 3 and 4 did. Its `origin` rules send every push back to the local bare repository, so no run can push to a real forge.
- AC2: The new version accepts the settings file of the sandbox, and `cstack doctor` passes in a run folder.
- AC3: The answer sheet holds the answers that runs 1 to 4 received. For each question that the new version is known to ask, it adds the answer that the text of the ticket supports.
- AC4: The new `cstack measure` measures runs 1 to 4 again, so that all six runs are counted by the same version.
- AC5: The README of the sandbox says that the material stays until the last measure of the roadmap. The retention of the Claude Code session files is raised to 365 days, so that the session files of runs 1 to 4 survive that long.

#### US-3: Write the protocol of the measure

As the coordinator of a later step, I want a written protocol of the measure, so that I repeat it without designing it again.

- AC1: The protocol is a file in the sandbox. It says how to set up a run folder, how to start the special coordinator, and how to answer with the sheet. It also says how to measure, how to run the audit, how to start the blind review, and what may be published.
- AC2: The protocol holds or names the scripts that count the four private measures of US-4.
- AC3: The protocol says that a run cut by a usage limit or an API error starts again from the beginning. A run that resumes halfway is not comparable.
- AC (negative): The protocol stays in the sandbox, because it names the comparison ticket.

### Milestone B2: Run, measure and decide

#### US-4: Run the new version twice and measure it

As the maintainer, I want two runs of the new version measured like runs 1 to 4, so that I know their cost and time, and where the tokens go.

- AC1: The coordinator writes a prompt that starts a special coordinator. The special coordinator starts each run as an Orca worker, one run after the other. An Orca worker is a separate Claude Code session that Orca starts in its own folder.
- AC2: The special coordinator answers each question of a run from the answer sheet. It asks the maintainer only when the sheet does not cover a question. It then adds the answer to the sheet before the second run starts.
- AC3: Each run stops after its retrospective. It pushes nothing, and it writes only to the tracker of the sandbox.
- AC4: Each run is measured with `cstack measure`, from a copy of its own session files only. The tokens of the special coordinator are published next to the runs, not added to them, because in real use a coordinator serves a whole wave.
- AC5: Four private measures are recorded for each run. The first is the number of questions asked to the maintainer, at the approval gate and during the build. The second is the size of the plan file, at the gate and at the end of the run. The third is the split of the tokens by agent and by phase, as #87 did. The fourth is the largest context that each agent reaches. The same measures are recorded for runs 1 to 4 when their session files allow it.
- AC6: `cstack audit` runs on runs 5 and 6, and its findings are recorded in the sandbox.

#### US-5: Rank the six branches blind

As the maintainer, I want a fresh reviewer to rank the branches of runs 1 to 6 without knowing which version made which, so that I know whether the quality held.

- AC1: The reviewer gets the same brief as the reviewer of runs 1 to 4. The six branches get new candidate names, so that the reviewer cannot recognise the earlier ones.
- AC2: The public result says in words where runs 5 and 6 rank. It also says whether one of the three causes of the weakest branch of ADR-SIC-G came back.

#### US-6: Record the results and the decision

As the maintainer, I want an ADR with the results and my decision, so that every later step compares with the same written baseline.

- AC1: ADR-MFR-A gives the four kinds of tokens and the time of runs 1 to 6. It gives the tokens of the special coordinator apart.
- AC2: It gives the quality and the four private measures in words only.
- AC3: It records the decision that the maintainer takes after reading the results. It also records the limits of the measure, such as the newer versions of Claude Code and Orca.
- AC (negative): The ADR, the ticket comments and every file of this repository give no figure from work other than the token and time results. They name no employer, no client and no work ticket. The private names check of the sandbox runs on them before they are published.

## 5. Scope

**In scope:**

1. A release of `main`, with its release notes (US-1).
2. The preparation of the sandbox for the new version, the answer sheet, and a new measure of runs 1 to 4 with the new `cstack measure` (US-2).
3. The written protocol of the measure, kept in the sandbox (US-3).
4. Runs 5 and 6, their measures and their audit (US-4).
5. The blind review of the six branches (US-5).
6. The ADR with the results and the decision (US-6).

**Out of scope:**

1. No prompt, guide or command changes, apart from the version number and the release notes. A change would make the baseline measure something other than the release.
2. No new check in `cstack`. The roadmap allows no new check before this step ends.
3. No new runs of the prose skill. Runs 1 to 4 used `claude-opus-5-5` and `claude-sonnet-5-5`, which are still the models of today. The rule of US-9 in `docs/projects/refocus-and-quality-guards.md` makes new baseline runs only when the model or the effort level changed.
4. No new `cstack` command to split the tokens by agent. The scripts of the sandbox already do it, and step 6 of the roadmap aims to make `cstack` lighter.
5. No third run. Two runs keep the comparison like for like with runs 1 to 4. The gap between runs 5 and 6 is published, so that the noise stays visible.
6. No measure of the later steps. Each later step plans its own two runs in its own specification.

## 6. Milestones and sequencing

**B1 Release and prepare.** This milestone publishes the new version and gets the sandbox ready. It carries US-1, US-2 and US-3. US-1 goes first, because US-2 checks the settings of the sandbox with the new version. US-3 can start while US-2 runs. This milestone starts when epic #160 is closed, and it blocks B2.

**B2 Run, measure and decide.** This milestone runs the new version twice, ranks the six branches and records the decision. It carries US-4, US-5 and US-6, in that order.

The ticket of US-1 can run as a normal `resolve-issue` run. The tickets of US-2 to US-6 touch the private material, so the coordinator runs them itself, not through `resolve-issue`.

## 7. Where things are today and technical context

- **The version.** `cstack/package.json` is at version 0.5.0, and the tag `v0.5.0` exists. On 2026-12-11, `main` held 287 commits after that tag, including every ticket of epic #160.
- **The release.** Pushing a tag that starts with `v` runs `.github/workflows/release.yml`. The release notes live in `docs/releases/`, one file per version. #104 is the model of a release ticket.
- **The measure.** `cstack measure <plan file> [--home <folder>]` prints the four kinds of tokens of one run. Since #161, it reads only the session folders of the run. The time of a run goes from the approval of the plan to "ready for review".
- **The audit.** `cstack audit` checks that a run did every mandatory step that its plan makes applicable. #92 audited runs 3 and 4.
- **The protocol of runs 3 and 4.** The comments of #32 and #33 describe it. US-9 of `docs/projects/refocus-and-quality-guards.md` describes the protocol planned for runs 5 and 6 of epic #84, which this project reuses.
- **The sandbox.** It holds the ticket copy, a local bare repository at the starting commit, and the folders of runs 1 to 4. It also holds the brief and the key of the blind review, the token scripts of #87 and the audit of #92. Its tracker is a GitLab project, which `cstack` reads through `cstack/src/tracker/gitlab-glab.ts`. Claude Code keeps the session files of runs 1 to 4 until mid-May 2027.
- **The answers of runs 1 to 4.** These runs received almost no answers: a go after the question round, and a go at the approval gate. The current version asks more questions, through the question tool of the harness.
- **The tools.** Runs 3 and 4 used Claude Code 2.1.329 and Orca 1.4.266. On 2026-12-11, the maintainer's machine had Claude Code 2.1.345 and Orca 1.4.298.

## 8. Design briefs

No design surface: this project measures a command-line tool and writes prose.

## 9. Open questions and ADR candidates

1. **Newer versions of Claude Code and Orca.** Both tools changed since runs 1 to 4, which can change the tokens without any change in `cstack`. The default is to record this as a limit in the ADR. The recommendation is to accept it, because two new runs of the prose skill would cost two more full runs.
2. **A run cut by a usage limit.** A run that resumes halfway is not comparable. The default is to start it again from the beginning. The recommendation is to start the runs on a day with enough quota, because the two runs and the review read about 70 million tokens from the cache.
3. **The private names.** The sandbox keeps a copy of work code and of a work ticket for months. The default is the private names check that the README of the sandbox already describes. The recommendation is to run it in US-6, before anything is published.
4. **The same answers in both runs.** If the special coordinator answers a question differently in run 5 and in run 6, the two runs are not comparable. AC2 of US-4 settles it: each new answer goes into the sheet before the second run.
5. **The version number.** Version 3 of the plan format refuses a plan of version 2 for a run, so the release changes how people use `cstack`. The default is a new minor version, 0.6.0. The ticket of US-1 decides.

**ADR candidate.** ADR-MFR-A, "Results of the baseline measure", was created in US-6 by #218. Like ADR-SIC-G, it records results and a decision rather than a trade-off chosen beforehand. The record is in [`docs/decisions/ADR-MFR-A-results-of-the-baseline-measure.md`](../decisions/ADR-MFR-A-results-of-the-baseline-measure.md).

## 10. Challenged choices

**No decision rule before the runs.** The agent recommended writing one. ADR-SIC-G had to explain why its decision did not follow the measures, and the roadmap asks each step to write its rule before its runs. The agent also offered a lighter option: write down the expected figures before the runs, and compare the result with them. The maintainer kept their choice on 2026-12-11. They want to run the whole measure first, and decide from the results.

**Two runs after every later step.** The agent proposed measuring after pairs of steps, which would make six runs instead of twelve for steps 2 to 7. The maintainer kept two runs after every step, so that each step shows its own effect.

**No story was dropped.** The split of the tokens by agent stays a script of the sandbox instead of a new `cstack` command, as section 5 says.

## 11. Glossary

- **A run** is one full execution of `resolve-issue` on the comparison ticket, from the ticket to its retrospective.
- **The comparison ticket** is the private copy of a real work ticket that every run uses.
- **The sandbox** is the private place that holds the comparison ticket, its repository, the run folders, the session files and the measures.
- **The prose skill** is the version of `resolve-issue` from before `cstack`. Runs 1 and 2 used it.
- **The baseline** is the pair of runs 5 and 6 of this project. Every later step of the roadmap compares with it.
- **The special coordinator** is a Claude Code session that the coordinator starts only to serve runs 5 and 6, so that its tokens are measured on their own.
- **The answer sheet** is the private list of answers that the special coordinator gives to the questions of a run.
- **The approval gate** is the moment when the maintainer approves the plan of a run. The build starts after it.
- **The time of a run** goes from the approval of the plan to "ready for review".
- **The blind review** is a ranking of the branches by a fresh reviewer who does not know which version made which branch.
- **A step** is one of the nine items of the roadmap in the GitHub project "cstack roadmap".
