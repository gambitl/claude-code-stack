# Agents run the ticket

Epic: https://github.com/gambitl/claude-code-stack/issues/245

## 1. Context and problem

A run of the `resolve-issue` skill takes one ticket all the way to a pull request. `cstack` is the command-line tool that guides and checks each step of a run. Today a run goes through 15 phases. For each phase, `cstack` prints a guide, and it checks the end of the phase before the next one starts. The 16 guides weigh 77 KB together.

Besides the main Claude Code session, ten agents work in a run. Each agent is a helper that starts with an empty context and follows its own prompt. The executor carries out the approved plan. A unit is the part of the plan that one implementer builds. The escalation implementer takes over a unit when the first implementer is stuck. Three focused code reviewers check the conventions, the simplicity, and the correctness and security of the code. The independent reviewer reads the whole branch before it is pushed. The CTO advisor challenges the plan at three moments. The code explorer and the code architect help the main session to map the code and to design the change.

Every run writes a plan file in `docs/plans/`. Version 4 of its format has 19 sections in a fixed order and 12 header keys. Recent plans weigh between 55 and 152 KB, which is 9,190 to 23,506 words. The maintainer never reads them. They cost a lot of tokens. And since nobody reads them, the maintainer can miss an important point in them.

The agents, on the other hand, read the plan again and again. We counted the reads in the session files of eight recent runs of this repository. Implementers read the `Decisions` section 79 times, and each time they read all of it. The CTO advisor read the whole plan 28 times. After the approval gate, almost nobody reads the `History`, `Ticket` and `Facts` sections. Many fixed places of the plan exist mostly so that a `cstack` command can check that they are filled.

A run also stops often for the maintainer. Every run stops at least twice. The first stop is the question round, where the run asks its open questions. The second is the approval gate, where the maintainer approves the plan. It can stop again for a blocked ticket, for a blocking question that nobody in the conversation can answer, and for a blocking question found after the build. An architecture decision record (ADR) explains one technical choice and its reasons. ADR-MFR-A, which records the baseline measure, adds a cost figure. Version 0.6.0 reads 58% more cache tokens than the older skill written only in prose. The main session explains about half of that gap.

The maintainer wants to work like a CTO who leads a team without micromanaging it. The agents get goals, which are the epics and the tickets, and they reach them the best way they can. Agents and harnesses keep getting better, while the runs stay slow and costly. The maintainer believes that the design of the project and the ticket matter most. So the implementation itself belongs to the agents. The maintainer wants to see the approach, or to get a question, only for four topics: an architecture decision, a shared structure, the algorithmic complexity, and a strong security decision. Section 11 defines each of them. When a run asks the maintainer nothing, that is the normal and good case.

This project rewrites `resolve-issue` around that idea. A run goes through four phases instead of fifteen: understand, check, build and deliver. One short page replaces the plan file. The maintainer reads it, and the agents read it too. One builder agent takes the page and organises the build its own way. The CTO advisor decides, before the code, whether the run must stop for the maintainer. After the build, one independent review is required. At the end, the maintainer gets the pull request and the page. `cstack` imposes only five protections, and section 4 lists them.

This project is step 3 of the roadmap in the private GitHub project "cstack roadmap". It also absorbs step 4, which was to keep the context small at each pause, and step 7, which was to size the process to the ticket. Step 5, which removes from the prompts what the messages of `cstack` already say, stays in the roadmap. This project already writes its new texts without such repeats. The project ends with two comparison runs, runs 9 and 10. They are compared with runs 7 and 8 of step 2 and with the earlier runs.

## 2. Success measures

1. The four kinds of tokens and the time of runs 9 and 10 are published next to runs 1 to 8. The four kinds of tokens are input, cache creation, cache read and output. We expect runs 9 and 10 to read fewer tokens than runs 7 and 8.
2. In runs 9 and 10, each stop for the maintainer concerns one of the four topics or a blocked ticket.
3. In runs 9 and 10, the coordinator counts no missed stop. A missed stop is a decision on one of the four topics that the agents took alone. The coordinator counts them against a list written before the runs.
4. A fresh reviewer ranks the branches of runs 1 to 10 blind, and the result is published in words.
5. ADR-ART-E records the results and the decision of the maintainer. The maintainer decides after reading the results, with no rule written before. Section 10 records why.

