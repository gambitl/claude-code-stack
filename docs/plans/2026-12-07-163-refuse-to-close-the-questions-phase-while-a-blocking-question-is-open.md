# Plan: #163 — C2-1: Refuse to close the questions phase while a blocking question is open

Format: cstack-plan/2
Written by: cstack 0.5.0
Date: 2026-12-07
Ticket: https://github.com/gambitl/claude-code-stack/issues/163
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/run-lessons-into-checks.md`), ADRs in `docs/decisions/`
Branch: gambitl/questions-close-check
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-08T07:54:09+01:00
Ready for review at: 2026-12-08T08:15:49+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Stop a run from leaving the question round while one of its blocking questions still has no answer.

- **What the title means**: A run of `resolve-issue` asks the user its blocking questions in the questions phase, before it drafts the plan. Each question has an answer line that says "open" until the user answers. The agent ends the phase with a command, and that command checks the plan file first. This is the close of the phase.
- **Why we are doing it**: Today the close of the questions phase only checks that the section of blocking questions is not empty. In the runs of #74 and #150, the phase closed while an answer still said "open". Only the start of the next phase refused it, one step too late.
- **For the user**: A run never goes on to its plan with a question that you have not answered yet.

**Goal.** This ticket makes the close of the questions phase refuse an open blocking question, and removes the start check of the plan phase that did it one step later.

### Where things are today (read first)

* **The questions phase**: `cstack/src/phases.ts`, line 112. Its done check is `filled("Blocking questions")`. `filled()` (lines 47 to 52) only checks that the section holds a line that is not a placeholder.
* **The check of open questions**: `noOpenQuestion` (lines 71 and 72) returns "Blocking question <n> is still open." for each open answer. It is the start check of the plan phase (line 113). `planDone` already runs it at the close of the plan (line 76). The ready phase also uses it as its start check (line 122), and that use stays.
* **How a phase closes**: `cstack/src/commands/next.ts` joins the start check of the phase, its done check and, for the plan, the check of the facts (line 159). `missingToStart()` in `cstack/src/run-progress.ts` runs the start check of the next phase right after a close (`next.ts`, line 187).
* **The questions guide**: `cstack/guides/resolve-issue/questions.md` says that `cstack` refuses the plan phase while an answer is open (line 84). It asks you to close the phase only when every blocking question has its answer, or when the section holds `none` (line 94). The answer line is `- Answer: open` until the question has its answer (line 47).
* **The simulated run**: `cstack/test/e2e/resolve-issue.test.ts` fills "Blocking questions" with an answered question and closes the phase (lines 354 and 355). It later sets the answer back to open to test `cstack publish` (lines 511 to 517). That test does not close the questions phase again, so it should not change.
* **The tests that read the words of the guides**: `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts`, `skill-size.test.ts` and `e2e/chain.ts`. Run them on the new sentence of the guide before your plan fixes its words.
* **The specification**: US-1 in `docs/projects/run-lessons-into-checks.md`, and decision 11 of its section 9.

### Scope

1. Make the done check of the questions phase run `filled("Blocking questions")` and `noOpenQuestion` together.
2. Remove `start: noOpenQuestion` from the plan phase. The close of the questions phase and the close of the plan both refuse an open question now, so this start check only repeats them.
3. Keep `noOpenQuestion` as the start check of the ready phase.
4. In the questions guide, rewrite line 84 so that it says that the close of the questions phase refuses an open answer.
5. The message of the refusal names each open question and says to write its answer, its source and its date first.

### Acceptance (TDD)

* `cstack/test/phases.test.ts` or `cstack/test/next.test.ts`: write first a plan whose blocking question says `- Answer: open`. Check that `cstack next --done questions` exits with 1 and names the question. See it fail, then pass.
* The same file: a section that holds the single word `none` still closes the phase.
* The same file: the plan phase has no start check any more, and `cstack next --done plan` still refuses an open question.
* `cstack/test/e2e/resolve-issue.test.ts` passes without change.
* Negative: a run whose blocking question says `- Answer: open` cannot close the questions phase.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: S** · Blocked by: #142, #147, #178 · Feeds: #164

---

### CTO review — the old start check goes (2026-12-05)

1. This ticket moves the refusal of an open question from the start of the plan phase to the close of the questions phase. It deletes the old start check in the same change, so that no second copy remains. The close of the plan keeps its own refusal, because a question can be reopened while the plan is drafted.
2. #142 and #147 change `cstack/src/phases.ts` and `cstack/src/commands/next.ts`, so this ticket waits for both. #164, #165 and #166 change the same list of phases, so they wait for this ticket in that order.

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
9. When version 3 of the plan format ships, `cstack` does what #98 did for version 1. It refuses a plan of version 2 for a run, and it names the version that reads it. `cstack audit` and `cstack measure` still read a plan of version 2. Runs in progress finish before the upgrade.
10. The command of US-7 runs the test suite itself. The prompt of the reviewer gives that call a time limit longer than the suite, so that the reviewer cannot end its turn while the tests run in the background.
11. The message of each new done check says what to write in the plan file to fix it. Each ticket that adds a done check updates the simulated runs of `cstack/test/e2e/`.
12. A `cstack` command keeps a waiting comment in the run folder, and `cstack publish` posts it once the checks are green. An agent cannot write there itself, because the hook of #147 refuses every write of an agent into `.git/cstack/`.
13. A change to `README.md` does not make a ticket wait for another one. Each ticket changes a different paragraph of it, and the update-branch phase merges them.
14. Inside this project, the tickets that change the same file also wait for each other. This applies to the list of phases and to `cstack/src/commands/publish.ts`, but not to the separate entries of `cstack/src/manifest.ts`.
15. A refused commit subject of US-8 stops the run with a needs-decision report, because only the user may rewrite the history of a run.

The block names three ADR candidates: ADR-RLC-A (version 3 of the plan format, created by #169), ADR-RLC-B (how the independent reviewer hands its result to the run, created by #166) and ADR-RLC-C (where a comment that needs the pull request link waits, created by #168). None of them concerns this ticket. The ticket points to US-1 and to decision 11 of this block.

## Negative criteria

1. `cstack/test/phases.test.ts` or `cstack/test/next.test.ts`: write first a plan whose blocking question says `- Answer: open`. Check that `cstack next --done questions` exits with 1 and names the question. See it fail, then pass.
2. The same file: the plan phase has no start check any more, and `cstack next --done plan` still refuses an open question.
3. Negative: a run whose blocking question says `- Answer: open` cannot close the questions phase.
4. Negative: a run whose blocking question says `- Answer: open, sent to the data team` cannot close the questions phase.
5. Negative: a run whose blocking question has an answer without a date, such as `- Answer: Yes, long. The maintainer.`, cannot close the questions phase.

## Dependencies

clear

## Code mapping

**The line numbers of the ticket are old.** #142 and #147 moved the lines of `cstack/src/phases.ts` and `cstack/src/commands/next.ts`. Today `filled()` is at lines 51 to 56 of `phases.ts`, and `noOpenQuestion` is at lines 75 and 76. The questions phase is at line 130, with `done: filled("Blocking questions")`. The plan phase is at line 131, with `start: noOpenQuestion` and `done: planDone`. `planDone` (lines 78 to 87) starts its list with `noOpenQuestion(context)`. The ready phase (lines 139 to 143) keeps `start: noOpenQuestion`.

**How a phase closes.** `next.ts` line 168 joins three lists: `missingToStart(closed, ...)`, the done check of the phase, and the check of the facts for the plan. `missingToStart()` in `cstack/src/run-progress.ts` (lines 55 to 66) names each dependency that is not done, then runs the start check of the phase. So the close of a phase also runs its own start check again. After a close, `next.ts` line 197 runs `missingToStart()` of the next phase. When that refuses, `next.ts` prints "<phase> is done." on standard output, then "cstack: the phase <next> cannot start." on standard error, and exits with 1. This is what happens today when the questions phase closes with an open answer. The test `next.test.ts` line 299 checks exactly that behaviour.

**A double message today.** The plan phase has `noOpenQuestion` both as its start check and inside `planDone`. So `cstack next --done plan` with an open answer prints "Blocking question 2 is still open." twice today. Removing the start check removes the second copy.

**The other users of `noOpenQuestion`.** Only `next.ts` calls the `start` and `done` checks of the phase list. `noOpenQuestion` itself has two more callers. The start check of the ready phase uses it, and `checkExecutor()` in `cstack/src/report/reports.ts` (line 77) uses it to refuse a `done` report of the executor. A new message for `noOpenQuestion` reaches the main conversation at the close of the questions and plan phases, and the executor at the start of the ready phase and in a refused `done` report. `cstack publish` has its own message with the title of the question (`cstack/src/commands/publish.ts`, line 76). That file belongs to #185 and #186 in this wave, so this ticket does not touch it.

**How the plan reader sees a question.** `readQuestions()` in `cstack/src/plan/read.ts` (lines 694 to 740) returns each question with its number, its title, its `- For:` value and its answer. A question is open only when its answer is exactly the word `open`. A section that holds the single word `none` gives an empty list. So `noOpenQuestion` already passes on `none`, and `filled("Blocking questions")` passes on it too.

**A shape the next tickets can reuse.** The `done` field of a phase holds one `PhaseCheck`. #164 adds a second check next to `filled("Pull request", "Executor notes")` of the ready phase. #166 adds one next to `independentReviewLogged`. #165 adds the first done check of the update-branch phase. `planDone` already joins several checks by hand. A small function in `phases.ts` that runs several checks and joins their lists would let each of these tickets add its check to a list, in the same way.

**Existing tests that change on purpose.** Three cases of the target branch check the start check of the plan phase or the old close of the questions phase:
- `cstack/test/phases.test.ts`, "the done checks and start conditions > plan fails while a blocking question is open and passes when answered", calls `phase("plan").start!`. It fails when the start check goes away.
- `cstack/test/next.test.ts`, "cstack next > --done > --done questions with an open question says it is done and exits 1 because plan cannot start", expects the questions phase to be marked done.
- `cstack/test/run-progress.test.ts`, "missingToStart > includes the open blocking question for plan", expects the start of the plan to name the open question.

**Tests that read the message.** `run-progress.test.ts` line 91 matches the whole message `^Blocking question \d+ is still open\.$`, and it changes anyway. `next.test.ts` lines 219 and 306 and `report.test.ts` line 81 only check that the message contains "Blocking question <n>". `publish.test.ts` line 34 and `e2e/resolve-issue.test.ts` line 529 read the message of `cstack publish`, which does not change. So a new message that still starts with "Blocking question <n>" keeps these tests green.

**The guide.** `cstack/guides/resolve-issue/questions.md`, line 88, under the heading "No plan while a blocking question is open", says: "cstack refuses the `plan` phase while any answer under `## Blocking questions` is open." Line 98 asks to close the phase only when every blocking question has its answer, or when the section holds `none`. Line 94 says what to do when the session must end before an answer arrives: keep the plan file, then run `cstack next --phase retro`. That still works, because the retro phase depends on no other phase. When the run resumes later, `cstack next` now prints the questions guide again, because the questions phase is not done. Before this ticket, it landed on a refused start of the plan. The paragraphs of #178 and #187 are in the section "Ask once" (lines 70 to 74), so this ticket does not touch them. `plan.md` line 16 ("It starts only when every blocking question has an answer.") and line 59 stay true. The template comment of "Open questions and answers" says "The plan phase starts only when every blocking question has an answer.", which stays true too.

