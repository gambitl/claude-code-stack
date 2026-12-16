# Plan: #261 — A2-6: Rewrite the settled decisions of resolve-issue

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-16
Ticket: https://github.com/gambitl/claude-code-stack/issues/261
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/settled-decisions
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-16T16:54:19+01:00
Ready for review at: 2026-12-16T17:12:12+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Rewrite the list of rules that the maintainer chose on purpose for the skill, so that it drops the rules this project reverses and records the new ones.

- **What the title means**: The skill that takes a ticket to a pull request is called resolve-issue. It keeps one file of settled decisions. Each line of that file is a rule that the maintainer chose on purpose, and it says what the rule protects. The same file gives the model and the thinking level of each helper agent.
- **Why we are doing it**: This project removes the plan file, the approval of the plan and the round of questions before it. Several lines of the file still describe them. Another skill, called digest-retros, reads the reports that past runs wrote about themselves and proposes improvements. That skill never changes a settled decision on its own, and it asks the maintainer first. So a stale line would keep a dead rule alive, and a missing line would leave a new rule unprotected.
- **For the user**: The maintainer and the agents read one short list of rules that matches how a run really works.

**Goal.** The file of settled decisions keeps the decisions that still hold and loses the ones that this project reverses. It gains the two new decisions of this project, on when a run stops for the maintainer and on the shape of a run. Its table of models lists the roles of the new run.

### Where things are today (read first)

* **The file**: `cstack/skills/resolve-issue/settled-decisions.md` has 69 lines in three parts. "Models and thinking levels" (lines 5-21) holds the table of roles (lines 9-19) and the rule on how to launch them (line 21). "Settled decisions" (lines 23-42) holds 16 decisions. "Lessons applied" (lines 44-69) holds 22 dated lines that `digest-retros` wrote.
* **Decisions that this project reverses**: Line 27 is the single approval gate. Line 28 is the hand-off to the executor with three reports. Line 32 is the two blocks of the CTO advisor that are always shown in full, which #256 removes. Line 33 copies the ticket into the plan file. Line 34 splits the plan into a working part and a History part. Line 39 answers the blocking questions before the plan and stops the run for a blocking question found after the build.
* **Decisions that still hold**: Line 30 uses no code graph tool. Line 31 keeps the wording independent of any one harness or tracker. Line 35 blocks front-end work without an approved design. Line 36 sets the languages. Line 37 makes every text follow `writing.md`. Line 38 sets the model of each role, with the amendment of ADR-SIC-D on the review. Line 40 keeps the single push at the end. Line 41 prints the guides one phase at a time. Line 42 sends each stop of an Orca worker to the coordinator.
* **Lines that name what goes**: Line 29 stops on a hand-written ticket that misses a section "in the `ticket` phase", which goes. Line 36 counts the plan file among the records. Line 39 also holds a protection that the specification does not reverse. A question for someone outside the run appears in the pull request only after the user has seen it (settled 2026-10-22). Line 40 says that the hook asks the user "when the executor pushes".
* **The table of models**: Lines 11-19 list the executor, the implementer, the escalation implementer, the three focused code reviewers, the independent reviewer, the CTO advisor "at all three moments", and the code explorer and code architect. Line 7 says that roles which follow "a precise, approved plan" run on a faster model. Line 21 forbids launching one of these roles as a generic sub-agent with a model of one's own choosing, and it names the `ticket` phase.
* **The digest**: `skills/digest-retros/SKILL.md` turns each proposal that touches a settled decision into a challenged decision and a question to the user (lines 38-40). Line 71 forbids a silent edit of a settled decision. Its vocabulary (line 17) still places the settled decisions "at the bottom of the resolve-issue skill file". The `skills` folder at the repository root is frozen (`README.md` line 237), so this ticket does not change it.
* **Tests that read the file**: `cstack/test/no-graphify.test.ts` (lines 6-7) accepts the word Graphify only on the line that starts with "- Agents map the code themselves". `cstack/test/guides/orca-worker.test.ts` lines 292-304 check the relay of the coordinator, with "after the trials of #144 and #147" and the sentence on its limit. Lines 367-378 check line 39 and its two headings of open and answered questions. `cstack/test/helpers/owned-values.ts` line 42 exempts this file from the owned phrases. The scan of command mentions, the Orca worker rule and the names of a sample home folder still apply to it. `cstack/test/pack.test.ts` line 50 and `cstack/test/skills-package.test.ts` line 61 check that the file ships.
* **Specification**: US-10 of `docs/projects/agents-run-the-ticket.md`, AC3 and AC4. US-1, AC6, on the language of the page. Section 9, open questions 7 and 10. ADR-ART-C and ADR-ART-D, which #251 writes in `docs/decisions/`.

### Scope

1. Remove the decisions of lines 27, 28, 32, 33 and 34. Remove line 39 too, and keep only the protection that the next step describes.
2. Keep, as its own line, the protection of line 39 for people outside the run. The text of the pull request never holds a question for another person. Such a question goes on the page, and the maintainer decides whether to send it. Keep its date, 2026-10-22, and its reason. The sentence of 2026-12-08 on the heading of answered questions goes with the old `ready` phase.
3. Keep lines 30, 31, 37 and 38 as they are. Keep line 42 as it is, because a test checks its words.
4. Amend the lines that name what goes.
   - Line 29 keeps the stop on a hand-written ticket that misses a section, as a case of a blocked ticket in the understand phase.
   - Line 35 says that front-end work with no approved design is a blocked ticket, as open question 10 keeps it.
   - Line 36 says that the page follows the language of the conversation. The pull request, the ticket comments and the decision records follow the records language of the settings.
   - Line 40 says that the single push happens in the deliver phase. It names no role that goes, such as the executor.
   - Line 41 keeps its rule for the four guides of the new run.
5. Add one line for each new decision, with the date it was settled, what it protects and a link to its record.
   - ADR-ART-C says when a run stops. It stops only for a decision on one of the four topics or for a blocked ticket. The four topics are an architecture decision, a shared structure, the algorithmic complexity and a strong security decision. The CTO advisor gives a verdict before the code, and a missed stop found after the build stops the run before the push.
   - ADR-ART-D gives the shape of a run. It has four phases, one builder, one required independent review, and the roles that go.
   - The hand-off to the builder gives it the page, the repository path, the conventions file and the writing guide, and nothing from the conversation. It protects the context of the lead session, as line 28 protected the main context.
6. Rewrite the table of models for the roles of ADR-ART-D. The lead session keeps the user's own settings. The builder, `builder.md`, runs on Sonnet at a medium thinking level unless ADR-ART-D says otherwise. A helper that the builder launches when it is stuck has no prompt file and runs on Opus. The CTO advisor, `cto-review.md`, keeps Opus at a high level for its two moments. The independent reviewer, `pr-reviewer.md`, keeps Opus at a high level, and the settings may change its agent and its model. Helpers that explore or design are the harness's own helpers.
7. Rewrite lines 7 and 21 to match the table. The rule against a generic sub-agent with a model of one's own choosing applies to the roles that have a prompt file. The builder passes a stronger model only to a helper that takes over when it is stuck.
8. Keep every dated line of "Lessons applied", because each one points to the digest file that can undo it. Add one sentence to the introduction of that part. It says that the lines dated before 2026-12-15 name guides and prompts that this project replaced. So a digest checks a lesson against the new texts before it counts the lesson as applied.

### Acceptance (TDD)