Only the token and time results are published as figures, because this repository is public. Every other measure is published in words.

## 3. Personas

**The maintainer.** The maintainer builds `cstack` and its skills, and they lead the agents like a CTO. They write or approve the epics and the tickets. They want a question only on the four topics. They read the page when a run stops for them and at the end of the run. They never read the plan file today.

**The lead session.** The lead session is the Claude Code session in which the maintainer starts a run. It reads the ticket, explores the code through helpers, and writes the page. When the run stops before the code, the lead session shows the page to the maintainer. Then it hands the build to the builder.

**The builder.** The builder is the agent that builds the ticket from the page. It writes the code and the tests in the order it wants. It may split the work and launch helpers. It replaces the executor, the implementer and the escalation implementer.

**The CTO advisor.** The CTO advisor is an agent that did not write the approach. Before the code, it reads the page and decides whether the run must stop for the maintainer. After the build, it reads the code and states the real complexity.

**The independent reviewer.** The independent reviewer is an agent that did not write the code. It reviews the whole branch before the push.

**The coordinator.** The coordinator is the maintainer's own Claude Code session in the main checkout. Orca is the app that runs several agent sessions side by side, and an Orca worker is one of these sessions. When a ticket runs in an Orca worker, the coordinator relays its stops to the maintainer. The coordinator also holds the private material of the comparison, so it runs the measure of this project.

## 4. User stories

### Rules for every story

- `cstack` imposes five protections, and nothing else. First, the CTO advisor reads the approach before the code. Second, the tests of the branch are proved at the push, as step 2 built it. Third, an agent that did not write the code reviews the branch. Fourth, the public text rules apply to everything that leaves the machine. Fifth, the sourced facts of the page are checked before the code. Everything else is the agents' choice.
- A ticket that moves a check deletes the old check. No plan check stays beside its replacement.
- A new guide or prompt does not repeat what a message of `cstack` already says.
- The comparison material stays private. No public text names an employer, a client or a work ticket. No public text gives a figure from work other than the token and time results.

### Milestone A0: Clear the ground

#### US-13: Remove what the new run will not use, before building

As the maintainer, I want to remove first the parts of `cstack` that the new run will not use, so that the new parts are built on a smaller base.

- AC1: `cstack audit` goes. It checked, by reading the session files, that a run followed the mandatory steps of the 15 guides. With four phases and a builder that organises its own work, nothing is left to audit. The blocks of mandatory steps in the guides go with it.
- AC2: The files that the audit folder lends to the hook and to `cstack publish` move to a folder that fits them.
- AC3: The end-to-end test of a whole run goes. It played a full run through the 15 phases, with a fake `gh` and a fake Orca, up to the push. The test of the tracker chain without Orca stays.
- AC4: `cstack plan status` and `cstack plan section` go. They only helped the agents to read the plan file.
- AC5: These removals do not wait for the decision of #230.
- AC (negative): No guide, prompt or README still names a removed command.

### Milestone A1: The page and the run state

#### US-1: One short page is the plan

As the maintainer, I want one short page to hold the approach of a run, so that the agents and I read the same short text instead of a long plan file.