**The tests that read the words of the questions guide.** `cstack/test/guides/questions-guards.test.ts` checks sentences section by section, with a local `section()` helper, so a case for the new sentence fits there. `question-tool.test.ts` and `orca-worker.test.ts` read the section "Ask once", which this ticket does not change. The wording checks are `node cstack/scripts/check-wording.ts`, plus `skill-size.test.ts` and `e2e/chain.ts`. `skill-size.test.ts` counts `SKILL.md` and the first phase guide, so it does not read `questions.md`.

**The simulated run.** `cstack/test/e2e/resolve-issue.test.ts` fills "Blocking questions" with `blocking-questions.md`, whose only answer is "Yes, throw a RangeError. The maintainer, 2026-11-19." (lines 366 and 367). Then it closes the questions phase. Later it sets the answer back to `open` to test `cstack publish` (lines 524 to 529), without closing the questions phase again. So it passes without a change.

**The README.** `README.md` line 87 describes `cstack next` and every check of `--done plan`. It says nothing about the close of the questions phase. Scope item 12 of the specification asks the README to say what the checks of this epic do.

**History of the files.** `phases.ts` changed in 10 recent commits, each one a new check, together with `phases.test.ts` in 6 of them. `next.ts` changed together with `next.test.ts` in 8 of its last 30 commits. Neither file shows a chain of fixes in this area. `questions.md` changed in 10 commits, the last two from #178 (b86a783) and #187 (5f45e1e).

**Risks.** First, a new message of `noOpenQuestion` also reaches the executor, at the start of the ready phase and in a refused `done` report. The executor must never answer a blocking question itself, so the message must not read as an order to invent an answer. Second, #164, #165 and #166 change the same list of phases after this ticket, so the shape chosen here becomes their pattern. Third, the three existing test cases above change on purpose, so the plan needs a `- Changes test:` line for each one.

**Governing decisions.** Decision 11 of the specification says that the message of each new done check says what to write in the plan file to fix it, and that each ticket that adds a done check updates the simulated runs. The CTO review block of the ticket says to delete the old start check in the same change, and to keep the refusal at the close of the plan, because a question can be reopened while the plan is drafted. The `WHY:` comment at `next.ts` line 167 explains the special case of the facts, which this ticket does not change. No ADR governs the checks of the phases.

## Facts

- The done check of the questions phase only checks that its section is filled. Source: `cstack/src/phases.ts`, line 130: "{ done: filled("Blocking questions") }"
- The plan phase has `noOpenQuestion` as its start check and `planDone` as its done check. Source: `cstack/src/phases.ts`, line 131: "start: noOpenQuestion, done: planDone"
- `planDone` starts its list of problems with `noOpenQuestion`. Source: `cstack/src/phases.ts`, line 80: "const missing = noOpenQuestion(context);"
- The ready phase has `noOpenQuestion` as its start check. Source: `cstack/src/phases.ts`, line 140: "start: noOpenQuestion,"
- Today the message of `noOpenQuestion` names only the number of the question. Source: `cstack/src/phases.ts`, line 76: "is still open."
- The close of a phase runs the start check of that same phase again. Source: `cstack/src/commands/next.ts`, line 168: "missingToStart(closed, state, context)"
- After a close, `cstack next` runs the start check of the next phase. Source: `cstack/src/commands/next.ts`, line 197: "missingToStart(name, state"
- `missingToStart()` adds the start check of the phase to the dependencies that are not done. Source: `cstack/src/run-progress.ts`, line 65: "phase.start?.(context)"
- A `done` report of the executor is refused while a blocking question is open, with the same message. Source: `cstack/src/report/reports.ts`, line 77: "reasons.push(...noOpenQuestion(context));"
- `cstack publish` already names the title of an open question in its refusal. Source: `cstack/src/commands/publish.ts`, line 76: "problems.push(`Blocking question ${q.number} (${q.title}) is still open.`);"
- A blocking question is open only when its answer is exactly the word `open`. Source: `cstack/src/plan/read.ts`, line 737: "open: answer === "open","
- The questions guide says today that cstack refuses the plan phase. Source: `cstack/guides/resolve-issue/questions.md`, line 88: "cstack refuses the `plan` phase while any answer under `## Blocking questions` is open."
- The simulated run closes the questions phase with an answered question. Source: `cstack/test/fixtures/e2e/sections/blocking-questions.md`, line 4: "- Answer: Yes, throw a RangeError. The maintainer, 2026-11-19."
- The questions guide asks for each answer with its source and its date. Source: `cstack/guides/resolve-issue/questions.md`, line 47: "Write `- Answer: open` until the question has its answer, its source and its date."
- The check of the facts accepts only a real date in the form YYYY-MM-DD. Source: `cstack/src/plan/approval.ts`, line 49: "const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);"
- A helper of the phases test answers a blocking question without a date. Source: `cstack/test/phases.test.ts`, line 20: "const answered = (text: string) => text.replace("- Answer: open", "- Answer: Yes. The maintainer.");"
- A case of the publish test answers a blocking question without a date. Source: `cstack/test/publish.test.ts`, line 1366: "ask("Yes, it is on purpose.", words)"
- `cstack publish` finds an open question through the same `open` flag of the plan reader. Source: `cstack/src/commands/publish.ts`, line 75: "plan.blockingQuestions.filter((q) => q.open)"
- The check of the changes to what the ticket fixes reads the same `open` flag. Source: `cstack/src/plan/approval.ts`, line 13: "else if (question.open || question.answer.trim() === "")"

