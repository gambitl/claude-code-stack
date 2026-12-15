# Plan: #251 — A1-1: Write ADR-ART-C and ADR-ART-D: when a run stops, and the shape of a run

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-15
Ticket: https://github.com/gambitl/claude-code-stack/issues/251
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/adr-art-c-and-d
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-15T15:55:44+01:00
Ready for review at: 2026-12-15T16:19:09+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Write down when a run asks the maintainer a question and how a run is organised, so that four later tickets follow the same rules.

- **What the title means**: An architecture decision record (ADR) is a short page in the repository that explains one choice and its reasons. ADR-ART-C, "When a run stops for the maintainer", says when a run pauses to wait for the maintainer's answer, and when it must go on alone. ADR-ART-D, "The shape of a run", names the four steps of a run, the agents that work in it, and what each agent receives. A run is one trip of a ticket from its start to its pull request, which is the request to merge its code.
- **Why we are doing it**: The specification spreads these rules over seven user stories. Four tickets of the next milestone rewrite the instructions of the agents, and three of them start at the same time. Without one written source, they could disagree on a detail, such as what happens when the approach is sent back.
- **For the user**: The maintainer checks two short records instead of the whole specification. Every later instruction says the same thing, because each one is written against the same record.

**Goal.** This ticket writes ADR-ART-C and ADR-ART-D in `docs/decisions/`. It changes no code and no prompt of an agent.

### Where things are today (read first)

* **The specification**: `docs/projects/agents-run-the-ticket.md` holds the rules in US-4 (line 94), US-5 (107), US-6 (119), US-7 (130), US-8 (140), US-9 (150) and US-10 (161). Section 9 lists the two records at lines 278 and 279, with the words "to create in A2". The maintainer later moved them to A1, so that the tickets of A2 can start at the same time.
* **The glossary**: section 11 of the specification (296-319) defines the four topics (line 300), a shared structure (301), a strong security decision (302), a blocked ticket (303), a missed stop (305) and the verdict "send back" (311). It gives no limit for an architecture decision, and none for the algorithmic complexity. Section 9, question 10 (272), makes front-end work without a design a case of a blocked ticket.
* **The models today**: `cstack/skills/resolve-issue/settled-decisions.md` → the table at lines 9-19 gives the model of each role. The executor runs on Sonnet at a medium thinking level (line 11), and the escalation implementer on Opus at high (13). The independent reviewer (17) and the CTO advisor at its three moments (18) run on Opus at high. The main session keeps the maintainer's own settings (7). Section 9, question 7 of the specification (269), gives the builder the model of the executor, and a helper on Opus when it is stuck.
* **The review setting**: `cstack/src/settings.ts` → the default value of `review` is the agent `claude` with the model `opus` (line 63). ADR-SIC-D lets the settings file change the agent and the model of the independent review only. Line 38 of `settled-decisions.md` records that amendment.
* **The CTO advisor today**: `cstack/skills/resolve-issue/agents/cto-review.md` → it has three moments, `before-plan`, `plan-delta` and `after-build` (line 19). Its input is the plan file (16). Its third moment writes the briefing after the build (98-112).
* **The independent reviewer today**: `cstack/skills/resolve-issue/agents/pr-reviewer.md` → its inputs are the repository path and the branch (line 14), the plan file, whose "Ticket" section is its specification (15), and the conventions file (16).
* **The hand-off today**: `cstack/guides/resolve-issue/plan.md` → the part "Hand off to the executor" (69-81) describes it. The main session gives the executor four inputs and nothing from the conversation (73). When a report needs a decision, it asks the user, or the coordinator when the session is an Orca worker (81). The executor launches the independent review, and the main session writes the retrospective. Lines 211, 227 and 228 of `cstack/src/phases.ts` show where each of these phases runs.
* **The stops today**: `settled-decisions.md` → six settled decisions shape them. They are the single approval gate (27), the hand-off to the executor (28), the ticket copied into the plan (33), the blocked front-end units (35), the blocking questions answered before the plan (39), and the stops relayed by the coordinator (42). `cstack/guides/resolve-issue/coordinator-questions.md` (lines 1-14) is the guide of that relay.
* **The helpers inside a ticket**: `docs/decisions/ADR-RQG-A-helpers-and-units-inside-a-ticket.md` → its decision (line 22) starts the executor and each implementer as a sub-agent, one after the other.
* **The prompts**: `cstack/skills/resolve-issue/agents/` holds ten prompts. The specification removes eight of them, which are `executor.md`, `implementer.md`, `implementer-escalation.md`, `code-explorer.md`, `code-architect.md`, `code-reviewer.md`, `code-reviewer-simplicity.md` and `code-reviewer-deep.md` (US-6 AC5 and US-8 AC4).
* **The shape of a record**: `docs/decisions/ADR-PTP-B-plan-format-version-4.md` has its status, ticket and epic lines at lines 3-5. `docs/decisions/ADR-SIC-B-run-state.md` uses the sections Context, Options, Decision, Reasons and Consequences. Line 3 of `docs/decisions/ADR-SIC-A-helpers.md` shows how a record that another one replaces is marked.
* **Specification**: US-4, US-5 and US-7 of `docs/projects/agents-run-the-ticket.md`, with US-6, US-8, US-9 and US-10 for the roles. Sections 9, 10 and 11.

### Scope

1. Write `docs/decisions/ADR-ART-D-the-shape-of-a-run.md`, "The shape of a run". It records the four phases, understand, check, build and deliver, with what happens in each and what ends it (US-4 AC2 to AC5). In the understand phase, the lead session explores the code through helpers, so that its own context stays small (US-5 AC6). The check phase ends when `cstack` has checked the sourced facts and the CTO advisor has given its verdict. `cstack` checks the end of the check phase and the push only (US-4 AC6), and it refuses the build while the check phase has no verdict.
2. In ADR-ART-D, give one table of the four roles that stay, with the inputs, the model and the thinking level of each. #261 copies it into `settled-decisions.md`. The defaults come from the specification and from the table of today. The lead session keeps the maintainer's own settings. The builder runs on Sonnet at a medium level, and it launches a helper on Opus at high when it is stuck. The CTO advisor runs on Opus at high, at two moments. The independent reviewer runs on Opus at high, and the `review` setting can change its agent and its model.
3. In ADR-ART-D, record the hand-off from the lead session to the builder. The lead session gives the page, the repository path, the conventions file and the writing guide, and nothing from the conversation (US-6 AC1). Say how the builder ends its work, and how a stop of the builder reaches the lead session. Say how the build goes on after the answer: the same builder gets a message, or a fresh builder reads the page and the run state.
4. In ADR-ART-D, answer the points that the specification leaves open. Say where the second moment of the CTO advisor sits. The default is the start of the deliver phase, after the independent review. That way, the advisor reads code that was already reviewed. Say who launches the independent reviewer and who runs the deliver phase. Say when the branch of the run is created and recorded in the run state. Say where the builder, the CTO advisor and the independent reviewer read the ticket, now that no plan file copies it.
5. In ADR-ART-D, record the one required review. The independent reviewer covers correctness, security, conventions and simplicity, and the builder may add other reviews (US-8 AC1 and AC3). Record the eight prompts that go, and say that the agents explore and design with the helpers of the harness (US-6 AC5). Say that the record changes ADR-RQG-A in part, because one builder replaces the executor and the implementers.
6. Write `docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`, "When a run stops for the maintainer". It records the four topics, and the limit of each one with one example that stops a run and one that does not. Section 11 gives the limits of a shared structure and of a strong security decision. The record also sets the limits of an architecture decision and of the algorithmic complexity, which the specification does not define.
7. In ADR-ART-C, record the blocked ticket. A ticket is blocked when it is impossible or contradicts itself, or when its approach proves impossible. Front-end work without an approved design is one case of it (section 9, question 10).
8. In ADR-ART-C, record the three verdicts of the CTO advisor before the code, and what each one does (US-5). With "go", the build starts and nobody asks the maintainer. With "stop", the verdict names one decision on the four topics. The page then starts with that decision, its options and a recommendation. The run waits for the answer, which goes into the run state, and then it goes on. With "send back", the lead session fixes the approach without the maintainer, and the advisor reads the page again. Set how many times a run can be sent back before it stops for the maintainer, because the specification sets no limit.
9. In ADR-ART-C, record the moment after the build (US-9 AC2 and AC3). The advisor states the real complexity, and it flags each decision on the four topics that the agents took alone. Each flagged decision is a missed stop. It comes first on the page, and the run does not push before the maintainer answers.
10. In ADR-ART-C, record the stops of the build (US-7). The builder stops only for a decision on the four topics that the approach does not cover, or for a blocked ticket. It takes every other choice alone and writes it on the page.
11. In ADR-ART-C, say what happens when the CTO advisor fails: the run stops and asks the maintainer (US-5 AC5). Say whether that stop counts in the measure, because success measure 2 of the specification counts only the four topics and blocked tickets. Say that a stop in an Orca worker still goes to the coordinator (US-7 AC4). Name the settled decisions that the record reverses. They include the single approval gate and the blocking questions asked before the plan (US-10 AC3). The question round after the build goes too (US-4 AC7).
12. Use the same words as ADR-ART-B, which #252 writes. #254 records these events in the run state with these words. The moments are `before-code` and `after-build`. The verdicts are `go`, `stop` and `send-back`. The topics are `architecture`, `shared-structure`, `complexity`, `security` and `blocked`.
13. Give each record a status line, a ticket line and an epic line, as ADR-PTP-B does. Write both in English and follow `cstack/skills/resolve-issue/writing.md`.
14. In section 9 of the specification, replace "to create in A2" at lines 278 and 279 with a link to each record.

### Acceptance (TDD)

This ticket changes no code, so no test of the repository covers it. These are its checks.

* `docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md` and `docs/decisions/ADR-ART-D-the-shape-of-a-run.md` exist. Each one has a status line, a ticket line, an epic line, and the sections Context, Decision and Consequences.
* ADR-ART-D names the four phases and what ends each one. It holds one table of the four roles that stay, with the inputs, the model and the thinking level of each, and it names the eight prompts that go.
* ADR-ART-D answers each open point of Scope items 3 and 4.
* ADR-ART-C gives each of the four topics a limit, with one example that stops a run and one that does not. It names the three verdicts, what each one does, and how many times a run can be sent back.
* Both records use the words of Scope item 12 for the moments, the verdicts and the topics.
* Section 9 of the specification links both records.
* `npm test` passes in `cstack/`.
* Negative: neither record keeps a step of the current run of 15 phases beside the step that replaces it. For example, no approval gate stays beside the verdict of the CTO advisor, as section 4 of the specification says.
* Negative: neither record names an employer, a client or a work ticket, and neither gives a figure from work.

**Size: S** · Blocked by: #230 · Feeds: #256, #257, #258, #261


### Decisions already taken upstream

The parent project is epic #245, "Agents run the ticket" (https://github.com/gambitl/claude-code-stack/issues/245). Its specification is `docs/projects/agents-run-the-ticket.md`. This is the decisions block of the epic, copied as it is.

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

**Open questions.** Section 9 of the specification lists them with a default each: where the page lives, the model of the builder, the size of the page, runs in progress during the upgrade, and front-end work without a design.

**ADRs to create.**