- AC1: The lead session writes the page in markdown. It writes it through a `cstack` command, because the hook refuses an agent's writes in the folder of the run records.
- AC2: `cstack` reads only three fixed places in the page. They are the sourced facts, the decisions taken alone, and the text of the pull request. Everything else on the page is free prose.
- AC3: The times, the verdicts, the branch and the answers of the maintainer go into the run state, never into the page.
- AC4: Each visual is a separate file in the run folder, and the page refers to it. A chart or a diagram is an SVG file. A sketch of a front-end page is a small HTML file with its own style. The agents read the text of the page, and they open a visual only when they need it.
- AC5: `cstack` builds one HTML file for the maintainer from the page and its visuals, and it prints its path. The text stays the agent's own, and `cstack` only lays it out. A small markdown converter written for `cstack` does the work, with no new runtime dependency.
- AC6: The HTML file escapes all text of the page. It shows an SVG file as an image, which can never run a script or load anything. It shows a sketch in a sandboxed frame, which cannot run a script. A Content Security Policy at the top of the file forbids every script and every network access.
- AC7: The page is written in the language of the conversation. The text of the pull request is written in the records language of the settings, which is English by default.
- AC8: A run no longer writes a plan file in `docs/plans/`. The plans already there stay as they are. Since 2026-12-17, `cstack publish` still commits one HTML copy of the page there, as [ADR-ART-A](../decisions/ADR-ART-A-the-page-replaces-the-plan-file.md) says.
- AC (negative): A ticket whose text holds a `<script>` tag shows that tag as plain text on the page, and the page runs no script. A visual that holds a script cannot run it either.
- AC (negative): `cstack` refuses a page whose fixed places do not have their expected form, and it names the place.

#### US-2: The facts of the page are checked against their source

As the maintainer, I want each fact on the page to show its proof and to be checked before the code, so that I can trust the facts without opening a file.

- AC1: The page holds only the facts that the approach relies on. A fact belongs there when the approach would change if the fact were wrong. There are usually three to ten of them.
- AC2: A fact from the code is one sentence, followed by its source. The source gives the path from the repository root, one line number, and the text of that line, copied as it is. A fact from the ticket names the ticket. A fact from the maintainer says "the maintainer, on" and the date of the answer.
- AC3: Before the check phase ends, `cstack` reads each source. It checks that the file exists inside the repository and that the line holds the quoted text. It reuses `factProblems()` of today.
- AC4: When a source does not match, `cstack` refuses to end the phase and names the fact. The lead session then fixes the fact or removes it.
- AC5: On the HTML page, the source appears in small grey text under its fact.
- AC (negative): A fact whose quoted text differs from its line is refused, even when the file and the line exist.

#### US-3: The run state holds what the plan header held

As the maintainer, I want `cstack` to keep the state of a run in its own file, so that the page stays short and the commands still find what they need.

- AC1: `state.json`, the run state that ADR-SIC-B created, holds the times of the phases. It also holds the time of each stop and of each answer, the verdicts of the CTO advisor, the branch, the pull request and the record of the independent review.
- AC2: Only `cstack` writes the run state, as today.
- AC3: A run that stops in the middle can resume from the page, the run state and the branch, with nothing else.
- AC4: A run takes the name of its ticket key, cleaned so that it can be a folder name. The option `--plan <file>` of the commands becomes `--run <name>`.
- AC5: Since step 2, a run can say once, with a reason, that its ticket adds no new behaviour. This switches off the push check that the new tests fail on the old code. The builder now records this line and its reason in the run state, through a `cstack` command.
- AC (negative): An agent's Edit or Write in the folder of the run records is refused by the hook, as today.

### Milestone A2: The new resolve-issue

#### US-4: A run goes through four phases

As the maintainer, I want a run to go through four phases instead of fifteen, so that the agents read less prose and organise the work themselves.

- AC1: The phases are understand, check, build and deliver. `cstack` prints a short guide for each phase and records when it starts and ends.
- AC2: In the understand phase, the lead session reads the ticket and the tickets it links to, explores the code through helpers, and writes the page.
- AC3: In the check phase, `cstack` checks the facts, and the CTO advisor gives its verdict.
- AC4: In the build phase, the builder builds and the independent reviewer reviews the branch.
- AC5: In the deliver phase, the page is completed, the documentation and the retrospective are written, and `cstack publish` pushes the branch.
- AC6: `cstack` checks the end of the check phase and the push only. Between them, it checks nothing that the five protections do not ask for.
- AC7: The question round, the approval gate, the briefing and the after-build question round are removed. The 16 guides of today are replaced by four.
- AC (negative): `cstack` refuses to start the build phase while the check phase has no verdict of the CTO advisor.

#### US-5: The run stops before the code only for the four topics