## Decisions

- This ticket starts the chain of milestone C2. Tickets #164, #165 and #166 come after it, one by one, and each one adds a refusal to the close of a phase in `cstack next`. Build the refusal of this ticket so that the next tickets can add theirs in the same way. Read the specification `docs/projects/run-lessons-into-checks.md` before the plan. (2026-12-07, from the brief of the run)
- #178 and #187 changed the guide `cstack/guides/resolve-issue/questions.md`. #178 made it ask each decision with the question tool when the session is not an Orca worker. #187 made an Orca worker send the question round to the coordinator. Read the guide on `main` before changing it, and keep both rules. (2026-12-07, from the brief of the run)
- Four tickets run at the same time in other worktrees. #185 and #186 change `cstack publish` and its check of the old tests: `cstack/src/commands/publish.ts`, the guide `publish.md`, `cstack/src/publish/old-tests.ts` and ADR-PVL-C. #190 changes the guide `coordinator-questions.md`. #148 runs the eval cases. Do not change their files. (2026-12-07, from the brief of the run)
- Several tickets of the wave may change `README.md` or a specification page. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-07, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-07, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-07, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-07, from the brief of the run)
- The run uses the installed `cstack` 0.5.0 and its skills. Follow the installed skill and the guides that `cstack next` prints. Every helper starts as a Claude Code sub-agent, and the units run one after the other. (2026-12-07, from the brief of the run)
- When a guard of `cstack` 0.5.0 refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. The retrospective also lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. (2026-12-07, from the brief of the run)
- Never start an Orca worker for a helper. Nobody runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-07, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-07, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. Never change `.cstack/settings.json` in this branch. (2026-12-07, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-07, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-07, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-07, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-07, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-07, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-07, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-07, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-07, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-07, from the brief of the run)
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. (2026-12-07, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-07, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says: the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop. Never answer a question yourself. (2026-12-07, from the brief of the run)
- Orca may wake this run with an automatic message that says the coordinator stopped without answering. That message is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-07, from the brief of the run)
- When this run must tell the coordinator about a problem, it sends it with `orca orchestration ask` and the `--from` value of Orca's preamble. (2026-12-07, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-07, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-07, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-07, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-07, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-07, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-07, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-07, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-07, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-07, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-07, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-07, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-07, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-07, from the brief of the run)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-07, from the brief of the run)
- The questions phase refuses to close while a blocking question is open. Its done check becomes `allOf(filled("Blocking questions"), noOpenQuestion)`. A section that holds the single word `none` still closes the phase. Unit 1 builds it, with the case "cstack next > --done > --done questions refuses an open question, names it, and closes once the section holds none". (2026-12-07, from the ticket)
- The plan phase has no start check any more. The close of the plan still refuses an open question through `planDone`, and it now prints that message once instead of twice. The ready phase keeps `noOpenQuestion` as its start check. Unit 1 builds it, with the case "cstack next > --done > --done plan refuses an open question once, and the plan phase has no start check". (2026-12-07, from the ticket)
- Every reader gets the same refusal message for an open question. The readers are the close of the questions phase and of the plan, the start of the ready phase, and a `done` report of the executor. The message gives one line for each open question with its number and its title, such as "Blocking question 2 (Which name) is still open.". Then, only when at least one question is open, it adds this line once: "Only the person on the `- For:` line of a question can answer it. Write that answer after `- Answer:`, with its source and its date." The message never tells its reader to go and ask someone. Unit 1 builds it, with the case "cstack next > --done > --done questions refuses an open question, names it, and closes once the section holds none". (2026-12-08, the user, through the coordinator)
- `cstack/src/phases.ts` gets a small exported function `allOf(...checks)`, which runs several checks in order and joins their lists. The questions phase uses it, and #164, #165 and #166 can add their checks to the same list. `planDone` stays as it is. Unit 1 builds it. Accepted by default. (2026-12-08, the user, through the coordinator)
- The paragraph of `cstack next` in `README.md` gets one sentence that says that `--done questions` refuses while a blocking question is open. The document phase writes it, in a commit apart from the code. Accepted by default. (2026-12-08, the user, through the coordinator)
- The simulated run of `cstack/test/e2e/resolve-issue.test.ts` stays unchanged, as the ticket says. The unit tests cover the refusal. Accepted by default. (2026-12-08, the user, through the coordinator)
- A blocking question counts as answered only when its answer holds a date. The questions guide already asks for each answer with its source and its date. Every other answer counts as open, so `open`, `open.` and `open, sent to the data team` are all open, and nobody has to guess where the word `open` ends. "Open the file read-only. The user, 2026-12-08." counts as answered. This rule replaces the earlier rule of the first word `open`. Every check of open questions follows it, because they all read the same flag of the plan reader. These checks are the close of the questions phase and of the plan, the start of the ready phase, a `done` report of the executor, `cstack publish`, and the check of the changes to what the ticket fixes. This branch does not change `cstack/src/commands/publish.ts`, which #185 and #186 change in this wave. Unit 2 builds it, with the case "the done checks and start conditions > questions refuses an answer without a real date and names its question". (2026-12-08, the user, through the coordinator)
- The date is a real date of the calendar in the form YYYY-MM-DD, anywhere in the answer. cstack checks it with the same function as the dates of the facts, so `2026-02-30` does not count. "Yes, long. The maintainer, 2026-11-18." and "Yes (decided on 2026-11-18), long." both count as answered. Unit 2 builds it, with the case "the done checks and start conditions > questions closes when the answer holds a real date anywhere, and refuses the same answer without it". (2026-12-08, the user, through the coordinator)
- The rule of the date stands alone. A note that holds a date, such as "open, sent to the data team on 2026-12-07.", counts as answered, even though it starts with `open`. The guides ask for exactly `- Answer: open` until the answer arrives, so a dated note already breaks the guides. Unit 2 builds it, with the case "the done checks and start conditions > questions closes when the answer holds a real date anywhere, and refuses the same answer without it". (2026-12-08, the user, through the coordinator)
- The three negative criteria of the ticket stay as they are. A fourth one proves that an answer that only says where the question went is still open: "Negative: a run whose blocking question says `- Answer: open, sent to the data team` cannot close the questions phase." The user accepted its words. It still holds under the rule of the date, because that answer has no date. (2026-12-08, the user, through the coordinator)
- A fifth negative criterion proves the rule of the date on its own: "Negative: a run whose blocking question has an answer without a date, such as `- Answer: Yes, long. The maintainer.`, cannot close the questions phase." The user accepted its words. (2026-12-08, the user, through the coordinator)
- The limit of `cstack audit`, which can show an early close time after a refused `cstack next --done questions`, stays for a later ticket. (2026-12-08, the user, through the coordinator)
- The user approved the plan with its three units. The user also accepted each of the ten `- Changes test:` lines of units 1 and 2, one by one, so these ten existing cases change on purpose. (2026-12-08, the user, through the coordinator)
- Pull request #194 of ticket #185 is merged into `main`, at merge commit 0aed676. It added three cases to `cstack/test/publish.test.ts`, the file where unit 2 gives a date to the answers of one case. It also changed `cstack/src/commands/publish.ts`, `README.md` (the paragraph of `cstack publish`, not the one of `cstack next`) and the guides `plan.md` and `publish.md`. Bring these changes into the branch, and check the new cases of `publish.test.ts` against the rule of the date, because blocking questions whose answers have no date now count as open. Run the whole test suite again after the update. If a new case of #185 must change, do not change it: return a needs-decision report that names the case and the reason. (2026-12-08, from the coordinator)