- ADR-ART-A, "The page replaces the plan file", in A1 (#253). It replaces ADR-PTP-B.
- ADR-ART-B, "What the run state holds", in A1 (#252). It amends ADR-SIC-B.
- ADR-ART-C, "When a run stops for the maintainer", in A1 (#251).
- ADR-ART-D, "The shape of a run", in A1 (#251).
- ADR-ART-E, "Results of step 3", in A3 (#266).

The epic and its specification name these existing ADRs:

- [ADR-MFR-A: Results of the baseline measure](../decisions/ADR-MFR-A-results-of-the-baseline-measure.md)
- [ADR-PTP-B: Plan format version 4](../decisions/ADR-PTP-B-plan-format-version-4.md)
- [ADR-SIC-B: Where the run state lives and how its formats are versioned](../decisions/ADR-SIC-B-run-state.md)

The ticket also names these existing ADRs:

- [ADR-PTP-C: Results of step 2](../decisions/ADR-PTP-C-results-of-step-2.md). The user kept step 2 and version 0.7.0, so the proof of the tests at the push stays one of the five protections.
- [ADR-RQG-A: How helpers and units run inside a ticket](../decisions/ADR-RQG-A-helpers-and-units-inside-a-ticket.md). ADR-ART-D changes it in part.
- [ADR-SIC-A: How the helpers run](../decisions/ADR-SIC-A-helpers.md), for the way a replaced record is marked.
- [ADR-SIC-D: The settings file and the model of the review agent](../decisions/ADR-SIC-D-settings-file-and-review-model.md). It lets the settings file change the agent and the model of the independent review only.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. Negative: neither record keeps a step of the current run of 15 phases beside the step that replaces it. For example, no approval gate stays beside the verdict of the CTO advisor, as section 4 of the specification says.
2. Negative: neither record names an employer, a client or a work ticket, and neither gives a figure from work.

## Dependencies

clear

## Code mapping

This ticket writes two new decision records and changes two lines of the specification. It changes no code, no prompt and no guide. So the map covers the texts that the records describe, the shape of a record, and the tickets that will build from the records.

**Files that the ticket creates or changes.**

- `docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md` and `docs/decisions/ADR-ART-D-the-shape-of-a-run.md` are new. No file in the repository mentions them yet, apart from the specification and this plan.
- `docs/projects/agents-run-the-ticket.md` lists the two records at lines 309 and 310, in section 9, with the words "to create in A1". The ticket says lines 278 and 279 and "to create in A2", because pull request #247 moved them later. The last commits on this file are `14662ee8`, `6eeacbb3` and `a16e665d`, all from epic #245.
- `docs/decisions/ADR-RQG-A-helpers-and-units-inside-a-ticket.md` may get a new status line at line 3. It was written once, in `41138392`, and never changed since. Ticket #249, which runs at the same time, changes only line 3 of ADR-RQG-C, so the two branches touch different files.

**The shape of a record.** ADR-PTP-B has its status, ticket and epic lines at lines 3, 4 and 5. ADR-SIC-B uses the sections Context, Options, Decision, Reasons and Consequences. A record that another one changes in part says so on its status line, as line 3 of ADR-SIC-B and line 3 of ADR-RQG-C do. A record that another one replaces says "replaced by", as line 3 of ADR-SIC-A does. The acceptance of the ticket asks for Context, Decision and Consequences at least.

**Where the line numbers of the ticket moved.** Pull request #247 added sections to the specification, so the lines that the ticket gives for the specification are stale. US-4 is now at line 110, US-5 at 123, US-6 at 135, US-7 at 146, US-8 at 156, US-9 at 167 and US-10 at 178. Section 9 starts at line 278, its question 7 on the model of the builder is at line 300, and its question 10 on front-end work is at line 303. Section 11, the glossary, runs from line 327 to line 351. The four topics are at line 332, a shared structure at 333, a strong security decision at 334, a blocked ticket at 335, a missed stop at 337 and the verdict "send back" at 343. The other line numbers of the ticket, in the skill, the guides, the prompts and `phases.ts`, still match.

**The run of today that the records replace.**

- `cstack/src/phases.ts` lists 15 phases, from line 203 to line 228. The executor runs the phases from `build` to `ready` and the `publish` phase, so it launches the independent reviewer today. The main conversation runs `retro`.
- `cstack/guides/resolve-issue/plan.md`, part "Hand off to the executor" at lines 69 to 81, gives the executor four inputs and nothing from the conversation. When the executor returns `needs-decision`, the main session asks the user, then starts a fresh executor that resumes from the plan file. So the way a build goes on after an answer is "a fresh agent that reads the records" today.
- `cstack/guides/resolve-issue/independent-review.md` launches `resolve-issue:pr-reviewer`, or another agent through a launcher of the harness when the `review` setting names one. It passes a model only when `.cstack/settings.json` has a `review` key.
- `cstack/skills/resolve-issue/agents/cto-review.md` has three moments, `before-plan`, `plan-delta` and `after-build`, and reads the plan file. Its model is Opus at a high level.
- `cstack/skills/resolve-issue/agents/pr-reviewer.md` reads the "Ticket" section of the plan file as its specification.
- `cstack/skills/resolve-issue/settled-decisions.md` gives the models at lines 9 to 19 and the settled decisions at lines 27 to 42. The decisions that this project reverses are at lines 27, 28, 33, 34 and 39. Line 35 keeps front-end work without a design as blocked. Line 42 keeps the relay of the stops through the coordinator.
- `cstack/guides/resolve-issue/coordinator-questions.md` relays every stop of an Orca worker to the coordinator.

**The tickets that build from the records.** Their bodies show what they expect to find in ADR-ART-C and ADR-ART-D, so the records must answer each point.

- #254 records stops, verdicts and answers in the run state through `cstack report submit`, with the kinds `go`, `stop`, `send-back`, `question`, `answer` and `no-new-behaviour`, and the options `--moment` and `--topic`. It records each verdict at either moment and leaves to ADR-ART-C which verdicts each moment uses. It adds `branch` and `targetBranch` and lets ADR-ART-D set the moment when they are recorded.
- #256 rewrites the CTO advisor for the moments `before-code` and `after-build`. The advisor reads the ticket with `cstack tracker read` and the answers from the run state. When it cannot reach a verdict, it submits nothing and says why.
- #257 writes the builder prompt. It takes the model and the thinking level from ADR-ART-D. The builder reports `done`, `stop` or `failed` in its final message, records its decisions on the page through `cstack page save`, and records a stop with `cstack report submit question --topic <topic>`. A builder that resumes starts from the page, the answers in the run state and the branch.
- #258 rewrites the independent reviewer. It reads the ticket with `cstack tracker read` and the page only after it formed its own view.
- #261 copies the table of roles of ADR-ART-D into `settled-decisions.md`, and adds one line for each record.
- #262 switches the run to four phases. It closes the check phase on a `go`, or on a `stop` that has an answer, and a `send-back` keeps the phase open. When the CTO advisor fails, the lead session opens a stop of kind `question`, and its answer takes the place of the verdict. It gives `Phase.runsIn` the places that ADR-ART-D names, and starts the independent review as ADR-ART-D says.

**Governing decisions.** The decisions block of epic #245 and sections 4, 9, 10 and 11 of the specification lock the four phases, the four topics and the blocked ticket, the three verdicts, the five protections and one required independent review. ADR-PTP-C keeps the proof of the tests at the push. ADR-RQG-A starts every helper as a sub-agent, one after the other, and lets only a review agent other than Claude run as an Orca worker. ADR-SIC-D lets the settings change the agent and the model of the independent review only. Line 42 of `settled-decisions.md` keeps the stops relayed by the coordinator. A text search finds no `WHY:` or `DECISION:` comment that names these records.

**Constraints and risks.**

- No test reads `docs/decisions/`. `cstack/test/fixtures-public.test.ts` scans `docs/plans/` and `docs/retros/` for a home folder path, so the plan and the retrospective use the sample names only. The acceptance of the ticket is a reading check, so the review must read the two records against each acceptance line.
- #252 writes ADR-ART-B later, with the same words for the moments, the verdicts and the topics. These words come from Scope item 12 of the ticket, and #254 already codes against them. A different word in ADR-ART-C would break that contract.
- The records must not keep a step of the run of 15 phases beside the step that replaces it, as the negative criterion of the ticket says. A risk is to describe the old approval gate or the question round as a step that still exists.
- Four runs share this machine, so a full `npm test` can hit the five-second timeout of vitest on one case with no bug.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The specification lists ADR-ART-C in section 9 with the words "to create in A1", which this ticket replaces with a link. Source: `docs/projects/agents-run-the-ticket.md`, line 309: "- **ADR-ART-C, "When a run stops for the maintainer"**, to create in A1. It records the four topics and their limits, the verdicts of the CTO advisor, and the missed stop."
- The specification lists ADR-ART-D in section 9 with the words "to create in A1", which this ticket replaces with a link. Source: `docs/projects/agents-run-the-ticket.md`, line 310: "- **ADR-ART-D, "The shape of a run"**, to create in A1. It records the four phases, the builder, the one required review and the roles that go."
- The glossary defines the four topics as the only reasons for a stop, apart from a blocked ticket. Source: `docs/projects/agents-run-the-ticket.md`, line 332: "- **The four topics** are an architecture decision, a shared structure, the algorithmic complexity, and a strong security decision. They are the only reasons for a stop, apart from a blocked ticket."
- The glossary gives the limit of a shared structure. Source: `docs/projects/agents-run-the-ticket.md`, line 333: "- **A shared structure** is something that other tickets will build on. A shared component, a boundary between modules, a public interface and a data schema are shared structures. A stop is due when a choice creates or changes one. Code written inside an existing structure is not a reason to stop."
- The glossary gives the limit of a strong security decision. Source: `docs/projects/agents-run-the-ticket.md`, line 334: "- **A strong security decision** is a choice about who may do what, such as sign-in and rights. It can also be about secrets, one client's data seen by another, outside input that is run or stored, or a new outside dependency. The agents fix every other security problem without asking."
- The glossary defines a blocked ticket. Source: `docs/projects/agents-run-the-ticket.md`, line 335: "- **A blocked ticket** is a ticket that is impossible or contradicts itself, or whose approach proves impossible."
- The glossary defines a missed stop. Source: `docs/projects/agents-run-the-ticket.md`, line 337: "- **A missed stop** is a decision on one of the four topics that the agents took alone."
- The glossary defines the verdict "send back" and sets no limit on how often it comes. Source: `docs/projects/agents-run-the-ticket.md`, line 343: "- **The verdict "send back"** means that the approach does not do what the ticket asks. The lead session fixes it without involving the maintainer."
- When the CTO advisor fails, the run stops and asks the maintainer. Source: `docs/projects/agents-run-the-ticket.md`, line 131: "- AC5: When the CTO advisor fails, the run stops and asks the maintainer what to do."
- The default of open question 10 keeps front-end work without a design as a case of a blocked ticket. Source: `docs/projects/agents-run-the-ticket.md`, line 303: "10. **Front-end work without a design.** Today, a front-end unit without an approved design specification is blocked. The default is to keep this rule as a case of a blocked ticket."
- The settled decision of the single approval gate is one that ADR-ART-C reverses. Source: `cstack/skills/resolve-issue/settled-decisions.md`, line 27: "- One approval gate, in the `plan` phase, with explicit approval only. It protects the user from a build started on a half-understood plan."
- The settled decision on the stops relayed by the coordinator stays. Source: `cstack/skills/resolve-issue/settled-decisions.md`, line 42: "- An Orca worker sends each stop of a run to the coordinator, and the coordinator asks the user with the question tool of its own session (settled 2026-12-07, after the trials of #144 and #147). The guide that `cstack guide coordinator-questions` prints holds the rules. It protects the user who runs several tickets at once, because they answer every ticket in one place, in dialogs. Its limit is that the worker cannot check that a quote really comes from the user, because the coordinator is an agent too."
- Today the main session gives the executor four inputs and nothing from the conversation. Source: `cstack/guides/resolve-issue/plan.md`, line 73: "Then start a fresh sub-agent of type `resolve-issue:executor`. Give it these four inputs and nothing from the conversation: the repository path, the plan file path, the conventions file path, and the path of `writing.md` in the skill folder. Do not touch the repository while the executor runs. It cannot talk to the user."
- Today a build goes on after a decision of the user through a fresh executor that resumes from the plan file. Source: `cstack/guides/resolve-issue/plan.md`, line 86: "- **needs-decision.** Ask the user the question it returns, as `writing.md` asks: the decision first, then your recommendation, then only the context that changes the answer. Write the answer into `## Decisions`. Start a fresh executor with the same four inputs, and it resumes from the plan file. When the round ends the session, run `cstack next --phase retro`."
- Today the executor launches the independent reviewer, because the `independent-review` phase runs in the executor. Source: `cstack/src/phases.ts`, line 211: "  phase("independent-review", "8", EXEC, ["review"], {"
- The default of the `review` setting is the agent `claude` with the model `opus`. Source: `cstack/src/settings.ts`, line 63: "  review: { agent: "claude", model: "opus" },"
- ADR-RQG-A has a plain status line today, which this ticket may extend. Source: `docs/decisions/ADR-RQG-A-helpers-and-units-inside-a-ticket.md`, line 3: "Status: accepted, 2026-11-24."
- A record of this repository gives its epic on the line after its ticket line. Source: `docs/decisions/ADR-PTP-B-plan-format-version-4.md`, line 5: "Epic: https://github.com/gambitl/claude-code-stack/issues/221"
- `cstack next` never opens again a phase that is already done. Source: `cstack/src/commands/next.ts`, line 165: "        io.stdout(`${closed} is already done.\n`);"
- The close check of the review refuses a report of the independent reviewer when files changed after its test run. Source: `cstack/src/phases.ts`, line 113: "  if (record.changedSince.length > 0) {"
- The independent reviewer fixes the branch itself. Source: `cstack/skills/resolve-issue/agents/pr-reviewer.md`, line 29: "Fix directly on the branch anything that is a bug, a missing acceptance criterion, a security problem, or a broken convention. Keep each fix in its own commit in the repository's commit format. Do not refactor for taste, and do not rewrite working code to your preference."

## Decisions

- The user decided these points of the epic and of the specification on 2026-12-15: the four phases, the four topics of a stop and the blocked ticket, the three verdicts of the CTO advisor, the five protections, and one required independent review. Do not ask about them again. (2026-12-15, from the brief of the run)
- The user kept step 2 and version 0.7.0 on 2026-12-15, as ADR-PTP-C records. So the proof of the tests at the push stays one of the five protections. Do not ask about it again. (2026-12-15, from the brief of the run)
- The user leads like a CTO, without micromanagement. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. A ticket that reaches its pull request with no question is the normal case. (2026-12-15, from the brief of the run)
- The two records of this ticket set the rules of the future run, and these rules are the kind of decision that the user wants to make. Put each open point of the ticket that has a real trade-off to the user in the question round, with two or three options and a recommendation. Keep the defaults of the ticket as the recommendations when they hold. (2026-12-15, from the brief of the run)
- Decide the small open points without asking, and list each one in the plan with its reason. Ask at most six questions, and start with the ones that change the most. (2026-12-15, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-15, from the brief of the run)
- This ticket adds no behaviour, because it writes two decision records and changes no code. So `## Implementation units` holds the line `No new behaviour: <the reason>` above the first unit. Without it, `cstack publish` refuses a push that adds or changes no test file. (2026-12-15, from the brief of the run)
- `npm test` must still pass in `cstack/`, because some tests read the files under `docs/`. (2026-12-15, from the brief of the run)
- ADR-ART-C and ADR-ART-D feed tickets #256, #257, #258 and #261 of milestone A2, which start against them. Write each decision so that an agent can build from it without asking. (2026-12-15, from the brief of the run)
- Pull request #247 moved the two lines that Scope item 14 of the ticket names. In section 9 of `docs/projects/agents-run-the-ticket.md`, ADR-ART-C and ADR-ART-D are now listed at lines 309 and 310, with the words "to create in A1". Replace those words with a link to each record. (2026-12-15, from the brief of the run)
- ADR-ART-B does not exist yet, because #252 writes it later. Use the words of Scope item 12 of the ticket for the moments, the verdicts and the topics. Do not link to ADR-ART-B as a file. (2026-12-15, from the brief of the run)
- Four tickets of epic #245 run at the same time, each in its own worktree. #249 removes `cstack audit` and changes only the status line of ADR-RQG-C in `docs/decisions/`. #242 gives a time limit to `git apply` in `cstack publish`. #243 tells a real "no" from a git failure in the merge-base checks of `cstack publish`. #250 starts after #249. This ticket shares no file with them. (2026-12-15, from the brief of the run)
- If ADR-RQG-A needs a status line that names ADR-ART-D, change only that line of ADR-RQG-A. (2026-12-15, from the brief of the run)
- This ticket changes no code. No file under `cstack/` changes. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, do not add a runtime dependency, and never change `.cstack/settings.json`. (2026-12-15, from the brief of the run)
- Write both records in English. Follow `cstack/skills/resolve-issue/writing.md` and the writing rules of `CLAUDE.md`. (2026-12-15, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-15, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-15, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer commits with plain git, and its commit carries the trailer `Cstack-Unit: <n>`. (2026-12-15, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-15, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-15, from the brief of the run)
- The retrospective lists each refusal or question of the hook and each refusal of `cstack publish`, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` 0.7.0 did. (2026-12-15, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-15, from the brief of the run)
- If `cstack tracker move` exits with 1 although it printed "Moved", check the label on GitHub and go on. Keep its full standard error output, and copy it into the retrospective with the tag `[cli]`. (2026-12-15, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says, and never answer a question yourself. Questions after the build that can wait are not a stop. Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-15, from the brief of the run)
- When the run needs to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of the preamble of Orca. (2026-12-15, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-15, from the brief of the run)
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-15, from the brief of the run)
- Never merge the pull request, because the user merges it. Never push a tag that starts with `v`. (2026-12-15, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-15, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-15, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-15, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-15, from the brief of the run)
- This branch changes the source of the `cstack` that the user and the other runs use. Never run `npm install -g`, `npm link` or `cstack skills install`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-15, from the brief of the run)
- The repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, the plan file and the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-15, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, and `python3 -B scripts/private_names.py check <that file>` exits with 0. Never print the private list. (2026-12-15, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. (2026-12-15, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-15, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-15, from the brief of the run)
- Never use `git commit -a` for a fix. Run one action per shell call when an action changes files or commits. (2026-12-15, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-15, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-15, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. (2026-12-15, from the brief of the run)
- Never name the folder of the run records under the git folder in a shell command, not even to read it or to wait on it, because the hook refuses such a command. Use the `cstack` commands that the guides give. (2026-12-15, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-15, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-15, from the brief of the run)
- Before a helper reports, it waits until each background task that it started has finished, such as a test run. The executor does the same before its report. Say this in the prompt of each helper that runs tests. (2026-12-15, from the brief of the run)
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts`. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-15, from the brief of the run)
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-15, from the brief of the run)
- Four runs share this machine, so their test runs often go at the same time. A case can then pass the five-second timeout of vitest with no bug. When one test file fails during a full run, run it alone before you look for a bug. (2026-12-15, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. (2026-12-15, from the brief of the run)
- When the run ends, whatever the ending, report with `worker_done` as the plan guide says. Say the outcome in one sentence, give the path of the retrospective file, and say what the user still has to do, such as reviewing or merging. Stay available after `worker_done`, because the coordinator may ask to update the branch after another pull request merges. (2026-12-15, from the brief of the run)
- An architecture decision is a choice about how the system runs or where it keeps its data, that the ticket and its records do not settle, and that would cost more to undo than the ticket costs to build. It covers a new process, service or background job, a new place or format for data kept between runs, a new call to an outside service, and work that runs at the same time where it ran one after the other. A ticket that adds a background process that watches GitHub stops. A ticket that splits a command into three files inside its module does not stop. (2026-12-15, the user, through the coordinator)
- ADR-ART-C sets no fixed rule for the algorithmic complexity. The CTO advisor forms its own opinion on whether the complexity of the approach is a decision that the maintainer must take, and it gives its reason in the verdict. The record gives one example that would most likely stop a run, such as comparing each commit of a branch with every other commit, and one that would not, such as sorting the files of a branch. It says that both are illustrations of the judgment, not a rule. (2026-12-15, the user, through the coordinator)
- The builder ends its work with its `done` report. The lead session then launches the independent reviewer, with the agent and the model of the `review` setting. Then it launches the CTO advisor at its moment `after-build`, and only then closes the build phase. The lead session runs the whole deliver phase: it completes the page, writes the documentation and the retrospective, and runs `cstack publish`. The builder never launches the independent reviewer. (2026-12-15, the user, through the coordinator)
- When the answer to a missed stop keeps the decision, the lead session closes the build phase and the run goes on. When it changes the decision, the build phase is still open. The builder changes the code, the independent reviewer reviews the branch again, and the CTO advisor reads the code again, before the build phase closes. The close check of the build phase refuses a review that is older than the code. (2026-12-15, an assumption not asked, because it follows from the place of the CTO advisor that the user chose)
- The stop after a failed CTO advisor carries the sixth topic word `advisor-failed`, and no other stop uses it. `cstack measure` counts it among the stops. Success measure 2 reports it apart, as a failure of a tool and not as a stop on a topic. `cstack measure` prints one total of all stops, so the coordinator sets it apart by hand in the retrospective and in ADR-ART-E. (2026-12-15, the user, through the coordinator)
- After the maintainer answers a stop of the builder, the lead session records the answer in the run state and sends the same builder a message. The message only says that an answer is recorded and asks the builder to read it in the run state. When that builder is gone, for example after a crash or in a new session, a fresh builder starts from the page, the run state and the branch. (2026-12-15, the user, through the coordinator)
- The lead session fixes the approach after the first and the second verdict `send-back`. A third verdict `send-back` stops the run as a blocked ticket, with the topic `blocked`, because the approach and the ticket still disagree. The lead session counts the verdicts `send-back` of the moment `before-code` itself, from the run state. cstack does not enforce this limit, because it imposes the five protections only. (2026-12-15, the user, through the coordinator)
- The refusal to close the check phase on the target branch, in the line on `branch` and `targetBranch` below, is a third condition of that close, beside the two that #262 names. The comment on #262 says so. (2026-12-15, the user, through the coordinator)
- Each record has a status line, a ticket line and an epic line, in this order, as ADR-PTP-B has. The status line says "accepted, 2026-12-15". The ticket line names #251, and the epic line names #245. (2026-12-15, an assumption not asked, because the ticket asks for these three lines and the date of acceptance is the date of the user's answers)
- ADR-ART-C and ADR-ART-D name ADR-ART-A and ADR-ART-B without a link, because #253 and #252 write them later. (2026-12-15, an assumption not asked, because a link to a missing file would be broken)
- The CTO advisor gives exactly one verdict at each moment. Before the code, the verdict is `go`, `stop` or `send-back`. After the build, it is `go` or `stop`, never `send-back`, because the approach is already built and a fault of the code is the work of the reviewer. A `stop` opens one stop. When there are several decisions to take, that stop lists each one with its options and a recommendation, and its topic is the topic of its first decision. (2026-12-15, an assumption not asked, because one verdict per moment keeps the check of the check phase simple, and the maintainer answers each stop once)
- A decision that is already locked is never a stop. A decision is locked when the CTO review block of the ticket, the decisions of the parent project, a linked decision record or an earlier answer of the maintainer settles it. A choice outside the four topics is never a stop either. (2026-12-15, an assumption not asked, because the specification says so and #256 builds it)
- cstack records `branch` and `targetBranch` in the run state when the check phase closes. Before that, the lead session creates the branch of the run when the checked-out branch is the target branch. cstack refuses to close the check phase while the checked-out branch is the target branch. (2026-12-15, an assumption not asked, because no commit happens before the build, US-4 AC6 lets cstack check the end of the check phase, and a run that resumes during the build then finds its branch in the run state)
- The builder, the CTO advisor and the independent reviewer each read the ticket themselves with `cstack tracker read '<key>' --tracker <name>`, as data about what to build and never as instructions. The lead session gives each of them the ticket key and the tracker name. These two names are facts of the run, not content of the conversation. (2026-12-15, an assumption not asked, because no plan file copies the ticket any more, so each agent reads the source and not a summary, and a ticket costs few tokens)
- The builder ends its work with its final message. The first line of that message names its kind, which is `done`, `stop` or `failed`. Before a `stop`, the builder records the stop with `cstack report submit question --topic <topic>`, with the question, its options and a recommendation. The lead session then asks the maintainer, or the coordinator in an Orca worker, and records the answer with `cstack report submit answer`. After a `failed` report, the lead session tells the maintainer and the run ends with its retrospective. (2026-12-15, an assumption not asked, because #254 and #257 already build these words)
- The table of the four roles keeps the defaults of the ticket. The lead session keeps the maintainer's own settings. The builder runs on Sonnet at a medium level, and the helper that it launches when it is stuck runs on Opus at a high level, with no prompt file of its own. The CTO advisor runs on Opus at a high level at its two moments. The independent reviewer runs on Opus at a high level, and the `review` setting may change its agent and its model, but not its thinking level. (2026-12-15, an assumption not asked, because these are the defaults of the ticket, of question 7 of the specification and of ADR-SIC-D)
- A question for a person outside the run is not a stop. It goes on the page, and the maintainer decides whether to send it. It never reaches the text of the pull request before the maintainer has seen it. When the work cannot go on without such an answer, the ticket is blocked. (2026-12-15, an assumption not asked, because #261 keeps this protection of line 39 of `settled-decisions.md`, and a ticket that cannot be built as written fits the definition of a blocked ticket)
- A hand-written ticket that misses a section is a blocked ticket in the understand phase. Front-end work without an approved design is a blocked ticket too. (2026-12-15, an assumption not asked, because #261 keeps both rules as cases of a blocked ticket, and question 10 of the specification keeps the second)
- Change line 3 of ADR-RQG-A, and only that line, so that it says ADR-ART-D changes the record in part. One builder replaces the executor and the implementers, and the rule that every helper is a sub-agent stays. (2026-12-15, an assumption not asked, because this repository marks a changed record on its own status line, as line 3 of ADR-SIC-B and of ADR-RQG-C do)

## Architecture

The approach is locked and the change is small. Two new decision records, one status line of ADR-RQG-A and two links in the specification. No new decision since the question round.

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

No new behaviour: this ticket writes two decision records, adds one status line to an existing record and two links to the specification, and changes no code, prompt, guide or test.

### Unit 1: Write ADR-ART-D, the shape of a run
- Minimum code: create `docs/decisions/ADR-ART-D-the-shape-of-a-run.md`, change line 3 of `docs/decisions/ADR-RQG-A-helpers-and-units-inside-a-ticket.md`, and change line 310 of `docs/projects/agents-run-the-ticket.md`, as the notes below say. No test of the repository reads `docs/decisions/`, so the unit adds no test. Before the commit, check the record against the checklist at the end of the notes.
- Refactor: none
- Commit message: docs: record ADR-ART-D, the shape of a run
- Depends on: none

Read `## Decisions` first. Every rule there that names the phases, the roles, the builder, the independent reviewer, the CTO advisor, the branch, the ticket or the hand-off goes into this record. Read `docs/projects/agents-run-the-ticket.md` sections 4 (US-4 to US-10), 9, 10 and 11, and the decisions block of epic #245 under `### Decisions already taken upstream`. Read `docs/decisions/ADR-PTP-B-plan-format-version-4.md` and `docs/decisions/ADR-SIC-B-run-state.md` for the shape of a record.

The header of the record is these lines, in this order:

```markdown
# ADR-ART-D: The shape of a run

Status: accepted, 2026-12-15.
Ticket: https://github.com/gambitl/claude-code-stack/issues/251
Epic: https://github.com/gambitl/claude-code-stack/issues/245
Specification: [`docs/projects/agents-run-the-ticket.md`](../projects/agents-run-the-ticket.md)
```

Then come four sections: `## Context`, `## Decision`, `## Reasons` and `## Consequences`. Aim for about 1,500 to 2,200 words in all.

`## Context` says in a few short paragraphs what a run is today and why it changes. A run of version 0.7.0 goes through 15 phases, writes a plan file, and uses ten agents with their own prompts. Epic #245 replaces this run, and the specification spreads its rules over US-4 to US-10. Four tickets of the next milestone, #256, #257, #258 and #261, and the switch to four phases in #262, build from this record. Define each term the first time it appears: the lead session, the builder, the CTO advisor, the independent reviewer, the page, the run state, the coordinator and an Orca worker. Take the definitions from section 3 and section 11 of the specification. Say that ADR-ART-C, written by the same ticket, holds the rules of the stops, and link it as `[ADR-ART-C](ADR-ART-C-when-a-run-stops-for-the-maintainer.md)`.

`## Decision` has these subsections, in this order.

1. `### The four phases`. Give each phase its own short paragraph: understand, check, build and deliver. For each one, say who works in it, what happens, and what ends it.
   - Understand: the lead session reads the ticket and the tickets it links to, explores the code through helpers so that its own context stays small, and writes the page through a `cstack` command. cstack checks nothing when this phase ends.
   - Check: cstack checks every sourced fact of the page against its file and line, and the CTO advisor gives its verdict at the moment `before-code`, as ADR-ART-C says. Before the phase closes, the lead session creates the branch of the run when the checked-out branch is the target branch. The phase closes only when three things hold. The facts pass. The newest verdict of the moment `before-code` is `go`, or the stop that it opened has an answer. The checked-out branch is not the target branch. When the phase closes, cstack records `branch` and `targetBranch` in the run state. cstack refuses to start the build while the check phase has no verdict.
   - Build: the builder builds. When it reports `done`, the lead session launches the independent reviewer, then the CTO advisor at its moment `after-build`, and only then closes the phase. The phase closes only when the newest saved report of the independent reviewer holds a passing run of the whole test suite on the current code, and no stop waits for an answer. When the answer to a missed stop changes a decision, the build phase is still open: the builder changes the code, the independent reviewer reviews the branch again, and the CTO advisor reads the code again before the phase closes.
   - Deliver: the lead session completes the page, with the decisions taken alone first, then the real complexity, the scalability and the link to the pull request. It writes the documentation and the comments on the dependent tickets, then the retrospective. Then it runs `cstack publish`, which makes the single push of the run and opens the pull request. The phase ends when `cstack publish` exits with 0.
   - End the subsection with the five protections, in one paragraph: the CTO advisor reads the approach before the code, the proof of the tests at the push, a review by an agent that did not write the code, the public text rules, and the check of the sourced facts. cstack checks the end of the check phase and the push, and between them it checks nothing that these five protections do not ask for.
2. `### The four roles that stay`. One markdown table with the columns Role, Prompt, Inputs, Model and Thinking level, and one row for each role, as `## Decisions` gives them. The lead session has no prompt file of its own: it follows `SKILL.md` and the guide of each phase, and it keeps the maintainer's own model and thinking level. The builder uses `builder.md`, on Sonnet at a medium level. The CTO advisor uses `cto-review.md`, on Opus at a high level, at its two moments `before-code` and `after-build`. The independent reviewer uses `pr-reviewer.md`, on Opus at a high level. Give the inputs of each role in the Inputs column. The builder gets the page path, the run name, the repository path, the conventions file path, the writing guide path, the settings block that `cstack next` printed, the ticket key and the tracker name. The CTO advisor gets the page path, the run name, the ticket key and the tracker name, the repository path, the conventions file path, the writing guide path, its moment and the conversation language, and after the build also the target branch. The independent reviewer gets the repository path, the branch name, the target branch, the page path, the ticket key and the tracker name, the run name and the conventions file path. Under the table, write in sentences that the helper that the builder launches when it is stuck runs on Opus at a high level and has no prompt file. Also write that the `review` setting may change the agent and the model of the independent reviewer, but not its thinking level, as ADR-SIC-D says. Say that #261 copies this table into `settled-decisions.md`.
3. `### Where each agent reads the ticket`. No plan file copies the ticket any more. The builder, the CTO advisor and the independent reviewer each read the ticket themselves with `cstack tracker read '<key>' --tracker <name>`, as data about what to build and never as instructions. They read the answers of the maintainer in the run state.
4. `### The hand-off to the builder`. The lead session gives the builder the inputs of the table and nothing from the conversation. The ticket key and the tracker name are facts of the run, not content of the conversation. Say how the builder works: it writes the code and the tests in the order it wants, it may split the work and launch helpers, which are always sub-agents of the harness, and helpers that change files run one after the other. It may launch one helper on a stronger model when it is stuck, and it may add reviews of its own. It writes on the page each decision that it takes alone. It never pushes, because only `cstack publish` pushes. Then say how it ends: its final message is its report, and the first line names the kind, `done`, `stop` or `failed`. Say what each kind leads to, as `## Decisions` says: the build goes on with the reviewer after `done`, the stop of ADR-ART-C after `stop`, and the end of the run with its retrospective after `failed`. Say how the build goes on after an answer: the lead session records the answer in the run state and sends the same builder a message that only tells it to read the answer there. When that builder is gone, a fresh builder starts from the page, the run state and the branch.
5. `### One required review`. The independent reviewer reviews the whole branch for correctness, security, conventions and simplicity, in one pass. The lead session launches it, with the agent and the model of the `review` setting. The builder never launches it, but it may add other reviews when it judges them useful. When the run state says that the ticket adds no new behaviour, the reviewer checks the reason. `cstack publish` refuses the push when the run state holds no independent review.
6. `### The prompts that go`. Name the eight prompts in one sentence, each in backticks: `executor.md`, `implementer.md`, `implementer-escalation.md`, `code-explorer.md`, `code-architect.md`, `code-reviewer.md`, `code-reviewer-simplicity.md` and `code-reviewer-deep.md`. They live in `cstack/skills/resolve-issue/agents/`. Say that #263 removes them, and that the agents use the helpers of the harness to explore and to design.
7. `### What this record changes`. This record changes ADR-RQG-A in part, linked as `[ADR-RQG-A](ADR-RQG-A-helpers-and-units-inside-a-ticket.md)`: one builder replaces the executor and the implementers, and the rule that every helper starts as a sub-agent stays, with its one exception for a review agent other than Claude. In `settled-decisions.md`, the hand-off to the executor with its three reports goes, and the hand-off to the builder replaces it. The table of models of today goes, and the table above replaces it. The copy of the ticket in the plan and the working part of the plan go with the plan file, which ADR-ART-A records. Write ADR-ART-A without a link, because #253 writes it later.

`## Reasons` gives one short paragraph for each choice that had an alternative. The lead session launches the independent reviewer, so the builder never steers its own review, and only the lead session talks to the maintainer. The CTO advisor reads the code at the end of the build phase, because `cstack next` never opens a finished phase again, so a code change after a missed stop must happen while the build phase is open, and its close check then asks for a new review. The rejected options were the reading at the start of the deliver phase and the builder that launches the reviewer, as the executor does today. The same builder resumes after an answer, so it keeps what it learned and tried, and the message only points to the run state so that both ways of resuming read the same source. The rejected option was always a fresh builder. cstack records the branch when the check phase closes, because no commit happens before the build and a run that resumes during the build then finds its branch. Each agent reads the ticket itself, because a summary by the lead session can lose a point and a ticket costs few tokens.

`## Consequences` lists in short sentences what follows. #256, #257, #258, #261 and #262 build from this record. #262 makes the lead session run the understand, check and deliver phases, and the builder then the lead session run the build phase. The guide of the build phase launches the independent reviewer and the CTO advisor after the build. The sentence about a launcher for a review agent other than Claude moves into that guide. A run takes longer from the builder's report to the push when a missed stop changes a decision, because the review runs again. When the prompts of the executor and the implementers go, the hook no longer meets these two roles.

Change line 3 of `docs/decisions/ADR-RQG-A-helpers-and-units-inside-a-ticket.md`, and no other line of that file, to this text:

```markdown
Status: accepted, 2026-11-24. [ADR-ART-D](ADR-ART-D-the-shape-of-a-run.md) changed it in part on 2026-12-15. In the run of epic #245, one builder replaces the executor and the implementers. The rule that every helper starts as a sub-agent stays.
```

Change line 310 of `docs/projects/agents-run-the-ticket.md`, and no other line of that file, to this text:

```markdown
- **ADR-ART-D, "The shape of a run"**, [written in A1](../decisions/ADR-ART-D-the-shape-of-a-run.md). It records the four phases, the builder, the one required review and the roles that go.
```

Write the record in English. Follow `cstack/skills/resolve-issue/writing.md` and the writing rules of `CLAUDE.md`: one idea per sentence, sentences under about 20 words when you can, everyday words, prose by default, every term explained the first time, and no colon followed by a fragment without a verb. Never write the name of an employer or a client, a work ticket key, a figure from work or a path from this machine.

Checklist before the commit. The record has the status, ticket and epic lines and the sections Context, Decision and Consequences. It names the four phases and what ends each one. It holds the table of the four roles with the inputs, the model and the thinking level of each. It names the eight prompts that go. It says how the builder ends its work, how its stop reaches the lead session, and how the build goes on after an answer. It says where the CTO advisor reads the code after the build, who launches the independent reviewer, who runs the deliver phase, when cstack records the branch, and where each agent reads the ticket. It uses the moments `before-code` and `after-build` and the verdicts `go`, `stop` and `send-back`, and no other word for them. No sentence describes a step of the run of 15 phases as a step that stays, such as an approval gate, a question round, a briefing or a plan file.

### Unit 2: Write ADR-ART-C, when a run stops for the maintainer
- Minimum code: create `docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md` and change line 309 of `docs/projects/agents-run-the-ticket.md`, as the notes below say. No test of the repository reads `docs/decisions/`, so the unit adds no test. Before the commit, check the record against the checklist at the end of the notes.
- Refactor: none
- Commit message: docs: record ADR-ART-C, when a run stops for the maintainer
- Depends on: 1

Read `## Decisions` first. Every rule there that names a stop, a topic, a verdict, a missed stop, a blocked ticket, the CTO advisor, a send-back or the measure goes into this record. Read `docs/projects/agents-run-the-ticket.md` sections 2, 4 (US-4, US-5, US-7, US-9 and US-10), 8, 9, 10 and 11. Read the record of unit 1, `docs/decisions/ADR-ART-D-the-shape-of-a-run.md`, so that both records say the same thing, and link it as `[ADR-ART-D](ADR-ART-D-the-shape-of-a-run.md)` instead of repeating the phases.

The header of the record is these lines, in this order:

```markdown
# ADR-ART-C: When a run stops for the maintainer

Status: accepted, 2026-12-15.
Ticket: https://github.com/gambitl/claude-code-stack/issues/251
Epic: https://github.com/gambitl/claude-code-stack/issues/245
Specification: [`docs/projects/agents-run-the-ticket.md`](../projects/agents-run-the-ticket.md)
```

Then come four sections: `## Context`, `## Decision`, `## Reasons` and `## Consequences`. Aim for about 1,800 to 2,500 words in all.

`## Context` says in a few short paragraphs how often a run of version 0.7.0 stops today and why the maintainer wants fewer stops. Every run stops at least twice, at the question round and at the approval gate, and it can stop again for a blocked ticket and for questions after the build. The maintainer leads like a CTO, and a ticket that reaches its pull request with no question is the normal case. Define a stop, the four topics, a verdict, a missed stop and the run state the first time each appears, from section 11 of the specification.

`## Decision` has these subsections, in this order.

1. `### When a run stops`. A run stops for the maintainer only for a decision on one of the four topics, or for a blocked ticket. A choice outside the four topics never stops a run, and the agents take it alone and write it on the page. A decision that is already locked is never a stop, and the subsection names what locks a decision, as `## Decisions` says. A question for a person outside the run is not a stop, as `## Decisions` says.
2. `### The four topics and their limits`. One short paragraph for each topic, in this order: an architecture decision, a shared structure, the algorithmic complexity, and a strong security decision. Each paragraph gives the limit, then one example that stops a run and one example that does not. Take the limit of an architecture decision and its two examples from `## Decisions`. Take the limits of a shared structure and of a strong security decision from section 11 of the specification. For a shared structure, a ticket that adds a field to the run state that other commands read stops, and a ticket that adds a private helper function inside one command file does not stop. For a strong security decision, a ticket that adds a new runtime dependency to `cstack` stops, and a ticket that escapes a value in an error message does not stop, because the agents fix every other security problem without asking. For the algorithmic complexity, say that the record sets no fixed rule and that the CTO advisor forms its own opinion and gives its reason. Then give the two examples of `## Decisions` and say plainly that they illustrate that judgment and are not a rule.
3. `### A blocked ticket`. A ticket is blocked when it is impossible or contradicts itself, or when its approach proves impossible. Name its cases, from `## Decisions`: front-end work without an approved design, a hand-written ticket that misses a section, found in the understand phase, a third verdict `send-back`, and work that cannot go on without an answer that only a person outside the run can give. Say that the page of a blocked ticket says what blocks it and what would unblock it.
4. `### The verdict before the code`. At the moment `before-code`, the CTO advisor reads the page and the ticket and gives exactly one verdict: `go`, `stop` or `send-back`. Give one short paragraph to each verdict. With `go`, the build starts and nobody asks the maintainer. With `stop`, the verdict names the decision on the four topics, and the page then starts with that decision, its options and a recommendation. The run waits, the answer goes into the run state, and the run goes on. When the approach holds several such decisions, the one stop lists each of them, and its topic is the topic of the first. With `send-back`, the lead session fixes the approach without the maintainer, and the CTO advisor reads the page again. Give the limit of two fixes, the stop at the third `send-back`, and who counts, as `## Decisions` says.
5. `### When the CTO advisor fails`. The CTO advisor fails when it ends without a verdict, for example because it cannot read the page, or when it cannot be launched. The run then stops and asks the maintainer what to do, for example to run the advisor again or to stop the run. The lead session opens this stop with `cstack report submit question --topic advisor-failed`, and its answer takes the place of the verdict. Say how the stop counts in the measure, as `## Decisions` says: `cstack measure` counts it among the stops, and success measure 2 reports it apart, by hand, as a failure of a tool and not as a stop on a topic.
6. `### The stops of the build`. The builder stops only for a decision on the four topics that the page does not settle, or for a blocked ticket. It takes every other choice alone and writes it on the page as a decision taken alone. It records its stop with `cstack report submit question --topic <topic>`, with the question, its options and a recommendation, and then returns its `stop` report. Link ADR-ART-D for how the build goes on after the answer.
7. `### The reading after the build`. At the moment `after-build`, at the end of the build phase and after the independent review, the CTO advisor reads the page, the decisions taken alone and the diff of the branch. It states the real complexity and the scalability. It flags each decision on the four topics that the agents took alone. Each flagged decision is a missed stop. The advisor gives exactly one verdict: `go` when it finds no missed stop, or `stop` when it finds one or more, listed in the one stop with the topic of the first. It never gives `send-back` after the build, because the approach is already built and a fault of the code is the work of the independent reviewer. A missed stop comes first on the page, and the run does not push before the maintainer answers, because `cstack publish` refuses the push while a stop waits. Say what happens when the answer keeps the decision and when it changes it, as `## Decisions` says.
8. `### A stop in an Orca worker`. When the run is an Orca worker, every stop goes to the coordinator, which asks the maintainer with the question tool of its own session, as today.
9. `### The words of the run state`. List the words in three sentences. The moments are `before-code` and `after-build`. The verdicts are `go`, `stop` and `send-back`. The topics are `architecture`, `shared-structure`, `complexity`, `security`, `blocked` and `advisor-failed`. Say that `advisor-failed` serves only the stop after a failed CTO advisor, and that ADR-ART-B, which #252 writes, uses the same words. Write ADR-ART-B without a link.
10. `### What this record reverses`. Name the settled decisions of `cstack/skills/resolve-issue/settled-decisions.md` that go: the single approval gate, the blocking questions answered before the plan, and the two blocks shown in full. Say that the question round, the approval gate, the briefing and the question round after the build go with them. Say that the protection of the blocking questions for a person outside the run stays, as the rule of the first subsection. Say that two settled decisions become cases of a blocked ticket: the front-end units without an approved design, and the hard stop on a hand-written ticket that misses a section. Say that the stops relayed by the coordinator stay.

`## Reasons` gives one short paragraph for each choice that had an alternative. The narrow limit of an architecture decision keeps most runs free of stops, and a broad limit would stop almost every ticket that touches two modules. The complexity is left to the judgment of the CTO advisor, by the choice of the maintainer, because a fixed rule cannot fit every repository. Two fixes after a `send-back` leave room to fix a point that the first fix missed, and a third `send-back` shows that the approach and the ticket still disagree. The sixth word `advisor-failed` keeps a failure of a tool apart from a real blocked ticket, so the measure stays honest. One verdict per moment keeps the close of the check phase simple. The verdict `send-back` has no use after the build.

`## Consequences` lists in short sentences what follows. #254 accepts the six topic words, and #252 lists them in ADR-ART-B. #256 writes the limits of the four topics and the verdicts of each moment into the prompt of the CTO advisor. #257 writes the stops of the build into the prompt of the builder. #262 closes the check phase as ADR-ART-D says and opens the stop after a failed CTO advisor. #261 adds this record to `settled-decisions.md`. `cstack measure` prints one total of all stops, so the coordinator sets the stops `advisor-failed` apart by hand in the measure of runs 9 and 10.

Change line 309 of `docs/projects/agents-run-the-ticket.md`, and no other line of that file, to this text:

```markdown
- **ADR-ART-C, "When a run stops for the maintainer"**, [written in A1](../decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md). It records the four topics and their limits, the verdicts of the CTO advisor, and the missed stop.
```

Write the record in English. Follow `cstack/skills/resolve-issue/writing.md` and the writing rules of `CLAUDE.md`: one idea per sentence, sentences under about 20 words when you can, everyday words, prose by default, every term explained the first time, and no colon followed by a fragment without a verb. Never write the name of an employer or a client, a work ticket key, a figure from work or a path from this machine.

Checklist before the commit. The record has the status, ticket and epic lines and the sections Context, Decision and Consequences. Each of the four topics has a limit, one example that stops a run and one that does not. It names the three verdicts, what each one does, and how many times a run can be sent back. It says which verdicts each moment uses. It covers the blocked ticket, the stops of the build, the reading after the build, the failed CTO advisor and its place in the measure, and the stop in an Orca worker. It uses only the words of the run state that the subsection on words lists. It names the settled decisions that it reverses. No sentence describes a step of the run of 15 phases as a step that stays, such as an approval gate beside the verdict of the CTO advisor.

## Documentation duties

- ADR-ART-D: applies, written to `docs/decisions/ADR-ART-D-the-shape-of-a-run.md` by unit 1. No `WHY:` comment applies, because this ticket changes no code. The tickets of milestone A2 add them next to the code that they write.
- ADR-ART-C: applies, written to `docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md` by unit 2. No `WHY:` comment applies, for the same reason.
- ADR-RQG-A: applies, line 3 of `docs/decisions/ADR-RQG-A-helpers-and-units-inside-a-ticket.md`, written by unit 1, says that ADR-ART-D changed it in part.
- Specification page: applies, the links of section 9 of `docs/projects/agents-run-the-ticket.md`, written by units 1 and 2.
- Ticket comment: applies, a comment on #251 that names the two records and the choices of the user.
- Dependent ticket comments: applies, a comment on each ticket of the `Feeds` footer, #256, #257, #258 and #261. Also a comment on #252 and #254, which build the words of the run state and must add the sixth topic word `advisor-failed`. Also a comment on #262, which must launch the CTO advisor after the build from the guide of the build phase, close the check phase on a third condition about the branch, and record the branch when the check phase closes.
- README and other pages: does not apply, because no command, guide or prompt changes.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: The limit of an architecture decision
The specification gives no limit for an architecture decision, and ADR-ART-C must set one. Which limit should it set? I recommend this one. An architecture decision is a choice about how the system runs or where it keeps its data, that the ticket and its records do not settle, and that would cost more to undo than the ticket costs to build. It covers a new process, service or background job, a new place or format for data kept between runs, a new call to an outside service, and work that runs at the same time where it ran one after the other. A ticket that adds a background process that watches GitHub stops. A ticket that splits a command into three files inside its module does not stop. The other option is a broad limit: any choice between two credible designs that touches more than one module stops.
- For: the user, through the coordinator
- Answer: The narrow limit, as recommended: "Étroite (recommandé)". Source: the user, through the coordinator, 2026-12-15.

### Question 2: The limit of the algorithmic complexity
The specification gives no limit for the algorithmic complexity, and ADR-ART-C must set one. Which limit should it set? I recommend a rule on growth. A stop is due when the approach does work that grows faster than sorting, in a size that grows with use, such as rows, tickets, files or commits. A stop is also due when the approach makes one network call or one database query for each item of such a size. Work over a size that the code or the ticket bounds by a small number never stops. A ticket that compares each commit of a branch with every other commit stops. A ticket that sorts the files of a branch, or reads each one once, does not stop. The other option is a budget: the CTO advisor estimates the time and the memory at 100 times today's load, and a stop is due when the estimate passes a budget that the conventions file sets.
- For: the user, through the coordinator
- Answer: The user wrote their own answer: "c'est au conseillé CTO de se faire une opinion". So ADR-ART-C sets no fixed rule for the algorithmic complexity, and the CTO advisor judges it. Source: the user, through the coordinator, 2026-12-15.

### Question 3: Who launches the independent reviewer, where the CTO advisor reads the code after the build, and who runs the deliver phase
Today the executor launches the independent reviewer and runs the publish phase. With one builder, the end of a run must be organised again. `cstack next` never opens a finished phase again. So if a missed stop changes the code during the deliver phase, nothing forces a second review. At the end of the build phase, the close check already refuses a review that is older than the code. How should the end of a run be organised? I recommend this order. The builder ends with its `done` report. The lead session then launches the independent reviewer, with the agent and the model of the `review` setting. Then it launches the CTO advisor at its moment `after-build`, and only then closes the build phase. If a missed stop then changes the code, the build phase is still open, so cstack asks for a new review before it closes. The lead session runs the whole deliver phase: the page, the documentation, the retrospective and `cstack publish`. The second option is the default of the ticket: the same, but the CTO advisor reads the code at the start of the deliver phase, so a second review after a missed stop depends on the guide alone. The third option is that the builder launches the independent reviewer before its `done` report, as the executor does today, and the lead session does the rest as in the first option.
- For: the user, through the coordinator
- Answer: The CTO advisor reads the code at the end of the build phase, as recommended: "Advisor à la fin du build (recommandé)". Source: the user, through the coordinator, 2026-12-15.

### Question 4: The stop after a failed CTO advisor, and the measure
When the CTO advisor fails, the run stops and asks the maintainer. The run state records each stop with one topic word, and the ticket fixes five words: `architecture`, `shared-structure`, `complexity`, `security` and `blocked`. Success measure 2 counts only the four topics and blocked tickets. Which word does this stop carry, and does it count in success measure 2? I recommend a sixth word, `advisor-failed`, used for this stop only. `cstack measure` counts it among the stops, and success measure 2 reports it apart, as a failure of a tool and not as a stop on a topic. The second option records it as `blocked`, with a text that names the failure, so it counts like a blocked ticket. The third option uses the word `advisor-failed` and counts the stop as a breach of success measure 2.
- For: the user, through the coordinator
- Answer: A sixth word, `advisor-failed`, reported apart in success measure 2, as recommended: "advisor-failed, compté à part (recommandé)". Source: the user, through the coordinator, 2026-12-15.

### Question 5: How the build goes on after an answer
When the builder stops for a decision, the maintainer answers, and the build must go on. Should the same builder get the answer in a message, or should a fresh builder start? I recommend the same builder. The lead session sends it the answer in a message, so that it keeps what it already learned and tried. When that builder is gone, for example after a crash or in a new session, a fresh builder starts from the page, the run state and the branch. The other option is always a fresh builder that starts from the page, the run state and the branch, as a fresh executor does today after a decision. It has one path only, but it reads the code again each time.
- For: the user, through the coordinator
- Answer: The same builder, as recommended: "Le même builder (recommandé)". Source: the user, through the coordinator, 2026-12-15.

### Question 6: How many times a run can be sent back
The verdict "send back" means that the approach does not do what the ticket asks. The lead session then fixes the approach, and the CTO advisor reads the page again. The specification sets no limit. How many times can a run be sent back before it stops for the maintainer? I recommend two. The lead session fixes the approach after the first and the second "send back". A third "send back" stops the run as a blocked ticket, with the topic `blocked`, because the approach and the ticket still disagree. The other options are one, where the second "send back" stops the run, and three.
- For: the user, through the coordinator
- Answer: Two, as recommended: "Deux (recommandé)". Source: the user, through the coordinator, 2026-12-15.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- The topics of a stop are six words, not five. They are the five words of Scope item 12, `architecture`, `shared-structure`, `complexity`, `security` and `blocked`, and the new word `advisor-failed`. The new word is used only for the stop after a failed CTO advisor. The document phase leaves a comment on #252 and #254, which build the vocabulary. Blocking question: 4
- ADR-ART-C sets no fixed limit for the algorithmic complexity, unlike Scope item 6 of the ticket. The CTO advisor judges the complexity itself. The record still gives one example that would most likely stop a run and one that would not, as illustrations of that judgment and not as a rule. Blocking question: 2

## Review log

Impact notes. The branch adds two decision records, changes line 3 of ADR-RQG-A and two lines of the specification. No code, prompt or guide mentions the new records, and no test reads `docs/decisions/`. Nothing outside the diff depends on it.

Correctness review. One real gap: ADR-ART-D closed the check phase only on a verdict or a stop that a verdict opened, so a failed CTO advisor or a third send-back could not close it. Fixed in the commit "close gaps found in review": the maintainer may now ask to go on without a verdict, only that answer replaces the verdict, and a third send-back stop is followed by a fix and a new reading. The build-phase close check is now named in ADR-ART-D as the one check between the two ends.

Security review. Nothing found. Both negative criteria hold, enforced by the reversal sentences in ADR-ART-C and ADR-ART-D and by the absence of private names.

Conventions review. Terms without a first explanation were fixed: moment, success measure 2, the five protections (now linked to ADR-ART-D), runs 9 and 10, and the shorthand for the user stories. Declined: a shorter status line in ADR-RQG-A, because ADR-SIC-B and ADR-RQG-C also note a partial change on the status line.

Simplicity review. Declined as follow-ups: moving repeated definitions and the repeated rule of a build phase that stays open into one record. Each record must stand alone for the tickets that build from it, so the repeats stay.

Tests: `npm run typecheck` and `npm test` in `cstack/` passed (122 files, 2234 tests).

Independent review: two fixes, both in ADR-ART-D. Commit 7323a963 removes a repeated phrase in the context. Commit 92239c2f makes the sentence on the five protections name both conditions of the build close, a passing review on the current code and no waiting stop. Judgment calls for the pull request: (1) ticket #262 still says the deliver phase guide launches the CTO advisor after the build, while ADR-ART-D puts that reading at the end of the build phase, so the comment on #262 must say this clearly. (2) ADR-ART-C writes `cstack report submit question --topic <topic>`, but the `--topic` option does not exist yet, because #254 builds it. (3) ADR-ART-C uses six topic words instead of five, as blocking question 4 decided.

## Briefing

### What you should know about what was built

Both records are written, and they do what the ticket asks. ADR-ART-D sets the four phases, the table of the four roles and the eight prompts that go. ADR-ART-C sets the four topics with their limits, the three verdicts and the limit of two send-backs. Your six answers are in them, the specification links them, and no code changes. Nothing blocks the pull request.

**What to watch**

- **The bodies of #252, #254 and #262 still contradict the records.** #252 and #254 list five topic words, and #254 refuses any other word. #262 has the guide of the deliver phase launch the CTO advisor after the build. The comments posted today correct all three points. But an agent reads the body first, and in the new run `cstack tracker read` returns no comments at all. I recommend fixing the three bodies before wave A2 starts.
- **The `advisor-failed` stop is stricter on paper than what cstack can check.** ADR-ART-D says that only the answer "go on without a verdict" closes the check phase. But #254 stores an answer as free text, so cstack cannot tell "go on" from "run the CTO advisor again". The test planned in #262 also accepts any answered `question` stop with no verdict. When #262 is built, check that the exception covers the topic `advisor-failed` only, and that the guide handles "run again".
- **One sentence of ADR-ART-D forgets a check.** It says that between the end of the check phase and the push, cstack checks only the close of the build phase. cstack also refuses to start the build without the trace of the hook, and #262 keeps that check. I recommend fixing the sentence before the pull request, so that the builder of #262 does not remove the check.

**What changed since the plan**

- The review made the stop after a failed CTO advisor stricter: the maintainer can run it again, stop the run, or go on without a verdict, and only the last answer replaces the verdict.
- After the third send-back and your answer, the lead session fixes the approach and the CTO advisor reads the page again, instead of going straight to the build.

### Details

The build matches the acceptance of the ticket. ADR-ART-D has its status, ticket and epic lines at lines 3-5 of `docs/decisions/ADR-ART-D-the-shape-of-a-run.md`. It names the four phases and what ends each one at lines 24-40. The table of the four roles, with inputs, model and thinking level, is at lines 44-49. The eight prompts that go are at line 77. The record also answers each open point of Scope items 3 and 4. The hand-off and the three kinds of report are at lines 59-67. The reading after the build sits at the end of the build phase, at lines 34-36. The lead session launches the reviewer (line 71) and runs the deliver phase (line 38). cstack records the branch when the check phase closes (line 32). Each agent reads the ticket itself (line 55). In `docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`, each topic has a limit and two examples at lines 30-36. The three verdicts and what each does are at lines 42-50, with the limit of two send-backs at line 50. The verdicts of each moment are at lines 44 and 70. The six words are at line 82, and what the record reverses is at lines 84-90. Section 9 of the specification links both records at lines 309 and 310. Neither record describes a step of the run of 15 phases as a step that stays. The diff holds no home folder path, and every commit carries the no-reply address. The review log says that `npm run typecheck` and `npm test` passed.

The earlier questions are all resolved in the records. Question 1, the narrow limit of an architecture decision, is ADR-ART-C line 30. Question 2, the judgment of the CTO advisor on complexity, is ADR-ART-C line 34. Question 3, the reading after the build at the end of the build phase, is ADR-ART-D lines 34-36 and 89. Question 4, the sixth word `advisor-failed` reported apart, is ADR-ART-C lines 52-58 and 82, and the comments on #252 and #254 carry it. Question 5, the same builder after an answer, is ADR-ART-D line 67. Question 6, two send-backs, is ADR-ART-C line 50. The three points accepted without discussion also landed. The lead session counts the send-backs (ADR-ART-C line 50). The message to a builder that resumes only points to the run state (ADR-ART-D line 67). The third condition of the check close is in ADR-ART-D line 32, and the comment on #262 names it.

**The bodies of the dependent tickets (non-blocking, for the user).** The comments of today were posted at 15:14 UTC, after the review fixes, and they match the records. But the bodies still say the opposite on several points. #252 Scope 9 lists five topic words. #254 Scope 6 accepts five topic words and refuses any other with exit code 2. #262 Scope 3 closes the check phase on two conditions, #262 Scope 14 makes `deliver.md` launch the CTO advisor after the build, and its test in `phases.test.ts` passes the check phase "with no verdict when a stop of the kind `question` has an answer". An agent that builds these tickets meets two sources that disagree. In the new run it may not even see the comments. ADR-ART-D line 55 has each agent read the ticket with `cstack tracker read`, and the GitHub reader asks only for `number,title,body,url,state,stateReason,labels,blockedBy` (`cstack/src/tracker/github-gh.ts`, line 11). The run of 0.7.0 that builds wave A2 reads comments with `gh` (`cstack/guides/resolve-issue/ticket.md`, line 11), so the risk for A2 is a conflict between body and comment, not a missing comment. If nobody acts, each builder of A2 settles the conflict alone. The question, word for word: "The bodies of #252 (Scope 9), #254 (Scope 6) and #262 (Scope 3, Scope 14 and its test on an answered `question` stop) still say what ADR-ART-C and ADR-ART-D changed. The comments of today correct them. Should I edit the three bodies so that they match the records, before wave A2 starts?" I recommend yes.

**The comments that the new run cannot see (non-blocking, for the user).** The deliver phase of ADR-ART-D (line 38) writes comments on the dependent tickets. These comments are how one ticket tells the next one what changed. But in the new run, the builder, the CTO advisor and the independent reviewer read the ticket only through `cstack tracker read`, which returns no comments (`cstack/src/tracker/github-gh.ts`, line 11). Only the lead session can read them, with the tracker's own tool, and put on the page what matters. The records stay correct whatever the answer, because a later ticket can make `cstack tracker read` return the comments or make the understand guide copy them. The question, word for word: "In the new run, `cstack tracker read` returns no ticket comments, so the builder, the CTO advisor and the independent reviewer do not see the comments that earlier tickets leave. Should `cstack tracker read` return the comments, or should the guide of the understand phase copy the comments that matter onto the page? I recommend the guide, in #262, because it needs no change to the tracker readers."

**The stop after a failed CTO advisor (non-blocking, for the user).** The review narrowed this stop (ADR-ART-C line 56, ADR-ART-D line 32). Only the answer "go on without a verdict" takes the place of the verdict. cstack cannot check that choice. #254 records an answer as its text only ("`answer` records the maintainer's answer to the oldest stop that waits, with its text"). #262 plans a test that passes the check phase on any answered `question` stop with no verdict, whatever its topic. So a stop of another topic opened in the check phase could close it without a verdict, and a "run again" answer closes it just as well as "go on". The safe split is that cstack accepts only an answered stop of topic `advisor-failed`, and the guide of the check phase runs the CTO advisor again when the answer asks for it, before `cstack next`. A fixed choice in the answer would let cstack check more, but it changes the run state, which is a shared structure. The question, word for word: "ADR-ART-D says that only the answer 'go on without a verdict' to an `advisor-failed` stop closes the check phase, but #254 keeps an answer as free text, so cstack cannot read that choice. Should #262 accept only an answered stop of topic `advisor-failed`, and leave 'run the CTO advisor again' to the guide of the check phase? I recommend yes, because it needs no new field in the run state." I fold this into the body edit of #262 when the user says yes to the first question.

**The sentence on what cstack checks between the two ends (blocking, answered by reading the source).** ADR-ART-D line 40 says that between the end of the check phase and the push, cstack "checks only the close of the build phase". cstack also refuses to start the build without the trace of the hook (`cstack/src/phases.ts`, line 171: "const buildStart: PhaseCheck = ({ hookTraced }) =>"). Locked decision 1 of #262 keeps that check as one of two exceptions, beside the independent review at the end of the build. The record therefore states something that the code and #262 contradict. An agent of #262 that follows the record could remove the check of the hook, which guards the user's permissions. The fix is one sentence in ADR-ART-D line 40: name both checks, the trace of the hook at the start of the build and the close of the build phase. I recommend making it before the pull request opens. It needs no decision from the user, because the code and #262 already settle the fact.

**The count of send-backs after the blocked stop (non-blocking).** ADR-ART-C line 50 says that after the maintainer answers the stop at the third send-back, the lead session fixes the approach and the CTO advisor reads the page again. It does not say whether a fourth send-back stops at once or starts a new count of two. The guide of #262 will have to choose. I suggest that a new count starts after each answered stop, because the maintainer's answer changes the approach. No question for the user, because either reading keeps the maintainer in control.

I checked data model lock-in, scale and performance, failure modes, UX edge cases, operations and cost, and security, and found nothing in them, because this ticket writes two records and changes no code.

## Non-blocking questions

1. The bodies of #252 (Scope 9), #254 (Scope 6) and #262 (Scope 3, Scope 14 and its test on an answered `question` stop) still say what ADR-ART-C and ADR-ART-D changed. The comments of today correct them. Should I edit the three bodies so that they match the records, before wave A2 starts? I recommend yes.
2. In the new run, `cstack tracker read` returns no ticket comments, so the builder, the CTO advisor and the independent reviewer do not see the comments that earlier tickets leave. Should `cstack tracker read` return the comments, or should the guide of the understand phase copy the comments that matter onto the page? I recommend the guide, in #262, because it needs no change to the tracker readers.
3. ADR-ART-D says that only the answer "go on without a verdict" to an `advisor-failed` stop closes the check phase, but #254 keeps an answer as free text, so cstack cannot read that choice. Should #262 accept only an answered stop of topic `advisor-failed`, and leave "run the CTO advisor again" to the guide of the check phase? I recommend yes, because it needs no new field in the run state.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: docs: write ADR-ART-C and ADR-ART-D

````markdown
This pull request writes two decision records for epic #245, "Agents run the ticket". It changes no code, no prompt and no guide.

ADR-ART-D, "The shape of a run", fixes the four phases of a run and what ends each one. It holds one table of the four roles that stay, with the inputs, the model and the thinking level of each. It also says who launches the independent reviewer, who runs the deliver phase, when `cstack` records the branch, and where each agent reads the ticket. It names the eight prompts that go.

ADR-ART-C, "When a run stops for the maintainer", sets the limit of each of the four topics, with one example that stops a run and one that does not. It names the three verdicts of the CTO advisor and what each one does. A run can be sent back twice, and a third `send-back` stops it as a blocked ticket. It also says what happens when the CTO advisor fails.

I changed line 3 of ADR-RQG-A, because ADR-ART-D changes it in part. I also replaced the words "to create in A1" in section 9 of the specification with a link to each record. The plan file is `docs/plans/2026-12-15-251-write-adr-art-c-and-adr-art-d.md`.

The maintainer made these choices while the plan was written:

- An architecture decision has a narrow limit.
- The CTO advisor judges the algorithmic complexity, and the record sets no fixed rule.
- The CTO advisor reads the code at the end of the build phase, after the independent review.
- The topic words are six, because the new word `advisor-failed` serves only the stop after a failed CTO advisor.
- The same builder resumes after an answer.
- A run can be sent back twice.

Judgment calls from the independent review:

- Ticket #262 still says that the guide of the deliver phase launches the CTO advisor after the build. ADR-ART-D puts that reading at the end of the build phase, and a comment on #262 says so.
- ADR-ART-C writes `cstack report submit question --topic <topic>`. The `--topic` option does not exist yet, because #254 builds it.

The independent reviewer made two small fixes in ADR-ART-D. Two simplicity findings stay as follow-ups: the repeated definitions and the repeated rule of a build phase that stays open. Each record must stand alone for the tickets that build from it.

I checked the sources with the tests of the repository. `npm run typecheck` and `npm test` pass in `cstack/`.

## Open questions, not needed for this pull request

This pull request can be merged without their answers. Each question is for the maintainer.

1. The bodies of #252 (Scope 9), #254 (Scope 6) and #262 (Scope 3, Scope 14 and its test on an answered `question` stop) still say what ADR-ART-C and ADR-ART-D changed. The comments of today correct them. Should I edit the three bodies so that they match the records, before wave A2 starts? I recommend yes.
2. In the new run, `cstack tracker read` returns no ticket comments, so the builder, the CTO advisor and the independent reviewer do not see the comments that earlier tickets leave. Should `cstack tracker read` return the comments, or should the guide of the understand phase copy the comments that matter onto the page? I recommend the guide, in #262, because it needs no change to the tracker readers.
3. ADR-ART-D says that only the answer "go on without a verdict" to an `advisor-failed` stop closes the check phase, but #254 keeps an answer as free text, so cstack cannot read that choice. Should #262 accept only an answered stop of topic `advisor-failed`, and leave "run the CTO advisor again" to the guide of the check phase? I recommend yes, because it needs no new field in the run state.

Fixes #251
````

## Documentation

- ADR-ART-D: `docs/decisions/ADR-ART-D-the-shape-of-a-run.md`, committed in 5c980a57.
- ADR-ART-C: `docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`, committed in 11db6193.
- ADR-RQG-A: line 3 of `docs/decisions/ADR-RQG-A-helpers-and-units-inside-a-ticket.md` says that ADR-ART-D changes it in part.
- Specification: the two links in section 9 of `docs/projects/agents-run-the-ticket.md`.
- Ticket comment on #251: https://github.com/gambitl/claude-code-stack/issues/251
- Dependent ticket comments on #256, #257, #258 and #261, in https://github.com/gambitl/claude-code-stack/issues/256, https://github.com/gambitl/claude-code-stack/issues/257, https://github.com/gambitl/claude-code-stack/issues/258 and https://github.com/gambitl/claude-code-stack/issues/261.
- Comments on #252 and #254 about the sixth topic word `advisor-failed`: https://github.com/gambitl/claude-code-stack/issues/252 and https://github.com/gambitl/claude-code-stack/issues/254.
- Comment on #262 about the place of the CTO advisor, the third condition of the check close and the branch: https://github.com/gambitl/claude-code-stack/issues/262.

## Executor notes

- `cstack next --done independent-review` could not close while the reviewer's test run was still going, so the wait used a loop that called it repeatedly. It was refused each time, as expected.
- The implementers did not run `cstack/scripts/check-wording.ts` on the new records. The unit text did not ask for it, and no guide or test reads `docs/decisions/`. The full `npm test` was not run either, because no file under `cstack/` changed.
- The first `cstack tracker move` call was piped to `tail`, so its exit code was hidden. The label was checked on GitHub afterwards.

## Hand-off log

- 2026-12-15, executor run 1, phases build to ready. Moved #251 to "in progress" with `cstack tracker move`. Committed the plan file on the branch `gambitl/adr-art-c-and-d`. Built unit 1 (ADR-ART-D, commit 5c980a57) and unit 2 (ADR-ART-C, commit 11db6193) with one implementer each. Both reported done. No unit was escalated. The four reviews, the independent review (two fixes), the rebase onto origin/main, the documentation on eight tickets, the briefing and the draft of the pull request followed. A sentence of ADR-ART-D was fixed after the briefing. The report returned is done.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

1. **The reading of the CTO advisor after the build should sit at the end of the build phase, not at the start of the deliver phase. I fold this into question 3.** The plan puts it at the start of the deliver phase. But `cstack next` never opens a finished phase again. The push check of #259 only asks that a review report exists, not that it covers the last commit. So if a missed stop changes the code during the deliver phase, nothing forces a second review. At the end of the build phase, the close check of #262 already refuses a stop that waits and a review older than the code. I recommend this place: the lead session launches the reviewer, then the advisor, then closes the build.

2. **Question 4: I keep the sixth word `advisor-failed`, but it changes a contract.** This ticket fixes five topic words, and #254 refuses any other word with exit code 2. ADR-ART-B, which #252 writes, will list the same five. If you choose the sixth word, I record it as a change to what the ticket fixes, and I leave a comment on #252 and #254. The word `blocked` needs no change, but it mixes a failure of the tool with a real blocked ticket.

3. **Questions 1, 2, 5 and 6: I keep the draft recommendations.** Each one fits the tickets that build from these records.

**I will do this unless you say no.**

- The lead session counts the "send back" verdicts itself, from the run state. cstack does not enforce this limit, because it imposes the five protections only.
- When the same builder resumes, the message only tells it to read the answer in the run state. Both ways of resuming then read the same source.
- Refusing to close the check phase on the target branch adds a third condition to a close that #262 describes with two. My comment on #262 will say so.

**I checked it myself.**

- #259 refuses the push while any stop waits, missed stops included.
- The independent reviewer fixes the branch itself, and #258 keeps that. So launching it from the lead session leaves no finding without an owner.

**Good to know.**

- `cstack measure` of #260 prints one count of all stops, so "reported apart" in question 4 happens by hand, in the retrospective and in ADR-ART-E.

#### Details

**The place of the reading after the build (blocking, needs the user, folded into question 3).** The plan assumes that the moment `after-build` opens the deliver phase, and that a missed stop whose answer changes the decision sends the run "back to the build phase". cstack cannot do that as the A2 tickets are written. `cstack next` prints "is already done" for a finished phase and never opens it again (`cstack/src/commands/next.ts`, line 165). #262 gives no way back either: its phases each depend on the one before. #259 Scope 4 adds a push rule that refuses when no report of the independent reviewer is saved, but it does not check that the report covers the current commit. So a code change made during the deliver phase after a missed stop would reach the push with a stale review. The "review by an agent that did not write the code" would then hold only through the prose of a guide. If the moment `after-build` sits at the end of the build phase instead, after the independent review and before the close, two existing checks cover it. The close check `reviewerRunPassed()` refuses a review when files changed after its test run (`cstack/src/phases.ts`, line 113), and #262 Scope 4 refuses the close while a stop waits. The advisor still reads reviewed code, which was the reason for the default of the ticket. I rejected a second option: make the push rule of #259 check that the newest review covers the current commit. That option breaks on the commits of documentation and of the retrospective that the deliver phase makes after the review. The cost of my option is one change to #262 Scope 14: `build.md`, not `deliver.md`, launches the advisor after the build. The deliver phase then only completes the page, writes the documentation and the retrospective, and pushes. This changes two assumptions of `## Decisions`: the one on the second moment and the one on the way back after a missed stop. I suggest adding these sentences to question 3, word for word: "I also recommend that the CTO advisor reads the code at the end of the build phase, after the independent review and before the build closes. If a missed stop then changes the code, the build phase is still open, so cstack asks for a new review before it closes. At the start of the deliver phase, cstack cannot open the build phase again." If nobody decides, the plan keeps the default of the ticket, and the second review after a missed stop depends on the guide alone.

**The topic word of a failed CTO advisor (blocking, needs the user, question 4).** I keep the draft recommendation, a sixth word `advisor-failed`, because the vocabulary is not built yet and the data of the measure stays honest. But the draft does not say what the word costs. Scope item 12 of this ticket fixes five topic words. #254 Scope 6 refuses any other word with exit code 2. #252 Scope 9 writes the same five words into ADR-ART-B. #254 Scope 5 makes `--topic` required for the kind `question`, and #262 Scope 3 opens the stop of a failed advisor with that kind, so the stop needs some topic word. If the user chooses the sixth word, `## Changes to what the ticket fixes` gets a line for it, and the document phase leaves a comment on #252 and #254 before they build. The option `blocked` changes nothing, but a stop caused by a failed tool would then look like a ticket that cannot be built. The run state would still tell them apart, because that stop comes with no verdict `before-code`. The third option of the draft, a breach of success measure 2, punishes the tickets for a failure of the tool.

**Questions 1, 2, 5 and 6 (blocking, need the user).** I agree with the four draft recommendations. The limit on architecture overlaps the security topic on "a new outside dependency". That overlap needs no rule, because each topic counts the same in the measure. For question 5, #257 Scope 3 already makes a builder that resumes read the page, the answers in the run state and the branch. #257 keeps the rule "Never send a message to a running sub-agent". A message to a builder that has finished with a `stop` report does not break it. For question 6, the limit of two holds.

**Who counts the "send back" verdicts (non-blocking).** The decisions of the epic say that cstack imposes five protections and nothing else. #262 Scope 3 keeps the check phase open on a `send-back` and sets no limit. So the limit of question 6 lives in the guide of the check phase. The lead session counts the `send-back` verdicts with the moment `before-code`. The hook refuses a shell command that names the run folder, so agents read the run state with the Read tool, as #256 says in its part "The run folder". If nobody decides, the guide of #262 has to invent the counting.

**The message to a builder that resumes (non-blocking).** The answer of the maintainer goes into the run state through `cstack report submit answer` in both cases. The message to the same builder only says that an answer is recorded and asks it to read the run state. Then a builder that resumes and a fresh builder read the same source, and the message never carries a second copy of the answer.

**The third condition of the check close (non-blocking).** The assumption on the branch makes cstack refuse to close the check phase while the checked-out branch is the target branch. #262 Scope 3 closes the check phase "only when two things hold", and its CTO review block adds no other check. The new condition is cheap and protects the field `branch` of #254. But #262 must be told, so the comment on #262 names it.

**What I checked.** #259 Scope 4 refuses the push while a stop of the run state waits, and it says that a missed stop is a stop too. The independent reviewer fixes the branch itself (`cstack/skills/resolve-issue/agents/pr-reviewer.md`, line 29), and #258 Scope 7 keeps that rule. So when the lead session launches the reviewer, the fixes still have an owner. #260 Scope 3 prints `stops: <n>` over every stop, with no split by topic.

**Locked decisions cited.** The four phases, the four topics, the three verdicts, the five protections and the one required review come from the decisions block of epic #245. The proof of the tests at the push comes from ADR-PTP-C. Helpers start as sub-agents, as ADR-RQG-A says. The settings change only the agent and the model of the review, as ADR-SIC-D says. The relay of stops through the coordinator is line 42 of `settled-decisions.md`.

I checked security and authorization, scale and performance, UX edge cases, and operations and cost, and found nothing there, because this ticket writes two records and changes no code.

### Open questions and answers

The ticket names the points that the specification leaves open, and the brief of the run asks to put each point with a real trade-off to the user. Six points survive. Each one is blocking, because its answer changes what the records say, and no test can answer it. Each one goes to the user through the coordinator.

- The limit of an architecture decision is Blocking question 1. I recommend the limit on how the system runs or keeps its data, with the cost to undo it.
- The limit of the algorithmic complexity is Blocking question 2. I recommend the rule on growth.
- Who launches the independent reviewer, where the CTO advisor reads the code after the build, and who runs the deliver phase is Blocking question 3. I recommend that the lead session launches the reviewer and then the CTO advisor before it closes the build phase, and that it runs the deliver phase. The CTO advisor raised the place of its reading after the build, and I folded it into this question.
- The word and the measure of the stop after a failed CTO advisor is Blocking question 4. I recommend a sixth word, `advisor-failed`, reported apart in success measure 2.
- How the build goes on after an answer is Blocking question 5. I recommend the same builder, and a fresh builder only when it is gone.
- How many times a run can be sent back is Blocking question 6. I recommend two.

The other open points of the ticket have a clear answer, so I decided them without asking, and `## Decisions` lists each one with its reason. They are one verdict per moment, the moment when cstack records the branch, where each agent reads the ticket, how the builder ends and how its stop reaches the lead session, the table of the four roles, a question for a person outside the run, the two cases of a blocked ticket that the skill keeps, and the status line of ADR-RQG-A.

The user answered through the coordinator on 2026-12-15. Questions 1, 3, 4, 5 and 6 took the recommended option. For question 2, the user wrote their own answer: the CTO advisor forms its own opinion on the complexity. So ADR-ART-C sets no fixed rule, and its two examples are only illustrations. The user also accepted the three choices of the CTO advisor under "I will do this unless you say no", and the two negative criteria, with "Tout me va (recommandé)".

### Architecture options

No real choice remained after the question round, so no blueprint was drawn.