As the maintainer, I want to be asked before the code only when the approach takes a decision on one of the four topics, so that most tickets reach their pull request with no question.

- AC1: The CTO advisor reads the page before the code. Its verdict is go, stop or send back.
- AC2: The verdict "stop" names the decision on one of the four topics that the maintainer must take. The page then starts with that decision, its options and a recommendation.
- AC3: The verdict "send back" means that the approach does not do what the ticket asks. The lead session fixes the approach, and the maintainer is not involved.
- AC4: The answer of the maintainer goes into the run state, and the run goes on.
- AC5: When the CTO advisor fails, the run stops and asks the maintainer what to do.
- AC6: The lead session explores the code through helpers, so its own context stays small when the run stops.
- AC (negative): A ticket with no decision on the four topics reaches its pull request with no question to the maintainer.

#### US-6: One builder organises the build

As the maintainer, I want one builder agent to take the page and build the ticket its own way, so that the runs are faster and cheaper.

- AC1: The lead session hands off to the builder. It gives the builder the page, the repository path, the conventions file and the writing guide, and nothing from the conversation.
- AC2: The builder writes the code and the tests in the order it wants. It may split the work and launch helpers when the work splits well.
- AC3: When the builder is stuck, it may launch a helper on a stronger model.
- AC4: The builder writes on the page each decision that it took alone.
- AC5: The prompts of the executor, the implementer, the escalation implementer, the code explorer and the code architect are removed. To explore or to design, the agents use the helpers that the harness offers.
- AC (negative): The builder never asks the maintainer about a choice outside the four topics, as US-7 says.

#### US-7: The build stops only for the four topics or a blocked ticket

As the maintainer, I want the build to stop only for the four topics or a blocked ticket, so that questions become the exception.

- AC1: The builder stops when it meets a decision on one of the four topics that the approach does not cover.
- AC2: The builder also stops when the ticket proves impossible or contradicts itself, or when the approach proves impossible.
- AC3: For every other choice, the builder decides alone and writes the decision on the page.
- AC4: When the ticket runs in an Orca worker, the stop goes to the coordinator, as today.
- AC (negative): A choice outside the four topics never stops the run.

#### US-8: One independent review covers every angle

As the maintainer, I want one required review by an agent that did not write the code, so that the branch is checked at a lower cost.

- AC1: The independent reviewer reviews the whole branch for correctness, security, conventions and simplicity.
- AC2: The agent and the model of the independent review still come from the `review` setting, as today.
- AC3: The builder may add other reviews when it judges them useful.
- AC4: The prompts of the three focused code reviewers are removed.
- AC5: When the run state says that the ticket adds no new behaviour, the independent reviewer checks the reason.
- AC (negative): `cstack publish` refuses the push when the run state holds no independent review.

#### US-9: The run ends with a delivery, not a question

As the maintainer, I want to receive the pull request and the page at the end, so that I see first what the agents decided alone.

- AC1: The page of the delivery starts with the decisions taken alone. A line that says the ticket adds no new behaviour comes first among them. Then the page gives the real complexity, then the scalability, then the link to the pull request.
- AC2: After the build, the CTO advisor reads the code. It states the real complexity, and it flags each decision on the four topics that the agents took alone.
- AC3: A flagged decision is a missed stop. It appears first on the page, and the run stops before the push so that the maintainer decides.
- AC4: The documentation and the retrospective are written as today, from the page and the run state.
- AC5: The text of the pull request comes from its fixed place on the page. The public text rules still apply to it.
- AC (negative): A run with a missed stop does not push before the maintainer has answered.

#### US-10: The prompts and the settled decisions are rewritten

As the maintainer, I want the skill to say only what the new run needs, so that every agent reads less and nothing contradicts the new rules.