* New `cstack/test/settled-decisions.test.ts`: write first a case that fails today. It checks that no line of "Settled decisions" starts like lines 27, 28, 32, 33, 34 or 39. Then add these cases.
  - The decisions that still hold keep their opening words, among them "- Agents map the code themselves", "- Tool-agnostic wording", "- Every text a person reads follows the writing guide", "- Every commit stays on the local branch" and "- An Orca worker sends each stop of a run to the coordinator".
  - One line names ADR-ART-C and one names ADR-ART-D, each with a link to its file in `docs/decisions/`.
  - Every line of "Settled decisions" says what it protects.
  - The table has a row for the builder, the CTO advisor and the independent reviewer. It has no row for the executor, an implementer, a focused code reviewer, the code explorer or the code architect.
  - For each row whose prompt file exists in `agents/`, the model and the thinking level match the header of that prompt, in any letter case. A row with no prompt file, such as the lead session or the helper that takes over when the builder is stuck, is skipped.
* `cstack/test/guides/orca-worker.test.ts`: the case at lines 367-378 checks the new line on questions for another person instead of the old line 39. The case at lines 292-304 passes unchanged.
* `cstack/test/no-graphify.test.ts` passes unchanged.
* `node cstack/scripts/check-wording.ts <draft> cstack/skills/resolve-issue/settled-decisions.md`, run from the repository root on each new or changed line, finds no problem.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: no reversed decision comes back as a rule under other words. No line of "Settled decisions" asks for an approval gate, a copy of the ticket in a plan file, or answers before the plan. The table names no prompt of a role that ADR-ART-D removes, such as `executor.md`, `implementer.md` or `code-reviewer.md`. The cases on the reversed lines and on the table check it.

**Size: S** · Blocked by: #251, #257 · Feeds: #263

---

### CTO review — two protections that the specification does not reverse stay (2026-12-15)

1. A question for someone outside the run never goes into the pull request text, because the pull request now opens before the maintainer reads the page. A question sent in the maintainer's name cannot be taken back, and the decision of 2026-10-22 exists for that reason.
2. A hand-written ticket that misses a section stays a blocked ticket. The ticket is the contract of the run, as section 10 of the specification says, so a run does not guess a missing part of it.

### Decisions already taken upstream

The decisions block of epic #245, "Agents run the ticket" (https://github.com/gambitl/claude-code-stack/issues/245), copied word for word:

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

The ADRs that the epic names:

- ADR-ART-A, "The page replaces the plan file": [`docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md`](../decisions/ADR-ART-A-the-page-replaces-the-plan-file.md), written by #253.
- ADR-ART-B, "What the run state holds": [`docs/decisions/ADR-ART-B-what-the-run-state-holds.md`](../decisions/ADR-ART-B-what-the-run-state-holds.md), written by #252.
- ADR-ART-C, "When a run stops for the maintainer": [`docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`](../decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md), written by #251. It holds the four topics and their limits, and the stops of the build.
- ADR-ART-D, "The shape of a run": [`docs/decisions/ADR-ART-D-the-shape-of-a-run.md`](../decisions/ADR-ART-D-the-shape-of-a-run.md), written by #251. Its section "The four roles that stay" holds the table of roles that this ticket copies.
- ADR-ART-E, "Results of step 3", which #266 writes in A3.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. Negative: no reversed decision comes back as a rule under other words. No line of "Settled decisions" asks for an approval gate, a copy of the ticket in a plan file, or answers before the plan. The table names no prompt of a role that ADR-ART-D removes, such as `executor.md`, `implementer.md` or `code-reviewer.md`. The cases on the reversed lines and on the table check it.
2. New `cstack/test/settled-decisions.test.ts`: write first a case that fails today. It checks that no line of "Settled decisions" starts like lines 27, 28, 32, 33, 34 or 39. Then add these cases.
3. It has no row for the executor, an implementer, a focused code reviewer, the code explorer or the code architect.

## Dependencies

clear

## Code mapping

The ticket changes one prose file and two test files. No source file under `cstack/src/` reads `settled-decisions.md`.

**The file.** `cstack/skills/resolve-issue/settled-decisions.md` still has the 69 lines that the ticket describes, and its line numbers have not moved. It has three parts: "Models and thinking levels" (lines 5 to 21), "Settled decisions" (lines 23 to 42) and "Lessons applied" (lines 44 to 69). The file ships in the npm package and installs into the skill folder of the user, so a relative link to `docs/decisions/` would break there. The existing link to ADR-SIC-D on line 38 is a full GitHub address, and the two new links follow that form.

**The headers of the prompts.** Each prompt in `cstack/skills/resolve-issue/agents/` opens with a header between two `---` lines. `builder.md` has `model: sonnet` and `effort: medium`. `cto-review.md` and `pr-reviewer.md` have `model: opus` and `effort: high`. `code-explorer.md` and `code-architect.md` have `model: inherit` and no effort. The new test compares the table with these headers. #258 rewrites `pr-reviewer.md` in parallel, and the brief says that it keeps `model: opus` and `effort: high`.

**The table of ADR-ART-D.** The section "The four roles that stay" of ADR-ART-D has four columns: Role, Prompt, Inputs, and "Model and thinking level". Its four rows are the lead session, the builder, the CTO advisor and the independent reviewer. The cell of the model starts with the model and the level, such as "Sonnet, medium." or "Opus, high.". The lead session's cell names `SKILL.md`, which is not a file of `agents/`. The paragraph under the table adds the helper that the builder launches when it is stuck, on Opus at a high level, with no prompt file.

**The tests that read the file.**

- `cstack/test/no-graphify.test.ts` accepts the word Graphify only on the line that starts with "- Agents map the code themselves". That line stays as it is.
- `cstack/test/guides/orca-worker.test.ts`, case "settled-decisions.md records the relay of the coordinator and its limit", checks two phrases inside the section "## Settled decisions". Line 42 stays as it is, so this case passes unchanged.
- `cstack/test/guides/orca-worker.test.ts`, case "settled-decisions.md names the heading of the answered questions next to the heading of the open questions", finds the line that starts with "- Blocking questions are answered before the plan". This ticket removes that line, so the case changes to check the new line on questions for a person outside the run.
- `cstack/test/pack.test.ts` and `cstack/test/skills-package.test.ts` check that the file ships. The file keeps its name, so both pass.
- `cstack/test/helpers/owned-values.ts` exempts this file from the values that the settings own.
- The scan of command mentions (`cstack/test/helpers/command-mentions.ts`) and the rule against starting Orca workers (`cstack/test/helpers/orca-workers.ts`) apply to every file under `cstack/skills/`, so they apply here. The names of a sample home folder apply only to `docs/plans/` and `docs/retros/`.
- `cstack/test/skill-size.test.ts` counts only `SKILL.md` and the first guide, and `cstack/test/e2e/chain.ts` does not read this file.

**Where the test patterns come from.** `cstack/test/prompts.test.ts` reads a prompt header with `text.split("---")[1]` and checks lines such as `model: opus`. `cstack/test/guides/orca-worker.test.ts` cuts the section "## Settled decisions" with `indexOf` and the next `\n## `. The new test file `cstack/test/settled-decisions.test.ts` can follow both patterns with plain `readFileSync`.

**What else names the file.** No guide, no prompt and no README names the headings "Models and thinking levels", "Settled decisions" or "Lessons applied". The top-level `skills/digest-retros/SKILL.md` reads the settled decisions, but the `skills/` folder is frozen, so this ticket does not change it.

**History and risks.** The file changed 18 times in its last 30 commits, almost always alone or with one guide or prompt. Its recent changes came from #226, #227, #166 and #169, each of which amended a dated line of "Lessons applied". The risk is low, because no code reads the file. The one shared risk is `pr-reviewer.md`, which #258 rewrites in parallel. The new test reads its header, so a change of the model or level there would break the new test after a merge.

