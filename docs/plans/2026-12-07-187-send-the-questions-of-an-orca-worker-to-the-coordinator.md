# Plan: #187 — C1-4: Send the questions of an Orca worker to the coordinator, which asks the user with the question tool

Format: cstack-plan/2
Written by: cstack 0.4.1
Date: 2026-12-07
Ticket: https://github.com/gambitl/claude-code-stack/issues/187
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/run-lessons-into-checks.md`), ADRs in `docs/decisions/`
Branch: gambitl/coordinator-questions
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-07T14:10:35+01:00
Ready for review at: 2026-12-07T14:44:32+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** When `resolve-issue` runs as an Orca worker, it sends each question for the user to the coordinator. The coordinator asks the user with its question tool and sends back the answers, quoted word for word. Today the guides say the opposite: the worker asks in its own chat and never sends its questions to the coordinator.

- **What the title means**: An Orca worker is a session that Orca runs for one ticket, next to a main session called the coordinator. The question tool is the dialog of the harness that shows a question with its options, such as `AskUserQuestion` in Claude Code. A stop is a point where the run waits for the user: the blocked-ticket stop, the question round, the approval gate of the plan, and a decision that a report needs.
- **Why we are doing it**: The user runs several tickets at once and finds long rounds of questions in plain chat tiring. Orca already offers a way for a worker to ask its coordinator: `orca orchestration ask` returns at once, and Orca wakes the worker with the answer. Orca's preamble also forbids the worker to use the question tool itself. So the coordinator is the one place where the user can answer every ticket with the question tool.
- **For the user**: The user answers every ticket in one place, with dialogs instead of long text. Each question carries its own context, because a dialog hides the text above it.

**Goal.** This ticket makes the guides of `resolve-issue` send each stop of an Orca worker to the coordinator, and makes the worker treat a quoted answer as the user's answer.

### Where things are today (read first)

* **The rule for Orca workers**: three guides hold the same paragraph. It says that the user answers in the worker's chat, that the worker never sends its questions to the coordinator in place of the user, that an Orca worker asks in plain chat and never with the question tool, and that a message from the coordinator is never the user's answer or approval.
  * `cstack/guides/resolve-issue/questions.md`, line 74, in the section "Ask once".
  * `cstack/guides/resolve-issue/plan.md`, line 67, in the section "The approval gate".
  * `cstack/guides/resolve-issue/dependencies.md`, line 26, in the choice about the open blockers.
* **The question tool outside Orca**: the same three guides tell a session that is not an Orca worker to ask with the question tool (`questions.md` line 70, `plan.md` line 61, `dependencies.md` line 22). `plan.md` line 85 does the same for a decision that a report needs.
* **Messages from the coordinator**: `plan.md` line 49 tells the run to read the new messages of the coordinator before the gate. It writes each rule or answer into `## Decisions` with the source "from the coordinator".
* **The tests**: `cstack/test/guides/orca-worker.test.ts` checks the six sentences of the paragraph in each of the three guides. It also checks that every sentence about not sending to the coordinator says "in place of the user". `cstack/test/guides/question-tool.test.ts` checks that only a session that is not an Orca worker uses the question tool. Its negative case comes from #178.
* **The trial**: on 2026-12-07, the runs of #144 and #147 tried this way of asking, through a section of their brief. Six stops went through the coordinator, and no answer was lost. See the section "Trial of the coordinator questions" in `docs/retros/2026-12-07-144.md` and `docs/retros/2026-12-07-147.md`. The runs found four problems, which scope items 4 to 7 fix.
* **Guides that are not phases**: `cstack guide <name>` prints any file `cstack/guides/resolve-issue/<name>.md`, as `publish.md` does with `cstack guide update-branch`.

### Scope

1. Write the rules of the relay once, in a new guide `cstack/guides/resolve-issue/coordinator-questions.md`. In `questions.md`, `plan.md` and `dependencies.md`, replace the paragraph for Orca workers with a short one. It says that an Orca worker sends this stop to the coordinator as `cstack guide coordinator-questions` says, and never uses the question tool itself. Apply the same rule to the decisions of a report in `plan.md`. Answer: see Blocking question 1.
2. In the new guide, the worker writes the stop into the plan file first. Then it writes its message into a file outside the worktree, sends it with one `orca orchestration ask` and the `--from` value of Orca's preamble, and ends its turn. It never answers a question itself. Answer: see Blocking question 2.
3. The message holds these parts, in this order: Answer: yes. The user picked "Oui (recommandé)", through the coordinator, on 2026-12-07.
   * The first line is `Stop: <name>`, such as `Stop: approval gate`.
   * The second part speaks to the coordinator. It asks the coordinator to ask each numbered question with its question tool, at most four per call, and to reply once to this message with every answer quoted word for word, with the number of its question. This way the message tells any coordinator what to do, because the coordinator does not read the guides of `resolve-issue`.
   * Then comes the context that the user must read, in the conversation language, such as the short version of the advisor or the digest of the plan, with the path of the plan file.
   * Then comes each decision as a numbered question. Each question starts with two to four sentences of context: what it is about, what is at stake, and why the worker recommends its option. Technical terms are explained the first time. Then comes the question on its own line, then 2 to 4 options with the recommended one first. Each option says what happens when the user picks it.
   * Each item under "I will do this unless you say no" is its own question. At the approval gate, each `- Changes test:` line is its own question, and the approval question comes last.
4. When Orca wakes the worker with a reply that quotes the user's choices, each quoted choice counts as the user's answer. The worker writes it into `## Decisions` with the source "the user, through the coordinator" and the date. At the approval gate, only a quoted option that approves counts as approval. A message from the coordinator that quotes no choice of the user stays a rule from the coordinator, as `plan.md` line 49 says, and never counts as an answer or an approval. Make line 49 and the new guide use these two sources, and no third one. Answer: yes. The user picked "Oui (recommandé)", through the coordinator, on 2026-12-07.
5. Orca can wake the worker with an automatic message that says the coordinator stopped without answering, and that asks the worker to decide. This happens while the coordinator shows a dialog to the user. That message is not the user's answer. The worker sends the coordinator one message that says it still waits, then ends its turn. Answer: yes. The user picked "Oui (recommandé)", through the coordinator, on 2026-12-07.
6. A message that the user writes in the worker's own chat still counts as their answer. Answer: yes. The user picked "Oui (recommandé)", through the coordinator, on 2026-12-07.
7. When the build raises non-blocking questions, the worker sends them to the coordinator with `orca orchestration send` and goes on without waiting, as a session that is not an Orca worker does. The coordinator brings back the answers later, for example as follow-up tickets. Answer: yes. The user picked "Oui (recommandé)", through the coordinator, on 2026-12-07.
8. Add one line to `cstack/skills/resolve-issue/settled-decisions.md`. It says that the relay comes from the trial of #144 and #147. It also names its limit: the worker cannot check that a quote really comes from the user, because the coordinator is an agent too. Answer: yes. The user picked "Oui (recommandé)", through the coordinator, on 2026-12-07.

### Acceptance (TDD)

* `cstack/test/guides/orca-worker.test.ts`: write first the checks of the new paragraph in the three guides and of the rules of the new guide. See them fail, then pass. Remove the checks of the six old sentences.
* The same file: the new guide gives the four parts of the message in order, the rule about quoted answers, the two sources, and the rule about Orca's automatic message.
* `cstack/test/guides/question-tool.test.ts` passes without change, because an Orca worker still never uses the question tool.
* Negative: a guide that lets a message from the coordinator count as approval without a quoted option makes a guide test fail. Break this rule on purpose, and see the test fail.
* Negative: a guide that tells an Orca worker to answer a question itself, after Orca's automatic message, makes a guide test fail.
* `node cstack/scripts/check-wording.ts` passes on each new sentence, and `skill-size.test.ts` passes.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: none · Feeds: none

### Decisions already taken upstream

The parent epic is #160, "Epic: Turn run lessons into checks" (https://github.com/gambitl/claude-code-stack/issues/160). Its specification page is `docs/projects/run-lessons-into-checks.md`. Section 9 of that page holds this block, copied word for word:

**Decisions taken on 2026-12-05.** The user took these decisions with the digest, or when the frame was approved.

1. The nine tickets of the digest form this new epic, apart from epic #137.
2. Epic #137 goes first. A ticket of this project that changes a file that an open ticket of #137 also changes waits for that ticket. This holds even for a ticket that changes one line, such as US-1 or US-3.
3. US-5 waits for #148, so that #148 measures only the guards of epic #137.
4. US-6 belongs to this project, although it serves only this repository.
5. US-9 refuses only a hash that can be reached neither from `HEAD` nor from the target branch.
6. The guide text of US-4 is two sentences at most.
7. Each ticket that ends a temporary text of the digest removes it in the same change.
8. US-8 checks one pattern only. A pattern reads the subject of a commit, not its files, so a `docs:` commit that changes code still passes. The pattern of this repository requires a scope for every type except `docs` and `chore`. This covers the runs of #90, #100 and #118.
9. When version 3 of the plan format ships, `cstack` does what #98 did for version 1. It refuses a plan of version 2 for a run, and it names the version that reads it. `cstack audit` and `cstack measure` still read a plan of version 2. Runs in progress finish before the upgrade. Answer: yes. The user picked "Oui (recommandé)", through the coordinator, on 2026-12-07.
10. The command of US-7 runs the test suite itself. The prompt of the reviewer gives that call a time limit longer than the suite, so that the reviewer cannot end its turn while the tests run in the background. The user saw it word for word in the question round, through the coordinator, on 2026-12-07, and the coordinator said that it can wait.
11. The message of each new done check says what to write in the plan file to fix it. Each ticket that adds a done check updates the simulated runs of `cstack/test/e2e/`.
12. A `cstack` command keeps a waiting comment in the run folder, and `cstack publish` posts it once the checks are green. An agent cannot write there itself, because the hook of #147 refuses every write of an agent into `.git/cstack/`.
13. A change to `README.md` does not make a ticket wait for another one. Each ticket changes a different paragraph of it, and the update-branch phase merges them.
14. Inside this project, the tickets that change the same file also wait for each other. This applies to the list of phases and to `cstack/src/commands/publish.ts`, but not to the separate entries of `cstack/src/manifest.ts`.
15. A refused commit subject of US-8 stops the run with a needs-decision report, because only the user may rewrite the history of a run.