- AC1: `SKILL.md`, the four guides, and the prompts of the builder, the CTO advisor and the independent reviewer are written again.
- AC2: The CTO advisor keeps two moments: before the code and after the build.
- AC3: `settled-decisions.md` is rewritten. The decisions that this project reverses go. Among them are the single approval gate, the ticket copied into the plan, the blocking questions asked before the plan, and the working part of the plan.
- AC4: The decisions that still hold stay. Among them are the writing guide, the single push at the end, the language rules, and the stops relayed by the coordinator.
- AC5: The plugin lists only the agents that remain, and the install test of the skills agrees with it.
- AC (negative): No new guide or prompt repeats a rule that a message of `cstack` already prints.

#### US-11: The commands read the page and the run state

As the maintainer, I want every `cstack` command to work without the plan file, so that the plan file can go.

- AC1: `cstack publish` takes the title and the body of the pull request from the page, and the branch from the run state. It refuses to push while a stop waits for an answer. It keeps the proof of the tests and the option `--checks-only`.
- AC2: `cstack measure` reads the phases, the stops and the answers from the run state.
- AC3: `cstack measure` reports the number of stops of a run.
- AC4: The template of the retrospective reads the page and the run state.
- AC5: The last ticket of the milestone removes the plan reader, the plan template, the plan format and every command that exists only for the plan file.
- AC6: Each ticket removes at once the plan code that it replaces. No command reads both the plan and the page.
- AC (negative): No command reads a file in `docs/plans/` any more.

### Milestone A3: Release, run and decide

#### US-12: Measure the new version and decide

As the maintainer, I want to compare the new version with version 0.7.0 on the same ticket, so that I decide with evidence whether to keep it.

- AC1: A new version, 0.8.0, is released. Its release notes say that a run started with 0.7.0 cannot finish with 0.8.0.
- AC2: Before the runs, the coordinator writes into the answer sheet the decisions of the comparison ticket that touch the four topics.
- AC3: Runs 9 and 10 use the comparison ticket in the sandbox. They use `cstack publish --checks-only`, because the sandbox has no forge. The forge is the service that hosts the repository and its pull requests, such as GitHub.
- AC4: The measure gives the four kinds of tokens and the time of each run. It also gives the number of stops, and the number of missed stops against the list of AC2.
- AC5: A fresh reviewer ranks the branches of runs 1 to 10 blind.
- AC6: ADR-ART-E records the results and the decision of the maintainer.
- AC (negative): No figure from work other than the token and time results reaches a public text.

## 5. Scope

**In scope:**

1. The page, its fixed places, its visuals, its HTML file and the check of its facts (US-1 and US-2).
2. The run state, which takes over what the plan header held (US-3).
3. The four phases of a run (US-4).
4. The stop rule before the code and during the build, with the CTO advisor's verdict (US-5 and US-7).
5. The builder, which replaces the executor and the implementers (US-6).
6. One required independent review (US-8).
7. The delivery, with the second moment of the CTO advisor (US-9).
8. The new skill text, guides and prompts, and the rewritten settled decisions (US-10).
9. The commands that move to the page and the run state, and the removal of the plan file (US-11).
10. A release, runs 9 and 10, the blind review and ADR-ART-E (US-12).
11. The removal of `cstack audit`, of the end-to-end test of a whole run, and of `cstack plan status` and `cstack plan section`, before anything is built (US-13).

**Out of scope:**

1. Benchmarks. A ticket does not write its own benchmark. Step 9 of the roadmap designs the skill that writes end-to-end tests, and that skill would write one set of benchmarks for each repository.
2. Moving the questions earlier, into `design-project` and `create-tickets`. A ticket that already settles the four topics would need no stop. This could become a later step.
3. The other skills, except where they must change because the plan file goes.
4. Rewriting the old plans in `docs/plans/`.
5. Step 5 of the roadmap, which stays in the roadmap. This project only writes its new texts without repeats.
6. Trying the skill on another repository, which is step 8.
7. A third comparison run. Two runs keep the comparison like for like with runs 1 to 8.

## 6. Milestones and sequencing

**A0 Clear the ground.** This milestone removes `cstack audit`, the end-to-end test of a whole run, and the commands `cstack plan status` and `cstack plan section`. It carries US-13. It does not wait for #230, because none of these parts touches the proof at the push. Without the end-to-end test, each ticket of A2 can remove at once the plan code that it replaces, with no double path.