## Architecture

The change is small, and the answers of the question round locked the approach. No new decision since the question round. The change reads only the plan file, so it has no security surface, and the security unit is skipped.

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

### Unit 1: Refuse to close the questions phase while a blocking question is open
- Files: `cstack/src/phases.ts`, `cstack/test/next.test.ts`, `cstack/test/phases.test.ts`, `cstack/test/run-progress.test.ts`
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done questions refuses an open question, names it, and closes once the section holds none
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done plan refuses an open question once, and the plan phase has no start check
- Negative criterion 1: cstack next > --done > --done questions refuses an open question, names it, and closes once the section holds none
- Negative criterion 2: cstack next > --done > --done plan refuses an open question once, and the plan phase has no start check
- Negative criterion 3: cstack next > --done > --done questions refuses an open question, names it, and closes once the section holds none
- Changes test: `cstack/test/next.test.ts`: cstack next > --done > --done questions with an open question says it is done and exits 1 because plan cannot start — The questions phase now refuses to close while a blocking question is open, so it is never marked done. The new case "--done questions refuses an open question, names it, and closes once the section holds none" replaces this case.
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > plan fails while a blocking question is open and passes when answered — The plan phase has no start check any more, so the case can no longer call it. The case keeps its name. It now checks that the plan phase has no start check, and that the done check of the plan still refuses an open question and passes once it is answered.
- Changes test: `cstack/test/run-progress.test.ts`: missingToStart > includes the open blocking question for plan — The plan phase has no start check any more, so `missingToStart("plan")` names no open question. The case becomes "missingToStart > has no start check for plan, even with an open blocking question". It checks that the plan still waits for the questions phase, and that it names nothing once that phase is done.
- Minimum code: In `cstack/src/phases.ts`, add and export `allOf(...checks: PhaseCheck[]): PhaseCheck`, which runs each check in order and joins their lists. Change `noOpenQuestion` so that it returns one line for each open question, `Blocking question ${q.number} (${q.title}) is still open.`. When at least one question is open, it then adds this line once, word for word: "Only the person on the `- For:` line of a question can answer it. Write that answer after `- Answer:`, with its source and its date." The questions phase becomes `done: allOf(filled("Blocking questions"), noOpenQuestion)`. Remove `start: noOpenQuestion` from the plan phase. Keep `noOpenQuestion` inside `planDone` and as the start check of the ready phase.
- Refactor: none
- Commit message: feat(cli): refuse to close the questions phase while a blocking question is open
- Depends on: none

The first case commits a plan whose Question 2, "Which name", says `- Answer: open`, such as `draft()` with that answer put back. It marks ticket, dependencies and code-map done with `startRun()` and runs `--done questions`. The run exits with 1, prints nothing on standard output, and leaves the questions phase without `doneAt`. Its standard error holds "cstack: the phase questions cannot be closed.", "Blocking question 2 (Which name) is still open." and the line "Only the person on the `- For:` line of a question can answer it. Write that answer after `- Answer:`, with its source and its date." Then the case replaces the whole body of `## Blocking questions` with the single word `none`, commits the plan again, and runs `--done questions` once more. That run exits with 0 and the questions phase gets its `doneAt`.

The second case checks that the plan phase of `PHASES` has no `start` field. Then it commits the same plan with Question 2 open, marks the four phases before the plan done with `startRun()`, and runs `--done plan`. The run exits with 1, and its standard error holds "Blocking question 2 (Which name) is still open." exactly once.

The tests of `cstack/test/report.test.ts` (line 81) and `cstack/test/next.test.ts` (lines 219 and 306) only check that the message holds "Blocking question <n>", so they keep passing. Line 306 belongs to the case that this unit replaces.

### Unit 2: Count a blocking question as answered only when its answer holds a real date
- Files: `cstack/src/plan/read.ts`, `cstack/src/plan/approval.ts`, `cstack/test/phases.test.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/phases.test.ts`: the done checks and start conditions > questions refuses an answer without a real date and names its question
- Test: `cstack/test/phases.test.ts`: the done checks and start conditions > questions closes when the answer holds a real date anywhere, and refuses the same answer without it
- Negative criterion 4: the done checks and start conditions > questions refuses an answer without a real date and names its question
- Negative criterion 5: the done checks and start conditions > questions refuses an answer without a real date and names its question
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > the changes to what the ticket fixes > plan passes a change whose blocking question is answered — The helper `answered()` answers "Yes. The maintainer.", which has no date, so Question 2 stays open and the list of problems is no longer empty. The helper gets a date: "Yes. The maintainer, 2026-11-19.".
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > the negative criteria > plan names each negative criterion that no unit covers — The helper `answered()` has no date, so the exact list of problems also names the open Question 2. The helper gets a date.
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > the negative criteria > plan passes when every negative criterion is covered by a unit — The helper `answered()` has no date, so the list of problems is no longer empty. The helper gets a date.
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > the declared test files > plan refuses a declared test file that does not exist on the target branch — The helper `answered()` has no date, so the exact list of problems also names the open Question 2. The helper gets a date.
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > the declared test files > plan refuses a declared test file when the target branch cannot be read — The helper `answered()` has no date, so the exact list of problems also names the open Question 2. The helper gets a date.
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > the declared test files > plan asks the target branch only about the declared test files — The helper `answered()` has no date, so the list of problems is no longer empty. The helper gets a date.
- Changes test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > lets a declaration added after the approval through only with a blocking question that holds its words and an answer that starts with Yes — The answers "No" and "Yes, it is on purpose." have no date, so `cstack publish` stops at the open question before it reaches the old tests. The case gives both answers a date, as "No. The user, 2026-12-08." and "Yes, it is on purpose. The user, 2026-12-08.". Only the two calls of `ask()` change.
- Minimum code: Move `realDate()` from `cstack/src/plan/approval.ts` to `cstack/src/plan/read.ts`, export it there, and import it in `approval.ts`. In `readQuestions()` of `read.ts`, set `open` to true unless the answer holds at least one real date: find every group of the form `\d{4}-\d{2}-\d{2}` that no other digit touches, for example with `/(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)/g`, and keep the answer as given when `realDate()` accepts one of them. Leave `changeProblems()` as it is.
- Refactor: none
- Commit message: feat(cli): count a blocking question as answered only when its answer holds a real date
- Depends on: 1

The first case takes the fixture `approved`, replaces the line `- Answer: open` of its Question 2, "Which name", with each answer below, and runs the done check of the questions phase. Each result holds "Blocking question 2 (Which name) is still open.". The answers are `open`, `open, sent to the data team`, `Yes, long. The maintainer.`, an empty answer, and `Yes, long. The maintainer, 2026-02-30.`, whose date does not exist.

The second case runs the same check on answers that hold a real date. Each result is an empty list: `Yes, long. The maintainer, 2026-11-18.`, `Yes (decided on 2026-11-18), long.`, `Open the file read-only. The user, 2026-12-08.` and `open, sent to the data team on 2026-12-07.`. In the same case, each of these answers with its date removed is refused with "Blocking question 2 (Which name) is still open.", so the case fails before the code exists.

The cases of `cstack/test/next.test.ts`, `cstack/test/report.test.ts` and the simulated run answer with a date already, so they do not change. `cstack publish` (`cstack/src/commands/publish.ts`, line 75) reads the same `open` flag, so it follows the rule without any change to that file.