**Governing decisions.** ADR-ART-C and ADR-ART-D decide the content. ADR-ART-C, section "What this record reverses", names the three settled decisions that go, the two that become cases of a blocked ticket, and the protection that stays. ADR-ART-D, section "What this record changes", says that the hand-off to the executor goes and that the hand-off to the builder replaces it. It also says that the table of models goes, that the table of ADR-ART-D replaces it, and that the copy of the ticket and the working part of the plan go. ADR-SIC-D keeps its amendment on line 38. The builder prompt `cstack/skills/resolve-issue/agents/builder.md` defines the four topics, the blocked ticket and `## Decisions taken alone`, and the new lines must not contradict it.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The builder prompt sets the model Sonnet. Source: `cstack/skills/resolve-issue/agents/builder.md`, line 4: "model: sonnet"
- The builder prompt sets the thinking level medium. Source: `cstack/skills/resolve-issue/agents/builder.md`, line 5: "effort: medium"
- The CTO advisor prompt sets the model Opus. Source: `cstack/skills/resolve-issue/agents/cto-review.md`, line 4: "model: opus"
- The CTO advisor prompt sets the thinking level high. Source: `cstack/skills/resolve-issue/agents/cto-review.md`, line 5: "effort: high"
- The independent reviewer prompt sets the model Opus. Source: `cstack/skills/resolve-issue/agents/pr-reviewer.md`, line 4: "model: opus"
- The independent reviewer prompt sets the thinking level high. Source: `cstack/skills/resolve-issue/agents/pr-reviewer.md`, line 5: "effort: high"
- The helper that the builder launches when it is stuck runs on Opus at a high level and has no prompt file. Source: `docs/decisions/ADR-ART-D-the-shape-of-a-run.md`, line 51: "That helper runs on Opus at a high level and has no prompt file."
- ADR-ART-D asks this ticket to copy its table of roles. Source: `docs/decisions/ADR-ART-D-the-shape-of-a-run.md`, line 51: "Ticket #261 copies this table into `settled-decisions.md`."
- ADR-ART-C keeps the protection for a question to a person outside the run. Source: `docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`, line 26: "It never reaches the text of the pull request before the maintainer has seen it."
- The test on Graphify accepts the word only on the line that starts with "- Agents map the code themselves". Source: `cstack/test/no-graphify.test.ts`, line 7: "- Agents map the code themselves"
- The case on the relay of the coordinator checks the words "after the trials of #144 and #147" in the section "Settled decisions". Source: `cstack/test/guides/orca-worker.test.ts`, line 290: "after the trials of #144 and #147"
- The case on the heading of the answered questions finds the line that this ticket removes. Source: `cstack/test/guides/orca-worker.test.ts`, line 361: "- Blocking questions are answered before the plan"
- The existing link to a decision record in the file is a full GitHub address. Source: `cstack/skills/resolve-issue/settled-decisions.md`, line 38: "https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-SIC-D-settings-file-and-review-model.md"
- The npm package ships the `skills` folder, so the file leaves the repository and a relative link from it would break. Source: `cstack/package.json`, line 8: ""skills","
- The builder writes each choice outside the four topics on the page under `## Decisions taken alone`. Source: `cstack/skills/resolve-issue/agents/builder.md`, line 86: "write it on the page under `## Decisions taken alone`"
- The lead session gives the builder the inputs of the table and nothing from the conversation. Source: `docs/decisions/ADR-ART-D-the-shape-of-a-run.md`, line 59: "The lead session gives the builder the inputs of the table and nothing from the conversation."

## Decisions