**A1 The page and the run state.** This milestone teaches `cstack` to take the page and its visuals, check its facts, lay it out in HTML and keep the run state. It carries US-1, US-2 and US-3. It also writes ADR-ART-C and ADR-ART-D, so that the tickets of A2 can start at the same time against them. Nothing in the skill uses the new parts yet. It is the foundation, and it blocks A2. It starts only after the decision of #230, because one of the five protections is the proof at the push that step 2 built, and that decision may change it.

**A2 The new resolve-issue.** This milestone rewrites the skill and moves every command to the page and the run state. It carries US-4 to US-11. Each ticket removes the plan code that it replaces. The last ticket removes what is left: the plan reader, the template, the format, the old guides and the prompts of the agents that go. Between two merges, `main` can be half moved to the page. The maintainer accepted this on 2026-12-15. The runs of this repository use the version of `cstack` that npm installed, not the code of `main`. No version is released before A3.

**A3 Release, run and decide.** This milestone releases 0.8.0, runs it twice, ranks the ten branches and records the decision. It carries US-12. The release ticket can run as a normal `resolve-issue` run. The runs, the measure, the blind review and the ADR touch the private material, so the coordinator does them itself.

## 7. Where things are today and technical context

- **The phases.** `PHASES` in `cstack/src/phases.ts` lists the 15 phases of a run. Most end checks only make sure that a section of the plan is filled. `PLANNING_PHASES` names the five phases before the build.
- **The guides.** They live in `cstack/guides/resolve-issue/`, as 16 files of 77 KB in total. `cstack next` prints them one phase at a time.
- **The agents.** Their ten prompts live in `cstack/skills/resolve-issue/agents/`. `settled-decisions.md` in the skill folder lists the model and thinking level of each role, and the decisions that the maintainer settled on purpose.
- **The plan format.** `readPlan()` in `cstack/src/plan/read.ts` parses the plan. `PLAN_FORMAT` is `cstack-plan/4`, which ADR-PTP-B describes. The template is `cstack/skills/resolve-issue/templates/plan.md`.
- **The approval checks.** `cstack/src/plan/approval.ts` checks at the approval gate that the status is approved and that the plan has at least one unit. It also checks that each changed test names a blocking question and that each fact has a source. `factProblems()` checks each source of a fact: the file is inside the repository, the line exists, and the line holds the quoted text. US-2 reuses it.
- **`cstack publish`.** It builds the pull request from the `## Pull request` section of the plan. It refuses an open question, a missing status or ready time, a unit with no commit, an empty title or body, and a branch that differs from the plan header. It also refuses a pull request text that holds a home folder path. Its option `--checks-only` runs the checks of the push and stops, which the sandbox needs.
- **`cstack audit` and `cstack measure`.** The audit reads the units, the target branch, the worktrees, the documentation duties and the design specification from the plan. The measure reads the approval time, the ready time and the worktrees of the units from the plan.
- **The run state.** `state.json` lives in `<common git folder>/cstack/runs/<plan file name>/`. Its format is `cstack-run/1`, and ADR-SIC-B describes it. Today it holds the times of the phases. The folder of a run is named after its plan file. The plan path comes from `--plan`, from `current-run`, or from `state.json`.
- **The hook.** `cstack/src/hook/rules.ts` holds three rules: unsafe git commands, the push, and the run records. The rule of the run records refuses an agent's Edit or Write in the folder `cstack/` of the git folder. The hook never reads the content of the plan.
- **The end-to-end test.** `cstack/test/e2e/resolve-issue.test.ts` plays a full run through the 15 phases, with a fake `gh` and a fake Orca, up to the push. Every ticket that changed the chain of phases had to keep it green.
- **The measure.** ADR-MFR-A records the baseline of runs 5 and 6. In the sandbox, every push goes to a local folder, so the runs have no forge. The protocol of the measure lives in the sandbox, where #210 wrote it.

## 8. Design briefs