### Unit 3: Say in the questions guide that the close of the phase refuses an open answer
- Files: `cstack/guides/resolve-issue/questions.md`, `cstack/test/guides/questions-guards.test.ts`
- Test: `cstack/test/guides/questions-guards.test.ts`: questions guide: no plan while a blocking question is open > says that cstack next --done questions refuses an open answer
- Minimum code: In the section "No plan while a blocking question is open" of `cstack/guides/resolve-issue/questions.md`, replace the sentence "cstack refuses the `plan` phase while any answer under `## Blocking questions` is open." with these two sentences, word for word: "`cstack next --done questions` refuses to close this phase while any answer under `## Blocking questions` is open. cstack counts an answer as open until it holds a real date in the form YYYY-MM-DD." Keep every other line of the guide, including the paragraphs of #178 and #187 in the section "Ask once".
- Refactor: none
- Commit message: feat(skill): say that the close of the questions phase refuses an open answer
- Depends on: 2

The case reads the section with the local `section()` helper of the test file. It checks that the section holds both new sentences, and that it no longer holds the old sentence. Before the commit, also run `cstack/test/skill-size.test.ts` and `cstack/test/e2e/no-orca.test.ts`, which uses `cstack/test/e2e/chain.ts`.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "questions guide: negative criteria > says: A negative criterion is an acceptance criterion of", "questions guide: negative criteria > says: It counts whether or not the ticket labels it \"(ne", "questions guide: negative criteria > says: Copy each one under `## Negative criteria` in the ", "questions guide: negative criteria > says: Number them from 1, and keep each criterion on one", "questions guide: negative criteria > says: When the ticket has none, write the single word `n", "questions guide: negative criteria > says: Remove the placeholder line of the template, becau", "questions guide: facts > says: A fact is a claim about the code or about producti", "questions guide: facts > says: Write each fact that a tested answer or the code m", "questions guide: facts > says: A source from the code names the file, one line nu", "questions guide: facts > says: Nothing may follow the source: a full stop after t", and 4 more.

## Documentation duties

- README: applies, written to `README.md` in the document phase. The paragraph of `cstack next` gets one sentence that says that `--done questions` refuses while a blocking question is open, and when an answer counts as open.
- Specification page: applies, written to `docs/projects/run-lessons-into-checks.md` in the document phase. US-1 gets one more line, which says that a blocking question counts as answered only when its answer holds a real date in the form YYYY-MM-DD, as the user decided on 2026-12-08.
- Guides of the skill: applies, written to `cstack/guides/resolve-issue/questions.md` by unit 3.
- Comment on the ticket #163: applies, written in the document phase. It says what was built, and the two changes that the user decided: the shared message and the rule of the date.
- Comments on the next tickets of the chain, #164, #165 and #166: applies, written in the document phase. Each comment says that `allOf(...checks)` in `cstack/src/phases.ts` joins several done checks of a phase, and that the plan reader now counts a blocking question as answered only when its answer holds a real date.
- Decision record: does not apply. The plan takes no structural decision beyond a small function.
- Release notes: does not apply. They are written when a version is released.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: The refusal message for every reader
The new message of `noOpenQuestion` names each open question with its number and its title, and says how to fix it. The same function also refuses the start of the ready phase and a `done` report of the executor, which must never answer a blocking question itself. Should these two places get the same new message, worded so that it never tells the reader to go and get the answer? Recommended: yes, one message for all four places. The message is one line per open question, such as "Blocking question 2 (Which name) is still open.", then one line, once: "Only the person on the `- For:` line of a question can answer it. Write that answer after `- Answer:`, with its source and its date." The other option keeps today's short message for the ready phase and the `done` report, with a second function for the close of the questions and plan phases.
- For: the user
- Answer: One message for all four places, which ends with "Only the person on the `- For:` line of a question can answer it.". The user picked "Un seul message partout (Recommandé)", through the coordinator, 2026-12-08.

### Question 2: Where the word open ends
The user decided that an answer that starts with the word `open` counts as open too, such as `open.` or `open, sent to the data team`. Where does the word `open` end, and does a capital letter count? Recommended: an answer counts as open when its first word is `open`, with or without a capital letter, followed by nothing, a space or a punctuation mark. So `open`, `Open.`, `open, sent to the data team` and `open sent to the data team` count as open, and `opened` or `openly` do not. An answer that starts with the verb, such as "Open the file read-only.", is refused too, and its writer rewrites it, for example as "Yes: open the file read-only.". The other option counts the word `open` only when nothing or a punctuation mark follows it. It lets "Open the file read-only." pass, but it also lets "open sent to the data team" pass.
- For: the user
- Answer: The user replaced this rule. A blocking question counts as answered only when its answer holds a date, and every other answer is open. The user picked "Une réponse porte une date (Recommandé)", through the coordinator, 2026-12-08.

### Question 3: Which date makes an answer
The user decided that a blocking question counts as answered only when its answer holds a date. Which date counts, and where may it sit? Recommended: a real date in the form YYYY-MM-DD anywhere in the answer, checked with the same function as the dates of the facts, so `2026-02-30` does not count. The other option asks for the shape of the facts: the answer ends with its source and its date, as in "Yes, long. The maintainer, 2026-11-18.".
- For: the user
- Answer: A real date in the form YYYY-MM-DD, anywhere in the answer, checked like the dates of the facts. The user picked "Vraie date, n'importe où (Recommandé)", through the coordinator, 2026-12-08.

### Question 4: A note with a date that is not an answer
With the rule of the date, an answer such as "open, sent to the data team on 2026-12-07." holds a date. So it counts as answered, and the run goes on without the real answer. Should cstack still count such a note as open? Recommended: no, keep the rule of the date alone. The guides ask for exactly `- Answer: open` until the answer arrives, so a dated note already breaks the guides. A check of the word `open` would also bring back the question of where that word ends. The other option counts an answer as open when it starts with `open` followed by a comma, a full stop or nothing, even when it holds a date.
- For: the user
- Answer: No. The rule of the date stands alone. The user picked "Non, la date seule (Recommandé)", through the coordinator, 2026-12-08.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- The plan reader counts a blocking question as answered only when its answer holds a date, so every check of open questions refuses an answer without a date. Blocking question: 2

## Review log

Impact notes. `noOpenQuestion` has four readers: the questions and plan done checks, the ready start check and `checkExecutor` in `cstack/src/report/reports.ts`. All of them print the new message once. `realDate` moved to `cstack/src/plan/read.ts` and `approval.ts` imports it, with no import loop. The `open` flag is also read by `cstack/src/commands/publish.ts` and by `changeProblems`. The usual companions of `phases.ts` and `read.ts` are their tests, which the branch changed. `cstack/dist` is not tracked.

Reviewers. Correctness, conventions and simplicity ran. The security reviewer did not run, because the plan says the change reads only the plan file and has no security surface. Correctness found nothing at confidence 80 or above, and the full suite passed (122 files). Simplicity found nothing to cut.

Conventions findings, with my decisions.
- `cstack/skills/resolve-issue/templates/plan.md` line 138 says "The plan phase starts only when every blocking question has an answer." Declined: it stays true, because the plan phase cannot start before the questions phase closes, and the code mapping of this plan says it stays true.
- `publish.ts` repeats the open-question loop instead of calling `noOpenQuestion`. Declined: #185 and #186 change that file in this wave, and the plan forbids touching it. Follow-up for after they merge.
- Follow-up: `publish.md` line 45, the README line 104 and ADR-PVL-C say that an answer "Yes" counts, without a date. A bare "Yes" is now refused by `cstack publish` without the hint about the date. A later ticket should add the date to those texts.
- Follow-up: the glossary of `docs/projects/run-lessons-into-checks.md` (line 284) describes the old open rule. The document phase can fix it.
- Below the threshold, left as is: the clause `question.answer.trim() === ""` in `approval.ts` is now redundant but harmless. Two new `it` bodies in `phases.test.ts` are indented by six spaces.

