# Plan: #178 — C1-3: Ask each decision of the user with the question tool of the harness

Format: cstack-plan/2
Written by: cstack 0.4.1
Date: 2026-12-07
Ticket: https://github.com/gambitl/claude-code-stack/issues/178
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/run-lessons-into-checks.md`), ADRs in `docs/decisions/`
Branch: gambitl/question-tool
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-07T08:26:18+01:00
Ready for review at: 2026-12-07T08:42:17+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** When a run of `resolve-issue` needs a decision from the user, it asks through the question tool of the harness, one decision at a time. The user no longer has to read a long text and write each answer by hand.

- **What the title means**: The question tool is the dialog in which the harness asks the user a question and offers a few answers to pick from. In Claude Code, it is the tool `AskUserQuestion`. A run of `resolve-issue` stops for the user at planned moments: a blocked ticket, the question round and the approval gate of the plan. It also stops when the build raises a question that needs a decision. Today the guides show each of these stops as text, and the user answers in plain chat.
- **Why we are doing it**: The question round and the approval gate show long texts. Reading them makes the user passive and tired, so a decision can go through without real thought. On 2026-12-07, the run of #161 tried the question tool for the question round and the approval gate. The user said it was much better. One answer in the dialog also raised a doubt that the plain text had hidden.
- **For the user**: You answer each decision by picking an option, and the recommended option comes first. You still read the short version of the advisor and a short digest of the plan, but you no longer write the answers by hand.

**Goal.** This ticket makes the guides of `resolve-issue` ask each decision of the user through the question tool of the harness. An Orca worker keeps asking in plain chat.

### Where things are today (read first)

* **The question round**: `cstack/guides/resolve-issue/questions.md`, section "Ask once". It shows the short version of the CTO advisor exactly as the advisor returned it, then waits for a plain answer. It also says "Do not list the questions again, before or after it."
* **The approval gate**: `cstack/guides/resolve-issue/plan.md`, section "The approval gate". It gives a digest of at most ten lines, then says "Ask for approval with the harness's question tool, or in plain chat." Before the digest, it shows every `- Changes test:` line, which names an existing test that the plan changes on purpose.
* **The blocked-ticket stop**: `cstack/guides/resolve-issue/dependencies.md`. It asks the user to choose one of three answers: switch to the most upstream blocker, go on anyway, or stop.
* **The stops after the build**: `cstack/guides/resolve-issue/plan.md`, in the part about the reports of the executor. A `needs-decision` report holds a question for the user, or the blocking questions that the build raised.
* **The rule for Orca workers**: each of these three guides says "An Orca worker asks in plain chat, never with the harness's question tool, then ends its turn." The preamble that Orca gives a worker forbids local question prompts, so this rule stays. `cstack/test/guides/orca-worker.test.ts` checks that sentence word for word.
* **The settled decisions**: `cstack/skills/resolve-issue/settled-decisions.md` keeps tool-agnostic wording, such as "the harness's question tool", so that the skill works in other harnesses. It also settles that the short version of the block "Questions you may not be asking" is always shown. The trial kept both.
* **The trial of #161**: the question round still showed the short version of the advisor as text. Then each decision went through the question tool, with one question per decision, the recommended option first, and short text in the conversation language. When an answer raised a doubt, the agent explained in a few sentences, then asked again with the tool. The approval gate gave a short digest, then asked with the tool. An existing test that the plan changed on purpose got its own question.
* **The wording tests**: `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts`, `skill-size.test.ts` and `e2e/chain.ts` read every guide, so a new sentence can break them. The script `cstack/scripts/check-wording.ts`, from #162, runs four of these checks on a draft sentence.

### Scope

1. In the question round, keep showing the short version of the advisor as text. Then ask each decision through the question tool. Ask one question per decision, put the recommended option first, and write the options in the conversation language. A decision is a blocking question, or a point of the advisor that needs a choice from the user.
2. Change the sentence "Do not list the questions again, before or after it." so that it allows the questions of the tool. It still forbids a second list of the questions in text.
3. When an answer raises a doubt, the agent explains it in a few sentences, then asks again with the tool.
4. The items under "I will do this unless you say no" still count as accepted when the user does not object. The plan decides how the user can object to them through the tool.
5. At the approval gate, give the short digest, then ask for approval with the tool. Give each `- Changes test:` line its own question. Only the option that approves counts as approval, as today.
6. At the blocked-ticket stop and at the stops after the build, ask with the tool too. The three answers of the blocked-ticket stop become its options.
7. Name the limits of the tool in the guides. In Claude Code, one call holds at most 4 questions, each question has 2 to 4 options, and its header has at most 12 characters. When a round holds more decisions, the agent splits them over several calls. The user can always give their own answer instead of an option.
8. When the harness has no question tool, the agent asks in plain chat, as today.
9. Keep the rule for Orca workers. An Orca worker asks in plain chat, never with the tool, then ends its turn. Keep its sentence word for word in the three guides.
10. Write every answer into the plan file, as today.
11. Before the plan fixes a new sentence of a guide, run `node cstack/scripts/check-wording.ts` on it. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover.

### Acceptance (TDD)

* A guide test under `cstack/test/guides/` checks that `questions.md`, `plan.md` and `dependencies.md` tell a session that is not an Orca worker to ask each decision through the harness's question tool. Write it first, see it fail, then pass.
* The same test checks that the approval gate gives each `- Changes test:` line its own question.
* The same test checks that the guides name the limits of the tool, and say to split a round over several calls.
* `cstack/test/guides/orca-worker.test.ts` passes without change, so an Orca worker still asks in plain chat.
* Negative: a guide that tells an Orca worker to use the question tool makes the new guide test fail. Break this rule on purpose, and see the test fail.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: none · Feeds: none

### Decisions already taken upstream

The parent project is epic #160, "Turn run lessons into checks" (https://github.com/gambitl/claude-code-stack/issues/160). Its specification is `docs/projects/run-lessons-into-checks.md`. Section 9 of the specification holds these decisions, taken on 2026-12-05.

1. The nine tickets of the digest form this new epic, apart from epic #137.
2. Epic #137 goes first. A ticket of this project that changes a file that an open ticket of #137 also changes waits for that ticket. This holds even for a ticket that changes one line, such as US-1 or US-3.
3. US-5 waits for #148, so that #148 measures only the guards of epic #137.
4. US-6 belongs to this project, although it serves only this repository.
5. US-9 refuses only a hash that can be reached neither from `HEAD` nor from the target branch.
6. The guide text of US-4 is two sentences at most.
7. Each ticket that ends a temporary text of the digest removes it in the same change.
8. US-8 checks one pattern only. A pattern reads the subject of a commit, not its files, so a `docs:` commit that changes code still passes. The pattern of this repository requires a scope for every type except `docs` and `chore`. This covers the runs of #90, #100 and #118.
9. When version 3 of the plan format ships, `cstack` does what #98 did for version 1. It refuses a plan of version 2 for a run, and it names the version that reads it. `cstack audit` and `cstack measure` still read a plan of version 2. Runs in progress finish before the upgrade.
10. The command of US-7 runs the test suite itself. The prompt of the reviewer gives that call a time limit longer than the suite, so that the reviewer cannot end its turn while the tests run in the background.
11. The message of each new done check says what to write in the plan file to fix it. Each ticket that adds a done check updates the simulated runs of `cstack/test/e2e/`.
12. A `cstack` command keeps a waiting comment in the run folder, and `cstack publish` posts it once the checks are green. An agent cannot write there itself, because the hook of #147 refuses every write of an agent into `.git/cstack/`.
13. A change to `README.md` does not make a ticket wait for another one. Each ticket changes a different paragraph of it, and the update-branch phase merges them.
14. Inside this project, the tickets that change the same file also wait for each other. This applies to the list of phases and to `cstack/src/commands/publish.ts`, but not to the separate entries of `cstack/src/manifest.ts`.
15. A refused commit subject of US-8 stops the run with a needs-decision report, because only the user may rewrite the history of a run.

The specification has no user story for this ticket, because the ticket was added to the epic after the trial of #161 on 2026-12-07. None of the open questions of the specification concerns it.

The specification names three ADR candidates, ADR-RLC-A, ADR-RLC-B and ADR-RLC-C. None of them concerns this ticket, and none exists yet: #169, #166 and #168 create them.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. Negative: a guide that tells an Orca worker to use the question tool makes the new guide test fail. Break this rule on purpose, and see the test fail.

## Dependencies

clear

## Code mapping

The branch started 20 commits behind `main` and had no commit of its own. It was moved forward to `origin/main` (f1a372f) at the start of the run, so it holds the wording script of #162, `cstack/scripts/check-wording.ts`.

**The three guides.** `cstack/guides/resolve-issue/questions.md` asks the question round in its section "Ask once" (lines 66 to 76). Line 68 shows the short version of the advisor "exactly as the advisor returned it", then says "Then wait." Line 72 says "Do not list the questions again, before or after it." Line 74 says that an item under "I will do this unless you say no" counts as answered when the reply does not object to it, and that the plan file writes "accepted by default" next to it. `cstack/guides/resolve-issue/plan.md` holds the approval gate in its section "The approval gate" (lines 45 to 67). Line 55 shows every `- Changes test:` line, line 57 gives the digest of at most ten lines, and line 61 says "Ask for approval with the harness's question tool, or in plain chat." The stops after the build are the two **needs-decision** bullets at lines 84 and 85, and the **needs-decision** bullet of the publish report at line 93. `cstack/guides/resolve-issue/dependencies.md` lists the three answers of the blocked-ticket stop at lines 18 to 20.

**The Orca worker paragraph.** Each of the three guides holds the same paragraph of six sentences (questions.md line 70, plan.md line 63, dependencies.md line 22). Its fifth sentence is "An Orca worker asks in plain chat, never with the harness's question tool, then ends its turn." `cstack/test/guides/orca-worker.test.ts` checks the six sentences in a fixed part of each guide: the section "Ask once" of `questions.md`, the section "The approval gate" of `plan.md`, and the lines of `dependencies.md` between the line that starts with "- Stop." and the line that starts with "When the user goes on anyway". A new sentence of `dependencies.md` may sit in that part, but the six sentences must stay there. The same test refuses any sentence of these guides that says "never send" and "to the coordinator" without "never send them to the coordinator in place of the user". It also refuses the words "orca" and "worker" inside the block of mandatory steps at the top of each guide.

**Other tests that fix words of these guides.** `cstack/test/guides/questions-guards.test.ts` checks that the section "Ask once" holds "You may add one sentence of your own before it." before the sentence about the numbered list of negative criteria (lines 63 to 71). `cstack/test/guides/plan-guards.test.ts` checks that the paragraph "Tell the user the path of the plan file" is followed directly by the paragraph that starts "Show every `- Changes test:` line of the plan to the user" (lines 112 to 119). It also checks that the gate paragraph about `cstack next --done plan` comes right before "Tell the user the path of the plan file" (lines 67 to 72), and it fixes the block of mandatory steps of `plan.md`. `cstack/test/guides/planning-guides.test.ts` only checks that each planning phase has a guide file, so this ticket does not touch it. `cstack/test/e2e/resolve-issue.test.ts`, through `cstack/test/e2e/chain.ts`, checks that each guide still names the `cstack` commands that the run follows, such as `cstack next --done dependencies`, `cstack next --done questions` and `cstack next --done plan`. `cstack/test/skill-size.test.ts` counts only `SKILL.md` and `ticket.md`, so a change to the three guides cannot break it. `cstack/test/manifest.test.ts`, `guides/settings-applied.test.ts` and `guides/helpers-are-sub-agents.test.ts` scan every guide. The wording script runs their checks on a draft.

**The Orca worker rule of the wording checks.** `cstack/test/helpers/orca-workers.ts` (line 11) refuses a sentence that names an Orca worker together with one of the words start, starts, started, starting, launch, launches, launched or launcher. So a new sentence that names an Orca worker must avoid these words, for example "an Orca worker starts" or "the harness starts".

**The settled decisions.** `cstack/skills/resolve-issue/settled-decisions.md` line 31 keeps the tool-agnostic wording "the harness's question tool". Line 32 keeps the short version of the block "Questions you may not be asking" always shown. Line 27 keeps one approval gate with explicit approval only. This ticket does not change that file.

**The advisor prompt.** `cstack/skills/resolve-issue/agents/cto-review.md` sorts the short version into groups. The first group, "I need your answer before I plan", holds the decisions only a person can take, each with the recommendation first. The second group, "I will do this unless you say no", holds points that count as accepted when the reply does not object to them. This ticket does not change the prompt, and the guides keep this rule.

**`SKILL.md`.** Line 61 of `cstack/skills/resolve-issue/SKILL.md` names the planned stops, but it does not say how they are asked. This ticket does not need to change it.

**The test pattern.** A guide test reads the guide with `readFileSync(new URL("../../guides/resolve-issue/<file>", import.meta.url), "utf8")` and cuts a section with a small `section()` helper, as `orca-worker.test.ts` and `plan-guards.test.ts` do. A new test file that imports only `node:fs` and `vitest` has no module to wait for, so each of its cases can fail on its own. The repository settings declare a per-case JUnit report, so `cstack unit break` can prove a negative criterion. That command patches only the code files of a unit, and a guide under `cstack/guides/` is a code file for it, because it is not under a folder named `test`.

**History and risks.** `plan.md` changed in 17 of the last 30 commits that touched it, and it often changes with `questions.md`, `settled-decisions.md` and `orca-worker.test.ts`. Tickets #144, #163 and #169 change the same guides after this one, so a small and local change keeps their rebase easy. The last change to the Orca worker paragraph was "fix(skill): finish the worker rules of #96" (f5e90e8). No `WHY:` or `DECISION:` comment sits in the three guides.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The question round shows the short version of the advisor as text today. Source: `cstack/guides/resolve-issue/questions.md`, line 68: "Show the short version to the user exactly as the advisor returned it."
- The question round forbids a second list of the questions today. Source: `cstack/guides/resolve-issue/questions.md`, line 72: "Do not list the questions again, before or after it."
- An item under "I will do this unless you say no" counts as answered when the reply does not object to it. Source: `cstack/guides/resolve-issue/questions.md`, line 74: "An item under "I will do this unless you say no" counts as answered when the reply does not object to it."
- The questions guide holds the sentence of the Orca worker rule. Source: `cstack/guides/resolve-issue/questions.md`, line 70: "An Orca worker asks in plain chat, never with the harness's question tool, then ends its turn."
- The plan guide holds the sentence of the Orca worker rule. Source: `cstack/guides/resolve-issue/plan.md`, line 63: "An Orca worker asks in plain chat, never with the harness's question tool, then ends its turn."
- The dependencies guide holds the sentence of the Orca worker rule. Source: `cstack/guides/resolve-issue/dependencies.md`, line 22: "An Orca worker asks in plain chat, never with the harness's question tool, then ends its turn."
- The approval gate lets the session ask with the question tool or in plain chat today. Source: `cstack/guides/resolve-issue/plan.md`, line 61: "Ask for approval with the harness's question tool, or in plain chat."
- The approval gate shows every declared change of an existing test today. Source: `cstack/guides/resolve-issue/plan.md`, line 55: "Show every `- Changes test:` line of the plan to the user, with its unit, its test and its reason."
- A stop after the build asks the decision first, then the recommendation, then the context. Source: `cstack/guides/resolve-issue/plan.md`, line 84: "Ask the user the question it returns, as `writing.md` asks: the decision first, then your recommendation, then only the context that changes the answer."
- The blocked-ticket stop offers three answers. Source: `cstack/guides/resolve-issue/dependencies.md`, line 16: "Then ask the user to choose one of three answers:"
- The Orca worker test checks the rule sentence word for word in the three guides. Source: `cstack/test/guides/orca-worker.test.ts`, line 23: "fifth: "An Orca worker asks in plain chat, never with the harness's question tool, then ends its turn.","
- The Orca worker test reads the part of the dependencies guide between the line that starts with "- Stop." and the line that starts with "When the user goes on anyway". Source: `cstack/test/guides/orca-worker.test.ts`, line 53: "part: (text: string) => between(text, "- Stop.", "When the user goes on anyway"),"
- The Orca worker test refuses the words orca and worker in the block of mandatory steps of each guide. Source: `cstack/test/guides/orca-worker.test.ts`, line 151: "expect(block.toLowerCase()).not.toMatch(/orca|worker/);"
- The plan guards test needs the paragraph that shows the declared changes of existing tests right after the paragraph that gives the path of the plan file. Source: `cstack/test/guides/plan-guards.test.ts`, line 117: "expect(gate.slice(paragraphEnd + 2).startsWith(SHOW + "\n\n")).toBe(true);"
- The questions guards test needs "You may add one sentence of your own before it." before the sentence about the list of negative criteria. Source: `cstack/test/guides/questions-guards.test.ts`, line 69: "expect(ask.indexOf("You may add one sentence of your own before it.")).toBeLessThan(ask.indexOf(sentence));"
- The settled decisions keep the tool-agnostic name of the question tool. Source: `cstack/skills/resolve-issue/settled-decisions.md`, line 31: "- Tool-agnostic wording: the conventions file, the tracker, the forge, a fresh sub-agent, the harness's question tool."
- The wording check refuses a sentence that names an Orca worker together with a word such as start or launch. Source: `cstack/test/helpers/orca-workers.ts`, line 11: "/orca workers?/i.test(sentence) && /\b(start|starts|started|starting|launch|launches|launched|launcher)\b/i.test(sentence);"
- In Claude Code, one call of the question tool holds at most 4 questions, each question has 2 to 4 options, its header has at most 12 characters, and the user can always give their own answer. The schema of the tool in this session shows the same limits. Source: `docs/plans/2026-12-07-178-ask-each-decision-of-the-user-with-the-question-tool-of-the-harness.md`, line 51: "In Claude Code, one call holds at most 4 questions, each question has 2 to 4 options, and its header has at most 12 characters."
- The plan guards test fixes the whole paragraph that shows the declared changes of existing tests, word for word, so no sentence can be added to that paragraph. Source: `cstack/test/guides/plan-guards.test.ts`, line 99: "Show every `- Changes test:` line of the plan to the user, with its unit, its test and its reason. These are the existing tests that the plan changes on purpose, and the user approves them with the plan. When the plan has none, say so in one sentence."
- The audit proves an action step only when it is one of the git actions, so it never reads how the user answered the question round or the approval gate. Source: `cstack/src/audit/evaluate.ts`, line 99: "const proved = (GIT_ACTIONS as readonly string[]).includes(step.action);"
- The ticket guide asks the user when a rule of the brief conflicts with a gate, outside the three guides of this ticket. Source: `cstack/guides/resolve-issue/ticket.md`, line 50: "When a rule conflicts with a gate, the ticket, the settings file or the conventions file, ask the user first."
- The skill file asks the user when it is unclear which conventions file applies, outside the three guides of this ticket. Source: `cstack/skills/resolve-issue/SKILL.md`, line 42: "If there are none, or it is unclear which applies, ask the user."

## Decisions

- This ticket changes prose only. It changes the guides `questions.md`, `plan.md` and `dependencies.md` under `cstack/guides/resolve-issue/`, and the guide tests that check them. It changes no code under `cstack/src/`. Keep the change to these guides and their tests. (2026-12-07, from the brief of the run)
- This run itself asks the user in plain chat, because it runs as an Orca worker and Orca's preamble forbids local question prompts. Never use the harness's question tool in this run. The ticket keeps exactly this rule for every Orca worker. (2026-12-07, from the brief of the run)
- Several tests fix sentences of these guides word for word. Read `cstack/test/guides/orca-worker.test.ts`, `questions-guards.test.ts`, `plan-guards.test.ts` and `planning-guides.test.ts` before the plan fixes any words. `orca-worker.test.ts` keeps the sentence "An Orca worker asks in plain chat, never with the harness's question tool, then ends its turn." in all three guides. (2026-12-07, from the brief of the run)
- Before the plan fixes a new sentence, write it into a draft file outside the worktree, and run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-07, from the brief of the run)
- Never change `cstack/skills/resolve-issue/settled-decisions.md`. It keeps tool-agnostic wording, such as "the harness's question tool". It also keeps the short version of the block "Questions you may not be asking" always shown. (2026-12-07, from the brief of the run)
- When a guide gives the limits of the question tool, it says that they are the limits of Claude Code. (2026-12-07, from the brief of the run)
- Avoid changing `cstack/skills/resolve-issue/SKILL.md` if you can. `skill-size.test.ts` counts `SKILL.md` and `ticket.md` together, with almost no margin. If line 61 of `SKILL.md`, about the planned stops, must change, measure the size before the plan fixes the words. (2026-12-07, from the brief of the run)
- Tickets #144, #163 and #169 change the same guides, and they wait for this ticket. (2026-12-07, from the brief of the run)
- Ticket #161 of the same epic runs at the same time, outside Orca. It changes `cstack/src/commands/audit.ts`, `cstack/src/measure/sessions.ts`, their tests and `README.md`. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-07, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-07, from the brief of the run)
- The installed `cstack` is 0.4.1, and the plan must work with it. Never write a `- Changes test:` line in the plan, because 0.4.1 refuses it. The hook of #145 is not installed, so no hook guards this run. (2026-12-07, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-07, from the brief of the run)
- Every helper starts as a Claude Code sub-agent, and the units run one after the other. Never start an Orca worker for a helper. Nobody runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and it reports to the coordinator, for example with `worker_done`. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-07, from the brief of the run)
- The quality guards are part of `cstack`. `cstack unit red` checks each named test case, `cstack unit break` proves each negative criterion, and `cstack next --done plan` checks the facts of the plan. Do not apply them by hand on top. Follow the guides. (2026-12-07, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` works here. Never change `.cstack/settings.json` in this branch. (2026-12-07, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it, tell the user in the chat at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it in the chat. (2026-12-07, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-07, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-07, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-07, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-07, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-07, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-07, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-07, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-07, from the brief of the run)
- Run `cstack audit` and `cstack measure` with a home folder of their own. Create a temporary folder outside the repository, with a `.claude/projects` folder inside it. Copy into it only the session folder of this worktree from `~/.claude/projects/`, whose name is the path of the worktree with each character that is not a letter or a digit replaced by `-`. Run `cstack audit <plan file> --home <temporary folder>`, and the same option for `cstack measure`. Remove the temporary folder after the retrospective, and say in the retrospective that the run used it. (2026-12-07, from the brief of the run)
- Every stop of the skill goes to the user in the chat: the blocked-ticket stop, the question round, the approval gate of the plan and the questions after the build. Never answer them yourself, and never send them to the coordinator. Wait for the user's explicit approval at the gate. A French "oui", "ok" or "go" counts as approval. Use the coordinator's `ask` only for coordination, for example for a decision about another ticket. (2026-12-07, from the brief of the run)
- Talk to the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-07, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-07, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-07, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-07, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-07, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-07, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the user in the chat. (2026-12-07, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-07, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-07, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-07, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-07, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-07, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-07, from the brief of the run)
- When the run ends, whatever the ending, the main conversation reports once to the coordinator with `worker_done`. It names the pull request with its link and the state of its checks, or the reason the run stopped, and the path of the retrospective. It then stays available, because the coordinator may ask to update the branch after another pull request merges. (2026-12-07, from the brief of the run)
- The guides keep the tool-agnostic name "the harness's question tool". Only the sentence that gives the limits of the tool names Claude Code, as in "In Claude Code, ...". (2026-12-07, assumption not asked, from the settled decisions and the brief of the run)
- When the harness has no question tool, the session asks in plain chat, as today. (2026-12-07, from the ticket)
- The paragraph of six sentences about Orca workers stays word for word in each of the three guides, in the part that `cstack/test/guides/orca-worker.test.ts` reads. That test does not change. (2026-12-07, from the ticket)
- The new guide test lives in a new file, `cstack/test/guides/question-tool.test.ts`. It imports only `node:fs` and `vitest`, and it reads the guides as the other guide tests do. (2026-12-07, assumption not asked)
- This ticket changes neither `cstack/skills/resolve-issue/SKILL.md` nor the prompt of the advisor, `cstack/skills/resolve-issue/agents/cto-review.md`. The advisor keeps writing its short version as today, and the guides decide how the session asks it. (2026-12-07, assumption not asked)
- A new sentence that names an Orca worker never uses the words start, starts, started, starting, launch, launches, launched or launcher, because the wording check refuses them next to "Orca worker". (2026-12-07, assumption not asked, from the code mapping)
- When this session is not an Orca worker, the question round asks each decision with the harness's question tool, after the short version of the advisor and the list of negative criteria. It asks one question for each decision, puts the recommended option first and says that it is recommended, and writes each question and its options in the conversation language. The short version stays shown as text, exactly as the advisor returned it, and the words "Then wait." leave the guide. Unit 1 builds it, with the case "the question tool in questions.md > asks each decision with the question tool when the session is not an Orca worker". (2026-12-07, from the ticket)
- A decision of the question round is a point that needs the user's answer before the plan, or an item under "I will do this unless you say no". So each such item gets its own question with the tool too. The item counts as accepted when the user picks the recommended option. In plain chat, it still counts as answered when the reply does not object to it, and the plan file writes "accepted by default" next to it. Unit 1 builds it, with the case "the question tool in questions.md > asks each item that it will do unless the user says no as a question of its own". (2026-12-07, the user's answer to blocking question 1)
- The sentence "Do not list the questions again, before or after it." becomes "Do not list the questions again in text, before or after the short version.", followed by "The questions of the tool do not count as such a list." Unit 1 builds it, with the case "the question tool in questions.md > forbids a second list of the questions in text but not the questions of the tool". (2026-12-07, from the ticket)
- When an answer raises a doubt, the session explains the doubt in a few sentences, then asks that decision again in the same way. Unit 1 builds it, with the case "the question tool in questions.md > explains a doubt, then asks the decision again". (2026-12-07, from the ticket)
- A dialog that the user closes without an answer is never an answer, and never an approval. The next message of the user is then read as a reply in plain chat. Unit 1 builds it for the question round, with the case "the question tool in questions.md > never takes a closed dialog for an answer". Unit 2 builds it for the approval gate, with the case "the question tool in plan.md > keeps explicit approval in plain chat and never takes a closed dialog for an approval". (2026-12-07, accepted by default)
- When the harness has no question tool, the session asks in plain chat, as today. Unit 1 builds it for the question round, with the case "the question tool in questions.md > asks in plain chat when the harness has no question tool". Unit 2 builds it for the gate, in the case about plain chat. Unit 3 builds it for the blocked-ticket stop, with the case "the question tool in dependencies.md > asks in plain chat when the harness has no question tool". (2026-12-07, from the ticket)
- All three guides, `questions.md`, `plan.md` and `dependencies.md`, name the limits of the tool with the same three sentences: "In Claude Code, one call of the tool holds at most 4 questions, each with 2 to 4 options and a header of at most 12 characters." "When you have more questions than one call holds, split them over several calls." "The user can always give their own answer instead of an option." The plan guide adds "Keep the approval question in the last call." Units 1, 2 and 3 build them, each with the case "the question tool in <guide> > names the limits of the tool in Claude Code and splits the questions over several calls". (2026-12-07, the user's answer in the question round)
- At the approval gate, when this session is not an Orca worker, the session asks for approval with the harness's question tool, after the digest. Each `- Changes test:` line gets its own question before the approval question, with the option that accepts the change first. The approval question comes last, with the option that approves first. Unit 2 builds it, with the cases "the question tool in plan.md > asks for approval with the question tool when the session is not an Orca worker" and "the question tool in plan.md > gives each declared change of an existing test its own question before the approval question". (2026-12-07, from the ticket)
- Only the option that approves counts as approval, and only when the user also accepts every declared change of an existing test. When the user refuses a change, the session changes the plan, then asks the gate again. When the user gives their own answer, the session answers it, then asks the gate again. In plain chat, the session accepts explicit approval only, such as "go", "ok", "approved", "ship it", or the same words in the conversation language. Unit 2 builds it, with the cases "the question tool in plan.md > counts only the option that approves, with every declared change accepted" and "the question tool in plan.md > keeps explicit approval in plain chat and never takes a closed dialog for an approval". (2026-12-07, from the ticket)
- The paragraph of `plan.md` that starts "Show every `- Changes test:` line of the plan to the user" stays word for word, because `cstack/test/guides/plan-guards.test.ts` fixes it whole. The rule that gives each line its own question goes into the paragraph that asks for approval. (2026-12-07, accepted by default)
- When a report of the executor needs a decision from the user and this session is not an Orca worker, the session asks it with the harness's question tool, as at the approval gate. The decision goes in the question and the recommendation in its first option, with only the context that changes the answer in a few sentences before the call. This covers the needs-decision reports of the build and of the publish phase. Unit 2 builds it, with the case "the question tool in plan.md > asks the decisions of the reports with the question tool when the session is not an Orca worker". (2026-12-07, accepted by default)
- At the blocked-ticket stop, when this session is not an Orca worker, the session asks the choice with the harness's question tool, after the text about the blockers. It asks one question whose options are the three answers, with the recommended answer first. Unit 3 builds it, with the case "the question tool in dependencies.md > asks the choice about the open blockers with the question tool when the session is not an Orca worker". (2026-12-07, from the ticket)
- In `questions.md`, `plan.md` and `dependencies.md`, every sentence that contains the words "question tool" also contains "is not an Orca worker", "never with the harness's question tool" or "has no question tool". At least one sentence of each guide contains both "question tool" and "is not an Orca worker". Other sentences call it "the tool", and they never tell the session to use it on their own: a sentence such as "ask that decision again in the same way" follows the rule of the conditional sentence. Units 1, 2 and 3 build it, each with the case "the question tool in <guide> > tells only a session that is not an Orca worker to ask with the question tool". The case of unit 1 proves the negative criterion. (2026-12-07, accepted by default)
- Two rare questions outside the three guides stay in plain text: a rule of the brief that conflicts with a gate (`cstack/guides/resolve-issue/ticket.md`), and an unclear conventions file (`cstack/skills/resolve-issue/SKILL.md`). This ticket does not change these two files. (2026-12-07, accepted by default)
- Each guide keeps word for word every sentence that a test fixes today. That includes the six sentences of the paragraph about Orca workers, the sentence "You may add one sentence of your own before it." of `questions.md`, and the paragraphs of `plan.md` that `plan-guards.test.ts` fixes. In `dependencies.md`, the new paragraphs go between the line "- Stop." and the paragraph about Orca workers, so that the part that `orca-worker.test.ts` reads still holds its six sentences. (2026-12-07, accepted by default)
- The words of the three guides are fixed in the units below. They were checked before the gate with `node cstack/scripts/check-wording.ts` on a draft outside the worktree, and with every test under `cstack/test/guides/`, `cstack/test/skill-size.test.ts`, `cstack/test/manifest.test.ts` and `cstack/test/e2e/` on a copy of `cstack/` outside the worktree. All of them passed. An implementer changes these words only when a test refuses them, and reports the change. (2026-12-07, tested answer)
- The units add their cases to `cstack/test/guides/question-tool.test.ts` one unit at a time, so that the whole file passes after each unit. Unit 1 writes the shared helpers of the file. (2026-12-07, assumption not asked)

## Architecture

The change is small and the approach is locked by the ticket and the answers of the question round. Each of the three guides gets a conditional sentence that tells a session that is not an Orca worker to ask with the harness's question tool, the same three sentences about the limits of the tool, and a fallback to plain chat. One new test file, `cstack/test/guides/question-tool.test.ts`, checks these exact sentences and the guard of the negative criterion. Three units change one guide each, in the order questions, plan, dependencies. No new decision since the question round.

## Implementation units

<!-- Phase plan writes the units here. Until then this section holds no unit. Every unit has the heading "### Unit <n>: <name>", numbered 1, 2, 3 with no gap. The heading carries no status, because the status comes from git. The lines of a unit come in this order:
- Files: one or more paths in backticks, separated by ", ". A path is relative to the repository root.
- Test: `<test file>`: <the case>   or   - No test: <reason>
  Write one Test line for each new case, one after the other. All the Test lines of a unit name the same test file, and that file also appears in Files. Never name the same case twice in a unit. A line that starts with two spaces after a Test line continues the case of that line.
  Write a case exactly as the JUnit report names it. For vitest, that is the titles of the describe blocks and the title of the test, joined by " > ".
- Negative criterion <k>: <the case that proves it>
  Write one line for each negative criterion that the unit covers, right after the Test lines. <k> is the number of the criterion in "Negative criteria". The case is one of the cases of the Test lines of this unit. A unit with a No test line has none of these lines.
- Minimum code:
- Refactor:
- Commit message: on one line only
- Depends on: unit numbers separated by ", ", or the word none
- Design specification: optional, for user-interface units only
- Blocked: <reason>, optional, written by the executor
- Worktree: <path, with ~/ in place of the home folder>, optional, written by older versions of cstack when a unit ran in a child worktree, never by a person
Free notes come after these lines.
Each unit commit carries the trailer "Cstack-Unit: <n>" in the final paragraph of its message, together with any other trailer such as Co-Authored-By. git does not read a trailer outside the final paragraph. A commit with two Cstack-Unit lines counts for both units. -->

### Unit 1: Ask each decision of the question round with the question tool
- Files: `cstack/guides/resolve-issue/questions.md`, `cstack/test/guides/question-tool.test.ts`
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in questions.md > asks each decision with the question tool when the session is not an Orca worker
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in questions.md > asks each item that it will do unless the user says no as a question of its own
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in questions.md > forbids a second list of the questions in text but not the questions of the tool
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in questions.md > explains a doubt, then asks the decision again
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in questions.md > never takes a closed dialog for an answer
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in questions.md > asks in plain chat when the harness has no question tool
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in questions.md > names the limits of the tool in Claude Code and splits the questions over several calls
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in questions.md > tells only a session that is not an Orca worker to ask with the question tool
- Negative criterion 1: the question tool in questions.md > tells only a session that is not an Orca worker to ask with the question tool
- Minimum code: In the section "Ask once" of `cstack/guides/resolve-issue/questions.md`, make the three changes of the notes below, word for word. Change nothing else in the guide.
- Refactor: None.
- Commit message: feat(skill): ask each decision of the question round with the question tool
- Depends on: none

The test file is new. It imports only `readFileSync` from `node:fs` and `describe`, `expect` and `it` from `vitest`. It starts with a comment that begins with `// WHY:` and says that a session that is not an Orca worker asks each decision with the harness's question tool, while an Orca worker keeps asking in plain chat, because Orca's preamble forbids local question prompts. It reads a guide with `readFileSync(new URL(`../../guides/resolve-issue/${name}`, import.meta.url), "utf8")`. It defines these helpers, which units 2 and 3 reuse:
- `section(text, heading)`, the same function as in `cstack/test/guides/plan-guards.test.ts`, which returns the text from the line `## <heading>` to the next level-2 heading.
- `between(text, from, to)`, the same function as in `cstack/test/guides/orca-worker.test.ts`, which returns the lines from the line that starts with `from` to the next line that starts with `to`.
- `LIMITS`, an array of the three sentences "In Claude Code, one call of the tool holds at most 4 questions, each with 2 to 4 options and a header of at most 12 characters.", "When you have more questions than one call holds, split them over several calls." and "The user can always give their own answer instead of an option."
- `toolSentences(text)`, which splits the text into sentences with `/(?<=[.!?])\s+/`, as `orca-worker.test.ts` does, and keeps those that contain "question tool".
- `expectOnlyOutsideOrcaWorkers(text)`, which checks two things in one call. First, at least one sentence of `toolSentences(text)` contains "is not an Orca worker". Second, every sentence of `toolSentences(text)` contains "is not an Orca worker", "never with the harness's question tool" or "has no question tool". Its failure message lists each sentence that breaks the rule.

The cases of the describe block "the question tool in questions.md" read `section(read("questions.md"), "Ask once")`, except the last case, which reads the whole guide. Each case checks that the text contains each of its sentences, with `toContain`.
1. "asks each decision with the question tool when the session is not an Orca worker": "Then, when this session is not an Orca worker, ask each decision with the harness's question tool.", "Ask one question for each decision.", "Put the option that you recommend first, and say that you recommend it." and "Write each question and its options in the conversation language." The same case checks that the section no longer contains "exactly as the advisor returned it. Then wait."
2. "asks each item that it will do unless the user says no as a question of its own": "A decision is a point that needs the user's answer before the plan, or an item under "I will do this unless you say no".", "An item under "I will do this unless you say no" counts as accepted when the user picks the option that you recommend.", "In plain chat, it counts as answered when the reply does not object to it." and "Write "accepted by default" next to it in the plan file." The same case checks that the section no longer contains "An item under "I will do this unless you say no" counts as answered", which starts the old sentence.
3. "forbids a second list of the questions in text but not the questions of the tool": "Do not list the questions again in text, before or after the short version." and "The questions of the tool do not count as such a list." The same case checks that the section no longer contains "Do not list the questions again, before or after it."
4. "explains a doubt, then asks the decision again": "When an answer raises a doubt, explain the doubt in a few sentences, then ask that decision again in the same way."
5. "never takes a closed dialog for an answer": "A dialog that the user closes without an answer is never an answer." and "Read their next message as a reply in plain chat."
6. "asks in plain chat when the harness has no question tool": "When the harness has no question tool, wait for the user's reply in plain chat."
7. "names the limits of the tool in Claude Code and splits the questions over several calls": the three sentences of `LIMITS`.
8. "tells only a session that is not an Orca worker to ask with the question tool": `expectOnlyOutsideOrcaWorkers(read("questions.md"))`. To prove the negative criterion, break the rule in a copy of the guide: remove ", when this session is not an Orca worker," from the first sentence of the new paragraph, so that it reads "Then ask each decision with the harness's question tool." The case must then fail. A check made before the gate showed that this break fails the rule and that the changed guide passes it.

The section "Ask once" gets these three changes.
- The first paragraph loses the words "Then wait." It becomes: "Show the short version to the user exactly as the advisor returned it. You may add one sentence of your own before it. When `## Negative criteria` lists criteria, show that numbered list after the short version, so that the user can correct it."
- Two new paragraphs come right after it, before the paragraph that starts "The user answers in this chat". The first reads: "Then, when this session is not an Orca worker, ask each decision with the harness's question tool. A decision is a point that needs the user's answer before the plan, or an item under "I will do this unless you say no". Ask one question for each decision. Put the option that you recommend first, and say that you recommend it. Write each question and its options in the conversation language. When the harness has no question tool, wait for the user's reply in plain chat." The second reads: "In Claude Code, one call of the tool holds at most 4 questions, each with 2 to 4 options and a header of at most 12 characters. When you have more questions than one call holds, split them over several calls. The user can always give their own answer instead of an option."
- The paragraph "Do not list the questions again, before or after it. The block already holds each question once, sorted by what the user must do about it." becomes: "Do not list the questions again in text, before or after the short version. The block already holds each question once, sorted by what the user must do about it. The questions of the tool do not count as such a list."
- In the paragraph that starts "Treat the user's replies in this way.", the two sentences "An item under "I will do this unless you say no" counts as answered when the reply does not object to it. Write "accepted by default" next to it in the plan file." become: "When an answer raises a doubt, explain the doubt in a few sentences, then ask that decision again in the same way. An item under "I will do this unless you say no" counts as accepted when the user picks the option that you recommend. In plain chat, it counts as answered when the reply does not object to it. Write "accepted by default" next to it in the plan file. A dialog that the user closes without an answer is never an answer. Read their next message as a reply in plain chat." The sentences before them stay.

Before the commit, run `cstack/test/guides/orca-worker.test.ts` and `cstack/test/guides/questions-guards.test.ts`. Both pass without change.

### Unit 2: Ask the approval gate and the decisions of the reports with the question tool
- Files: `cstack/guides/resolve-issue/plan.md`, `cstack/test/guides/question-tool.test.ts`
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in plan.md > asks for approval with the question tool when the session is not an Orca worker
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in plan.md > gives each declared change of an existing test its own question before the approval question
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in plan.md > counts only the option that approves, with every declared change accepted
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in plan.md > keeps explicit approval in plain chat and never takes a closed dialog for an approval
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in plan.md > names the limits of the tool in Claude Code and splits the questions over several calls
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in plan.md > asks the decisions of the reports with the question tool when the session is not an Orca worker
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in plan.md > tells only a session that is not an Orca worker to ask with the question tool
- Minimum code: In `cstack/guides/resolve-issue/plan.md`, make the three changes of the notes below, word for word. Change nothing else in the guide.
- Refactor: None.
- Commit message: feat(skill): ask the approval gate and the decisions of the reports with the question tool
- Depends on: 1

The cases of the describe block "the question tool in plan.md" read `section(read("plan.md"), "The approval gate")`, unless the case says otherwise. Each case checks that the text contains each of its sentences, with `toContain`.
1. "asks for approval with the question tool when the session is not an Orca worker": "When this session is not an Orca worker, ask for approval with the harness's question tool, after the digest." The same case checks that the section no longer contains "Ask for approval with the harness's question tool, or in plain chat."
2. "gives each declared change of an existing test its own question before the approval question": "Give each `- Changes test:` line its own question before the approval question, with the option that accepts the change first." and "Put the approval question last, with the option that approves first."
3. "counts only the option that approves, with every declared change accepted": "Only that option counts as approval, and only when the user also accepts every declared change of an existing test.", "When the user refuses a change, change the plan, then ask the gate again." and "When the user gives their own answer, answer it, then ask the gate again."
4. "keeps explicit approval in plain chat and never takes a closed dialog for an approval": "When the harness has no question tool, ask in plain chat.", "In plain chat, accept explicit approval only, such as "go", "ok", "approved", "ship it", or the same words in the conversation language." and "A dialog that the user closes without an answer is never an approval, so their next message follows this rule of plain chat."
5. "names the limits of the tool in Claude Code and splits the questions over several calls": the three sentences of `LIMITS`, and "Keep the approval question in the last call."
6. "asks the decisions of the reports with the question tool when the session is not an Orca worker": `section(read("plan.md"), "Hand off to the executor")` contains "When a report needs a decision from the user and this session is not an Orca worker, ask it with the harness's question tool, as at the approval gate.", "Put the decision in the question, and your recommendation in its first option." and "Give only the context that changes the answer, in a few sentences before the call." `section(read("plan.md"), "The report of the publish phase")` contains "- **needs-decision.** Ask the user the question as at the approval gate." and no longer contains "Ask the user the question, write the answer".
7. "tells only a session that is not an Orca worker to ask with the question tool": `expectOnlyOutsideOrcaWorkers(read("plan.md"))`.

The guide gets these three changes.
- In the section "The approval gate", the paragraph "Ask for approval with the harness's question tool, or in plain chat. Accept explicit approval only, such as "go", "ok", "approved", "ship it", or the same words in the conversation language. Do not go on by your own judgment, even when the harness tells you to keep going." becomes three paragraphs. The first reads: "When this session is not an Orca worker, ask for approval with the harness's question tool, after the digest. Give each `- Changes test:` line its own question before the approval question, with the option that accepts the change first. Put the approval question last, with the option that approves first. Only that option counts as approval, and only when the user also accepts every declared change of an existing test. When the user refuses a change, change the plan, then ask the gate again. When the user gives their own answer, answer it, then ask the gate again. When the harness has no question tool, ask in plain chat." The second reads: "In Claude Code, one call of the tool holds at most 4 questions, each with 2 to 4 options and a header of at most 12 characters. When you have more questions than one call holds, split them over several calls. The user can always give their own answer instead of an option. Keep the approval question in the last call." The third reads: "In plain chat, accept explicit approval only, such as "go", "ok", "approved", "ship it", or the same words in the conversation language. A dialog that the user closes without an answer is never an approval, so their next message follows this rule of plain chat. Do not go on by your own judgment, even when the harness tells you to keep going."
- In the section "Hand off to the executor", a new paragraph comes right before the line "The report is one of these.": "When a report needs a decision from the user and this session is not an Orca worker, ask it with the harness's question tool, as at the approval gate. Put the decision in the question, and your recommendation in its first option. Give only the context that changes the answer, in a few sentences before the call."
- In the section "The report of the publish phase", the bullet "- **needs-decision.** Ask the user the question, write the answer into `## Decisions`, and start a fresh executor with the same four inputs." becomes "- **needs-decision.** Ask the user the question as at the approval gate. Write the answer into `## Decisions`, and start a fresh executor with the same four inputs."

The paragraph that starts "Show every `- Changes test:` line of the plan to the user" does not change. Before the commit, run `cstack/test/guides/orca-worker.test.ts`, `cstack/test/guides/plan-guards.test.ts` and `cstack/test/e2e/resolve-issue.test.ts`. All pass without change.

### Unit 3: Ask the choice about the open blockers with the question tool
- Files: `cstack/guides/resolve-issue/dependencies.md`, `cstack/test/guides/question-tool.test.ts`
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in dependencies.md > asks the choice about the open blockers with the question tool when the session is not an Orca worker
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in dependencies.md > asks in plain chat when the harness has no question tool
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in dependencies.md > names the limits of the tool in Claude Code and splits the questions over several calls
- Test: `cstack/test/guides/question-tool.test.ts`: the question tool in dependencies.md > tells only a session that is not an Orca worker to ask with the question tool
- Minimum code: In `cstack/guides/resolve-issue/dependencies.md`, add the two paragraphs of the notes below, word for word. Change nothing else in the guide.
- Refactor: None.
- Commit message: feat(skill): ask the choice about the open blockers with the question tool
- Depends on: 2

The cases of the describe block "the question tool in dependencies.md" read `between(read("dependencies.md"), "- Stop.", "When the user goes on anyway")`, except the last case, which reads the whole guide. Each case checks that the text contains each of its sentences, with `toContain`.
1. "asks the choice about the open blockers with the question tool when the session is not an Orca worker": "When this session is not an Orca worker, ask this choice with the harness's question tool, after the text about the blockers." and "Ask it as one question whose options are the three answers, with the answer that you recommend first."
2. "asks in plain chat when the harness has no question tool": "When the harness has no question tool, ask in plain chat."
3. "names the limits of the tool in Claude Code and splits the questions over several calls": the three sentences of `LIMITS`.
4. "tells only a session that is not an Orca worker to ask with the question tool": `expectOnlyOutsideOrcaWorkers(read("dependencies.md"))`.

Two new paragraphs come right after the line "- Stop." and its blank line, before the paragraph that starts "The user answers in this chat". The first reads: "When this session is not an Orca worker, ask this choice with the harness's question tool, after the text about the blockers. Ask it as one question whose options are the three answers, with the answer that you recommend first. When the harness has no question tool, ask in plain chat." The second reads: "In Claude Code, one call of the tool holds at most 4 questions, each with 2 to 4 options and a header of at most 12 characters. When you have more questions than one call holds, split them over several calls. The user can always give their own answer instead of an option."

This is the last unit, so it also checks the whole build. Before the commit, run `cstack/test/guides/orca-worker.test.ts`, then the whole suite with `npm test` and `npm run typecheck` in `cstack/`. Both pass. The full suite takes about 90 seconds, so give the shell call a timeout above two minutes.

## Documentation duties

- A comment on the ticket #178: applies, written to #178 in the document phase.
- A decision record: does not apply. The change follows the settled decisions, which keep one approval gate and the tool-agnostic name of the question tool, and it adds no structural decision.
- The specification page `docs/projects/run-lessons-into-checks.md`: does not apply. The ticket adds no user story and changes no decision of the project.
- `README.md`: does not apply. It does not describe how a run asks the user.
- `cstack/skills/resolve-issue/settled-decisions.md`: does not apply. The brief forbids changing it, and the change keeps its decisions.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: How to object to the default items
In the question round, how can the user object, through the question tool, to an item under "I will do this unless you say no"? I recommend one last question of the round: "Do you accept the points I will do unless you say no?", with the option "Yes, all of them" first and the option "No, I object to one" second. When the user objects, they name the item in their own answer, and I ask about that item again.
- For: the user
- Answer: No to the recommendation. Each item under "I will do this unless you say no" gets its own question with the question tool too, like the decisions of the round. The user, on 2026-12-07

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes (phase review). The branch changes only prose in three guides and adds one test file, so it changes no symbol. Outside dependents of the guide sentences are `orca-worker.test.ts`, `questions-guards.test.ts`, `plan-guards.test.ts` and `e2e/resolve-issue.test.ts`. The implementers ran all of them, and the full `npm test` and `npm run typecheck` passed after unit 3. The usual companions of these guides, `settled-decisions.md` and `SKILL.md`, stay untouched on purpose, as the plan decided. No `WHY:` or `DECISION:` comment of the changed guides conflicts with the change.

Reviewer findings. Correctness found one real gap, fixed in a `fix(skill)` commit. When no decision is left to ask, but the short version holds a tested answer or the negative criteria are listed, `questions.md` no longer said to wait for the user. It now says to wait in plain chat. The same reviewer raised two low-confidence points, kept as follow-ups: the cross-reference "as at the approval gate" in the needs-decision rule, and whether an item picked through the tool is still written as "accepted by default". Security and conventions found nothing. Simplicity asked to cut the limits paragraph from `dependencies.md` and to merge two sentences in `plan.md`. Both are declined, because the Decisions line on the limits (the user's answer in the question round) puts the same three sentences in all three guides, and the report rule was decided on purpose.

Independent review: none. The reviewer changed nothing and proved the negative criterion by hand. Judgment calls for the pull request body. First, the wait sentence of the fix commit has no test of its own. Second, the guard of the negative criterion reads only sentences that contain "question tool", as the Decisions line says. Third, the two follow-ups above stay open: the cross-reference "as at the approval gate" in the needs-decision rule, and whether a picked item still gets "accepted by default".

## Briefing

### What you should know about what was built

The three guides now ask each decision of the user with the harness's question tool, which is `AskUserQuestion` in Claude Code. That covers the question round, the plan approval, the stop on a blocked ticket and the decisions after the build. An Orca worker still asks in plain chat, and its sentence stays word for word. This does what the ticket asked: the new test `question-tool.test.ts` covers each criterion, and I ran the 247 guide tests again, which all pass.

**What to watch**

- This path never ran for real on this branch, because this session is an Orca worker and may not use the tool. The first session outside Orca after the merge is the real test. Check that it opens the dialog, and that it does not fall back to plain text without saying so.
- Each point under "I will do this unless you say no" now gets its own question, as you chose. With five such points, as in this ticket, the round holds six questions, so two calls. If that tires you in practice, we can group those points later.
- The test of the negative criterion reads only the sentences that contain "question tool". A future sentence such as "ask with the tool", without the Orca condition, would pass unnoticed. The plan chose this on purpose, but keep it in mind when the next tickets change these guides again.

**What changed since the plan**

- The review found a gap. When no decision was left to ask, but a checked answer or the negative criteria still needed a look, the guide no longer said to wait. A fix commit now says to wait for a reply in plain chat, without a test of its own.

### Details

The branch changes three guides and adds one test file, in commits b86a783, 1433e11 and 59cc9e8, plus the fix 4074aca. `cstack/guides/resolve-issue/questions.md` line 70 tells a session that is not an Orca worker to ask each decision with the harness's question tool, one question per decision, recommended option first. Line 72 gives the limits of Claude Code. Lines 76, 78 and 80 hold the new rules on the second list, on doubts, on closed dialogs and on waiting. `cstack/guides/resolve-issue/plan.md` line 61 asks the approval gate with the tool, line 63 gives the limits, line 65 keeps explicit approval in plain chat, and lines 85 and 99 cover the decisions of the reports. `cstack/guides/resolve-issue/dependencies.md` lines 22 and 24 cover the blocked-ticket stop. The Orca worker paragraph is unchanged in all three guides (questions.md line 74, plan.md line 67, dependencies.md line 26). I ran `npx vitest run test/guides/` in `cstack/` on 2026-12-07: 22 files and 247 tests passed. The review log reports that the full `npm test` and `npm run typecheck` passed after unit 3.

Earlier questions, and how they were resolved. Blocking question 1, about how the user refuses an item under "I will do this unless you say no", was answered by the user: each item gets its own question. It is built in `questions.md` line 70, which defines a decision as including those items, and line 78, which counts the item as accepted when the user picks the recommended option. Question 2 was answered by the user: all three guides name the limits, and the three cases about the limits read all three guides. Questions 3 to 8 were accepted by default and built as planned. A closed dialog is never an answer (`questions.md` line 78) and never an approval (`plan.md` line 65). Each `- Changes test:` line gets its own question before the approval question (`plan.md` line 61). The guard of the negative criterion is the stricter one that I proposed: every sentence that contains "question tool" carries one of three conditions (`cstack/test/guides/question-tool.test.ts`, function `expectOnlyOutsideOrcaWorkers`). Every sentence that a test fixes stays word for word, as the passing runs of `orca-worker.test.ts`, `plan-guards.test.ts` and `questions-guards.test.ts` show. The decisions of the reports ask with the tool (`plan.md` lines 85 and 99). `ticket.md` and `SKILL.md` are not in the diff, so the two rare questions stay in plain text.

The new path has never run live. The decision line of this run says that it runs as an Orca worker and never uses the harness's question tool, so only the wording tests prove the change. The trial of #161 used the tool by hand before this ticket, so the behaviour is plausible, but no session has followed these exact guides yet. The risk is a session that thinks the harness has no question tool, for example because the tool is not loaded yet, and falls back to plain chat. That breaks nothing, but the user would lose the benefit without being told. If nobody checks, the first sign would be a user who notices the old text round again.

The number of questions per round grows. Each item under "I will do this unless you say no" is now a question, as the user chose in blocking question 1. The block "Questions you may not be asking" of this run held one point that needed an answer and five such items, which makes six questions and two calls, given the limit of four questions per call in `questions.md` line 72. That is the trade-off the user chose. If it tires the user in practice, a later ticket can group those items into one question, the option the user refused this time.

The guard of the negative criterion has a known gap. `toolSentences` in `cstack/test/guides/question-tool.test.ts` keeps only sentences that contain "question tool". Other sentences say "the tool", and the Decisions line about sentences that contain "question tool" accepts that they never tell the session to use the tool on their own. A later change, for example by the three tickets that wait for this one (#144, #163 and #169), could add "ask with the tool" without the condition, and no test would catch it. The review log lists this as a judgment call for the pull request body.

The only change since the plan is fix commit 4074aca. The correctness reviewer found that removing "Then wait." from the first paragraph of the section "Ask once" left one case without a stop. That case is a round with no decision left to ask, but with a checked answer or a list of negative criteria that the user may correct. `questions.md` line 80 now says to wait for the user's reply in plain chat in that case. That sentence has no test case of its own, as the review log says. The simplicity reviewer's two requests were declined for reasons that the review log gives, so they changed nothing.

One new question came up, labelled non-blocking, because the work is correct whatever the answer. It is for the user, word for word: "When you pick the recommended option for an item under "I will do this unless you say no" in the question dialog, should the plan file still write "accepted by default" next to it, or should it write that you accepted it, with the date?" The reason is `questions.md` line 78. The sentence "Write "accepted by default" next to it in the plan file." comes right after the sentence about plain chat, so a reader cannot tell whether it also covers an item picked in the dialog. No code reads these words: a search of `cstack/src`, `cstack/skills` and `cstack/test` finds "accepted by default" only in that guide. If nobody decides, sessions will write either form, and the plan files will differ a little. A related follow-up, not a question: `plan.md` lines 85 and 99 say "as at the approval gate", and a session could carry the gate's approval rules into a decision of a report. The review log rates this as low confidence.

I checked security, data model lock-in, scale, failure modes and rollback, operations and cost, and reversibility, and found nothing. The change is prose in three guides plus one test file, and a revert undoes it completely.

## Non-blocking questions

- For the user: "When you pick the recommended option for an item under "I will do this unless you say no" in the question dialog, should the plan file still write "accepted by default" next to it, or should it write that you accepted it, with the date?"

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(skill): ask each decision of a run with the question tool

````markdown
## What this does

A session of `resolve-issue` that is not an Orca worker now asks each decision through the harness's question tool, one question per decision, with the recommended option first. The user no longer writes each answer by hand. An Orca worker still asks in plain chat, and its six-sentence paragraph stays word for word in all three guides.

## What changed

- `cstack/guides/resolve-issue/questions.md`: the question round still shows the short version as text, then asks each decision and each "I will do this unless you say no" item as its own question.
- `cstack/guides/resolve-issue/plan.md`: the approval gate asks one question per `- Changes test:` line, then the approval question last. Only the approving option counts, and only when every declared change is accepted. The reports that need a decision are asked the same way.
- `cstack/guides/resolve-issue/dependencies.md`: the three answers of the blocked-ticket stop are the options of one question.
- `cstack/test/guides/question-tool.test.ts`: a new test that checks these rules, the limits of the tool in Claude Code, and the negative criterion for Orca workers.

All three guides name the limits of the tool in Claude Code and say to split a round over several calls. When the harness has no question tool, the session asks in plain chat. A dialog that the user closes is never an answer or an approval.

## Decisions

Each item under "I will do this unless you say no" gets its own question, as the user chose in the question round. `settled-decisions.md`, `SKILL.md` and the advisor prompt are unchanged.

## Review

One review finding was fixed: when no decision is left to ask but negative criteria or a tested answer are shown, the guide now says to wait for the user in plain chat. No test checks that one sentence. The independent review changed nothing.

Judgment calls and follow-ups: the guard for Orca workers reads only sentences that contain "question tool". The phrase "as at the approval gate" in the needs-decision rule of the publish report is a little vague. These stay open.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- For the user: "When you pick the recommended option for an item under "I will do this unless you say no" in the question dialog, should the plan file still write "accepted by default" next to it, or should it write that you accepted it, with the date?"

Plan file: `docs/plans/2026-12-07-178-ask-each-decision-of-the-user-with-the-question-tool-of-the-harness.md`

Fixes #178
````

## Documentation

- Comment on #178: https://github.com/gambitl/claude-code-stack/issues/178
- Hand-down comments on #144, #163 and #169, the tickets that change the same guides: https://github.com/gambitl/claude-code-stack/issues/144, https://github.com/gambitl/claude-code-stack/issues/163 and https://github.com/gambitl/claude-code-stack/issues/169
- No decision record and no page changed, as "Documentation duties" says.

## Executor notes

- `cstack tracker move` and the comments worked. I posted the four comments of the document phase in one shell loop, although the guide asks for one call each, so the audit may count them differently.
- My first wait monitors matched old `Cstack-Unit` lines in the history and fired too early. I fixed the check to look only at the new commits.
- The test run printed "Switched to a new branch 'gambitl/units'" from a test that uses its own repository. The branch of this worktree stayed correct.

## Hand-off log

2026-12-07: run 1 of the executor. I moved #178 to "in progress" and built the three units. I ran the reviews, fixed one finding, rebased onto origin/main, wrote the documentation and the briefing, and drafted the pull request. I returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

I need one answer before I plan. I will do the rest unless you say no. Below, "the question dialog" means the question tool of the harness, which is `AskUserQuestion` in Claude Code.

**I need your answer before I plan**

**How do you refuse, in the question dialog, a point that I will do unless you say no?** Today such a point counts as accepted when your typed reply does not object to it. With the dialog, you no longer type a free reply, so you lose the natural moment to object. If we get this wrong, a point goes through that you never really read. I recommend one last question in the round: "Do you accept the points I will do unless you say no?", with "Yes, all of them" first and "No, I refuse one" second. When you refuse, you name the point, and I ask about it again on its own. I skip this question when there is no such point.

**I will do this unless you say no**

- The limits of the dialog go into `questions.md` and `plan.md`, with the rule to split a round over several calls. `dependencies.md` always asks one question with three options, so I read "the guides" of the third acceptance criterion as these two.
- At the approval gate, each `- Changes test:` line gets its own question, with "Accept" first. The approval question comes last. Only the option that approves counts. When you type your own answer, I treat it as a question or a change, then I ask again. When you close the dialog or answer in the chat, today's chat rule applies: I need an explicit "ok" or "go".
- I make the test of the negative criterion stricter than the draft. The draft only looked at sentences that name both an Orca worker and the dialog. The likely mistake is a sentence "ask with the dialog" that loses its condition "when this session is not an Orca worker". So the test checks that every sentence that says to use the dialog carries that condition, apart from the Orca rule sentence itself.
- I keep word for word every sentence that a test fixes. The trap is the paragraph "Show every `- Changes test:` line…" of `plan.md`: `plan-guards.test.ts` fixes it whole. So the rule "one question per line" goes into another paragraph. The installed `cstack` 0.4.1 refuses a `- Changes test:` line, so I cannot change any existing test.
- The stops after the build where I need a decision (`plan.md`, lines 84, 85 and 93) also ask with the dialog, with the context in a few sentences before it.
- Two rare questions stay in plain text: a rule of the brief that conflicts with a gate (`ticket.md`), and an unclear conventions file (`SKILL.md`). The ticket does not list them, and `SKILL.md` has almost no size margin left.

**I checked it myself**

- No test fixes the sentences that the ticket rewrites (`plan.md` lines 61 and 84, `questions.md` line 72, `dependencies.md` line 16).
- `cstack audit` and `cstack measure` do not read how you answer, so answering through the dialog changes nothing for them.

**Good to know**

- The limits come from the current Claude Code. The guide says "In Claude Code", so it stays honest, but the numbers can go stale in a later version.

#### Details

How the user objects to the items under "I will do this unless you say no" is blocking question 1, and only the user can answer it. The ticket leaves the choice to the plan (scope item 4), and the answer changes the words of `questions.md`. Today the rule is `cstack/guides/resolve-issue/questions.md` line 74: an item counts as answered when the reply does not object to it. With the question tool, the turn goes on as soon as the user picks the options, so a silent acceptance has no natural place. I keep the draft recommendation: one last question, "Yes, all of them" first and "No, I refuse one" second, then a follow-up on the named item. I rejected two other options. A multi-select question that lists the items as options breaks as soon as the group holds more than four items, and it forces a choice even when the user agrees with all of them. Leaving the items out of the dialog would make them pass with no moment to object, which is what the user complained about. When the group is empty, the question is skipped. If nobody decides, the plan cannot fix the words of the section "Ask once". The plan file keeps writing "accepted by default" next to each item that the user does not refuse, so the advisor prompt (`cstack/skills/resolve-issue/agents/cto-review.md`) stays true and does not change.

The limits of the tool go into `questions.md` and `plan.md` only (draft question 2, non-blocking). A blocked-ticket stop is always one question with three options, which fits in one call, so `dependencies.md` needs no limit. The stops after the build in `plan.md` can hold several questions, so `plan.md` needs the limits. This reads "the guides" in the third acceptance criterion as the guides whose rounds can exceed one call. If the user reads the criterion as all three guides, adding the sentence to `dependencies.md` costs one sentence and nothing else. The limits sentence is the only one that names Claude Code (Decisions, the line about tool-agnostic wording, locked by `cstack/skills/resolve-issue/settled-decisions.md` line 31).

The approval gate (draft questions 3 and 4, non-blocking) keeps the settled rule of one gate with explicit approval only (`settled-decisions.md` line 27). Each `- Changes test:` line gets its own question, and the approval question comes last, in the same call when everything fits in four questions. The approval counts only when the user also accepts every declared change. I added one case to the draft. In Claude Code, the user can close the dialog without picking an option, and the turn then ends without an answer. The user's next typed message is then a plain chat reply, so the list of explicit approval words of `cstack/guides/resolve-issue/plan.md` line 61 applies. The guide should say that a closed dialog is never an answer. If nobody decides, a session could read a closed dialog as a refusal, or worse, carry on.

The guard of the negative criterion (draft question 5, non-blocking) needs a stronger check than the draft. The draft checked only the sentences that name both an Orca worker and the question tool. `cstack unit break` applies a patch that the implementer writes (`cstack/src/manifest.ts` line 195). An implementer will naturally write a patch that the narrow check catches, so the proof passes. A real regression is more likely to drop the condition from the new sentence that says to ask with the tool, and the narrow check misses that. So every sentence of the three guides that tells the session to ask with the question tool must carry the condition "not an Orca worker", except the Orca rule sentence itself, which says "never with". The same case also checks that the new instruction is present, so that it fails before the guide changes, as the Decisions require. A new sentence that names an Orca worker must avoid the words that `cstack/test/helpers/orca-workers.ts` line 11 refuses.

The sentences that tests fix word for word stay as they are (non-blocking, new point). `cstack/test/guides/plan-guards.test.ts` line 99 fixes the whole paragraph "Show every `- Changes test:` line…", and line 117 requires a blank line right after it. Scope item 5 tempts a writer to add "Give each line its own question" to that very paragraph, which would break the test. The installed `cstack` 0.4.1 refuses a `- Changes test:` line (Decisions, the line about 0.4.1), so this run cannot declare a change to any existing test. The new sentence goes into the paragraph that asks for approval (`plan.md` line 61), or into a paragraph of its own after the digest. The same holds for the six sentences that `cstack/test/guides/orca-worker.test.ts` fixes, for the sentence of `questions-guards.test.ts` line 69, and for the third sentence of `dependencies.md` line 22 ("Show the open blockers and the three answers here"), which stays true because the three answers become options.

The stops after the build (draft question 6, non-blocking) are the two **needs-decision** bullets of `plan.md` lines 84 and 85 and the one of line 93. They run in the main conversation, never in a sub-agent. The guides `independent-review.md` line 16 and `publish.md` line 45 ask the user through these reports, so they need no change.

Two rare questions outside the three guides stay in plain chat (non-blocking, new point). One is `cstack/guides/resolve-issue/ticket.md` line 50, when a rule of the brief conflicts with a gate. The other is `cstack/skills/resolve-issue/SKILL.md` line 42, when it is unclear which conventions file applies. The title of the ticket says "each decision", but its scope and its acceptance name only the three guides. `SKILL.md` has almost no size margin, and the Decisions ask to avoid changing it. If the user wants them covered, a later ticket can do it. Nothing breaks if they stay in text, because those two places keep asking in plain chat, as today.

I checked two things myself. First, a search of `cstack/test/` for the sentences that the ticket rewrites found no test that fixes them: "Do not list the questions again" (`questions.md` line 72), "Ask for approval with the harness's question tool" (`plan.md` line 61), "Ask the user the question it returns" (`plan.md` line 84) and "ask the user to choose one of three answers" (`dependencies.md` line 16). Second, `cstack/src/audit/evaluate.ts` line 99 proves an action step only when it is a git action, and `cstack/src/audit/records.ts` line 4 lists only `write-decision-record` and `write-why-comment`. So the steps `question-round` and `approval-gate` are never proved from the session files, and `cstack/src/measure/` does not read the user's messages. Answers given through the tool change no output of `cstack audit` or `cstack measure`.

The limits of the tool come from the schema of the current Claude Code, and the fact under `## Facts` quotes the ticket, which fixes these words. A later version of Claude Code may change them. The guide names Claude Code in that sentence, so the sentence stays correct as a description of one version, but someone will need to update the numbers when they change.

I checked security, data model lock-in, scale, failure modes, operations and cost, and reversibility, and found nothing: the change is prose in three guides and one new test file, with no data, no cost and an easy revert.

### Open questions and answers

1. How the user objects to an item under "I will do this unless you say no" through the question tool. Blocking question 1. The ticket leaves this choice to the plan (scope item 4). The user refused the recommendation of one last question: each item gets its own question with the tool (the user, on 2026-12-07).
2. Which guides name the limits of the question tool. Non-blocking. Recommended answer: `questions.md` and `plan.md` name the limits and say to split a round over several calls. `dependencies.md` does not, because its stop is always one question with three options, which fits in one call. The test of the limits reads only these two guides. The user asked why `dependencies.md` would always ask one question with three options. That is only true of the guide today, and later tickets may add a question to that stop. Answer: all three guides name the limits and the rule to split a round over several calls, and the test of the limits reads all three (the user, on 2026-12-07).
3. What counts as approval at the gate when the session asks with the question tool. Non-blocking. Recommended answer: only the option that approves counts, as the ticket says. When the user gives their own answer instead, the session treats it as a question or a change, answers it, then asks again with the tool. In plain chat, the list of explicit approval words of today stays. The advisor added that a closed dialog is never an answer, and that the next typed message then follows the chat rule of today. Accepted by default.
4. How the gate asks the declared changes of existing tests together with the approval. Non-blocking. Recommended answer: each `- Changes test:` line gets its own question, with "Accept the change" first and "Refuse it" second. These questions come before the approval question, in the same call when they fit. The approval counts only when the user also accepts every declared change. When the user refuses one, the plan changes, and the gate is asked again. Accepted by default.
5. Which files the guard of the negative criterion reads. Non-blocking. Recommended answer: the three guides that ask the user, `questions.md`, `plan.md` and `dependencies.md`. Each sentence of these guides that names both an Orca worker and the question tool must say that the session is not an Orca worker, or must be the rule sentence that says "never with the harness's question tool". The same case also checks that the guide holds the sentence that tells a session that is not an Orca worker to use the tool, so that the case fails before the guide changes. The advisor made the check stricter: every sentence of the three guides that tells the session to ask with the question tool carries the condition "not an Orca worker", apart from the rule sentence that says "never with". Accepted by default.
6. Where the stops after the build ask. Non-blocking. Recommended answer: the two **needs-decision** bullets of the reports of the build (lines 84 and 85 of `plan.md`) and the **needs-decision** bullet of the report of the publish phase (line 93) all ask with the question tool when the session is not an Orca worker. The context stays in a few sentences of text before the call. Accepted by default.
7. Which sentences that tests fix stay word for word. Non-blocking, raised by the advisor. Answer: every sentence that a test fixes stays as it is, including the whole paragraph "Show every `- Changes test:` line…" of `plan.md`. The rule that gives each `- Changes test:` line its own question goes into another paragraph. Accepted by default.
8. Whether the two rare questions outside the three guides also use the tool. Non-blocking, raised by the advisor. Answer: no. The conflict between a rule of the brief and a gate (`ticket.md` line 50) and an unclear conventions file (`SKILL.md` line 42) stay in plain text, because the ticket names only the three guides and `SKILL.md` has almost no size margin. Accepted by default.

### Architecture options

No real choice remained after the question round, so no blueprint was asked for.