This project has one surface that a person sees, which is the HTML file of the page. The conventions of this repository route no work through an external design stage, so none applies here. The file is plain HTML with its style inside it. It needs no network and runs no script. It can show visuals. Charts and diagrams appear as SVG images, and sketches of front-end pages appear in sandboxed frames.

The page has four states:

- **A stop before the code.** The page starts with the decision that the maintainer must take, its options and the recommendation. Then come the approach, the estimated complexity, the scalability and the sourced facts.
- **A delivery.** The page starts with the decisions taken alone. Then come the real complexity, the scalability and the link to the pull request.
- **A delivery with a missed stop.** The page starts with the missed stop, which waits for the maintainer's answer. The rest is the same as a delivery.
- **A blocked ticket.** The page says what blocks the ticket and what would unblock it.

When no decision was taken alone, the delivery page says so in one sentence.

## 9. Open questions and ADR candidates

**Decided at the gate on 2026-12-15.** The maintainer accepted these five recommendations.

1. **Going back.** Each ticket removes the plan code that it replaces. The way back is to install 0.7.0 again, which stays available.
2. **The structure that `cstack` reads.** `cstack` reads only three fixed places in the page, as AC2 of US-1 says. Otherwise the page would slowly grow back into a plan.
3. **`main` during A2.** `main` may be half moved to the page between two merges, as section 6 says.
4. **The HTML file.** `cstack` escapes all text and adds no script, as AC6 of US-1 says. A ticket written by someone else could otherwise run a script on the maintainer's machine.
5. **The stops in the measure.** The coordinator writes the list of the decisions that touch the four topics before the runs, as AC2 of US-12 says. Otherwise the stops would be judged by someone who already knows the result.

**Decided while cutting the tickets on 2026-12-15.**

- A0 removes `cstack audit`, the end-to-end test of a whole run, and `cstack plan status` and `cstack plan section`, before anything is built (US-13).
- No command reads both the plan and the page. Each ticket of A2 removes at once the plan code that it replaces.
- Visuals are separate files that the page refers to. `cstack` builds the HTML file with its own small converter and no new runtime dependency. The browser blocks scripts through images, sandboxed frames and a Content Security Policy, as AC6 of US-1 says.
- A run takes the name of its ticket key, and the option `--plan` becomes `--run`, as AC4 of US-3 says.
- The builder records a "no new behaviour" line in the run state, and the independent reviewer checks its reason.
- ADR-ART-C and ADR-ART-D are written in A1 instead of A2.

**Open questions, with their default.**

6. **Where the page lives.** The default is the run folder, written through a `cstack` command. The hook already refuses the agents' writes there, so only `cstack` changes the page.
7. **The model of the builder.** The default is the model of the executor today, Sonnet at a medium thinking level. When the builder is stuck, it launches a helper on Opus, as the escalation implementer does today.
8. **The size of the page.** The default is no hard limit. Runs 9 and 10 measure the size of their pages before anything is decided. On 2026-12-17, the maintainer kept the default after reading their results, as ADR-ART-E records.
9. **Runs in progress during the upgrade.** A run started with 0.7.0 cannot finish with 0.8.0. The recommendation is to accept this and to say it in the release notes, as AC1 of US-12 does.
10. **Front-end work without a design.** Today, a front-end unit without an approved design specification is blocked. The default is to keep this rule as a case of a blocked ticket.

**ADR candidates.**

- **ADR-ART-A, "The page replaces the plan file"**, [written in A1](../decisions/ADR-ART-A-the-page-replaces-the-plan-file.md). It records the three fixed places, the form of a sourced fact, the visuals, the HTML file and where the page lives. It replaces ADR-PTP-B.
- **ADR-ART-B, "What the run state holds"**, [written in A1](../decisions/ADR-ART-B-what-the-run-state-holds.md). It amends ADR-SIC-B.
- **ADR-ART-C, "When a run stops for the maintainer"**, [written in A1](../decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md). It records the four topics and their limits, the verdicts of the CTO advisor, and the missed stop.
- **ADR-ART-D, "The shape of a run"**, [written in A1](../decisions/ADR-ART-D-the-shape-of-a-run.md). It records the four phases, the builder, the one required review and the roles that go.
- **ADR-ART-E, "Results of step 3"**, was created in A3 by #266. The record is in [`docs/decisions/ADR-ART-E-results-of-step-3.md`](../decisions/ADR-ART-E-results-of-step-3.md). Like ADR-MFR-A, it records results and a decision.