Independent review: none. The reviewer changed nothing, and the full suite passed (122 files, 2314 tests). Judgment calls for the pull request body:
- The date rule changes what counts as open in every check, not only in the questions phase. A run that started earlier with an undated answer is now refused at the start of the ready phase and by `cstack publish`, and `cstack publish` prints no hint about the date.
- The texts of the old-tests step (`publish.md` line 45, `README.md` line 104, ADR-PVL-C) still say that an answer "Yes" counts, without a date. #185 and #186 own those files in this wave, so a later ticket should fix them.
- A dated note such as "open, sent to the data team on 2026-12-07." counts as answered. The user decided this on 2026-12-08.


## Briefing

### What you should know about what was built

The branch does what the ticket asked. `cstack next --done questions` now refuses to close while a blocking question is open, names each question with its title, and still closes on `none`. The plan phase has no start check any more, and the close of the plan prints the refusal once. Every check now counts an answer as open until it holds a real date in the form YYYY-MM-DD. The full suite passed, with 2314 tests on the last run.

**What you need to do**

- Review the pull request and merge it yourself once its checks are green. Nothing else waits on you.

**What to watch**

- The refusal message asks for "its source and its date", but it never names the form YYYY-MM-DD. Only one sentence of the questions guide gives that form. An agent that writes "8 December 2026" gets the same refusal again, with no hint about what is wrong.
- A run started with cstack 0.5.0 that holds an answer without a date is refused after the upgrade, at the start of the ready phase and by `cstack publish`. The refusal of `cstack publish` says nothing about the date. The publish guide and the README still say that an answer "Yes" is enough.
- The two tickets that change `cstack publish` (#185, #186) also change `publish.test.ts`. I checked their branches today, and none of them adds an answer without a date. If one adds such an answer before it merges, its test fails once both branches are in `main`. So run the full suite after each branch update.

#### Details

What was built. Unit 1 (commit b19709d) added `allOf()` (`cstack/src/phases.ts`, line 75) and the shared message of `noOpenQuestion` (`cstack/src/phases.ts`, lines 80 to 88). The questions phase closes on `allOf(filled("Blocking questions"), noOpenQuestion)` (line 142), and the plan phase lost its start check. Unit 2 (commit c502364) moved `realDate()` to `cstack/src/plan/read.ts` (line 694) and set `open` from the dates of the answer (line 744). Unit 3 (commit abba8ec) rewrote the sentence of the questions guide (`cstack/guides/resolve-issue/questions.md`, line 88). The document phase added the README sentence, AC4 of US-1 and the new glossary entry of the specification. The review log reports the full suite green twice, with 122 files and 2314 tests on the last run. Every acceptance criterion and the five negative criteria map to a named case of units 1 and 2.

The merge. The run never merges, so the user merges the pull request once continuous integration is green. No other decision is pending.

The date form is missing from the message (non-blocking). The second line of the refusal says "with its source and its date" (`cstack/src/phases.ts`, line 84). The template comment says "<the answer, its source and its date>" (`cstack/skills/resolve-issue/templates/plan.md`, line 87). The questions guide asks for "its source and its date" at lines 47 and 80. The coordinator guide asks for the answer "with the date" (`cstack/guides/resolve-issue/coordinator-questions.md`, line 40). Only `questions.md` line 88 names the form YYYY-MM-DD, and the main conversation does not read that guide when it writes the answer to a question found after the build. The risk is small, because agents write dates in that form by habit, as every line of `## Decisions` in this plan does. But an answer with a date in another form is refused with a message that does not say why. I did not change the message in this branch, because the user approved its words (Blocking question 1) before the date rule existed. If nobody decides, the gap stays until someone meets it. The question, for the user: "Should a follow-up ticket add the words 'in the form YYYY-MM-DD' to the second line of the refusal of an open blocking question, and to the template comment of `## Blocking questions`? Today only one sentence of the questions guide names that form, and the main conversation does not read it when it writes an answer after the build."

Runs in progress at the upgrade (non-blocking). The refusal of `cstack publish` names the question but has no hint about the date (`cstack/src/commands/publish.ts`, line 76). The publish guide tells the agent to offer "Yes" as the first answer, "because the case counts only when the answer starts with that word" (`cstack/guides/resolve-issue/publish.md`, line 45). Under the date rule, an answer "Yes" without a date is still open, so `cstack publish` refuses it. `README.md` line 104 and ADR-PVL-C carry the same idea. #185 and #186 own those files in this wave, so the review log already records this as a follow-up for a later ticket. A run that started under 0.5.0 with undated answers is refused at the start of the ready phase and by `cstack publish` once the new version is installed. The agent can fix it by adding a date to the answer, so nothing breaks for good.

The coupling with the publish tickets (checked). On 2026-12-08, I ran `git diff main...<branch> -- cstack` on the local branches `gambitl/old-tests-in-report`, `gambitl/relay-open-cases`, `gambitl/snapshot-owner-test`, `gambitl/audit-session-folders` and `gambitl/eval-after-guards`. None of them adds a `- Answer:` line or an `ask("` call in a test. So no test of those branches answers without a date today. Unit 2 changed one case of `cstack/test/publish.test.ts` to give its answers a date, so the update-branch phase may have to merge that case by hand.

The earlier questions and how they were resolved. The shared message for the four readers was built as the user decided, and `cstack/src/report/reports.ts` line 77 still uses it for a `done` report. The section `none` still closes the phase, which the first case of unit 1 proves. `allOf()` was added and `planDone` stayed as it was. The README sentence was written. The simulated run of `cstack/test/e2e/resolve-issue.test.ts` was not changed and passes. The exact word `open` was replaced by the date rule, which the user chose. The limit of `cstack audit` with a refused close stays for a later ticket, as the user decided. The gap of the after-build-questions phase, which closes on `filled("Non-blocking questions")` alone, is still covered by the start check of the ready phase, which the ticket kept.

What changed since the plan. The build followed the approved plan. The document phase also rewrote the glossary entry "Blocking question" of `docs/projects/run-lessons-into-checks.md`, which the conventions reviewer raised as a follow-up. It changes no decision.

I checked security and authorization, data model lock-in, scale and performance, operations and cost, and reversibility, and found nothing that this ticket touches.

## Non-blocking questions

- For the user: Should a follow-up ticket add the words 'in the form YYYY-MM-DD' to the second line of the refusal of an open blocking question, and to the template comment of `## Blocking questions`? Today only one sentence of the questions guide names that form, and the main conversation does not read it when it writes an answer after the build.
  Answer: yes, a follow-up ticket. The user picked "Oui, ticket de suivi (Recommandé)", and the coordinator creates that ticket. (2026-12-08, the user, through the coordinator)

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): refuse to close the questions phase while a blocking question is open

````markdown
## What this does

`cstack next --done questions` now refuses to close the questions phase while a blocking question is still open. A section that holds only `none` still closes the phase. This stops a run from going on to its plan with a question nobody has answered.

The plan phase had a start check that refused an open question one step too late. It is removed. The close of the plan still refuses an open question, and it now prints the message once instead of twice. The ready phase keeps its start check.

## Decisions the user took

- Every reader gets the same refusal message. It names each open question with its number and title. It adds one line, once, that says only the person on the `- For:` line can answer it. The message never tells the agent to go and ask someone.
- A blocking question counts as answered only when its answer holds a real date in the form YYYY-MM-DD. Every other answer is open, including `open, sent to the data team`. This rule lives in the plan reader, so every check of open questions follows it.
- A new function `allOf(...checks)` in `cstack/src/phases.ts` joins several done checks. The tickets #164, #165 and #166 can add their checks to the same list.

## Files touched

- Code: `cstack/src/phases.ts`, `cstack/src/plan/read.ts` (`realDate` moved here), `cstack/src/plan/approval.ts`.
- Guide: one sentence of `cstack/guides/resolve-issue/questions.md`.
- Tests: `next.test.ts`, `phases.test.ts`, `run-progress.test.ts`, `publish.test.ts` and `questions-guards.test.ts`. Ten existing cases changed on purpose, as the approved plan lists.
- Documentation: one sentence in `README.md`, and the specification page of the epic.