- The decisions of this ticket are already made. The ticket body, its section "CTO review", its comments, ADR-ART-C and ADR-ART-D hold them. The decisions that this project reverses go. Two protections stay: a question for a person outside the run never goes into the pull request text, and a hand-written ticket that misses a section is a blocked ticket. One line names ADR-ART-C and one names ADR-ART-D. The table of models lists the roles of ADR-ART-D. The maintainer took these decisions on 2026-12-15, so do not ask about them again. (2026-12-16, from the brief of the run)
- Copy the table of the section "The four roles that stay" of ADR-ART-D into `settled-decisions.md`, in place of the table of models of today. Add one line for each of ADR-ART-C and ADR-ART-D. (2026-12-16, from the first comment on the ticket)
- ADR-ART-C names the settled decisions that go: the single approval gate, the blocking questions answered before the plan, and the two blocks shown in full. Front-end work without an approved design and a hand-written ticket that misses a section become two cases of a blocked ticket. The stops relayed by the coordinator stay. The protection for a question to a person outside the run stays, as a rule that such a question is not a stop. (2026-12-16, from the first comment on the ticket)
- The builder prompt `cstack/skills/resolve-issue/agents/builder.md` defines the four topics for a stop: an architecture decision, a shared structure, the algorithmic complexity and a strong security decision. It adds the stop for a blocked ticket. A choice outside these topics never stops the build, and the builder records it on the page under `## Decisions taken alone`. The new lines of `settled-decisions.md` must not contradict these definitions, which come from ADR-ART-C. (2026-12-16, from the second comment on the ticket)
- The user leads like a CTO, without micromanagement. A ticket that reaches its pull request with no question is the normal case. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. ADR-ART-C, ADR-ART-D and the ticket already decide the content of the file, so ask only when you find something that they did not foresee. (2026-12-16, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-16, from the brief of the run)
- This ticket adds the new file `cstack/test/settled-decisions.test.ts`, whose first case fails on the old file. That case checks that no line of "Settled decisions" starts like a reversed decision. So `## Implementation units` has no `No new behaviour:` line, and `cstack publish` proves the ticket with that case at the push. (2026-12-16, from the brief of the run)
- `cstack publish` runs the old version of each changed or deleted test file on the new code. A failure there is information for the pull request, and it never blocks the push. The pull request says what `cstack publish` really printed, never a forecast, and explains each kind of failure in one sentence. (2026-12-16, from the brief of the run)
- When `cstack publish` exits with an error, follow the publish guide, and send the problem to the coordinator before you do anything else. Never fix `cstack` in this branch to get past it, and never publish with the build of this branch. (2026-12-16, from the brief of the run)
- Ticket #261 belongs to epic #245, "Agents run the ticket", in milestone A2, "The new resolve-issue". The specification is `docs/projects/agents-run-the-ticket.md`. Read the epic, user stories US-1 and US-10, section 9 of the specification, and every comment on #261 before you plan. (2026-12-16, from the brief of the run)
- #252, #275, #253, #254, #255, #256, #257 and #260 have merged. #252 added `locateRun()` in `cstack/src/run-locate.ts`, `runName()` in `cstack/src/run-state.ts`, and the option `--run <name>` on every command. #256 gave the CTO advisor its two moments. #257 added the builder prompt `cstack/skills/resolve-issue/agents/builder.md`. The decision records ADR-ART-A, ADR-ART-B, ADR-ART-C and ADR-ART-D are in `docs/decisions/`. (2026-12-16, from the brief of the run)
- The line numbers of the ticket have moved since it was written. Find each place by its content, never by its line number. (2026-12-16, from the brief of the run)
- Four tickets run at the same time, each in its own worktree: #258, #259, #261 and #284. #258 rewrites `cstack/skills/resolve-issue/agents/pr-reviewer.md`, and it keeps `model: opus` and `effort: high` in its header, which the new test compares with the table. #259 changes `cstack publish`, and #284 changes `cstack measure`. Keep the change in a shared file to what this ticket needs, and never reorder or reformat what is already there. (2026-12-16, from the brief of the run)
- When another ticket of the wave merges first, `cstack publish` brings the branch up to date with `main`. When the update meets a conflict in a shared file, keep both sides, because each side is the work of one ticket. Then run `npm run typecheck` in `cstack/` before the tests. If a conflict touches more than such additions, stop and tell the coordinator. (2026-12-16, from the brief of the run)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. Never change `.cstack/settings.json` in this branch. (2026-12-16, from the brief of the run)
- The settled decisions are prose of the skill. Commit them with their test, with the scope `skill`, in the format of the conventions file `CLAUDE.md`. A fix after a review keeps that scope. Commit code and documentation separately. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-16, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-16, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer writes its code and tests in the order it likes, runs the tests of its unit, and commits with plain git, with the trailer `Cstack-Unit: <n>`. (2026-12-16, from the brief of the run)
- Since #252 merged, `main` uses `--run <name>` in place of `--plan <file>`, and its run state is `cstack-run/2`. The installed `cstack` 0.7.0 still takes `--plan`, still writes `cstack-run/1`, and still has `cstack audit`, `cstack plan status` and `cstack plan section`. Follow the installed guides as they are, with `--plan`, including the steps that run these commands. This branch does not change the tool that runs it. Never install a build of `main` while this run is open. (2026-12-16, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-16, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-16, from the brief of the run)
- The retrospective lists each refusal or question of the hook, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` 0.7.0 did. The retrospective is written before the push, so each refusal of `cstack publish` goes in the `worker_done` message instead. (2026-12-16, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-16, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says, and never answer a question yourself. Questions after the build that can wait are not a stop. Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-16, from the brief of the run)
- When the run needs to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of the preamble of Orca. (2026-12-16, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-16, from the brief of the run)
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-16, from the brief of the run)
- Never merge the pull request, because the user merges it. Never push a tag that starts with `v`. (2026-12-16, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-16, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-16, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-16, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-16, from the brief of the run)
- This branch changes the source of the `cstack` that the user and the other runs use. Never run `npm install -g`, `npm link` or `cstack skills install`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-16, from the brief of the run)
- The repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, the plan file and the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-16, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, and `python3 -B scripts/private_names.py check <that file>` exits with 0. Never print the private list. (2026-12-16, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. (2026-12-16, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. After two reruns that get no machine, stop waiting and tell the coordinator with `orca orchestration ask`. (2026-12-16, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-16, from the brief of the run)
- Never use `git commit -a` for a fix. Run one action per shell call when an action changes files or commits. (2026-12-16, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-16, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-16, from the brief of the run)
- In the run of #248, `cstack tracker move` exited with 1 although it printed "Moved" and the label was set. If it happens again, check the label on GitHub and go on. Keep the full standard error output, and copy it into the retrospective with the tag `[cli]`. (2026-12-16, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. (2026-12-16, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-16, from the brief of the run)
- Never name the folder of the run records, `<git dir>/cstack`, in a shell command, not even to read it or to wait on it. The hook refuses such a command. Use the `cstack` commands that the guides give. (2026-12-16, from the brief of the run)
- Write test code that quotes a path inside the `.git` folder of a temporary test repository with the Edit or Write tool, never with a shell heredoc. The hook takes such a path for the run records and refuses the call. (2026-12-16, from the brief of the run)
- Never use `git stash` to see a test fail on the old code, because the hook refuses it and the stash is shared by every worktree. Run the new test before you change the code instead. (2026-12-16, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-16, from the brief of the run)
- Before a helper reports, it waits until each background task that it started has finished, such as a test run. The same holds for the executor before its report. The prompt of each helper that runs tests says this. (2026-12-16, from the brief of the run)
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts`. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-16, from the brief of the run)
- A unit that changes an option also changes every mention of it in the guides, the prompts and the README, in the same commit. `cstack/test/manifest.test.ts` refuses a mention whose option the command does not have, so the suite fails between two commits that split them. (2026-12-16, from the brief of the run)
- Four tickets run on this machine at the same time, so the machine is busy. If a case passes its five-second timeout of vitest during a full run, run its file alone before you look for a bug, and never count such a timeout as a failure of the code before that. The full `npm test` takes about 90 seconds, so give it a shell timeout above two minutes. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- In the run of #252, GitHub refused the pull request that `cstack publish` tried to open, because its body was over 65,536 characters. This is a known bug of `cstack`. If `cstack publish` fails this way, stop and tell the coordinator. Never shorten the section of the checks by hand. (2026-12-16, from the brief of the run)
- In the run of #243, `cstack publish` listed test cases whose titles a loop builds as new cases that prove nothing. This is a known bug of `cstack`. If it happens, mention it in the pull request and go on. (2026-12-16, from the brief of the run)
- Copy the four rows and the four columns of the table of ADR-ART-D as they are, and add one row for the helper that takes over a part when the builder is stuck. That row says that the helper has no prompt file and runs on Opus at a high level. Scope point 6 lists this helper among the roles of the table, and the paragraph under the table of ADR-ART-D describes it. (2026-12-16, an assumption not asked)
- The two new links to ADR-ART-C and ADR-ART-D are full GitHub addresses under `https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/`, like the existing link to ADR-SIC-D. The file ships in the npm package, so a relative link would break once installed. (2026-12-16, an assumption not asked)
- The new line on a question for a person outside the run says that such a question never goes into the text of the pull request. It follows the CTO review block of the ticket, which is stricter than the sentence of ADR-ART-C that allows it after the maintainer has seen it. The CTO review block locks this choice, because the pull request now opens before the maintainer reads the page. (2026-12-16, from the CTO review block of the ticket)
- Rewrite the rule against a generic sub-agent so that it covers only the roles that have a prompt file. The sentence on the reshaping of a hand-written ticket in the `ticket` phase goes, and one sentence says that the helpers that explore the code, design an approach or reshape a hand-written ticket are the harness's own helpers, with no prompt file. (2026-12-16, an assumption not asked)
- The amended line on the single push says that the hook refuses any other `git push` during a run, and it drops "and it asks the user when the executor pushes". The hook code still asks for the executor until a later ticket of the epic changes it, and this ticket does not change the code. (2026-12-16, an assumption not asked)
- Keep the lines that still hold in their place, put each new line where the line that it replaces stood, and remove the reversed lines without moving the others. The diff then shows each replacement next to what it replaces. (2026-12-16, an assumption not asked)
- The new test checks that every line of "Settled decisions" says what it protects by looking for the word "protect" on each line that starts with "- ". Every line that stays already uses "It protects" or "They protect". (2026-12-16, an assumption not asked)
- The new test takes the prompt of a row only when the Prompt cell is exactly one file name between backticks, such as `` `builder.md` ``. It skips a row whose cell starts with "None", such as the lead session and the helper of the builder. It reads the model and the level from the start of the last cell, such as "Sonnet, medium.", and compares them in lower case with `model:` and `effort:` in the header of the prompt. (2026-12-16, an assumption not asked)
- The new line on the hand-off to the builder points to the table of roles for the inputs of the builder, and it does not list them again. It says that the lead session gives the builder the inputs of the table and nothing from the conversation, as ADR-ART-D says, so the file holds only one list of inputs. (2026-12-16, the user, through the coordinator)
- The new line on a question for a person outside the run says that this rule is stricter than ADR-ART-C on purpose, and it gives the reason: the pull request now opens before the maintainer reads the page. This sentence keeps a later ticket, such as the one that writes the guide of the deliver phase (#262), from following the looser rule of the record. (2026-12-16, the user, through the coordinator)
- The three negative criteria under `## Negative criteria` are right as they are. (2026-12-16, the user, through the coordinator)
- The user approved the plan with one unit, as written on 2026-12-16. (2026-12-16, the user, through the coordinator)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts` on the new sentence when they still exist, because the script does not cover them. (2026-12-16, from the conventions file `CLAUDE.md`)

## Architecture

The change is small and its approach is locked: one prose file is rewritten, one test file is added and one test case changes. No new decision since the question round. No security surface, skip. No user interface.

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

### Unit 1: Rewrite the settled decisions and test them

- Minimum code: Rewrite `cstack/skills/resolve-issue/settled-decisions.md` with the exact text of the block "The new file" below, and keep the 22 dated lines of "Lessons applied" unchanged after the new introduction of that part. Add the new test file `cstack/test/settled-decisions.test.ts` with the six cases of the notes below, and write its first case before you change the prose file, so that you see it fail on the old file. In `cstack/test/guides/orca-worker.test.ts`, replace only the case "settled-decisions.md names the heading of the answered questions next to the heading of the open questions" with the case of the notes below, and change no other case. The tests check that the reversed decisions are gone, that the decisions that still hold keep their opening words, that ADR-ART-C and ADR-ART-D are named with a link, that every decision says what it protects, that the table lists only the roles of ADR-ART-D, that the model and the level of each row match the header of its prompt, and that the new line on a question for a person outside the run keeps its date, its strict rule and its reason.
- Refactor: none
- Commit message: feat(skill): rewrite the settled decisions for the run of four phases
- Depends on: none

**The new file.** The block below is the whole new text from the first line down to the end of the introduction of "Lessons applied". After that introduction, keep the 22 lines that start with `- 2026-11-19:` or `- 2026-12-04:` exactly as they are today, in the same order. Write the file with the Edit or Write tool. It ends with one newline.

````markdown
# Settled decisions and models

This file holds the models of each role, the decisions that the user settled on purpose, and the lessons applied by the digest. Claude does not load it at the start of a run.

## Models and thinking levels

Each prompt in `agents/` starts with a header that names the model and the thinking level of its role. The split is deliberate. Roles where a missed problem would ship, or whose output the user reads, run on the strongest model. The builder follows a page that the CTO advisor has read before the code, so it runs on a faster model with less thinking. When the builder is stuck, it launches one helper on the strongest model. The lead session, which writes the page, keeps the user's own session settings.

| Role | Prompt | Inputs | Model and thinking level |
| --- | --- | --- | --- |
| Lead session | None. It follows `SKILL.md` and the guide of each phase. | Not applicable. It starts the run. | The maintainer's own model and thinking level. |
| Builder | `builder.md` | The page path, the run name, the repository path, the conventions file path, the writing guide path, the settings block that `cstack next` printed, the ticket key and the tracker name. | Sonnet, medium. |
| Helper that takes over a part when the builder is stuck | None. It reads the prompt of the builder and follows it with the differences that the builder gives. | The inputs of the builder, the part to build, and what the builder tried. | Opus, high. |
| CTO advisor | `cto-review.md` | The page path, the run name, the ticket key and the tracker name, the repository path, the conventions file path, the writing guide path, its moment and the conversation language. After the build, it also gets the target branch. | Opus, high. It runs at its two moments, `before-code` and `after-build`. |
| Independent reviewer | `pr-reviewer.md` | The repository path, the branch name, the target branch, the page path, the ticket key and the tracker name, the run name and the conventions file path. | Opus, high. |

The `review` setting may change the agent and the model of the independent reviewer. It may not change its thinking level, as ADR-SIC-D says.

When the harness can load these prompts as named agents, launch the named agent and do not pass a model, so the header decides. In Claude Code this folder loads as the plugin `resolve-issue`, and the agents are named `resolve-issue:<name>`, for example `resolve-issue:cto-review`. When the harness cannot, launch a fresh sub-agent with the prompt file, and use the table's model and level if the harness lets you choose them. Never launch a role that has a prompt file as a generic sub-agent with a model of your own choosing. The builder passes a stronger model only to the helper that takes over a part when it is stuck, because that helper has no prompt file. The helpers that explore the code, design an approach or reshape a hand-written ticket are the harness's own helpers, with no prompt file.

## Settled decisions

The choices below were settled by the user on purpose. The `digest-retros` skill never rewrites one of them as an ordinary change. When the retrospectives challenge one, the digest presents the evidence and what the decision protects, and asks the user; reopening a settled decision is always the user's call, and it is a legitimate call when the evidence is strong. Each line says what the decision protects.

- A run stops for the maintainer only for a decision on one of four topics, or for a blocked ticket (settled 2026-12-15). The four topics are an architecture decision, a shared structure, the algorithmic complexity and a strong security decision. The agents take every other choice alone, and they write it on the page under `## Decisions taken alone`. The CTO advisor gives its verdict before the code. After the build, it flags each decision on the four topics that the agents took alone, and such a missed stop stops the run before the push. It protects the attention of the maintainer, because a ticket that reaches its pull request with no question is the normal case. Every choice that is costly to undo still reaches the maintainer. The reasons are in ADR-ART-C, at `https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`.
- A run has four phases, which are understand, check, build and deliver (settled 2026-12-15). One builder builds the ticket from the page, and one independent review by an agent that did not write the code is required. The roles that the table under "Models and thinking levels" does not list are gone, such as the executor, the implementers, the focused code reviewers, the code explorer and the code architect. It protects the cost of a run and the attention of the maintainer, because one short page and four roles replace fifteen phases, a plan file and ten agents. The reasons are in ADR-ART-D, at `https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-ART-D-the-shape-of-a-run.md`.
- The lead session gives the builder the inputs of the table under "Models and thinking levels", and nothing from the conversation (settled 2026-12-15, with the shape of a run). It protects the context of the lead session from filling up, because a skill cannot compact the conversation on its own.
- A hand-written ticket that misses a section is a blocked ticket, found in the understand phase (kept on 2026-12-15 as a case of a blocked ticket, in ADR-ART-C). The ticket is the contract of the run, so a run does not guess a missing part of it. It protects the build from guesses nobody reviewed.
- Agents map the code themselves with search and file reads, and no code graph tool is used (settled 2026-11-19, replacing the Graphify-first decision of 2026-10-05). Nothing has shown that a code graph tool finds code better than an agent that searches and reads files on its own, or that it saves tokens. It protects the runs and the install from a tool whose benefit was never proven.
- Tool-agnostic wording: the conventions file, the tracker, the forge, a fresh sub-agent, the harness's question tool. It protects the portability of the skill across harnesses and trackers.
- Front-end work without an approved design is a blocked ticket (kept on 2026-12-15 as a case of a blocked ticket, in ADR-ART-C). It protects the product from designs invented by the agent.
- The conversation and the page follow the user's language. The pull request, the ticket comments and the decision records follow the records language of the settings, which is English by default (settled 2026-11-03, replacing "English only, everywhere"; the page replaced the plan file on 2026-12-15). It protects the readability of the record for the whole team, and it lets each developer read the questions in their own language.
- Every text a person reads follows the writing guide, `writing.md` (settled 2026-11-03). It protects the team from texts too long and too formal to be read, which was the main complaint after heavy use of this skill. A change to the guide is an ordinary change for the digest, but removing it is not.
- The model and thinking level of each role, set in the headers of `agents/` and listed under "Models and thinking levels" (settled 2026-10-04). It protects quality where a miss would ship or where the user reads the output, while keeping routine work fast and cheap. Retrospectives that show a faster role repeatedly missing what a later step caught are the evidence for raising that one role. Amendment: the settings file can change the agent and the model of the independent review only, and its thinking level stays in the header. The reasons are in ADR-SIC-D, at `https://github.com/gambitl/claude-code-stack/blob/main/docs/decisions/ADR-SIC-D-settings-file-and-review-model.md`.
- A question for a person outside the run never goes into the text of the pull request. It goes on the page, and the maintainer decides whether to send it (settled 2026-10-22, after a merge request that carried many questions to another team that the user had never seen as such). Such a question is not a stop. When the work cannot go on without its answer, the ticket is blocked. ADR-ART-C lets such a question reach the pull request after the maintainer has seen it. This rule is stricter on purpose, because since 2026-12-15 the pull request opens before the maintainer reads the page. A question sent in their name cannot be taken back. It protects the user from questions sent in their name without their knowledge.
- Every commit stays on the local branch until the deliver phase, which makes one push that opens a pull request that is already final (settled 2026-10-05). The command `cstack publish` makes this single push. Since 2026-12-07, the hook of the plugin refuses any other `git push` during a run. The independent review therefore reviews the local branch, and the retrospective is written before the push. It protects the forge's CI minutes, because every push to an open pull request starts the checks again for the whole pull request.
- The guides of the four phases come from cstack one phase at a time, and the skill has no prose fallback when cstack is missing (settled 2026-11-18). It protects the size of the entry skill and the single source of the phase rules, because a copy of the guides in the skill would drift from the real ones.
- An Orca worker sends each stop of a run to the coordinator, and the coordinator asks the user with the question tool of its own session (settled 2026-12-07, after the trials of #144 and #147). The guide that `cstack guide coordinator-questions` prints holds the rules. It protects the user who runs several tickets at once, because they answer every ticket in one place, in dialogs. Its limit is that the worker cannot check that a quote really comes from the user, because the coordinator is an agent too.

## Lessons applied

One line per change applied by `digest-retros`, dated, newest last. The text before and after each change lives in the digest file that applied it, under `docs/retros/reviewed/` in the repository where it ran; that file is the undo. The lines dated before 2026-12-15 name guides, prompts and a plan file that the run of four phases replaced. So a digest checks a lesson against the new texts before it counts the lesson as applied.
````

**The new test file `cstack/test/settled-decisions.test.ts`.** It reads `../skills/resolve-issue/settled-decisions.md` with `readFileSync` and `new URL(..., import.meta.url)`, as `cstack/test/guides/orca-worker.test.ts` does. A helper cuts one level-2 section by its heading, from `## <heading>` to the next line that starts with `## `. The decision lines are the lines of the section "Settled decisions" that start with `- `. Use one `describe("the settled decisions of resolve-issue", ...)` block with these six cases, in this order.

1. `it("drops the decisions that the run of four phases reverses", ...)`. This is the case that fails on the old file. It checks that no decision line starts with any of these six openings: `- One approval gate`, `- The executor hand-off`, `- Two blocks always shown in full`, `- The ticket is copied verbatim into the plan file`, `- The plan file has a working part and a History part`, `- Blocking questions are answered before the plan`. Write it as `expect(lines.filter((l) => REVERSED.some((r) => l.startsWith(r)))).toEqual([])`, so that a failure names the line.
2. `it("keeps the opening words of the decisions that still hold", ...)`. For each of these openings, some decision line starts with it: `- Agents map the code themselves`, `- Tool-agnostic wording`, `- Every text a person reads follows the writing guide`, `- The model and thinking level of each role`, `- Every commit stays on the local branch`, `- An Orca worker sends each stop of a run to the coordinator`.
3. `it("names ADR-ART-C and ADR-ART-D, each with a link to its file in docs/decisions/", ...)`. For `ADR-ART-C` with `ADR-ART-C-when-a-run-stops-for-the-maintainer.md`, and `ADR-ART-D` with `ADR-ART-D-the-shape-of-a-run.md`, some decision line holds both the id and `docs/decisions/<file>`. The file exists at `docs/decisions/<file>` from the repository root, which is `new URL("../../", import.meta.url)` from the test file.
4. `it("says what each decision protects", ...)`. Every decision line matches `/protect/i`. Write it as `expect(lines.filter((l) => !/protect/i.test(l))).toEqual([])`.
5. `it("lists the builder, the CTO advisor and the independent reviewer, and no role that ADR-ART-D removes", ...)`. The rows of the table are the lines of the section "Models and thinking levels" that start with `|`, without the header line and the line of dashes. Split each row on `|` and trim the cells, so the cells are the role, the prompt, the inputs and the model. The prompt cells hold `` `builder.md` ``, `` `cto-review.md` `` and `` `pr-reviewer.md` ``. No line of the table holds any of `executor.md`, `implementer.md`, `implementer-escalation.md`, `code-reviewer.md`, `code-reviewer-simplicity.md`, `code-reviewer-deep.md`, `code-explorer.md` or `code-architect.md`. No role cell matches `/executor|implementer|code review|explor|architect/i`.
6. `it("gives each role with a prompt file the model and the thinking level of the header of its prompt", ...)`. For each row whose prompt cell is exactly one file name between backticks, matched by `` /^`([\w-]+\.md)`$/ ``, and whose file exists in `../skills/resolve-issue/agents/`, read the header of that prompt with `text.split("---")[1]`. Take the model from `/^model:\s*(\S+)/m` and the level from `/^effort:\s*(\S+)/m`. Take the model and the level of the row from the start of its last cell with `/^(\w+), (\w+)\./`. Compare both pairs in lower case. Skip every other row, such as the lead session and the helper of the builder, whose prompt cell starts with "None". Check that at least three rows were compared, so that a broken table cannot pass by skipping every row.

**The changed case of `cstack/test/guides/orca-worker.test.ts`.** Replace the case "settled-decisions.md names the heading of the answered questions next to the heading of the open questions" with this one, in the same place inside `describe("the guide coordinator-questions", ...)`, and keep its `settled()` helper:

```ts
  it("settled-decisions.md keeps a question for a person outside the run out of the pull request", () => {
    const line = settled()
      .split("\n")
      .find((l) => l.startsWith("- A question for a person outside the run never goes into the text of the pull request."));
    expect(line).toBeDefined();
    expect(line).toContain("(settled 2026-10-22,");
    expect(line).toContain("This rule is stricter on purpose, because since 2026-12-15 the pull request opens before the maintainer reads the page.");
    expect(line).toContain("It protects the user from questions sent in their name without their knowledge.");
  });
```

The case "settled-decisions.md records the relay of the coordinator and its limit" must pass unchanged, and so must `cstack/test/no-graphify.test.ts`. Run these three files alone, then the whole suite with `npm run typecheck` and `npm test` in `cstack/`, and wait for every test run to finish before you report. `cstack/test/pack.test.ts` and `cstack/test/skills-package.test.ts` check that the file ships, and the file keeps its name. The wording of the block above already passed `node cstack/scripts/check-wording.ts <draft> cstack/skills/resolve-issue/settled-decisions.md`. If you change one word of it, run that script again on your new draft from the repository root, with the draft outside the worktree.

## Documentation duties

- Comment on ticket #261 that says what changed in the settled decisions: applies, written to https://github.com/gambitl/claude-code-stack/issues/261
- Comment on the dependent ticket #263, which removes the prompts of the roles that go: applies, written to https://github.com/gambitl/claude-code-stack/issues/263. It says that the table no longer names those prompts, and that the new test compares only the rows whose prompt file exists, so removing a prompt cannot break it.
- Comment on ticket #262, which writes the guide of the deliver phase: applies, written to https://github.com/gambitl/claude-code-stack/issues/262. It says that the settled decision on a question for a person outside the run is stricter than ADR-ART-C on purpose, so the guide never lets such a question into the pull request text.
- Decision record: does not apply. ADR-ART-C and ADR-ART-D already record the decisions, and this ticket does not change them.
- Specification page `docs/projects/agents-run-the-ticket.md`: does not apply, because US-10 already describes this rewrite.
- README: does not apply, because no README names the settled decisions or the table of models.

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

**Impact notes.** No source code reads settled-decisions.md. The tests that read it are settled-decisions.test.ts, guides/orca-worker.test.ts, no-graphify.test.ts, pack.test.ts and skills-package.test.ts, and they all pass. The old prompts in `agents/` stay on disk until ticket #263 removes them.

**Correctness reviewer.** No bug. Two test gaps. The tests did not guard a reversed decision that comes back in other words, and the role pattern missed "implementation unit". Both fixed in the commit "fix(skill): check that no reversed decision comes back in other words".

**Security reviewer.** Nothing found. No secret, no private name, and all commits use the no-reply address. The full suite passed (2114 tests).

**Conventions reviewer.** Nothing at confidence 80 or above. Old prompts still on disk is for #263. Long sentences in the new lines follow the surrounding style, so declined.

**Simplicity reviewer.** Nothing to cut.

Independent review: none. The reviewer changed nothing. Judgment calls for the pull request:
- The case "does not bring a reversed decision back under other words" looks for three phrases only, so it is a light guard.
- The line on the single push no longer says that the hook asks the user when the executor pushes. The hook code still does until a later ticket changes it.
- The file says that the helpers that explore or design have no prompt file, but `code-explorer.md` and `code-architect.md` stay on disk until #263 removes them.
- The new test reads the header of `pr-reviewer.md`, which #258 rewrites in parallel. A change there of the model or level would break the test after a merge.


## Briefing

### What you should know about what was built

The file of settled decisions of resolve-issue now describes the run of four phases, and it does what the ticket asks. The six reversed decisions are gone, and the two protections that the CTO review block keeps are there. ADR-ART-C and ADR-ART-D each have their line with a full link, and the table of models lists only the roles of ADR-ART-D. I ran the five test files that read this file once more, and their 54 tests pass. The branch is up to date with `main`.

**What to watch**

- The file already describes the new run, while the code is still halfway there. The line on the single push says that the hook refuses every other `git push`. The hook still asks you when the old build agent pushes. `code-explorer.md` and `code-architect.md` also stay on disk until the ticket that removes the old prompts (#263). The epic accepts this halfway state until A3.
- The new test compares the table with the header of `pr-reviewer.md`, which the ticket that rewrites the independent reviewer (#258) changes in parallel. Its brief says that it keeps Opus and the high level. Check that header when you read #258, because a change there breaks this test after both merges.
- No test checks the "Inputs" column of the table, which is a copy of ADR-ART-D. If the ticket that writes the deliver guide (#262) changes what the lead session gives the builder, the copy will drift silently.

**What changed since the plan**

The review added a seventh test case. It refuses the words "approval gate", "copied verbatim" and "before the plan" in any decision line. This guard is light, because it looks for only these three phrases. The pattern of the removed roles now also catches "implementation unit".

#### Details

What was built matches Unit 1 of the plan. `cstack/skills/resolve-issue/settled-decisions.md` holds the block of the plan word for word, with the 22 dated lines of "Lessons applied" unchanged after the new introduction. `cstack/test/settled-decisions.test.ts` holds the six planned cases and one more. The case of `cstack/test/guides/orca-worker.test.ts` on the old line 39 now checks the new line on a question for a person outside the run. I ran `settled-decisions.test.ts`, `guides/orca-worker.test.ts`, `no-graphify.test.ts`, `pack.test.ts` and `skills-package.test.ts` on the branch: 5 files and 54 tests pass. The review log reports the full suite at 2114 passing tests. `git rev-list --left-right --count origin/main...HEAD` gives 0 behind and 8 ahead after a fetch.

The earlier questions are all resolved. The line on the hand-off to the builder points to the table and does not list the inputs again, as the user chose on 2026-12-16. The line on a question for a person outside the run says that it is stricter than ADR-ART-C on purpose and gives the reason, as the user chose on 2026-12-16. The three negative criteria are checked by the cases "drops the decisions that the run of four phases reverses", "does not bring a reversed decision back under other words" and "lists the builder, the CTO advisor and the independent reviewer, and no role that ADR-ART-D removes".

The file runs ahead of the code on two points, and both are expected. The line on the single push says that the hook refuses any other `git push` during a run. `cstack/src/hook/git-rules.ts`, line 76, says "Refuses `git push` for every agent but the executor, which the user is asked about.", and line 89 gives the executor the decision "ask". The plan chose to drop that clause, under `## Decisions`, because the executor goes in this epic. The file also says that the helpers that explore or design have no prompt file, while `code-explorer.md` and `code-architect.md` stay in `cstack/skills/resolve-issue/agents/` until #263. Decision 9 of epic #245 accepts a `main` that is half moved between two merges of A2, and no version ships before A3. The default, if nobody acts, is that the ticket that rewrites the hook for the new roles and #263 close both gaps. I found no guide, prompt or source file that names `settled-decisions.md`, so nothing else reads these lines.

The test of the models reads the header of `cstack/skills/resolve-issue/agents/pr-reviewer.md`, which says `model: opus` and `effort: high` on lines 4 and 5, both on `origin/main` and on this branch. #258 rewrites that prompt in parallel, and its brief says that it keeps both values. If it changes them, the case "gives each role with a prompt file the model and the thinking level of the header of its prompt" fails on `main` after both merges, and the fix is a one-cell change of the table. #263 cannot break this test, because the case skips a row whose prompt file is missing and the table names none of the prompts that #263 removes.

The "Inputs" column of the table is a copy of the table of ADR-ART-D, section "The four roles that stay", and no test compares the two. The before-plan block already raised it, and the first comment on the ticket asks for the copy, so I do not reopen it. The comment left on #262 covers the stricter rule on questions, but not this column. The independent reviewer of #262 is the right place to catch a drift.

The added case "does not bring a reversed decision back under other words" matches only `/approval gate|copied verbatim|before the plan/i`. It does not catch a reversed rule written in new words, such as "the user approves the plan". The negative criterion is still met, because the reviewers read every line, and a stronger guard would need a reader, not a pattern. The role pattern changed from "implementer" to "implement", so a row named "implementation unit" also fails.

I found no new question for a person outside the run, and no new blocking question.

I checked security and authorization, data model lock-in, scale and performance, failure modes and rollback, user-facing edge cases, operations and cost, and reversibility, and found nothing: the change is one prose file and two test files that no source code reads, and a git revert undoes it. Hidden coupling gave the three points above.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(skill): rewrite the settled decisions for the run of four phases

````markdown
## What this changes

The settled decisions of resolve-issue now match the new run of four phases. I removed the decisions that this project reverses: the single approval gate, the hand-off to the executor, the two blocks of the CTO advisor shown in full, the copy of the ticket in the plan file, the plan file in two parts, and the blocking questions answered before the plan.

I added three lines. One says when a run stops, and links ADR-ART-C. One gives the shape of a run, and links ADR-ART-D. One says that the lead session gives the builder only the inputs of the table and nothing from the conversation. The table of models now copies the table of ADR-ART-D, plus one row for the helper that takes over when the builder is stuck.

Two protections stay. A question for a person outside the run never goes into the pull request text, and a hand-written ticket that misses a section is a blocked ticket. The first rule is stricter than ADR-ART-C on purpose, because the pull request now opens before the maintainer reads the page. The 22 dated lines of "Lessons applied" are unchanged, and one sentence tells a digest to check them against the new texts.

## Tests

The new file `cstack/test/settled-decisions.test.ts` has seven cases. Its first case fails on the old file. It also checks the kept decisions, the two links, the word "protect" on every decision, the roles of the table, and that each row matches the header of its prompt. One case of `cstack/test/guides/orca-worker.test.ts` now checks the new line on questions for outsiders. `npm run typecheck` and the full `npm test` pass.

## Files touched

- `cstack/skills/resolve-issue/settled-decisions.md`
- `cstack/test/settled-decisions.test.ts` (new)
- `cstack/test/guides/orca-worker.test.ts` (one case)
- the plan file in `docs/plans/`

## Judgment calls and risks

- The case on reversed decisions that come back in other words looks for three phrases only, so it is a light guard.
- The line on the single push no longer says that the hook asks the user when the executor pushes. The hook code still does, until a later ticket changes it.
- The file says that the helpers that explore or design have no prompt file, but `code-explorer.md` and `code-architect.md` stay on disk until #263 removes them.
- The new test reads the header of `pr-reviewer.md`, which #258 rewrites in parallel. If #258 changes its model or level, this test breaks after both merge.

Plan file: `docs/plans/2026-12-16-261-rewrite-the-settled-decisions-of-resolve-issue.md`

Fixes #261
````

## Documentation

- Comment on ticket #261: https://github.com/gambitl/claude-code-stack/issues/261
- Comment on dependent ticket #263: https://github.com/gambitl/claude-code-stack/issues/263
- Comment on ticket #262: https://github.com/gambitl/claude-code-stack/issues/262
- Decision record, specification page and README: not needed, as the documentation duties say.


## Executor notes

Nothing this time.

## Hand-off log

- 2026-12-16: Build phase. Moved ticket #261 to "in progress" with cstack tracker move. Committed the plan file. Unit 1 was built by one implementer (commit 6b973da) with no escalation; typecheck and the full test suite passed. The review, the independent review, the rebase onto main, the documentation and the briefing followed, and the run returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

No real question before the plan. The ticket, its CTO review block, ADR-ART-C and ADR-ART-D decide every line, and no choice touches the four topics.

**I will do this unless you say no.**

- The new line on the hand-off to the builder will point to the table of roles instead of listing the inputs again. Point 5 of the ticket names four inputs, but the table of ADR-ART-D and `builder.md` name eight. Two lists in the same file would contradict each other.
- The new line on a question for a person outside the run will say that it is stricter than ADR-ART-C on purpose. ADR-ART-C allows such a question in the pull request once you have seen it. Without that sentence, the ticket that rewrites the guide of the deliver phase (#262) could follow the looser rule of the record.

#### Details

The ticket is ready to plan. Its decisions are locked by the ticket body, its CTO review block of 2026-12-15, its two comments, ADR-ART-C and ADR-ART-D, and the decisions block of epic #245. I did not reopen any of them. The draft round in "Open questions and answers" found no real question, and I agree with it. Every assumption under `## Decisions` stays as written, with the two refinements below.

The new line on the hand-off to the builder needs care. Scope point 5 says that the hand-off gives the builder "the page, the repository path, the conventions file and the writing guide, and nothing from the conversation". The table of ADR-ART-D lists more inputs for the builder: the page path, the run name, the repository path, the conventions file path, the writing guide path, the settings block that `cstack next` printed, the ticket key and the tracker name (`docs/decisions/ADR-ART-D-the-shape-of-a-run.md`, line 47). `cstack/skills/resolve-issue/agents/builder.md` lists the same eight inputs under "## Inputs" (lines 14 to 20), and line 22 says "You get nothing from the conversation that started the run." ADR-ART-D, line 59, says that the lead session gives the builder "the inputs of the table and nothing from the conversation". If the new settled line copies the shorter list of the ticket, the file holds two different lists of inputs, one in the table and one in the line. The line should say that the lead session gives the builder the inputs of the table and nothing from the conversation, and that it protects the context of the lead session. I rejected copying the eight inputs into the line, because a second copy would drift from the table. This is not a question: the line still says what the ticket asks, and it only avoids a contradiction. By default, the plan follows the wording of ADR-ART-D, line 59. Non-blocking.

The new line on a question for a person outside the run needs one more sentence. The CTO review block of the ticket, point 1, locks the stricter rule: such a question never goes into the pull request text. ADR-ART-C, line 26, says only that it "never reaches the text of the pull request before the maintainer has seen it". The plan already follows the CTO review block (assumption of 2026-12-16 under `## Decisions`). The gap is that the new settled line will link ADR-ART-C on a nearby line, while it states a stricter rule than that record. A later reader, the frozen `skills/digest-retros/SKILL.md` (lines 38 to 40 and 71), or the ticket that writes the guide of the deliver phase (#262) could take the record as the rule. One sentence in the line closes the gap: the rule is stricter than ADR-ART-C on purpose, because the pull request now opens before the maintainer reads the page. I rejected amending ADR-ART-C itself, because an accepted record belongs to its own ticket and this ticket changes only the settled decisions and their tests. By default, without the sentence, the two texts disagree silently. Non-blocking.

The plan may keep one more point in mind without acting on it. The assumption under `## Decisions` copies the four columns of the table of ADR-ART-D as they are, including "Inputs". The new test checks only the model and the level against the headers of the prompts. So the "Inputs" column is a copy that no test checks, and it will drift if #262 or a later ticket changes what the lead session passes. The first comment on the ticket asks to copy the table, so I do not reopen it. The independent reviewer of #262 is the right place to catch such a drift.

The parallel rewrite of `pr-reviewer.md` by #258 is already in the code mapping, and the brief says that it keeps `model: opus` and `effort: high`. I have nothing to add there.

I checked security and authorization, data model lock-in, scale and performance, failure modes and rollback, user-facing edge cases, operations and cost, and reversibility, and found nothing: the change is one prose file and two test files that no source code reads, and a git revert undoes it. Hidden coupling gave the two points above.

### Open questions and answers

The round has no real question. The ticket, its CTO review block, its two comments, ADR-ART-C, ADR-ART-D and the brief of the run decide every line of the new file. No choice of this ticket touches an architecture decision, a shared structure, the algorithmic complexity or a strong security decision.

The small choices that remained are written under `## Decisions` as assumptions not asked. They are the extra row of the table for the helper of the builder, the form of the two links, the wording of the rule against a generic sub-agent, the hook sentence of the line on the single push, the order of the lines, and how the new test reads the table and the word "protect".

One point needed a check, and the ticket settles it. ADR-ART-C, line 26, lets a question for a person outside the run reach the pull request after the maintainer has seen it. The CTO review block of the ticket is stricter: such a question never goes into the pull request text. The CTO review block locks the choice, so the new line follows it.

The advisor added two items under "I will do this unless you say no", and the question round sent them to the user through the coordinator with the negative criteria, on 2026-12-16.

- Question 1, non-blocking: how the new line on the hand-off to the builder names its inputs. Recommended: it points to the table of roles. The user picked "Elle renvoie au tableau des rôles, sans recopier la liste (recommandé) : une seule liste dans le fichier." (2026-12-16, the user, through the coordinator)
- Question 2, non-blocking: whether the new line on a question for a person outside the run says that it is stricter than ADR-ART-C. Recommended: yes, with the reason. The user picked "Oui, une phrase le dit, avec la raison : la pull request s'ouvre avant que tu lises la page (recommandé)." (2026-12-16, the user, through the coordinator)
- Question 3, non-blocking: whether the negative criteria are right. The user picked "Ils sont bons (recommandé)." (2026-12-16, the user, through the coordinator)

### Architecture options

No real choice remained, so no blueprint was drawn.