The block names three ADR candidates: ADR-RLC-A (version 3 of the plan format, created by #169), ADR-RLC-B (how the independent reviewer hands its result to the run, created by #166) and ADR-RLC-C (where a comment that needs the pull request link waits, created by #168). None of them exists yet in `docs/decisions/`. The specification page does not mention #187 yet.

## Negative criteria

1. Negative: a guide that lets a message from the coordinator count as approval without a quoted option makes a guide test fail. Break this rule on purpose, and see the test fail.
2. Negative: a guide that tells an Orca worker to answer a question itself, after Orca's automatic message, makes a guide test fail.

## Dependencies

clear

## Code mapping

**The three paragraphs to replace.** The same six-sentence paragraph for Orca workers sits in `cstack/guides/resolve-issue/questions.md` (line 74, section "Ask once"), `cstack/guides/resolve-issue/plan.md` (line 67, section "The approval gate") and `cstack/guides/resolve-issue/dependencies.md` (line 26, between the line "- Stop." and the line "When the user goes on anyway"). Only the third sentence differs between the three guides. The sentences of #178 for a session that is not an Orca worker are at `questions.md` line 70, `plan.md` lines 61 and 85, and `dependencies.md` line 22. They stay as they are.

**The other places that the relay touches in `plan.md`.** Line 49 reads the coordinator's new messages before the gate and writes them with the source "from the coordinator". Line 85 asks a decision of a report with the question tool when the session is not an Orca worker, and gives no rule for an Orca worker. The **done** bullet (line 89) lists the non-blocking questions of the build to the user, which scope item 7 changes for an Orca worker. The **needs-decision** bullets (lines 90 and 91) and the **needs-decision** bullet of the publish report (line 99) ask the user "as at the approval gate". The section "The report of the publish phase" holds the six sentences about `worker_done`, which `orca-worker.test.ts` checks and which this ticket does not change.

**The tests that check these words.** `cstack/test/guides/orca-worker.test.ts` checks the six sentences in each of the three guides (18 cases from the table `CASES`), and that every sentence with "never send" and "to the coordinator" says "in place of the user" (3 cases). Its second `describe` block checks `worker_done` and must keep passing. Its guard at line 146 checks that the block of mandatory steps of `questions.md`, `plan.md`, `publish.md` and `dependencies.md` names no "orca" and no "worker". Its guard at line 155 checks that `publish.md` never names Orca. Its guard at line 125 refuses `worker_done` in any guide or skill file other than `plan.md`, so the new guide must not name `worker_done`.

**The question tool test, which must pass without change.** `cstack/test/guides/question-tool.test.ts` (function `expectOnlyOutsideOrcaWorkers`, lines 39 to 52) splits each of the three guides into sentences. Every sentence that holds "question tool" must also hold "is not an Orca worker", "never with the harness's question tool" or "has no question tool". So a new sentence in these three guides that names the question tool must use one of those three phrases, for example "never with the harness's question tool". The test does not read the new guide.

**A new guide breaks an existing test.** `cstack/test/guides/phases-have-guides.test.ts`, case "guides and phases > finds no problem in the real phases and guides", refuses any file of `cstack/guides/resolve-issue/` that is not a phase. Today the folder holds exactly the 15 phase guides of `cstack/src/phases.ts`. `update-branch` is a phase (`cstack/src/phases.ts`, line 135), so the ticket's example of a guide that is not a phase does not hold. A new `coordinator-questions.md` therefore needs a change of this existing test, for example a short list of allowed guides that are not phases.

**How `cstack guide` reads a guide.** `readGuide()` in `cstack/src/commands/guide.ts` (line 26) prints any `guides/<skill>/<name>.md` whose name matches `^[a-z0-9][a-z0-9-]*$`. `withoutBlock()` in `cstack/src/guide-steps.ts` (line 119) returns the whole text when the file has no block of mandatory steps. So `cstack guide coordinator-questions` works with no change of code. Its error for an unknown name says "Known phases", and the README (line 84) says that `cstack guide <phase>` prints "the guide of one phase". `cstack/test/guides/steps-blocks.test.ts` and `cstack/test/e2e/resolve-issue.test.ts` iterate over the phases only, or accept any guide, so a guide without a block passes them.

**The wording checks that read every guide.** `cstack/test/manifest.test.ts` scans every guide for `cstack` command mentions, `cstack/test/guides/settings-applied.test.ts` refuses values that the settings own, `cstack/test/guides/helpers-are-sub-agents.test.ts` uses `cstack/test/helpers/orca-workers.ts`, and `cstack/test/no-graphify.test.ts` walks the guides too. `orcaWorkerSentences()` flags any sentence that holds "Orca worker" or "Orca workers" and one of the words "start", "starts", "started", "starting", "launch", "launches", "launched" or "launcher". `node cstack/scripts/check-wording.ts` runs four of these checks on a draft. `cstack/test/skill-size.test.ts` counts `SKILL.md` and the first phase guide only, so the new guide and the three changed guides do not change its count.

**The packaged files.** `cstack/test/pack.test.ts` checks with `toContain` that the package holds a list of guides, so a new guide does not break it. The `files` field of `cstack/package.json` ships the whole `guides` folder.

**Settled decisions.** `cstack/skills/resolve-issue/settled-decisions.md` has a section "Settled decisions", where each line says what the decision protects, and a section "Lessons applied", where `digest-retros` adds one dated line per change. The relay was chosen by the user, not by a digest, so its line fits the section "Settled decisions". `cstack/test/no-graphify.test.ts` and `cstack/test/helpers/owned-values.ts` treat this file as an exception, and `cstack/test/skills-package.test.ts` and `pack.test.ts` list it.

**Orca's commands.** The help of `orca orchestration ask` says: "From a worker, a new question goes to its coordinator and ask returns at once: end your turn, and Orca wakes you with the answer as mail. A worker that already finished waits for the answer instead." The help of `orca orchestration send` says: "Between a worker and its coordinator, every send wakes the other, status included." Both reach the coordinator. Only `ask` creates a question that the coordinator answers with `orca orchestration reply`, so the answer comes back tied to the question.

**The trial.** The retrospectives of #144 and #147 report four problems. Orca's automatic answer "Decide it yourself" arrived while the coordinator's dialog was open, four times in #144 and twice in #147 (scope item 5). The installed guides label a coordinator message "from the coordinator", while the trial asked for "the user, through the coordinator" (scope item 4). The plan guide does not stop after a done report with only non-blocking questions, while the trial made them a stop (scope item 7). The rule that each question carries its own context arrived in the middle of the run (scope item 3). A coordinator message in #144 also claimed something the user had not said, then took it back, which is the limit that scope item 8 names.

**History of the files.** `plan.md` changed in 19 of its last 30 commits together with other files, most often `questions.md` (6), `settled-decisions.md` (4), `plan-guards.test.ts` (3) and `orca-worker.test.ts` (3). The paragraph for Orca workers came from #96 (commits d30777c and f5e90e8), and #178 added the question tool (commits b86a783, 1433e11 and 59cc9e8). `phases-have-guides.test.ts` has one commit (061e491).

**Risks.** First, the new guide fails `phases-have-guides.test.ts` unless that test changes. Second, a new sentence in the three guides that names the question tool without one of the three allowed phrases fails `question-tool.test.ts`, which must not change. Third, a sentence that holds "Orca worker" and a verb such as "start" fails `helpers-are-sub-agents.test.ts`. Fourth, ticket #143 runs at the same time and changes `README.md` and other files, so a change to the README line of `cstack guide` may need a merge in the update-branch phase.

**Governing decisions.** ADR-RQG-A says that every helper is a sub-agent and that only an independent review by another agent runs as an Orca worker. The user confirmed on 2026-12-03 that no step of a ticket starts an Orca worker. The settled decision "One approval gate, in the `plan` phase, with explicit approval only" applies: a quoted option that approves must stay explicit. The settled decision "Tool-agnostic wording" names "the harness's question tool", so the new guide keeps that wording. No `WHY:` or `DECISION:` comment sits in the files to change, apart from the comment at the top of `question-tool.test.ts`, which says that an Orca worker keeps asking in plain chat because Orca's preamble forbids local question prompts. That comment becomes wrong in its second half, but the ticket says the test passes without change.

## Facts

- The section "Ask once" of the questions guide holds the paragraph for Orca workers that this ticket replaces. Source: `cstack/guides/resolve-issue/questions.md`, line 74: "The user answers in this chat, also when this session is an Orca worker."
- The section "The approval gate" of the plan guide holds the same paragraph. Source: `cstack/guides/resolve-issue/plan.md`, line 67: "Ask the gate and every question of this guide here, and never send them to the coordinator in place of the user."
- The choice about the open blockers in the dependencies guide holds the same paragraph. Source: `cstack/guides/resolve-issue/dependencies.md`, line 26: "Show the open blockers and the three answers here, and never send them to the coordinator in place of the user."
- The plan guide writes every message of the coordinator into `## Decisions` with the source "from the coordinator". Source: `cstack/guides/resolve-issue/plan.md`, line 49: "Write each rule or answer they give into `## Decisions`"
- The plan guide asks the decision of a report with the question tool only when the session is not an Orca worker. Source: `cstack/guides/resolve-issue/plan.md`, line 85: "When a report needs a decision from the user and this session is not an Orca worker"
- The done bullet of the plan guide lists the non-blocking questions of the build to the user. Source: `cstack/guides/resolve-issue/plan.md`, line 89: "Then list once, word for word, the non-blocking questions that the build raised, each with who it is for."
- In the three guides, a sentence that names the question tool passes the question tool test only when it also holds one of three phrases, such as "never with the harness's question tool". Source: `cstack/test/guides/question-tool.test.ts`, line 44: "never with the harness's question tool"
- The test of guides and phases refuses a file of the guides folder that is not a phase. Source: `cstack/test/guides/phases-have-guides.test.ts`, line 15: "belongs to no phase"
- `update-branch` is a phase, so no guide of `resolve-issue` is outside the phases today. Source: `cstack/src/phases.ts`, line 135: "update-branch"
- `cstack guide` prints any file of the guides folder of the skill whose name it receives. Source: `cstack/src/commands/guide.ts`, line 47: "return { ok: true, text: readFileSync(join(guides, skill, `${phase}.md`)"
- A guide without a block of mandatory steps is printed whole. Source: `cstack/src/guide-steps.ts`, line 120: "return { ok: true, text };"
- No guide or skill file other than `plan.md` may name `worker_done`. Source: `cstack/test/guides/orca-worker.test.ts`, line 132: "guides/resolve-issue/plan.md"
- The block of mandatory steps of the questions, plan, publish and dependencies guides must not name Orca or a worker. Source: `cstack/test/guides/orca-worker.test.ts`, line 151: "expect(block.toLowerCase()).not.toMatch(/orca|worker/);"
- A sentence that holds "Orca worker" and a verb such as "start" or "launch" fails the wording check against starting Orca workers. Source: `cstack/test/helpers/orca-workers.ts`, line 11: "/orca workers?/i.test(sentence)"
- The settled decisions file has a section for the decisions that the user settled on purpose. Source: `cstack/skills/resolve-issue/settled-decisions.md`, line 23: "## Settled decisions"
- The README says that `cstack guide` prints the guide of one phase. Source: `README.md`, line 84: "prints the guide of one phase of a skill"
- In the trial of #144, Orca sent its automatic answer while the coordinator's dialog was still open, four times, and the real answer came later. Source: `docs/retros/2026-12-07-144.md`, line 132: "four times, each time while the coordinator's dialog was still open"
- In the trial of #147, Orca sent its automatic message at both stops, and the run waited after one escalation. Source: `docs/retros/2026-12-07-147.md`, line 125: "The run sent one escalation each time and waited"
- In the trial of #144, a message of the coordinator claimed something that the user had not said, and a later message took it back. Source: `docs/retros/2026-12-07-144.md`, line 133: "a later message took it back, because the user had not said it"
- `cstack publish` refuses to push while a tracked file has uncommitted changes. Source: `cstack/src/commands/publish.ts`, line 103: "These tracked files have uncommitted changes, and they would not leave with the push"
- The retro phase commits only the retrospective file. Source: `cstack/guides/resolve-issue/retro.md`, line 48: "Commit the file on the current branch with a `docs` commit."

## Decisions

- This ticket turns the trial of the brief into the rule of the guides. Before the plan, read the section "Trial of the coordinator questions" of `docs/retros/2026-12-07-144.md` and of `docs/retros/2026-12-07-147.md`. They list the four problems that scope items 4 to 7 fix. This run follows the trial of its brief, not the guide that it writes, because the installed skill is 0.4.1. (2026-12-07, from the brief of the run)
- #178 changed `questions.md`, `plan.md` and `dependencies.md`. They ask with the question tool when the session is not an Orca worker, and `cstack/test/guides/question-tool.test.ts` checks it. Read the three guides on `main` before the plan. Keep every rule of #178 for a session that is not an Orca worker. (2026-12-07, from the brief of the run)
- Scope item 7 names `orca orchestration send` for the non-blocking questions after the build. `orca orchestration ask` also returns at once, and the coordinator is told about it for sure. It is not certain that a message of type `status` reaches the coordinator the same way. The plan chooses one of the two, and says why. (2026-12-07, from the brief of the run)
- `cstack/test/helpers/orca-workers.ts` flags a sentence that holds the words "Orca worker" and a verb such as "start" or "launch". Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree, and run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-07, from the brief of the run)
- Ticket #143 of epic #137 runs at the same time in another worktree. It changes `cstack unit red`, `cstack unit green`, the audit and the implementer prompt `cstack/skills/resolve-issue/agents/implementer.md`. Do not change its files. Both tickets may change `README.md` and a specification page. Change only what this ticket needs. When #143 merges first, the `update-branch` phase brings its changes into this branch. (2026-12-07, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-07, from the brief of the run)
- The installed `cstack` is 0.4.1, and the plan must work with it. Never write a `- Changes test:` line in the plan, because 0.4.1 refuses it. When the plan changes an existing test on purpose, say so in the plan as 0.4.1 allows, and the approval gate asks it as its own question. The hook of #145, #146 and #147 is not installed, so no hook guards this run. (2026-12-07, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-07, from the brief of the run)
- Every helper starts as a Claude Code sub-agent, and the units run one after the other. Never start an Orca worker for a helper. Nobody runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and it reports to the coordinator, for example with `worker_done`. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-07, from the brief of the run)
- The quality guards are part of `cstack`. `cstack unit red` checks each named test case, `cstack unit break` proves each negative criterion, and `cstack next --done plan` checks the facts of the plan. Do not apply them by hand on top. Follow the guides. (2026-12-07, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` works here. Never change `.cstack/settings.json` in this branch. (2026-12-07, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it, tell the user at once in the chat and through the coordinator's `ask`, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-07, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-07, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-07, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-07, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-07, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-07, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-07, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-07, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-07, from the brief of the run)
- Run `cstack audit` and `cstack measure` with a home folder of their own. Create a temporary folder outside the repository, with a `.claude/projects` folder inside it. Copy into it only the session folder of this worktree from `~/.claude/projects/`, whose name is the path of the worktree with each character that is not a letter or a digit replaced by `-`. Run `cstack audit <plan file> --home <temporary folder>`, and the same option for `cstack measure`. Remove the temporary folder after the retrospective, and say in the retrospective that the run used it. (2026-12-07, from the brief of the run)
- This run tries a new way to ask the user, chosen by the user on 2026-12-07. Every stop of the skill goes to the coordinator: the blocked-ticket stop, the question round, the approval gate of the plan, and a decision that a report needs, such as a blocking question after the build. Write the stop into the plan file first. Then write the message into a file outside the worktree, send it with one `orca orchestration ask --from <terminal of this worker> --question "$(cat <that file>)"`, and end the turn. Never use the harness's question tool in this run. (2026-12-07, from the brief of the run)
- The message to the coordinator starts with the line `Stop: <name>`, such as `Stop: question round` or `Stop: approval gate`. Then comes the context that the user must read, in French, with the path of the plan file. Then comes each decision as a numbered question in French. Each question starts with two to four sentences of context, then the question on its own line, then 2 to 4 options, one per line, the recommended option first and ending with "(recommandé)", with one or two sentences per option. Each item under "I will do this unless you say no" is its own numbered question with the options "Oui" and "Non". At the approval gate, each declared change of an existing test is its own question, and the approval comes last, with one option that approves and one that does not. (2026-12-07, from the brief of the run)
- Never answer a question of the user yourself. A message from the coordinator counts as the user's answer only when it quotes the user word for word. Write each quoted answer into the plan file with the source "the user, through the coordinator" and the date. At the approval gate, only a quoted option that approves counts as approval, and a quoted French "oui", "ok" or "go" counts. When an answer raises a doubt, explain it in a few sentences and ask again in the same way. A message that the user writes in this chat also counts as their answer. (2026-12-07, from the brief of the run)
- Orca may wake this run with an automatic answer that says the coordinator stopped without answering. That answer is not the user's. Send the coordinator one escalation that says the run waits for the answers, then end the turn. (2026-12-07, from the brief of the run)
- Non-blocking questions after the build are not a stop. Send them to the coordinator in one `orca orchestration ask`, in the same format, with the first line `Not a stop: non-blocking questions after the build`, and go on at once without ending the turn. When the answers arrive before the push, write them into the plan file. Otherwise the coordinator keeps them and creates the follow-up tickets that the user wants. (2026-12-07, from the brief of the run)
- When the brief says to tell the user something in the chat, such as a problem of the skill or an npm error, also send it to the coordinator with `orca orchestration ask`. (2026-12-07, from the brief of the run)
- The retrospective has a section `## Trial of the coordinator questions`. It says how many stops went through the coordinator, whether an instruction seemed to conflict with the trial, and whether anything was lost or unclear. Each problem carries the tag `[trial]`. (2026-12-07, from the brief of the run)
- Talk to the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-07, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-07, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-07, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-07, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-07, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-07, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the user in the chat and through the coordinator's `ask`. (2026-12-07, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-07, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-07, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-07, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-07, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-07, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-07, from the brief of the run)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence, give the path of the retrospective file, and say what the user still has to do. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-07, from the brief of the run)
- The new guide `cstack/guides/resolve-issue/coordinator-questions.md` holds the rules of the relay, and `cstack guide coordinator-questions` prints it whole. It has no block of mandatory steps, because no phase prints it, and it never names `worker_done`, because `orca-worker.test.ts` refuses that name in any guide other than `plan.md`. Unit 1 builds it, with the case "the guide coordinator-questions > cstack guide coordinator-questions prints the whole guide". (2026-12-07, the user's answer to blocking question 2, the user, through the coordinator)
- The existing test `cstack/test/guides/phases-have-guides.test.ts` changes on purpose in unit 1. A list `OTHER_GUIDES`, whose only entry is `coordinator-questions`, joins the names of the phases in the case "guides and phases > finds no problem in the real phases and guides". Any other guide that is not a phase still fails that case. The user accepted this change of an existing test at the approval gate. (2026-12-07, the user's answer to blocking question 2 and at the approval gate, the user, through the coordinator)
- An Orca worker writes each stop into the plan file first. Then it writes the message into a file outside the worktree, such as a file in the temporary folder of the system, sends it with one `orca orchestration ask --from <terminal> --question "$(cat <that file>)"`, and ends its turn. It takes the `--from` value from Orca's preamble. It never uses the harness's question tool itself, and it never answers a question of a stop itself. Unit 1 builds this, with the case "the guide coordinator-questions > sends each stop with one orca orchestration ask from a file outside the worktree, then ends the turn". (2026-12-07, from scope item 2 of the ticket)
- The message has four parts, in this order: the line `Stop: <name>`, a fixed English text for the coordinator that the worker copies word for word, the context that the user must read in the conversation language with the path of the plan file, and each decision as a numbered question in the conversation language. Unit 1 builds this, with the case "the guide coordinator-questions > gives the four parts of the message in order". (2026-12-07, from scope item 3 of the ticket)
- The fixed text asks the coordinator to show the context, to ask each numbered question with the question tool of its session, at most four questions in one call, and to name the ticket of the worker in each question. It also asks the coordinator never to answer a question itself, and to reply once, beginning with the first line of the message, with each chosen option quoted word for word with the number of its question. Unit 1 builds this, with the case "the guide coordinator-questions > gives the coordinator a fixed text that asks it to use its question tool and to quote every answer". (2026-12-07, the user, through the coordinator)
- Each question begins with two to four sentences of context, then the question on its own line, then 2 to 4 options, one per line, with the recommended option first and what happens when the user picks each one. Unit 1 builds this, with the case "the guide coordinator-questions > gives each question its own context and its options". (2026-12-07, from scope item 3 of the ticket)
- Each item under "I will do this unless you say no" is its own question. At the approval gate, each `- Changes test:` line is its own question, and the approval question comes last. Unit 1 builds this, with the case "the guide coordinator-questions > asks each item that it will do unless the user says no and each declared change of an existing test as a question of its own". (2026-12-07, from scope item 3 of the ticket)
- Each quoted choice of a reply counts as the user's answer to the question with its number, with the source "the user, through the coordinator" and the date. At the approval gate, only a quoted option that approves counts as approval. A message from the coordinator that quotes no choice of the user is a rule from the coordinator, and it is never the user's answer or approval. Unit 1 builds this, with the case "the guide coordinator-questions > counts a quoted choice as the user's answer and only a quoted option that approves as approval", which proves negative criterion 1. (2026-12-07, from scope item 4 of the ticket)
- A message of the coordinator has one of two sources, "(<date>, the user, through the coordinator)" or "(<date>, from the coordinator)", and never a third one, in the new guide and in `plan.md`. Unit 1 builds this, with the case "the guide coordinator-questions > gives a message of the coordinator one of two sources and never a third one". (2026-12-07, from scope item 4 of the ticket)
- When the coordinator's reply quotes no choice for a question, that question stays open. The worker sends it once more, in the same shape, and says that only the user may answer it. Unit 1 builds this, with the case "the guide coordinator-questions > keeps a question open when the reply quotes no choice and sends it again once". (2026-12-07, the user, through the coordinator)
- Orca's automatic message that the coordinator stopped without answering is not the user's answer, and the worker never answers a question itself after it. The worker sends the coordinator one `orca orchestration send --type escalation` that says it still waits, then ends its turn. It sends at most one such message for each stop, and at a second automatic message of the same stop it ends its turn without sending anything. Unit 1 builds this, with the case "the guide coordinator-questions > never answers after Orca's automatic message and sends at most one waiting message for each stop", which proves negative criterion 2. (2026-12-07, from scope item 5 of the ticket, and the limit of one message from the user, through the coordinator)
- A message that the user writes in the worker's own chat counts as their answer too. Unit 1 builds this, with the case "the guide coordinator-questions > counts a message that the user writes in the worker's own chat". (2026-12-07, from scope item 6 of the ticket)
- The questions after the build that can wait are not a stop. The worker sends them all in one `orca orchestration ask`, in the same shape, with the first line `Not a stop: non-blocking questions after the build`, and goes on at once without ending its turn. They still go into the pull request body, as today. When the answers reach the worker before the push, it writes each one next to its question under `## Non-blocking questions`, with its source and its date. An answer that arrives after the pull request is open never causes a push, and the coordinator keeps it for a follow-up ticket. Unit 1 builds this, with the case "the guide coordinator-questions > sends the questions after the build that can wait with one ask and goes on at once". (2026-12-07, the user's answer to blocking question 1 and the other answers of the question round, the user, through the coordinator)
- `cstack/skills/resolve-issue/settled-decisions.md` gets one line in its section "Settled decisions". It says that an Orca worker sends each stop to the coordinator, settled on 2026-12-07 after the trials of #144 and #147, what it protects, and its limit: the worker cannot check that a quote really comes from the user, because the coordinator is an agent too. Unit 1 builds this, with the case "the guide coordinator-questions > settled-decisions.md records the relay of the coordinator and its limit". (2026-12-07, from scope item 8 of the ticket, and the section as an assumption not asked)
- In `questions.md`, `plan.md` and `dependencies.md`, the six-sentence paragraph for Orca workers gives way to a short one. It keeps the sentence that defines an Orca worker, says that an Orca worker sends this stop to the coordinator as `cstack guide coordinator-questions` says, never with the harness's question tool, and says that a message from the coordinator counts as the user's answer only when it quotes the user's choice. Unit 2 builds this, with the cases "an Orca worker sends each stop to the coordinator > <file> sends the stop to the coordinator as the guide coordinator-questions says" and "an Orca worker sends each stop to the coordinator > <file> counts a message of the coordinator only when it quotes the user's choice" for each of the three files. (2026-12-07, from scope item 1 of the ticket)
- In `plan.md`, the gate paragraph also says that a message from the coordinator counts as approval only when it quotes an option that approves. Unit 2 builds this, with the case "an Orca worker sends each stop to the coordinator > plan.md counts a message of the coordinator as approval only when it quotes an option that approves". (2026-12-07, from scope item 4 of the ticket)
- In `plan.md`, the paragraph that reads the coordinator's messages before the gate writes a rule of the coordinator with "(<date>, from the coordinator)" and a quoted answer of the user with "(<date>, the user, through the coordinator)". Unit 2 builds this, with the case "an Orca worker sends each stop to the coordinator > plan.md writes a rule of the coordinator and a quoted answer of the user with their own sources". (2026-12-07, from scope item 4 of the ticket)
- In `plan.md`, an Orca worker sends the decision of a report to the coordinator as `cstack guide coordinator-questions` says. Unit 2 builds this, with the case "an Orca worker sends each stop to the coordinator > plan.md sends the decision of a report to the coordinator when the session is an Orca worker". (2026-12-07, from scope item 1 of the ticket)
- In the **done** bullet of `plan.md`, an Orca worker also sends the questions after the build that can wait to the coordinator, then goes on without waiting. Unit 2 builds this, with the case "an Orca worker sends each stop to the coordinator > plan.md sends the questions after the build that can wait to the coordinator and goes on". (2026-12-07, from scope item 7 of the ticket, with `orca orchestration ask` from the user, through the coordinator)
- Every rule of #178 for a session that is not an Orca worker stays word for word. Every sentence of the three guides that names the question tool also holds "is not an Orca worker", "never with the harness's question tool" or "has no question tool", so the checks of `cstack/test/guides/question-tool.test.ts` pass without a change. (2026-12-07, from the brief of the run and the ticket)
- Unit 2 removes on purpose the block "an Orca worker asks the user in its own chat" of `cstack/test/guides/orca-worker.test.ts`. It holds the 18 cases "<file>, <place>, sentence <i>" and the 3 cases "<file> keeps the coordinator for coordination: every sentence that says never send to the coordinator says in place of the user". The ticket asks for it, and the user accepted this removal at the approval gate. (2026-12-07, from the acceptance of the ticket, and at the approval gate, the user, through the coordinator)
- Unit 2 changes only the comment `WHY:` at the top of `cstack/test/guides/question-tool.test.ts`, so that it says that an Orca worker sends its questions to the coordinator. The checks of that file do not change. The user accepted this change at the approval gate too. (2026-12-07, the user, through the coordinator)
- The specification page `docs/projects/run-lessons-into-checks.md` gets a short tenth user story for #187, in the documentation phase. (2026-12-07, the user, through the coordinator)
- The README line about `cstack guide` gets one sentence that says it also prints the guide `coordinator-questions`, which is not a phase, in the documentation phase. The code of `cstack guide` does not change, so its error for an unknown name keeps the words "Known phases". (2026-12-07, assumption not asked)
- The two negative criteria of the ticket stay as they are written. (2026-12-07, the user, through the coordinator)
- The user approved the plan at the approval gate, with the quoted option "Oui, je valide le plan (recommandé)". (2026-12-07, the user, through the coordinator)

## Architecture

The approach is locked by the ticket and the answers of the question round. A new guide, `cstack/guides/resolve-issue/coordinator-questions.md`, holds every rule of the relay, and `cstack guide coordinator-questions` prints it. The guides `questions.md`, `plan.md` and `dependencies.md` keep the rules of #178 for a session that is not an Orca worker, and point an Orca worker to the new guide in a short paragraph. Guide tests in `cstack/test/guides/orca-worker.test.ts` check the exact words. No code of `cstack` changes. No new decision since the question round. No security surface, skip.

## Implementation units

### Unit 1: the guide that sends the stops of an Orca worker to the coordinator
- Files: `cstack/guides/resolve-issue/coordinator-questions.md`, `cstack/skills/resolve-issue/settled-decisions.md`, `cstack/test/guides/orca-worker.test.ts`, `cstack/test/guides/phases-have-guides.test.ts`
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > cstack guide coordinator-questions prints the whole guide
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > sends each stop with one orca orchestration ask from a file outside the worktree, then ends the turn
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > gives the four parts of the message in order
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > gives the coordinator a fixed text that asks it to use its question tool and to quote every answer
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > gives each question its own context and its options
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > asks each item that it will do unless the user says no and each declared change of an existing test as a question of its own
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > counts a quoted choice as the user's answer and only a quoted option that approves as approval
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > gives a message of the coordinator one of two sources and never a third one
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > keeps a question open when the reply quotes no choice and sends it again once
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > never answers after Orca's automatic message and sends at most one waiting message for each stop
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > counts a message that the user writes in the worker's own chat
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > sends the questions after the build that can wait with one ask and goes on at once
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > settled-decisions.md records the relay of the coordinator and its limit
- Negative criterion 1: the guide coordinator-questions > counts a quoted choice as the user's answer and only a quoted option that approves as approval
- Negative criterion 2: the guide coordinator-questions > never answers after Orca's automatic message and sends at most one waiting message for each stop
- Minimum code: create `cstack/guides/resolve-issue/coordinator-questions.md` with the exact text below, and add the exact line below to the section "Settled decisions" of `cstack/skills/resolve-issue/settled-decisions.md`, right after its last line, the one that ends "would drift from the real ones.". In `cstack/test/guides/phases-have-guides.test.ts`, add `const OTHER_GUIDES = ["coordinator-questions"];` with a comment that says these guides belong to no phase and that another guide names them with `cstack guide <name>`, and pass `[...PHASES.map((phase) => phase.name), ...OTHER_GUIDES]` in the case "finds no problem in the real phases and guides".
- Refactor: none
- Commit message: feat(skill): write the guide that sends the stops of an Orca worker to the coordinator
- Depends on: none

The new cases go into a new `describe("the guide coordinator-questions", ...)` block at the end of `cstack/test/guides/orca-worker.test.ts`. Each case reads `coordinator-questions.md` inside the case, so a missing file fails each case on its own. Each case checks the exact sentences that its rule needs with `toContain`. The case "cstack guide coordinator-questions prints the whole guide" calls `guide(["coordinator-questions"], io, { packageRoot })` from `cstack/src/commands/guide.ts`, as `cstack/test/guides/steps-blocks.test.ts` does, and expects exit code 0, no error output, and the whole file as output. The case "gives the four parts of the message in order" checks that these four texts appear in this order: "The first line is `Stop: <name>`", "The second part speaks to the coordinator", "The third part is the context that the user must read, in the conversation language.", "The fourth part holds each decision as a numbered question, in the conversation language.". The case "gives a message of the coordinator one of two sources and never a third one" reads the new guide and `plan.md`. It finds every text that matches `(<date>, ...)` and holds the word "coordinator", and it expects each to be "(<date>, the user, through the coordinator)" or "(<date>, from the coordinator)". It also expects the new guide to hold both. The case "counts a quoted choice as the user's answer and only a quoted option that approves as approval" checks the sentences "Each quoted choice counts as the user's answer to the question with its number.", "At the approval gate, only a quoted option that approves counts as approval.", "A message from the coordinator that quotes no choice of the user is a rule from the coordinator." and "It is never the user's answer or approval.". Its break patch changes "only a quoted option that approves counts as approval" into "any message from the coordinator counts as approval". The case "never answers after Orca's automatic message and sends at most one waiting message for each stop" checks the sentences "That message is not the user's answer, so never answer a question yourself after it.", "Send at most one such message for each stop." and "At a second automatic message of the same stop, end your turn without sending anything.", and the text "`orca orchestration send --type escalation`". Its break patch changes "so never answer a question yourself after it" into "so answer the question yourself after it". The case "settled-decisions.md records the relay of the coordinator and its limit" checks, inside the section "Settled decisions" of that file, the texts "after the trials of #144 and #147" and "Its limit is that the worker cannot check that a quote really comes from the user, because the coordinator is an agent too.".

This unit changes an existing test on purpose. In `cstack/test/guides/phases-have-guides.test.ts`, the case "guides and phases > finds no problem in the real phases and guides" accepts the guides of the list `OTHER_GUIDES`, whose only entry is `coordinator-questions`. The user agreed to this change in the question round. The approval gate asks it again as its own question.

The exact text of `cstack/guides/resolve-issue/coordinator-questions.md`, between the two fence lines of tildes:

~~~~markdown
# Send a stop to the coordinator

You read this guide when this session is an Orca worker and the run reaches a stop. A session is an Orca worker when its prompt opens with Orca's preamble, which gives a task ID and a dispatch ID. A stop is a point where the run waits for the user. The stops are the blocked-ticket stop, the question round, the approval gate of the plan, and a decision that a report needs.

At a stop, the coordinator asks the user each question with the question tool of its own session. Then it sends back the answers. Orca's preamble forbids the question tool to a worker, so never use the harness's question tool yourself.

## Send the stop

1. Write the stop into the plan file first, as the guide of the phase asks.
2. Write the message into a file outside the worktree, such as a file in the temporary folder of the system. The next section gives its shape.
3. Send it with one `orca orchestration ask --from <terminal> --question "$(cat <that file>)"`. Take the `--from` value from Orca's preamble.
4. End your turn. Orca wakes you with the answer.

Never answer a question of a stop yourself.

## The message

The message has four parts, in this order.

1. The first line is `Stop: <name>`, such as `Stop: question round` or `Stop: approval gate`.
2. The second part speaks to the coordinator, because the coordinator does not read these guides. Copy this text word for word:

   ```text
   To the coordinator: this message comes from an Orca worker that runs the resolve-issue skill. Show the user the context below. Then ask the user each numbered question with the question tool of your session, at most four questions in one call. Name the ticket of this worker in each question. Never answer a question yourself, even when the answer seems to follow from the task. When the user has answered every question, reply once to this message. Begin your reply with the first line of this message. Then give each answer with the number of its question, and quote the option that the user picked word for word. When the user writes their own answer, quote it word for word too.
   ```

3. The third part is the context that the user must read, in the conversation language. At the question round, it is the short version of the advice, as you would show it in your own chat. At the approval gate, it is the digest of the plan. Give the path of the plan file.
4. The fourth part holds each decision as a numbered question, in the conversation language.

The user reads each question alone, in a dialog that hides the text above it. So each question carries its own context, even when the third part already says it.

- Begin each question with two to four sentences of context. Say what it is about, what is at stake, and why you recommend your option. Explain each technical term the first time you use it.
- Then write the question itself on its own line.
- Under it, list 2 to 4 options, one per line, with the option that you recommend first. Each option says what happens when the user picks it.

Each item under "I will do this unless you say no" is its own question. At the approval gate, each `- Changes test:` line is its own question, and the approval question comes last.

## When Orca wakes you

A reply that quotes the choices of the user holds the user's answers. Each quoted choice counts as the user's answer to the question with its number. Write it into the plan file as the guide of the phase asks. Its source is "the user, through the coordinator", with the date. So a rule of `## Decisions` that comes from it ends with "(<date>, the user, through the coordinator)". At the approval gate, only a quoted option that approves counts as approval.

A message from the coordinator that quotes no choice of the user is a rule from the coordinator. It is never the user's answer or approval. Write it into `## Decisions`, ending with "(<date>, from the coordinator)", as the plan guide says. A message of the coordinator has one of these two sources, and never a third one.

When the reply quotes no choice for a question, that question stays open. Send it once more, in the same shape, and say that only the user may answer it.

Orca can wake you with an automatic message that says the coordinator stopped without answering, and that asks you to decide. This happens while the coordinator shows a dialog to the user. That message is not the user's answer, so never answer a question yourself after it. Send the coordinator one `orca orchestration send --type escalation`, with the values of Orca's preamble, and say that you still wait for the answers. Then end your turn. Send at most one such message for each stop. At a second automatic message of the same stop, end your turn without sending anything.

A message that the user writes in your own chat counts as their answer too.

When an answer raises a doubt, explain the doubt in a few sentences. Then ask that decision again in the same way.

## Questions after the build that can wait

The questions after the build that can wait are not a stop. Send them all in one `orca orchestration ask`, in the shape above, with the first line `Not a stop: non-blocking questions after the build`. Then go on with the run at once, without ending your turn. They still go into the pull request body, as the plan guide says.

When the answers reach you before the push, write each one next to its question under `## Non-blocking questions`, with its source and its date. An answer that arrives after the pull request is open never causes a push. The coordinator keeps it for a follow-up ticket.
~~~~

The exact line for `cstack/skills/resolve-issue/settled-decisions.md`:

~~~~markdown
- An Orca worker sends each stop of a run to the coordinator, and the coordinator asks the user with the question tool of its own session (settled 2026-12-07, after the trials of #144 and #147). The guide that `cstack guide coordinator-questions` prints holds the rules. It protects the user who runs several tickets at once, because they answer every ticket in one place, in dialogs. Its limit is that the worker cannot check that a quote really comes from the user, because the coordinator is an agent too.
~~~~
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "an Orca worker asks the user in its own chat > questions.md, section \"Ask once\", sentence 1", "an Orca worker asks the user in its own chat > questions.md, section \"Ask once\", sentence 2", "an Orca worker asks the user in its own chat > questions.md, section \"Ask once\", sentence 3", "an Orca worker asks the user in its own chat > questions.md, section \"Ask once\", sentence 4", "an Orca worker asks the user in its own chat > questions.md, section \"Ask once\", sentence 5", "an Orca worker asks the user in its own chat > questions.md, section \"Ask once\", sentence 6", "an Orca worker asks the user in its own chat > plan.md, section \"The approval gate\", sentence 1", "an Orca worker asks the user in its own chat > plan.md, section \"The approval gate\", sentence 2", "an Orca worker asks the user in its own chat > plan.md, section \"The approval gate\", sentence 3", "an Orca worker asks the user in its own chat > plan.md, section \"The approval gate\", sentence 4", and 21 more.

### Unit 2: the three guides send the stops of an Orca worker to the coordinator
- Files: `cstack/guides/resolve-issue/questions.md`, `cstack/guides/resolve-issue/plan.md`, `cstack/guides/resolve-issue/dependencies.md`, `cstack/test/guides/orca-worker.test.ts`, `cstack/test/guides/question-tool.test.ts`
- Test: `cstack/test/guides/orca-worker.test.ts`: an Orca worker sends each stop to the coordinator > questions.md sends the stop to the coordinator as the guide coordinator-questions says
- Test: `cstack/test/guides/orca-worker.test.ts`: an Orca worker sends each stop to the coordinator > plan.md sends the stop to the coordinator as the guide coordinator-questions says
- Test: `cstack/test/guides/orca-worker.test.ts`: an Orca worker sends each stop to the coordinator > dependencies.md sends the stop to the coordinator as the guide coordinator-questions says
- Test: `cstack/test/guides/orca-worker.test.ts`: an Orca worker sends each stop to the coordinator > questions.md counts a message of the coordinator only when it quotes the user's choice
- Test: `cstack/test/guides/orca-worker.test.ts`: an Orca worker sends each stop to the coordinator > plan.md counts a message of the coordinator only when it quotes the user's choice
- Test: `cstack/test/guides/orca-worker.test.ts`: an Orca worker sends each stop to the coordinator > dependencies.md counts a message of the coordinator only when it quotes the user's choice
- Test: `cstack/test/guides/orca-worker.test.ts`: an Orca worker sends each stop to the coordinator > plan.md counts a message of the coordinator as approval only when it quotes an option that approves
- Test: `cstack/test/guides/orca-worker.test.ts`: an Orca worker sends each stop to the coordinator > plan.md writes a rule of the coordinator and a quoted answer of the user with their own sources
- Test: `cstack/test/guides/orca-worker.test.ts`: an Orca worker sends each stop to the coordinator > plan.md sends the decision of a report to the coordinator when the session is an Orca worker
- Test: `cstack/test/guides/orca-worker.test.ts`: an Orca worker sends each stop to the coordinator > plan.md sends the questions after the build that can wait to the coordinator and goes on
- Minimum code: make the four text changes below in the three guides, and replace the comment `WHY:` at the top of `cstack/test/guides/question-tool.test.ts` with the exact comment below.
- Refactor: none
- Commit message: feat(skill): send the stops of an Orca worker to the coordinator from the three guides
- Depends on: 1

The new cases replace the block `describe("an Orca worker asks the user in its own chat", ...)` of `cstack/test/guides/orca-worker.test.ts` with a block `describe("an Orca worker sends each stop to the coordinator", ...)`. They read the same parts of the guides as the old block: the section "Ask once" of `questions.md`, the section "The approval gate" of `plan.md`, and the lines of `dependencies.md` between "- Stop." and "When the user goes on anyway". The three cases "<file> sends the stop to the coordinator as the guide coordinator-questions says" check, in that part, the sentence "A session is an Orca worker when its prompt opens with Orca's preamble, which gives a task ID and a dispatch ID." and the new sentence of that file that sends the stop. In the same case, they check that the whole guide no longer holds "The user answers in this chat, also when this session is an Orca worker.". The three cases "<file> counts a message of the coordinator only when it quotes the user's choice" check, in that part, the sentence "A message from the coordinator counts as the user's answer only when it quotes the user's choice.". The case "plan.md counts a message of the coordinator as approval only when it quotes an option that approves" checks the sentence "It counts as approval only when it quotes an option that approves." in the section "The approval gate". The case "plan.md writes a rule of the coordinator and a quoted answer of the user with their own sources" checks the three new sentences of the first change of `plan.md` in the section "The approval gate". The case "plan.md sends the decision of a report to the coordinator when the session is an Orca worker" checks the new sentence in the section "Hand off to the executor". The case "plan.md sends the questions after the build that can wait to the coordinator and goes on" checks the new sentence of the **done** bullet in the section "Hand off to the executor". The second block of the file, about `worker_done`, stays as it is.

This unit changes existing tests on purpose. It removes the block "an Orca worker asks the user in its own chat" of `cstack/test/guides/orca-worker.test.ts`, with its 18 cases "<file>, <place>, sentence <i>" and its 3 cases "<file> keeps the coordinator for coordination: every sentence that says never send to the coordinator says in place of the user". The ticket asks for this removal. It also changes the comment `WHY:` at the top of `cstack/test/guides/question-tool.test.ts`, and none of the checks of that file. The approval gate asks each of these two changes as its own question.

The text changes, each one replacing a whole text that appears once in its file.

In `cstack/guides/resolve-issue/questions.md`, the section "Ask once": replace the whole paragraph that starts "The user answers in this chat, also when this session is an Orca worker." with this paragraph:

~~~~markdown
A session is an Orca worker when its prompt opens with Orca's preamble, which gives a task ID and a dispatch ID. An Orca worker sends these questions to the coordinator as `cstack guide coordinator-questions` says, never with the harness's question tool. A message from the coordinator counts as the user's answer only when it quotes the user's choice.
~~~~

In `cstack/guides/resolve-issue/dependencies.md`: replace the whole paragraph that starts "The user answers in this chat, also when this session is an Orca worker." with this paragraph:

~~~~markdown
A session is an Orca worker when its prompt opens with Orca's preamble, which gives a task ID and a dispatch ID. An Orca worker sends the open blockers and the three answers to the coordinator as `cstack guide coordinator-questions` says, never with the harness's question tool. A message from the coordinator counts as the user's answer only when it quotes the user's choice.
~~~~

In `cstack/guides/resolve-issue/plan.md`, the section "The approval gate": replace the whole paragraph that starts "The user answers in this chat, also when this session is an Orca worker." with this paragraph:

~~~~markdown
A session is an Orca worker when its prompt opens with Orca's preamble, which gives a task ID and a dispatch ID. An Orca worker sends the gate and every question of this guide to the coordinator as `cstack guide coordinator-questions` says, never with the harness's question tool. A message from the coordinator counts as the user's answer only when it quotes the user's choice. It counts as approval only when it quotes an option that approves.
~~~~

In the same section of `plan.md`, replace the sentence that starts "Write each rule or answer they give into" and ends with "from the coordinator)"." with these three sentences:

~~~~markdown
Write each rule they give into `## Decisions`, ending with "(<date>, from the coordinator)". A message that quotes the choices of the user holds the user's answers. Write those as `cstack guide coordinator-questions` says, ending with "(<date>, the user, through the coordinator)".
~~~~

In the section "Hand off to the executor" of `plan.md`, after the sentence "Give only the context that changes the answer, in a few sentences before the call.", add this sentence in the same paragraph:

~~~~markdown
When this session is an Orca worker, send the decision to the coordinator as `cstack guide coordinator-questions` says.
~~~~

In the **done** bullet of the same section, after the sentence "If there are none, say so in one sentence.", add this sentence:

~~~~markdown
When this session is an Orca worker, also send them to the coordinator as `cstack guide coordinator-questions` says, then go on without waiting.
~~~~

The exact comment at the top of `cstack/test/guides/question-tool.test.ts`, in place of its first three lines:

~~~~text
// WHY: a session that is not an Orca worker asks each decision of the question round with the
// harness's question tool. An Orca worker sends its questions to the coordinator instead, because
// Orca's preamble forbids local question prompts, and the coordinator asks the user with its own tool.
~~~~
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 1", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 2", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 3", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 4", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 5", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 6", "an Orca worker sends worker_done once its pull request is open > guard: the mandatory steps block of questions.md names no orca or worker", "an Orca worker sends worker_done once its pull request is open > guard: the mandatory steps block of plan.md names no orca or worker", "an Orca worker sends worker_done once its pull request is open > guard: the mandatory steps block of publish.md names no orca or worker", "an Orca worker sends worker_done once its pull request is open > guard: the mandatory steps block of dependencies.md names no orca or worker".

## Documentation duties

- README: applies, written to `README.md`. The line about `cstack guide` gets one sentence that says it also prints the guide `coordinator-questions`, which is not a phase.
- Specification page: applies, written to `docs/projects/run-lessons-into-checks.md`. It gets a short tenth user story for #187, and its list of scope items names #187.
- Ticket comment: applies, written to #187, as the documentation phase says.
- Dependent tickets: does not apply, because the ticket feeds no other ticket.
- Decision record: does not apply. The user settled the relay in the question round, and unit 1 records it in `cstack/skills/resolve-issue/settled-decisions.md`. The epic names no decision record for this ticket.

## Blocking questions

### Question 1: ask or send for the questions after the build
When the build raises questions that can wait, does an Orca worker send them to the coordinator with `orca orchestration ask` or with `orca orchestration send`? Scope item 7 of the ticket names `send`. Both reach the coordinator and let the worker go on at once. With `ask`, the coordinator receives a question and answers it with `orca orchestration reply`, so the answer comes back tied to that question, and the worker uses the same command as at every stop. With `send --type status`, the coordinator is woken too, but it has no question to answer, so a later answer comes back as loose mail. I recommend `ask`.
- For: the user
- Answer: `orca orchestration ask`. The user picked "`orca orchestration ask` (recommandé)", through the coordinator, on 2026-12-07.

### Question 2: the new guide and the test of guides and phases
The new guide `coordinator-questions.md` is not a phase, and `cstack/test/guides/phases-have-guides.test.ts` refuses any file of the guides folder that is not a phase. The ticket assumed that such guides exist already, but `update-branch` is a phase. Do I change that existing test so that it accepts a short list of guides that are not phases, with `coordinator-questions` as its only entry? The other way is a file `coordinator-questions.md` in the skill folder, which the three guides name by its path, as they do with `writing.md`. Then no existing test changes, but the command `cstack guide coordinator-questions` does not exist, which goes against scope item 1. I recommend the change of the test.
- For: the user
- Answer: change the test, with a list of allowed guides that are not phases. The user picked "Modifier le test (recommandé)", through the coordinator, on 2026-12-07.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- Scope item 7 of the ticket names `orca orchestration send` for the questions after the build that can wait, and the guide uses `orca orchestration ask` instead. Blocking question: 1
- Scope item 1 of the ticket says that guides that are not phases exist already, and the existing test `cstack/test/guides/phases-have-guides.test.ts` changes to accept a list of guides that are not phases. Blocking question: 2

## Review log

Impact notes: no code of cstack changed. The changed guides are read by cstack/test/guides/ (orca-worker, question-tool, phases-have-guides), manifest, settings-applied and helpers-are-sub-agents tests, and by `cstack guide`; all pass. The usual companions of plan.md (questions.md, settled-decisions.md, tests) are in the diff. No WHY or DECISION comment conflicts.

Fixed: (1) the message file is named after the ticket and the stop, so two workers cannot overwrite each other (security); (2) approval at the gate also needs a quoted acceptance of every declared change of an existing test (correctness); (3) the question round gives the negative criteria and a tested answer a numbered question of their own (correctness).

Declined, because they go against the user-approved fixed text or sentences of `## Decisions`: the marker before each answer and `--body-file` in the fixed coordinator text (line of the fixed text, 2026-12-07); the cuts of simplicity (the repeated definition and the repeated sentence, pinned by the plan's exact text); a worker with no decision left may still wait in its own chat, as the old line of questions.md allows, which counts as the user's answer by scope item 6. The long sentence about Orca's automatic message is kept as the plan words it.

Independent review: changed nothing. Judgment calls for the pull request body: (1) the negative tests fail only when a rule sentence is removed, not when a contradicting sentence is added elsewhere, which the old scan of every sentence caught; (2) `question-tool.test.ts` passes without a change of its checks, but its `WHY:` comment changed, as the user accepted; (3) the guide tells the worker to send the escalation "with the values of Orca's preamble" and never names `--subject`, which Orca requires, so it depends on the preamble giving it; (4) the fixed text asks the coordinator to name the ticket, but the message names it only through the plan file path; (5) answers to the questions after the build can arrive while the executor runs, and writing them into the plan file then needs care.

## Briefing

### What you should know about what was built

The branch adds the guide `cstack/guides/resolve-issue/coordinator-questions.md`, which tells an Orca worker to send each stop to the coordinator. The three guides of the stops now point to it. It does what the ticket asked, with the two changes you chose before the plan: `orca orchestration ask` for the questions that can wait, and a small change of `phases-have-guides.test.ts`. The guide tests pass. The two rules that the ticket wants protected each make their test fail when the rule is broken on purpose.

**What you need to do**

- After the merge, release a new version of cstack and install it. Until then, every worker runs 0.4.1, which still tells it to answer in its own chat. So keep the trial section in the briefs until the install.
- At the same time, update the coordinator's own note that says a worker's questions are answered in the worker's chat and never asked again with the question tool. That note now contradicts the text that the guide sends to the coordinator.

**What to watch**

- An answer to the questions that can wait may reach the worker after the retrospective commit. The guide asks the worker to write it into the plan file, but nothing commits that change. `cstack publish` then refuses, because a tracked file has uncommitted changes. Nothing is pushed and the message is clear, but the worker must commit by hand. The pull request body also still lists that question as open.
- The worker cannot check that a quote really comes from you. In the first real runs, check that the coordinator asks you every question and never answers one itself. Orca's own guide invites a coordinator to answer when the answer "follows from the task".

**What changed since the plan**

- I added three rules to the new guide after the reviews. The message file is named after the ticket and the stop, so two workers cannot overwrite each other. Approval at the gate also needs your quoted acceptance of each declared change of an existing test. In the question round, the negative criteria and any answer I checked myself become one more numbered question.

#### Details

**Outcome and evidence.** The branch holds nine commits, two of them units, one review fix, and documentation. The three test files that the ticket touches pass: `npx vitest run test/guides/orca-worker.test.ts test/guides/question-tool.test.ts test/guides/phases-have-guides.test.ts` gave 60 passed cases on 2026-12-07. The run folder holds `units/1/break-1.json` and `units/1/break-2.json`, and both record exit code 1 for the cases that prove negative criteria 1 and 2. Scope items 1 to 8 each have their sentence in the new guide, in `plan.md`, `questions.md`, `dependencies.md` or `settled-decisions.md`. The checks of `question-tool.test.ts` did not change, and only its `WHY:` comment did, as the user accepted.

**The earlier questions.** Blocking question 1 was answered by the user with `orca orchestration ask`, and the guide uses it in its last section. Blocking question 2 was answered with the change of the test. `cstack/test/guides/phases-have-guides.test.ts` line 7 holds `OTHER_GUIDES`, and the real-folder case passes it next to the phase names, so the fixture case at line 24 still refuses `deploy.md`. The seven items that the user accepted without discussion are all in the new guide: the fixed English text for the coordinator, the tenth user story of the specification page, the `WHY:` comment, the questions that can wait in the pull request body, the question sent again once when the reply quotes no choice, at most one waiting message for each stop, and no push for a late answer. The question for Orca's maintainers stays open and sits under `## Non-blocking questions`. The negative criteria stayed as written.

**The release and the install.** The branch does not change the version in `cstack/package.json`, as `## Decisions` asks. The new guide reaches a worker only through `cstack guide coordinator-questions` of an installed cstack, and 0.4.1 still prints the old paragraph that sends every answer to the worker's chat. If nobody releases, the workers keep the old rule, and only a brief that carries the trial makes them use the coordinator.

**The coordinator's own note.** The coordinator keeps its own notes outside this repository. One of them says that the user answers a worker's questions in the worker's chat, and that the coordinator never asks them again with the question tool. The fixed text of the new guide asks the opposite. If nobody updates that note, a coordinator may refuse the request of the fixed text, or ask the user to go to the worker's chat.

**A late answer to the questions that can wait.** The phases run in this order: after-build-questions, ready, retro in the main conversation, then publish in a fresh executor (`cstack/src/phases.ts`, lines 137 to 144). The worker sends the questions that can wait in the **done** bullet of `plan.md`, after the ready phase has already drafted `## Pull request`. The retro phase commits only the retrospective (`cstack/guides/resolve-issue/retro.md`, line 48). So an answer that the worker writes into `## Non-blocking questions` after that commit stays uncommitted, and `cstack publish` refuses (`cstack/src/commands/publish.ts`, line 103). The refusal names the plan file, so no data is lost and nothing is pushed. The drafted pull request body is not updated either, so it still lists the answered question as open. An answer that arrives while the publish executor runs reaches the main conversation only after that turn, so it falls under the rule "never causes a push", but writing it into the plan file then leaves the worktree dirty after the push. This is a new question, non-blocking, because this ticket's acceptance criteria hold whatever the answer. It is for the user, as the maintainer of cstack: "When an answer to a question that can wait reaches an Orca worker after the retrospective commit, should the worker commit the plan file with a `docs` commit before `cstack publish` and update the drafted pull request body, or should it leave that answer with the coordinator for a follow-up ticket?" If nobody decides, a worker that meets the refusal will either commit by hand or report a failed publish.

**The limit of the relay.** `cstack/skills/resolve-issue/settled-decisions.md` now names it: the worker cannot check that a quote comes from the user. Orca's orchestration guide, as `orca skills get orchestration` printed it before the plan, tells a coordinator to answer a question itself "when the answer follows from the task or the user's instructions". The fixed text forbids that, and `docs/retros/2026-12-07-144.md` line 133 shows it happened once in the trial. Only real runs will show whether the fixed text is enough.

**What the reviews added.** The review fixed three gaps in commit 948a25a, beyond the exact text that the plan approved. The message file is named after the ticket and the stop, because two workers could otherwise write the same temporary file. Approval at the gate also needs a quoted acceptance of each declared change of an existing test, and a refusal makes the worker change the plan and send the gate again. This matches the trial line of `## Decisions` that asks each declared change as its own question. The question round makes the negative criteria and a tested answer one more numbered question, even when no other decision is left, as this run did with its question 11. The guide writes the options of that question in English ("they are fine", "I want to change them") inside a part that is in the conversation language, so a worker is expected to translate them. That is harmless.

**The judgment calls of the independent review.** The new negative cases fail when a rule sentence disappears, but not when a contradicting sentence is added elsewhere, which the old scan of every sentence caught. `orca orchestration send --help` lists `--subject` as required, and the guide says only "with the values of Orca's preamble". The trial of #147 sent its escalation without trouble (`docs/retros/2026-12-07-147.md`, line 125), so a worker finds the flag from the usage error at worst. The fixed text asks the coordinator to name the ticket, which it can read from the message file name, the plan file path and Orca's own sender of the mail.

**Areas with nothing to report.** I checked data model lock-in, scale with many workers at once, recurring cost, reversibility and security beyond the name of the message file, and found nothing: the change is prose and tests, and a revert undoes it.

## Non-blocking questions

- For the user, as the maintainer of cstack: "When an answer to a question that can wait reaches an Orca worker after the retrospective commit, should the worker commit the plan file with a `docs` commit before `cstack publish` and update the drafted pull request body, or should it leave that answer with the coordinator for a follow-up ticket?"
- For the maintainers of Orca: "When a coordinator's session waits for its user in a question dialog, Orca tells the worker that the coordinator stopped without answering and that it should decide itself. Is this intended, and could Orca hold that message while the coordinator waits for user input?"

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(skill): send the stops of an Orca worker to the coordinator

````markdown
An Orca worker now sends each stop of its run to the coordinator, and the coordinator asks the user with its question tool. Before, the guides told the worker to ask in its own chat. The user runs several tickets at once, so this lets them answer every ticket in one place, with dialogs.

A new guide, `cstack guide coordinator-questions`, holds the rules. The worker writes the stop into the plan file, writes its message into a file outside the worktree, sends it with one `orca orchestration ask`, and ends its turn. The message holds the `Stop:` line, a fixed text for the coordinator, the context, and the numbered questions. The guides `questions`, `plan` and `dependencies` point an Orca worker to the new guide.

Key decisions:

- A reply counts as the user's answer only when it quotes the user's choice. At the approval gate, only a quoted option that approves counts, and the user must also accept each declared change of an existing test.
- Orca's automatic message that the coordinator stopped without answering is never an answer. The worker sends at most one waiting message for each stop.
- The questions that can wait after the build go out with `orca orchestration ask`, not `send` as the ticket said, so the answer comes back tied to the question. The user chose this.
- `phases-have-guides.test.ts` now accepts a short list of guides that are not phases, because the new guide is one. The old tests for the six sentences "ask in your own chat" were removed, and the comment at the top of `question-tool.test.ts` changed. The user accepted these at the approval gate.
- `settled-decisions.md` records the relay and its limit: the worker cannot check that a quote really comes from the user, because the coordinator is an agent too.

Files: `cstack/guides/resolve-issue/coordinator-questions.md`, `questions.md`, `plan.md`, `dependencies.md`, `cstack/skills/resolve-issue/settled-decisions.md`, `cstack/test/guides/orca-worker.test.ts`, `phases-have-guides.test.ts`, `question-tool.test.ts`, `README.md` and `docs/projects/run-lessons-into-checks.md`. No code of `cstack` changed. The plan is in `docs/plans/2026-12-07-187-send-the-questions-of-an-orca-worker-to-the-coordinator.md`.

Judgment calls from the independent review, none of which needed a change:

- The negative tests fail when a rule sentence is removed, but not when a contradicting sentence is added elsewhere.
- The guide tells the worker to send the escalation with the values of Orca's preamble and never names `--subject`, so it depends on the preamble giving it.
- The fixed text asks the coordinator to name the ticket, but the message names it only through the plan file path.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- For the user, as the maintainer of cstack: "When an answer to a question that can wait reaches an Orca worker after the retrospective commit, should the worker commit the plan file with a `docs` commit before `cstack publish` and update the drafted pull request body, or should it leave that answer with the coordinator for a follow-up ticket?"
- For the maintainers of Orca: "When a coordinator's session waits for its user in a question dialog, Orca tells the worker that the coordinator stopped without answering and that it should decide itself. Is this intended, and could Orca hold that message while the coordinator waits for user input?"

Fixes #187
````

## Documentation

- Ticket comment: posted on https://github.com/gambitl/claude-code-stack/issues/187 with `cstack tracker comment`.
- README: `README.md`, the line about `cstack guide` names the guide `coordinator-questions`.
- Specification page: `docs/projects/run-lessons-into-checks.md`, user story US-10 and scope item 10.
- Settled decisions: `cstack/skills/resolve-issue/settled-decisions.md`, one line for the relay (unit 1).
- Dependent tickets: none, the ticket feeds no other ticket. Decision record: none, as the plan says.

## Executor notes

- I joined the close of the review phase to the test run with a pipe to `tail`, so the phase closed although one test had failed. The full suite then passed twice, so the failure was a timeout on a busy machine. The guide warns against this and I did it anyway.
- I could not send the non-blocking questions to the coordinator with `orca orchestration ask`, because the prompt of this executor gives no `--from` terminal. They are in "Non-blocking questions" for the main conversation to relay.

## Hand-off log

<one entry per executor run, dated: what the run did and which report it returned. The user's answers go in "Decisions", not here.>

- 2026-12-07, executor run 1: build phase started. Moved #187 to "in progress" with cstack tracker move. Built both units, ran the four reviews and the independent review, documented the ticket, wrote the briefing and drafted the pull request. Returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan**

**For the questions after the build that can wait, the worker uses `orca orchestration ask`, not `send`.** The ticket names `send`, so this departs from what the ticket fixes. Both commands wake the coordinator and let the worker go on at once. With `ask`, the coordinator gets a real question and answers it with `reply`, so the answer comes back tied to that question. I recommend `ask`, because every other stop uses it, and the trial of #144 used it for these questions without losing anything.

**I change the existing test `phases-have-guides.test.ts` so that it accepts a short list of guides that are not phases.** The new guide `coordinator-questions.md` is not a phase, and today this test refuses such a file. The other way, a file in the skill folder, removes the command `cstack guide coordinator-questions` that the ticket asks for. It also goes against a settled decision: the rules of a run come from cstack only, so that no copy drifts. I recommend changing the test, with `coordinator-questions` as its only entry.

**I will do this unless you say no**

- The part of the message for the coordinator is a fixed English text of the guide, copied word for word. It tells the coordinator never to answer itself, to name the ticket in each question, to quote the chosen option exactly, and to start its reply with the `Stop:` line.
- The specification page of the project gets a short user story for this ticket, because it does not name #187 yet.
- Only the `WHY:` comment at the top of `question-tool.test.ts` changes, because it says that a worker asks in its own chat. Its checks stay.
- The questions after the build that can wait go into the pull request, even when you have not answered them yet.
- When the coordinator's reply quotes no choice of yours for a question, that question stays open. The worker sends it again once, and says that only you may answer it.
- The worker sends at most one "I am still waiting" message per stop. Every send wakes the other side, so without this limit two agents can wake each other in a loop.
- An answer that arrives after the pull request is open never causes a push. The coordinator keeps it for a follow-up ticket.

**I checked it myself**

- Orca's own orchestration guide tells a coordinator to answer a worker's question itself when the answer follows from the task. That is why the fixed text forbids it.
- `cstack audit` reads only commands, never your messages, so a relayed answer changes nothing for it.

**A question for other people that can wait**

For the maintainers of Orca: "When a coordinator's session waits for its user in a question dialog, Orca tells the worker that the coordinator stopped without answering and that it should decide itself. Is this intended, and could Orca hold that message while the coordinator waits for user input?"

**Good to know**

- One of your coordinator's own notes still says that a worker's questions are answered in the worker's chat. Remove it when this ticket ships.
- These rules reach the workers only after a new release of cstack is installed. Until then, the brief of each run carries the trial.

#### Details

**Which Orca command carries the questions after the build.** This is blocking, and only the user can answer it, because scope item 7 of the ticket names `orca orchestration send`. The help of `orca orchestration ask` says: "From a worker, a new question goes to its coordinator and ask returns at once". So `ask` does not block the worker, which is what a question that can wait needs. The help of `orca orchestration send` contradicts itself in its own notes. It first says "Status never wakes: put where your work stands on your item (bot) or task (worker)", then "Between a worker and its coordinator, every send wakes the other, status included". The same notes say "to make one act, or to pass on your owner's decision or an instruction, send a question or handoff". So `send --type status` may not reach the coordinator as something to act on, and any answer comes back as loose mail. `send --type question` would work much like `ask`, but the worker would then use two different commands for the same job, and I rejected it for that reason. The trial used `ask` for these questions (`## Decisions`, the line that starts "Non-blocking questions after the build are not a stop"), and `docs/retros/2026-12-07-144.md` line 130 reports four stops, three questions after the build included, with nothing lost. If nobody decides, the guide follows the ticket, names `send`, and leaves the type open. The one risk of `ask` is a question still pending when the worker reports its end, which the item about late answers below covers.

**The test of guides and phases.** This is blocking, and only the user can answer it, because it changes an existing test on purpose. The installed cstack 0.4.1 refuses a `- Changes test:` line, so the approval gate asks it as its own question (`## Decisions`, the line that starts "The installed `cstack` is 0.4.1"). `cstack/test/guides/phases-have-guides.test.ts` lines 10 to 16 report every guide file that matches no phase, and lines 28 to 30 run that check on the real folder. `cstack/skills/resolve-issue/settled-decisions.md` line 41 says that the guides come from cstack and that a copy of the guides in the skill would drift from the real ones. A file in the skill folder would go against that line and against scope item 1. I also rejected making the relay a real phase in `cstack/src/phases.ts`. That would change `cstack next`, the expected steps of the audit, and would need a block of mandatory steps, which is far more than this ticket needs. The planner should pass the list of allowed guides as a parameter of `guideProblems`, so that the fixture case "names a guide that belongs to no phase" still fails on `deploy.md`. The error of `cstack guide` for an unknown name will list `coordinator-questions` among "Known phases" (`cstack/src/commands/guide.ts` lines 36 to 45), which is harmless. If nobody decides, the new guide makes this test fail, and the build cannot finish.

**The fixed text for the coordinator.** This is non-blocking. I keep the draft recommendation and add four things to the text. Orca's orchestration guide, as `orca skills get orchestration` prints it, says at lines 119 to 121 of its output: "Answer a `question` with `ORCA orchestration reply --id <message_id> --body "<answer>"` when the answer follows from the task or the user's instructions; otherwise ask the user first." A coordinator that follows Orca's guide may therefore answer a stop itself, which is what `docs/retros/2026-12-07-144.md` line 133 saw once. So the fixed text says first that the coordinator asks the user every numbered question and never answers one itself, even when the answer seems to follow from the task. Second, it asks the coordinator to name the ticket in each question, because the user runs several tickets at once and a dialog hides the text above it. Third, it asks for the label of the chosen option exactly as the message wrote it, or the user's own words marked as such, with the number of the question. This lets the worker match each answer against its own options. Fourth, the reply starts with the `Stop:` line of the message, so the worker can tie a reply to its stop even when it arrives after Orca's automatic message. The text also says to ask in plain chat when the coordinator has no question tool. If nobody decides, each worker words the request itself, and a coordinator that follows Orca's guide may answer for the user.

**The specification page.** This is non-blocking, and I keep the draft recommendation. `docs/projects/run-lessons-into-checks.md` lists nine user stories in section 4 and nine scope items in section 5, and none of them is #187. A tenth story and a tenth scope item keep the page true. If nobody decides, the epic links a ticket that its page does not describe.

**The comment at the top of the question tool test.** This is non-blocking, and I keep the draft recommendation. `cstack/test/guides/question-tool.test.ts` line 1 opens a `WHY:` comment whose second half says that an Orca worker keeps asking in plain chat. Only the comment changes, so the test still passes without a change of its checks, as the acceptance of the ticket asks.

**The questions after the build in the pull request body.** This is non-blocking, and I keep the draft recommendation. The pull request then shows the same open questions whether or not the user has answered through the coordinator yet. When an answer arrives before the push, the worker writes it next to its question, as the assumption in `## Decisions` says.

**A reply from the coordinator that quotes no choice.** This is non-blocking. Scope item 4 says that such a message stays a rule from the coordinator and never counts as an answer, but it does not say what the worker does next. Without a rule, the worker either waits forever or treats the stop as answered. I recommend that each question without a quoted choice stays open, and that the worker sends those questions again once, in one `ask`, saying that only the user may answer them, then ends its turn. A free answer of the user at the approval gate follows `cstack/guides/resolve-issue/plan.md` line 61: the worker answers it, then asks the gate again. This keeps the settled decision "One approval gate, in the `plan` phase, with explicit approval only" (`settled-decisions.md` line 27). If nobody decides, the guide leaves the case open.

**At most one waiting message per stop.** This is non-blocking. The help of `orca orchestration send` says that every send between a worker and its coordinator wakes the other. The plan of #96 records that Orca wakes the coordinator when a worker's turn ends without its final report (`docs/plans/2026-11-24-96-tell-a-ticket-worker-to-ask-in-its-own-chat-and-to-report-its-pull-request.md` line 173). In both trials, Orca's automatic message came once per stop (`docs/retros/2026-12-07-147.md` line 125, `docs/retros/2026-12-07-144.md` line 132). If it ever comes twice, a worker that answers each one with an escalation and a coordinator that wakes on each can loop while the user is away. I recommend that the worker sends one escalation per stop, and that it ends its turn without sending anything after any further automatic message for the same stop. If nobody decides, the guide says "one message" without saying what happens the second time.

**An answer after the pull request is open.** This is non-blocking. Orca's orchestration guide says at line 91 of its output that a finished or closed worker gets a later message as a follow-up task. So a coordinator's reply to the questions after the build can wake the worker after its final report. `settled-decisions.md` line 40 allows one push only, in the `publish` phase. I recommend that a late answer never changes the branch and never causes a push. The worker tells the coordinator that the answers stay with it for follow-up tickets, and reports again as the plan guide says. The new guide must not name the final report of Orca, because `cstack/test/guides/orca-worker.test.ts` lines 125 to 132 refuse it outside `plan.md`. If nobody decides, a worker woken late may try to record the answer in a branch that is already published.

**What I checked by reading.** `cstack/src/audit/calls.ts` lines 35 to 55 read only the `tool_use` items of a session, and the only Orca call they record is `orchestration worker-start`. No file of `cstack/src/audit/` reads the user's messages. So `orca orchestration ask` and an answer relayed by the coordinator change nothing for `cstack audit`.

**The question for Orca's maintainers.** This is non-blocking, for the maintainers of Orca, in English: "When a coordinator's session waits for its user in a question dialog, Orca tells the worker that the coordinator stopped without answering and that it should decide itself. Is this intended, and could Orca hold that message while the coordinator waits for user input?" Scope item 5 works around this behaviour, so the work is complete whatever the answer.

**Good to know.** The coordinator's own notes, kept outside this repository, still say that a worker's questions are answered in the worker's chat and never asked again with the question tool. They need an update when this ticket ships. The new guide reaches the workers only after a release of cstack and its installation, as the plan of #96 already noted at line 339. Until then, the brief of each run carries the trial.

**Locked decisions.** The paragraph that this ticket replaces came from the decision of #96 (the plan of #96, line 173), and the user reverses it on purpose with this ticket, so I do not reopen it. The settled decisions "One approval gate, in the `plan` phase, with explicit approval only" and "Tool-agnostic wording" (`settled-decisions.md` lines 27 and 31) and ADR-RQG-A stay as they are, and the plan keeps them. I checked data model lock-in, scale beyond several workers at once, recurring cost and reversibility, and found nothing there: the change is prose and tests, and a revert undoes it.

### Open questions and answers

1. Blocking question 1: `orca orchestration ask` or `orca orchestration send` for the questions after the build. Recommended answer: `ask`.
2. Blocking question 2: the change of `cstack/test/guides/phases-have-guides.test.ts` for a guide that is not a phase. Recommended answer: change the test, with a list of allowed guides that are not phases.
3. Non-blocking, asked as "I will do this unless you say no": the part of the message that speaks to the coordinator is a fixed English text in the new guide, and the worker copies it word for word. The coordinator does not read the guides, so a fixed text makes every worker ask the same thing. After the advice of the question round, the text also tells the coordinator never to answer a question itself, to name the ticket in each question, to quote each chosen option exactly, and to start its reply with the `Stop:` line. Recommended answer: yes.
4. Non-blocking, asked as "I will do this unless you say no": the specification page `docs/projects/run-lessons-into-checks.md` gets a short user story for this ticket, because it does not name #187 yet. Recommended answer: yes.
5. Non-blocking, asked as "I will do this unless you say no": the comment `WHY:` at the top of `cstack/test/guides/question-tool.test.ts` says that an Orca worker keeps asking in plain chat. Only that comment changes, and the checks of the file stay as they are. Recommended answer: yes.
6. Non-blocking, asked as "I will do this unless you say no": the questions after the build that can wait still go into the pull request body under "Open questions, not needed for this pull request", as today, even when the user has not answered them yet through the coordinator. Recommended answer: yes.
7. Non-blocking, asked as "I will do this unless you say no": when the coordinator's reply quotes no choice of the user for a question, that question stays open. The worker sends it again once, and says that only the user may answer it. Recommended answer: yes.
8. Non-blocking, asked as "I will do this unless you say no": the worker sends at most one message that says it still waits, for each stop. Every send between a worker and its coordinator wakes the other, so without this limit the two agents could wake each other in a loop. Recommended answer: yes.
9. Non-blocking, asked as "I will do this unless you say no": an answer to the questions after the build that arrives after the pull request is open never causes a push. The coordinator keeps it for a follow-up ticket. Recommended answer: yes.
10. Non-blocking, for the maintainers of Orca, open, not needed for this ticket: "When a coordinator's session waits for its user in a question dialog, Orca tells the worker that the coordinator stopped without answering and that it should decide itself. Is this intended, and could Orca hold that message while the coordinator waits for user input?"
11. The two negative criteria of the ticket, shown word for word in the question round. Answer: kept as they are. The user picked "Oui, ils me vont (recommandé)", through the coordinator, on 2026-12-07.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