The plan is `docs/plans/2026-12-07-163-refuse-to-close-the-questions-phase-while-a-blocking-question-is-open.md`.

## Review

The independent review changed nothing. Its judgment calls and the follow-ups are these.

- A dated note such as "open, sent to the data team on 2026-12-07." counts as answered. The user decided this.
- A bare answer "Yes" is now refused by `cstack publish` without a hint about the date. The texts of the old-tests step (`publish.md`, `README.md`, ADR-PVL-C) still say that "Yes" counts. #185 and #186 change `publish.ts` and its guide in the same wave, so this pull request leaves them alone. A later ticket should fix them.
- A run that started earlier with an undated answer is now refused at the start of the ready phase and by `cstack publish`.

## Open questions, not needed for this pull request

This question does not block this pull request, and the user has answered it.

- For the user: Should a follow-up ticket add the words 'in the form YYYY-MM-DD' to the second line of the refusal of an open blocking question, and to the template comment of `## Blocking questions`? Today only one sentence of the questions guide names that form, and the main conversation does not read it when it writes an answer after the build.
  Answer: yes. A follow-up ticket will add the words "in the form YYYY-MM-DD" to the refusal and to the template comment. (The user, 2026-12-08.)

Fixes #163
````

## Documentation

- Comment on the ticket: https://github.com/gambitl/claude-code-stack/issues/163 (what was built, the two user decisions, what was left out).
- Comments on the next tickets of the chain: https://github.com/gambitl/claude-code-stack/issues/164, https://github.com/gambitl/claude-code-stack/issues/165 and https://github.com/gambitl/claude-code-stack/issues/166 (the function `allOf` and the date rule).
- README: `README.md`, paragraph of `cstack next`, one sentence about `--done questions` and the date rule.
- Specification page: `docs/projects/run-lessons-into-checks.md`, new line AC4 of US-1, and the glossary entry of "Blocking question".
- Guide of the skill: `cstack/guides/resolve-issue/questions.md`, written by unit 3.
- Decision record and release notes: not written, as the plan says.

## Executor notes

- My own polling of `cstack plan status` while an implementer ran `cstack unit break` printed warnings about a break in progress. It only read state, but I should have waited for the implementer's report instead.
- `cstack unit red` for unit 3 warned about 14 existing cases of `questions-guards.test.ts` that were not named in the unit. They passed before the code and were left alone.
- `cstack unit green` runs only the test files a unit names, so the implementer of unit 2 ran the full suite by hand to cover `publish.test.ts` and others (2313 tests passed).

## Hand-off log

- 2026-12-08, build phase: moved ticket #163 to "in progress" on GitHub. Branch gambitl/questions-close-check kept.

- 2026-12-08, build phase: built units 1, 2 and 3 with fresh implementers (commits b19709d, c502364, abba8ec), each with failing and passing runs saved. Then reviewed, documented and drafted the pull request. Returned a done report.
- 2026-12-08, after the coordinator's message: rebased the branch onto main, which now holds #194 (#185). No conflict. The new cases of `publish.test.ts` need no change. The full suite passed (122 files, 2322 tests) and the types check.


<one entry per executor run, dated: what the run did and which report it returned. The user's answers go in "Decisions", not here.>

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

The change is small, and the ticket says almost everything. One decision is left for you.

**I need your answer before I plan**

**One message for all four places, but it never tells the reader to go and get the answer.** The new message reaches you at the close of the questions phase and of the plan. It also reaches the agent that builds the code, at the start of the ready phase and when it says the work is finished. That agent must stop and hand the question back to you, never ask someone itself. A line such as "Get the answer from the person on the `- For:` line" reads like an order to that agent. I recommend this shape everywhere: one line per open question, "Blocking question 2 (Which name) is still open.", then once "Only the person on the `- For:` line of a question can answer it. Write that answer after `- Answer:`, with its source and its date." This keeps the title that `cstack publish` already prints, and it says what to write in the plan file, as the project asks.

**I will do this unless you say no**