## 10. Challenged choices

**No stop before the code by default.** The agent pointed out a risk. Without a stop before the code, a misunderstood ticket shows up only at the end, after the whole cost of the run. The maintainer kept their choice on 2026-12-15. They lead like a CTO, and the ticket is the contract. The verdict "send back" of the CTO advisor limits the risk without involving the maintainer.

**No decision rule before the runs.** The agent recommended writing one rule before the runs. For example, the new version would stay only if the blind review does not rank it lower, if it reads fewer tokens, and if it has no missed stop. This project removes the plan file, so going back would cost a lot. The maintainer kept the choice of steps 1 and 2 on 2026-12-15, and they decide after reading the results.

**Modularity comes back, within a limit.** On 2026-12-11, the maintainer ruled out any modularity rule for the agents, because modularity everywhere fights the simplicity reviewer. On 2026-12-15, they added the scalability of what is produced to the four topics, including a front end that must stay easy to extend. The agent warned that a broad meaning would stop almost every front-end ticket. The maintainer agreed to stop only for a shared structure, as section 11 defines it.

**Dropped during the interview.**

- A benchmark in each ticket. Step 9 of the roadmap takes it instead.
- The question round and the approval gate. The CTO advisor's verdict replaces them.
- The three focused code reviews as required steps. The builder may still add a review.

## 11. Glossary

- **The page** is the short markdown text that replaces the plan file. The lead session writes it, `cstack` lays it out in HTML, and every agent of the run reads it.
- **A visual** is a separate file that the page refers to. A chart or a diagram is an SVG file, and a sketch of a front-end page is a small HTML file.
- **A stop** is a moment when the run waits for the maintainer's answer.
- **The four topics** are an architecture decision, a shared structure, the algorithmic complexity, and a strong security decision. They are the only reasons for a stop, apart from a blocked ticket.
- **A shared structure** is something that other tickets will build on. A shared component, a boundary between modules, a public interface and a data schema are shared structures. A stop is due when a choice creates or changes one. Code written inside an existing structure is not a reason to stop.
- **A strong security decision** is a choice about who may do what, such as sign-in and rights. It can also be about secrets, one client's data seen by another, outside input that is run or stored, or a new outside dependency. The agents fix every other security problem without asking.
- **A blocked ticket** is a ticket that is impossible or contradicts itself, or whose approach proves impossible.
- **A decision taken alone** is a choice that the agents made without asking the maintainer. The page lists them for the maintainer.
- **A missed stop** is a decision on one of the four topics that the agents took alone.
- **A sourced fact** is a fact on the page that comes with its proof: a line of code quoted as it is, the ticket, or the maintainer's dated answer.
- **The run state** is the file `state.json` that `cstack` keeps for each run. Only `cstack` writes it.
- **The lead session** is the Claude Code session in which the maintainer starts a run.
- **The builder** is the agent that builds the ticket from the page.
- **The CTO advisor** is the agent that decides the stops before the code and reads the real complexity after the build.
- **The verdict "send back"** means that the approach does not do what the ticket asks. The lead session fixes it without involving the maintainer.
- **The independent reviewer** is the agent that did not write the code and reviews the whole branch.
- **The delivery** is the end of a run: the pull request and the page, with no question unless a stop was missed.
- **The coordinator** is the maintainer's own Claude Code session in the main checkout.
- **The answer sheet** is the private file from which the coordinator answers the runs of the comparison.
- **The comparison ticket** is the private copy of a real work ticket that every run of the comparison uses.
- **The sandbox** is the private place that holds the comparison ticket, its repository, the run folders and the measures.
- **Runs 9 and 10** are the two comparison runs of this project.
- **The blind review** is a ranking of the branches by a fresh reviewer who does not know which version made which branch.