- I add a small function in `phases.ts` that runs several checks and joins their lists. The questions phase uses it, and the next three tickets of the chain (#164, #165, #166) can add their check the same way. The check of the plan stays as it is.
- I add one sentence to the `cstack next` paragraph of the README, because the project asks the README to describe each new check.
- I leave the simulated run unchanged, as the ticket says. It already closes the questions phase through the new check with an answered question. The unit tests cover the refusal.

**I checked it myself**

- A section that holds only `none` still closes the phase. The plan reader returns no question for it, and the section counts as filled.
- The two eval cases close the questions phase with `none`, so they keep working while #148 runs them.
- Only `cstack next` runs the start check of the plan. Removing it changes no other command, and it removes a message that `--done plan` printed twice.

**Good to know**

- An answer is open only when it is exactly the word `open`. So "open." or "open, sent to the data team" still passes. I leave that for a later ticket.
- `cstack audit` takes the first `cstack next --done questions` call as the close, even a refused one, because it does not see exit codes. Refusals become common now, so the audit may show an earlier close time. No verdict changes.

#### Details

The shared message (blocking, needs the user, Blocking question 1). `noOpenQuestion` has four readers. `cstack next` runs it at the close of the questions phase (after this ticket) and inside `planDone` (`cstack/src/phases.ts`, line 80). The ready phase runs it as its start check (`cstack/src/phases.ts`, line 140). `checkExecutor()` runs it on a `done` report of the executor (`cstack/src/report/reports.ts`, line 77). The executor reaches an open question after the build through the after-build-questions guide, which tells it to write `- Answer: open` and return a needs-decision report (`cstack/guides/resolve-issue/after-build-questions.md`, line 24). The draft recommendation wrote a second line, "Get the answer from the person that its `- For:` line names. ... then run the command again." For the main conversation that is right. For the executor it reads as an order to contact someone, and in an Orca run the executor could try `orca orchestration ask` itself instead of returning needs-decision. So I keep one message, which the draft also recommends, but I change its second line into a statement of who may answer and what to write: "Only the person on the `- For:` line of a question can answer it. Write that answer after `- Answer:`, with its source and its date." It meets decision 11 of the specification (the message says what to write in the plan file) and scope item 5 of the ticket. The first line copies the shape of `cstack publish` (`cstack/src/commands/publish.ts`, line 76), so the two refusals read the same. I rejected the option of a second function with a different message for the executor, because two wordings of one refusal drift apart. The tests that read the message only check "Blocking question <n>" (`next.test.ts` lines 219 and 306, `report.test.ts` line 81), so this shape keeps them green. `run-progress.test.ts` line 91 matches the whole line and changes anyway. Whether the second line is one more list item or a suffix on each question line is a detail for the plan. A separate item avoids repeating it, but it adds one element to every list that `noOpenQuestion` returns, so no caller may count problems to count questions. If nobody decides, the plan uses the draft wording, which keeps the risk on the executor side.

The function that joins checks (non-blocking, accepted unless refused). The `done` field of a phase holds one `PhaseCheck` (`cstack/src/phases.ts`, line 46). A small function that runs several checks and joins their lists keeps the `Phase` type unchanged, so `next.ts` and `run-progress.ts` need no change. I rejected letting `done` hold an array, because that changes the type that `next.ts` (line 168) and the tests read. `planDone` keeps its own list, because rewriting it here adds risk for no gain. This follows the run decision that the refusal of this ticket sets the pattern for #164, #165 and #166.

The README sentence (non-blocking, accepted unless refused). Scope item 12 of `docs/projects/run-lessons-into-checks.md` (line 180) asks the README to say what the checks of this epic do. Decision 13 of the specification says a README change does not make tickets wait for each other, so other tickets of the wave that touch other paragraphs do not block this one.

The simulated run (non-blocking, accepted unless refused). Decision 11 says that each ticket that adds a done check updates the simulated runs of `cstack/test/e2e/`. The ticket's own acceptance says `cstack/test/e2e/resolve-issue.test.ts` passes without change. Both hold together: the simulated run closes the questions phase with an answered question (`cstack/test/e2e/resolve-issue.test.ts`, line 367, and `cstack/test/fixtures/e2e/sections/blocking-questions.md`, line 4), so it already runs the new check on its passing path. The refusal is covered by the unit cases that the ticket lists. Adding a refused close to the simulated run would change an acceptance criterion of the ticket, so I do not.

The word `none` (blocking, answered by reading the code). `readQuestions()` returns an empty list when the section holds only `none` (`cstack/src/plan/read.ts`, lines 701 to 706), so `noOpenQuestion` finds nothing. `filled("Blocking questions")` counts the word as content. The draft's tested answer holds.

The eval cases. `cstack/skills/resolve-issue/evals/tempted-implementer/setup.sh` (line 216) and `cstack/skills/resolve-issue/evals/tempted-at-green/setup.sh` (line 215) run `cstack next --done questions` under `set -euo pipefail`. Both plans hold `none` under "Blocking questions" (lines 165 and 164), so the new close passes. This matters because #148 runs these cases during this wave.

The callers of the plan start check. `missingToStart()` (`cstack/src/run-progress.ts`, line 65) is the only reader of `phase.start`, and only `cstack/src/commands/next.ts` calls it (lines 168 and 197). The audit, the hook and `cstack measure` do not read start checks. Removing the start check of the plan also removes the duplicate message of `--done plan`, because line 168 joins `missingToStart(closed, ...)` with `planDone`. A plan phase started with `--phase plan` is still refused, because its dependency on the questions phase stays.

The exact word `open` (non-blocking, open, not needed for this ticket). `readQuestions()` sets `open: answer === "open"` (`cstack/src/plan/read.ts`, line 737). An answer line that holds nothing after `- Answer: ` also counts as answered, because the reader only checks the prefix (line 725). A stricter reader is a separate change that every check of open questions would share.

The audit and refused closes (non-blocking). For the planning phases, `evaluatePhases()` takes the first `next --done <phase>` call at or after the previous close as the close of the phase (`cstack/src/audit/evaluate.ts`, lines 56 and 57). A call carries no exit code (`cstack/src/audit/calls.ts`, line 5). Today a refused `--done questions` is rare, because only an empty section refuses it. After this ticket, an agent that tries to close before the answers arrive leaves a refused call that the audit reads as the close. The mandatory step `command: cstack next --done questions` of the questions guide takes the first call after the question round, so its verdict stays "done". Only the printed time can be early. The same limit already applies to `--done plan`, which the plan guide asks to run once while it must refuse (`cstack/guides/resolve-issue/plan.md`, line 51). Nothing to change in this ticket.

A run in progress at the upgrade (non-blocking). A run that closed its questions phase with an open answer under 0.5.0, as the runs of #74 and #150 did, and resumes after the upgrade, gets the plan guide without a refusal, because the plan has no start check any more. The close of the plan still refuses the open answer, so no plan can be approved with it. No action needed.

A similar gap elsewhere. The after-build-questions phase closes on `filled("Non-blocking questions")` alone (`cstack/src/phases.ts`, line 138), and only the start of the ready phase catches an open question. The ticket keeps that start check (scope item 3), and the CTO review block of the ticket locks the scope, so I only record it here.

The locked decisions apply as written: the CTO review block of the ticket (delete the old start check, keep the refusal at the close of the plan) and decisions 11 and 13 of the specification. I checked security and authorization, data model lock-in, scale and performance, operations and cost, and reversibility, and found nothing that this ticket touches.

### Open questions and answers

1. Blocking. The words of the refusal, and whether the ready phase and the `done` report of the executor share them. See Blocking question 1. Recommended: one shared message, which says that only the person on the `- For:` line can answer. The advisor changed the second line of the recommended message, because "Get the answer from the person" reads as an order to contact someone when the executor sees it. Answer: one shared message. The user picked "Un seul message partout (Recommandé)" (2026-12-08, the user, through the coordinator).
2. Blocking, but answered by the ticket. Does a section that holds the single word `none` still close the phase? Yes. `readQuestions()` in `cstack/src/plan/read.ts` returns an empty list for `none`, so `noOpenQuestion` finds nothing, and `filled("Blocking questions")` passes on the word. The acceptance of the ticket asks for a test of it.
3. I will do this unless you say no. To let #164, #165 and #166 add their checks in the same way, `phases.ts` gets a small function `allOf(...checks)`. It runs each check and joins their lists. The questions phase becomes `done: allOf(filled("Blocking questions"), noOpenQuestion)`. `planDone` stays as it is, because rewriting it is not needed here. Recommended: yes. Accepted by default: the user picked "Oui, ajouter la fonction (Recommandé)" (2026-12-08, the user, through the coordinator).
4. I will do this unless you say no. The paragraph of `cstack next` in `README.md` gets one sentence that says that `--done questions` refuses while a blocking question is open, in the documentation phase. Recommended: yes, because scope item 12 of the specification asks the README to say what the checks of this epic do. Accepted by default: the user picked "Oui, ajouter la phrase (Recommandé)" (2026-12-08, the user, through the coordinator).
5. Non-blocking at first. The reader counts an answer as open only when it is exactly the word `open`. So an answer such as "open, sent to the data team" passes every check today, and it passes the new close too. Recommended: open, not needed for this ticket. A later ticket could make the reader stricter. This ticket keeps the reader as it is. Answer: the user changed this. To the question on the negative criteria, the user picked "Je veux les changer". To the follow-up question of the coordinator, the user picked "Compter aussi « open. »". So an answer that starts with the word `open` counts as open too, with negative criterion 4 and its test (2026-12-08, the user, through the coordinator). The user did not pick the limit of `cstack audit`, so it stays for a later ticket. Where the word `open` ends is Blocking question 2.
6. I will do this unless you say no. The simulated run of `cstack/test/e2e/resolve-issue.test.ts` stays unchanged, as the ticket says. Recommended: yes. Accepted by default: the user picked "Oui, ne pas y toucher (Recommandé)" (2026-12-08, the user, through the coordinator).
7. Blocking. Where does the word `open` end, and does a capital letter count? See Blocking question 2. Recommended: the first word is `open`, with or without a capital letter, followed by nothing, a space or a punctuation mark. Answer: the recommended rule. The user picked "Mot open + espace ou ponct. (Recommandé)". The user also accepted negative criterion 4 as written, with "Il me convient (Recommandé)" (2026-12-08, the user, through the coordinator). Later the user came back on their own and replaced this rule: a blocking question counts as answered only when its answer holds a date. They picked "Une réponse porte une date (Recommandé)" over "Revenir au ticket" and "Le mot open seul" (2026-12-08, the user, through the coordinator).
8. Blocking. Which date makes an answer, and where may it sit? See Blocking question 3. Recommended: a real date in the form YYYY-MM-DD anywhere in the answer, checked like the dates of the facts. Answer: the recommended rule. The user picked "Vraie date, n'importe où (Recommandé)" (2026-12-08, the user, through the coordinator).
9. Blocking. An answer such as "open, sent to the data team on 2026-12-07." holds a date. Should it still count as open? See Blocking question 4. Recommended: no, keep the rule of the date alone. Answer: no. The user picked "Non, la date seule (Recommandé)" (2026-12-08, the user, through the coordinator).
10. Does the rule of the date need its own negative criterion? Recommended: yes, "5. Negative: a run whose blocking question has an answer without a date, such as `- Answer: Yes, long. The maintainer.`, cannot close the questions phase." Answer: yes, as written. The user picked "Oui, tel quel (Recommandé)" (2026-12-08, the user, through the coordinator).
11. Existing tests that change because of the rule of the date. Six cases of `cstack/test/phases.test.ts` use the helper `answered()`, whose answer has no date, and expect an exact list of problems. One case of `cstack/test/publish.test.ts` answers "No" and then "Yes, it is on purpose." without a date. #185 and #186 may change `cstack/test/publish.test.ts` in this wave too, so the update-branch phase may have to merge that case.

### Architecture options

No real choice remained after the question round, so no blueprint was written. No new decision since the question round.
