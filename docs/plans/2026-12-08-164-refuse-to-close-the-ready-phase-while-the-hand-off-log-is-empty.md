# Plan: #164 — C2-2: Refuse to close the ready phase while the Hand-off log is empty

Format: cstack-plan/2
Written by: cstack 0.5.0
Date: 2026-12-08
Ticket: https://github.com/gambitl/claude-code-stack/issues/164
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/run-lessons-into-checks.md`), ADRs in `docs/decisions/`
Branch: gambitl/hand-off-log-check
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-08T09:40:25+01:00
Ready for review at: 2026-12-08T10:04:56+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Stop a run from declaring itself ready for review while its log of what the executor did is empty or still holds the example line of the template.

- **What the title means**: The executor is the helper agent that builds the plan and runs the later phases of a run. At the end of each of its runs, it writes a dated entry in the "Hand-off log", a section of the plan file. The template of the plan puts one example line there, between `<` and `>`, which the executor replaces. This ticket calls that line the placeholder. The ready phase is the last phase before the run publishes its pull request.
- **Why we are doing it**: In the run of #132, the "Hand-off log" was empty at the end. In the run of #93, the placeholder stayed above the real entry. Today the close of the ready phase checks only two other sections.
- **For the user**: Every finished run leaves a clean record of what each executor run did and which report it returned.

**Goal.** This ticket makes the close of the ready phase refuse a "Hand-off log" that is empty or still holds the placeholder of the template.

### Where things are today (read first)

* **The ready phase**: `cstack/src/phases.ts`, lines 121 to 125. Its done check is `filled("Pull request", "Executor notes")` (line 123).
* **What counts as filled**: `cstack/src/plan/read.ts`, lines 773 to 782. A section is filled when it holds a line that is not empty, not inside a comment and not a placeholder. `isPlaceholder()` (line 184) says that a line is a placeholder when it starts with `<` and ends with `>`. So `filled()` already treats a section with only the placeholder as empty, and it treats a section with the placeholder and an entry as filled. `contentLines` holds the lines that count.
* **The template**: `cstack/skills/resolve-issue/templates/plan.md` has `## Hand-off log` at line 122 and its placeholder at line 124.
* **The ready guide**: `cstack/guides/resolve-issue/ready.md`, line 23. It asks the executor to write its notes and a dated entry in the "Hand-off log", then says that the close needs the "Pull request" and "Executor notes" sections filled.
* **The simulated run**: `cstack/test/e2e/resolve-issue.test.ts` fills the "Hand-off log" with `sections/executor-notes.md` (line 444), which holds a real entry and no placeholder. So the simulated run should still close the ready phase.
* **The tests that read the words of the guides**: `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts`, `skill-size.test.ts` and `e2e/chain.ts`. Run them on the new sentence of the guide before your plan fixes its words.
* **The specification**: US-3 in `docs/projects/run-lessons-into-checks.md`, and decision 11 of its section 9.

### Scope

1. Add "Hand-off log" to the sections that the done check of the ready phase requires.
2. Add a check that refuses the close when the "Hand-off log" still holds a placeholder line. Read the raw lines of the section, because `contentLines` leaves the placeholder out. Reuse `isPlaceholder()` instead of writing a second test of the same shape.
3. The message of each refusal says what to do. For an empty section, it says to write a dated entry for this executor run. For a placeholder, it says to delete the line that starts with `<`.
4. In the ready guide, rewrite line 23 so that it names the "Hand-off log" among the sections that the close needs.

### Acceptance (TDD)

* `cstack/test/phases.test.ts` or `cstack/test/next.test.ts`: write first a plan ready for the close, with an empty "Hand-off log". Check that `cstack next --done ready` exits with 1 and names the section. See it fail, then pass.
* The same file: a "Hand-off log" that holds the placeholder above a real entry is refused, and the message says to delete the placeholder.
* The same file: a "Hand-off log" with a real entry and no placeholder closes the phase.
* `cstack/test/e2e/resolve-issue.test.ts` passes.
* Negative: a plan whose "Hand-off log" holds only the placeholder cannot close the ready phase.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: S** · Blocked by: #142, #147, #163 · Feeds: #165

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

The block names three ADR candidates: ADR-RLC-A (version 3 of the plan format, created by #169), ADR-RLC-B (how the independent reviewer hands its result to the run, created by #166) and ADR-RLC-C (where a comment that needs the pull request link waits, created by #168). None of them concerns this ticket. The ticket points to US-3 and to decision 11 of this block.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. `cstack/test/phases.test.ts` or `cstack/test/next.test.ts`: write first a plan ready for the close, with an empty "Hand-off log". Check that `cstack next --done ready` exits with 1 and names the section. See it fail, then pass.
2. The same file: a "Hand-off log" that holds the placeholder above a real entry is refused, and the message says to delete the placeholder.
3. Negative: a plan whose "Hand-off log" holds only the placeholder cannot close the ready phase.

## Dependencies

clear

## Code mapping

The line numbers below were read on `main` at commit 2670d8c, after #163 merged. They differ from the ticket.

**Entry point.** `cstack next --done <phase>` runs in `cstack/src/commands/next.ts`, line 168. It joins the start checks of the phase, its done check and, for the plan phase only, the check of the facts. When that list is not empty, it prints "cstack: the phase <name> cannot be closed." and one line per problem, and it exits with 1.

**The ready phase.** `cstack/src/phases.ts`, lines 151 to 155. Its start check is `noOpenQuestion` and its done check is `filled("Pull request", "Executor notes")`. It writes `Status: ready for review` and `Ready for review at` when it closes.

**The pattern that #163 set.** `allOf(...checks)` (`phases.ts`, line 75) runs several checks in order and joins their lists. The questions phase uses `allOf(filled("Blocking questions"), noOpenQuestion)` (line 142). A named, exported check sits next to it, such as `noOpenQuestion` (line 80) and `independentReviewLogged` (line 66). `independentReviewLogged` is the closest model: it reads `contentLines` of one section and returns one full sentence that says what to write. `filled()` (line 51) is private to the module and gives the generic message "<name> is not filled.".

**What counts as filled.** `cstack/src/plan/read.ts`, lines 841 to 852. A section runs from its level-2 heading to the line before the next level-2 heading. Its `contentLines` are its lines that are not blank, not inside an HTML comment and not a placeholder. `filled` is true when `contentLines` is not empty. `isPlaceholder()` (line 196) is private to the module: a trimmed line that starts with `<` and ends with `>`. The comment lines are in the set `comments` that `scan()` builds (line 205). A raw line `<!-- later -->` also starts with `<` and ends with `>`, so a check of raw lines must skip the comment lines first. Lines inside a code fence are content, not comments.

**Where a placeholder can sit.** The template `cstack/skills/resolve-issue/templates/plan.md` has `## Hand-off log` at line 124 and its placeholder at line 126. The section is followed by `## History`, so it is not the last section of the file. The installed template of 0.5.0 is the same.

**What the three retrospectives saw, checked on the plan files.**
- The run of #163: `## Hand-off log` holds three dated entries and, below them, the placeholder of the template. Today the section counts as filled, so `--done ready` closed.
- The run of #190: `## Hand-off log` holds only the placeholder. Today `filled()` counts it as empty, but the ready phase does not check this section, so `--done ready` closed.
- The run of #186: at commits 691ca97 and df23693, `## Hand-off log` holds nothing, and the first entry sits at the end of the file, under `### Architecture options` of `## History`. The section ends at `## History`, so the entry does not count for it. The executor moved it later by hand.
A check that refuses a section that is not filled covers #190 and #186. A check that refuses any placeholder line of the section, wherever it sits, covers #163 and the ticket's case of a placeholder above an entry.

**The ready guide.** `cstack/guides/resolve-issue/ready.md`, line 23. It says that the close "needs the "Pull request" and "Executor notes" sections filled". `cstack/test/guides/executor-bookkeeping.test.ts`, line 77, quotes step 2 of the same list (line 24) word for word, so step 2 must not change.

**The executor prompt.** `cstack/skills/resolve-issue/agents/executor.md`, line 49, asks for a dated entry in the "Hand-off log" before any report. The ticket does not change it.

**Other places that write in the Hand-off log.** `build.md` (lines 23, 25 and 26) and `update-branch.md` (line 22) ask the executor to write there. #165 will read the "Review log" and the "Hand-off log" to find commit hashes.

**The done report.** `cstack/src/report/reports.ts`, lines 72 to 79, checks the sections of `DONE_REPORT_SECTIONS` (`read.ts`, line 45), which do not include the "Hand-off log". It also refuses a report while `Ready for review at` is still `not yet`, so a done report needs a passed close of the ready phase. A ready phase that is already done is never checked again (`next.ts`, line 164).

**Tests that close the ready phase today.**
- `cstack/test/phases.test.ts`, line 225, case "the done checks and start conditions > ready needs the Pull request and Executor notes sections". It expects 2 problems on the fixture `approved` and none on the fixture `ready-for-review`. Both fixtures have `<!-- later -->` as their whole "Hand-off log". With the new check, the first count becomes 3 and the second list is not empty. So this case changes on purpose.
- `cstack/test/next.test.ts`, line 167, builds `readyPlan()` from the fixture `ready-for-review.md`. Two cases close the ready phase through `cstack next` with it, at lines 345 and 360. Both break unless the fixture gets a real entry in its "Hand-off log". The other cases that use `readyPlan()` mark the ready phase done directly, so its check never runs there.
- The fixture `cstack/test/fixtures/plans/ready-for-review.md` is also read by `cstack/test/plan/read.test.ts` (line 282, pull request and questions only) and by `cstack/test/helpers/publish-env.ts` (line 7), which every test of `cstack publish` uses. An extra line in its "Hand-off log" changes none of what they assert, but the whole suite must run.
- `cstack/test/e2e/resolve-issue.test.ts`, line 456, fills the "Hand-off log" with `fixtures/e2e/sections/executor-notes.md`, which holds "No unit needed a second attempt.". That is a real line without a placeholder, so the simulated run still closes. It has no date.
- `audit.test.ts` and `measure.test.ts` name the ready phase only in guide blocks and positions. They never run its done check.

**The check of the old tests at publish.** ADR-PVL-C runs the old version of each changed test file on the final code. It puts back only the old test file, not the old fixtures ("A fixture that changed without its test file still escapes the check"). So the old `phases.test.ts` runs with the new fixture, and its ready case fails because of the count of the fixture `approved`. The plan declares that case with a `- Changes test:` line. The old `next.test.ts` runs with the new fixture, so its cases still pass.

**The plan reader test.** `cstack/test/plan/read.test.ts`, line 119, case "the sections of version 2 and their content lines > keeps the content lines of each section, without blank, comment and placeholder lines". It is the model for a test of a new field of `PlanSection`.

**README.** `README.md`, line 87, the paragraph of `cstack next`, ends with "The call `--done questions` also refuses while a blocking question is open." A sentence for `--done ready` fits after it.

**Governing decisions.** Decision 11 of the specification: the message of each new done check says what to write in the plan file to fix it, and each ticket that adds a done check updates the simulated runs of `cstack/test/e2e/`. Decision 14: tickets that change the list of phases wait for each other. The `WHY:` comment above `independentReviewLogged` (`phases.ts`, line 65) gives the reason why a done check reads the plan and not the agent's word: the executor may close a phase in the same answer as its last edit. No ADR governs the done checks of phases. ADR-PVL-C governs the check of the old tests.

**Risks.**
- `phases.ts` changed six times in the last weeks, and #197 waits to change it after this ticket. Keep the change to one exported check and one line of the phase list.
- The fixture `ready-for-review.md` feeds every test of `cstack publish`. Run the whole suite, not only the tests of `cstack next`.
- A raw-line check that forgets the comment lines refuses every fixture whose section holds `<!-- later -->`.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The done check of the ready phase requires only the "Pull request" and "Executor notes" sections. Source: `cstack/src/phases.ts`, line 153: "done: filled("Pull request", "Executor notes"),"
- The ready phase keeps `noOpenQuestion` as its start check. Source: `cstack/src/phases.ts`, line 152: "start: noOpenQuestion,"
- `allOf` exists in the phases module, so a phase can join several checks. Source: `cstack/src/phases.ts`, line 75: "export const allOf ="
- The questions phase already joins two checks with `allOf`. Source: `cstack/src/phases.ts`, line 142: "{ done: allOf(filled("Blocking questions"), noOpenQuestion) }"
- The generic message of `filled()` only says that the section is not filled. Source: `cstack/src/phases.ts`, line 56: ".map((name) => `${name} is not filled.`);"
- A placeholder is a trimmed line that starts with `<` and ends with `>`. Source: `cstack/src/plan/read.ts`, line 196: "const isPlaceholder = (text: string) => text.startsWith("<") && text.endsWith(">");"
- The content lines of a section leave out blank lines, comment lines and placeholder lines. Source: `cstack/src/plan/read.ts`, line 843: "return trimmed !== "" && !comments.has(heading.line + 1 + offset) && !isPlaceholder(trimmed);"
- A section ends on the line before the next level-2 heading. Source: `cstack/src/plan/read.ts`, line 840: "const last = (sectionHeadings[index + 1]?.line ?? lines.length + 1) - 1;"
- A section counts as filled when it has at least one content line. Source: `cstack/src/plan/read.ts`, line 850: "filled: contentLines.length > 0,"
- The template puts a placeholder line in the "Hand-off log". Source: `cstack/skills/resolve-issue/templates/plan.md`, line 126: "<one entry per executor run, dated: what the run did and which report it returned."
- The "Hand-off log" of the template is followed by the "History" section, so it is not the last section of the file. Source: `cstack/skills/resolve-issue/templates/plan.md`, line 128: "## History"
- The ready guide names only two sections that the close needs. Source: `cstack/guides/resolve-issue/ready.md`, line 23: "It needs the "Pull request" and "Executor notes" sections filled."
- A test case of the phases expects exactly two problems from the ready check on the fixture `approved`. Source: `cstack/test/phases.test.ts`, line 226: "expect(phase("ready").done!(context(fixture("approved"))).length).toBe(2);"
- The same case expects no problem from the ready check on the fixture `ready-for-review`. Source: `cstack/test/phases.test.ts`, line 227: "expect(phase("ready").done!(context(fixture("ready-for-review")))).toEqual([]);"
- The fixture `ready-for-review` holds only a comment in its "Hand-off log". Source: `cstack/test/fixtures/plans/ready-for-review.md`, line 127: "<!-- later -->"
- The tests of `cstack next` build their ready plan from the fixture `ready-for-review.md`. Source: `cstack/test/next.test.ts`, line 168: "fixture("ready-for-review.md")"
- The simulated run fills the "Hand-off log" with a fixture file. Source: `cstack/test/e2e/resolve-issue.test.ts`, line 456: "fill("Hand-off log", "executor-notes.md");"
- That fixture file holds one real line without a date. Source: `cstack/test/fixtures/e2e/sections/executor-notes.md`, line 1: "No unit needed a second attempt."
- The check of the old tests at publish does not put back an old fixture. Source: `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`, line 53: "A fixture that changed without its test file still escapes the check"
- A ready phase that is already done is not checked again by a later `--done ready`. Source: `cstack/src/commands/next.ts`, line 164: "if (isDone(state, closed) && closed !== "retro") {"
- A done report of the executor is refused until the ready phase has written its time. Source: `cstack/src/report/reports.ts`, line 78: "if (plan.header["Ready for review at"] === "not yet")"
- A guide test quotes step 2 of the ready guide word for word, so step 2 stays as it is. Source: `cstack/test/guides/executor-bookkeeping.test.ts`, line 78: "2. Commit the plan file in the same shell call as the close of step 1"

## Decisions

- This ticket builds on #163, which is merged. The line numbers of the ticket are older than #163. Read `cstack/src/phases.ts`, `cstack/src/plan/read.ts`, the guide `cstack/guides/resolve-issue/ready.md` and the template of the plan again on `main` before the plan. Read the comment of 2026-12-08 on #164 too. (2026-12-08, from the brief of the run)
- #163 added the function `allOf(...checks)` in `cstack/src/phases.ts`. It runs several checks in order and joins their lists, so that each ticket of milestone C2 can add its own check to the close of a phase in the same way. Use it, keep the existing checks of the ready phase, and keep it easy for #165 and #166 to do the same after this ticket. (2026-12-08, from the brief of the run and the comment of 2026-12-08 on the ticket)
- The plan phase has no start check any more, so do not rely on one. (2026-12-08, from the comment of 2026-12-08 on the ticket)
- The plan reader counts a blocking question as answered only when its answer holds a real date in the form YYYY-MM-DD. Test data that answers a blocking question needs a date. The test helper `answered()` in `cstack/test/phases.test.ts` writes one. (2026-12-08, from the comment of 2026-12-08 on the ticket)
- Three retrospectives of 2026-12-08 saw this hole, and the check covers each of their cases. In the runs of #163 and #190, the executor left the placeholder of the template in the "Hand-off log", and `cstack next --done ready` accepted it. In the run of #163, the placeholder stayed below the real entries, not above them as the ticket describes. In the run of #186, the first entry of the executor went to the end of the file, because the "Hand-off log" is not the last section of the plan. Read `docs/retros/2026-12-08-163.md`, `docs/retros/2026-12-08-190.md` and `docs/retros/2026-12-08-186.md` before the plan. (2026-12-08, from the brief of the run)
- Four tickets run at the same time in other worktrees, and this branch does not change their files. #167 changes `cstack/src/settings.ts`, `cstack/src/commands/publish.ts`, a new module `cstack/src/publish/commit-subjects.ts`, the guide `publish.md`, a new section of the README and the settings tests. #176 changes `cstack/src/temporary-patch.ts`, the messages about leftover markers, `cstack/src/manifest.ts`, the README and ADR-PVL-B. #196 changes the guide `coordinator-questions.md` and `cstack/test/guides/orca-worker.test.ts`. #195 changes the eval cases under `cstack/skills/resolve-issue/evals/`, maybe the wrapper of the hook in `cstack/skills/resolve-issue/hooks/hooks.json`, and the specification page `protect-the-verification-loop.md`. (2026-12-08, from the brief of the run)
- #197 waits for this ticket, because it also changes `cstack/src/phases.ts` and the tests of `cstack next`. (2026-12-08, from the brief of the run)
- Several tickets of the wave may change `README.md` or a specification page. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-08, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-08, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-08, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-08, from the brief of the run)
- The run uses the installed `cstack` 0.5.0 and its skills. Follow the installed skill and the guides that `cstack next` prints. Every helper starts as a Claude Code sub-agent, and the units run one after the other. (2026-12-08, from the brief of the run)
- When a guard of `cstack` 0.5.0 refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. The retrospective also lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. (2026-12-08, from the brief of the run)
- Never start an Orca worker for a helper. Nobody runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-08, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-08, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. Never change `.cstack/settings.json` in this branch. (2026-12-08, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-08, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-08, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-08, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-08, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-08, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-08, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-08, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-08, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-08, from the brief of the run)
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. (2026-12-08, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-08, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says: the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop. Never answer a question yourself. (2026-12-08, from the brief of the run)
- Orca may wake this run with an automatic message that says the coordinator stopped without answering. That message is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-08, from the brief of the run)
- When this run must tell the coordinator about a problem, it sends it with `orca orchestration ask` and the `--from` value of Orca's preamble. (2026-12-08, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-08, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-08, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-08, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-08, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-08, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-08, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-08, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-08, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-08, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-08, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-08, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-08, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-08, from the brief of the run)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-08, from the brief of the run)

- The new check of the ready phase is one exported, named check in `cstack/src/phases.ts`, next to `noOpenQuestion` and `independentReviewLogged`. The ready phase joins it to `filled("Pull request", "Executor notes")` with `allOf`, and keeps `noOpenQuestion` as its start check. (2026-12-08, an assumption not asked)
- The close of the ready phase refuses a "Hand-off log" that has no content line, with this message, word for word: "Hand-off log is not filled. Under `## Hand-off log`, write a dated entry that says what this executor run did and which report it returns. The section ends at `## History`, so an entry at the end of the file does not count." Unit 2 builds it, with the case "cstack next > --done > --done ready refuses an empty Hand-off log, names the section, and closes once it holds an entry". (2026-12-08, the user, through the coordinator)
- The close of the ready phase refuses each placeholder line left in the "Hand-off log", wherever it sits in the section. Each such line gives its own message, word for word: "Hand-off log still holds a placeholder at line <n>. Delete that line, which starts with `<`." The number <n> is the line of the plan file. A section that holds only the placeholder gets both messages, the empty one first. Unit 2 builds it, with the cases "cstack next > --done > --done ready refuses a placeholder above a real entry and says to delete it", "cstack next > --done > --done ready refuses a placeholder below the real entries" and "cstack next > --done > --done ready refuses a Hand-off log that holds only the placeholder". (2026-12-08, the user, through the coordinator)
- A placeholder line is a line that `isPlaceholder()` of `cstack/src/plan/read.ts` accepts once trimmed: it starts with `<` and ends with `>`. A line inside an HTML comment is never a placeholder, so `<!-- later -->` is not refused. These are exactly the lines that `contentLines` leaves out as placeholders. A lone line such as `<details>` would also be refused, and this run accepts that. Unit 1 builds it, with the case "the sections of version 2 and their content lines > keeps the line numbers of the placeholder lines of each section, never a comment line". (2026-12-08, an assumption not asked)
- Two cases from the retrospectives of 2026-12-08 become ordinary test cases of unit 2, not negative criteria. The run of #163 left the placeholder below the real entries: the case "cstack next > --done > --done ready refuses a placeholder below the real entries". The run of #186 wrote its only entry at the end of the file, under `## History`: the case "cstack next > --done > --done ready refuses a Hand-off log whose only entry sits at the end of the file, under History". `## Negative criteria` keeps the three criteria of the ticket, word for word. (2026-12-08, the user, through the coordinator)
- The user confirmed the three negative criteria of the ticket, as they stand under `## Negative criteria`. (2026-12-08, the user, through the coordinator)
- The check does not require a date in an entry of the "Hand-off log". A later ticket can add it. (2026-12-08, the user, through the coordinator)
- The fixture `cstack/test/fixtures/plans/ready-for-review.md` gets one dated entry in its "Hand-off log", in place of the line `<!-- later -->` of that section (line 127). The entry is this line, word for word: "- 2026-11-18, executor: built the units and drafted the pull request. Returned a done report." No other line of the fixture changes. So the tests of `cstack next` and `cstack publish` that use it keep a plan that can close the ready phase. Unit 2 does it. (2026-12-08, the user, through the coordinator)
- The case "the done checks and start conditions > ready needs the Pull request and Executor notes sections" of `cstack/test/phases.test.ts` changes on purpose. It becomes "ready needs the Pull request, Executor notes and Hand-off log sections", and it expects three problems on the fixture `approved` and none on the fixture `ready-for-review`. Unit 2 declares and changes it. (2026-12-08, the user, through the coordinator)
- The paragraph of `cstack next` in `README.md` gets one sentence, right after "The call `--done questions` also refuses while a blocking question is open. An answer counts as open until it holds a real date in the form YYYY-MM-DD.". The sentence is, word for word: "The call `--done ready` also refuses while the "Hand-off log" is empty or still holds a placeholder line of the template." The document phase writes it, in a `docs:` commit apart from the code. (2026-12-08, the user, through the coordinator)
- The simulated run of `cstack/test/e2e/resolve-issue.test.ts` stays unchanged. It already fills the "Hand-off log" with a real line and no placeholder, so it keeps closing the ready phase. The unit tests prove the refusals. (2026-12-08, the user, through the coordinator)
- Step 1 of the section "Close the build" of `cstack/guides/resolve-issue/ready.md` names the "Hand-off log" among the sections that the close needs, and says that the close refuses a placeholder left there. Steps 2 and 3 stay as they are, because `cstack/test/guides/executor-bookkeeping.test.ts` quotes step 2 word for word. Unit 3 builds it, with the case "the end of each executor guide points to the close rule > ready: step 1 names the Hand-off log among the sections that the close needs". (2026-12-08, from the ticket)
- The user approved the plan with its three units. The user also accepted the `- Changes test:` line of unit 2, so the case "the done checks and start conditions > ready needs the Pull request and Executor notes sections" of `cstack/test/phases.test.ts` changes on purpose. (2026-12-08, the user, through the coordinator)
- The two cases "cstack next > --done > --done ready writes Status and the time and keeps every other byte" and "cstack next > --done > --done ready names retro when retro was done earlier" of `cstack/test/next.test.ts` change on purpose. Their text stays the same, but the check of the old tests at publish runs them with the old fixture `ready-for-review.md`, whose empty "Hand-off log" the ready phase now refuses. The answer "Yes" to blocking question 1 makes the check count them as declared. (2026-12-08, the user, through the coordinator)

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

### Unit 1: Keep the line numbers of the placeholder lines of each plan section
- Files: `cstack/src/plan/read.ts`, `cstack/test/plan/read.test.ts`
- Test: `cstack/test/plan/read.test.ts`: the sections of version 2 and their content lines > keeps the line numbers of the placeholder lines of each section, never a comment line
- Minimum code: In `cstack/src/plan/read.ts`, add the field `placeholderLines: number[]` to the interface `PlanSection`, after `contentLines`, with the doc comment "The 1-based line numbers of the placeholder lines of the section. A comment line is never one.". In the loop that builds the sections, collect the number of each line of the section that is not blank, is not in `comments`, and that `isPlaceholder()` accepts once trimmed. These are exactly the lines that the filter of `contentLines` leaves out as placeholders. Keep `isPlaceholder()` private, and do not write a second test of the same shape.
- Refactor: none
- Commit message: feat(cli): keep the line numbers of the placeholder lines of each plan section
- Depends on: none

The case takes the fixture `approved` and replaces "## Review log\n\n<!-- later -->" with "## Review log\n\nFirst line.\n\n<!-- a comment -->\n<a placeholder>\n  <an indented placeholder>  \nLast line.". It computes the line numbers of the two placeholder lines from that text. It checks that the "Review log" section has these two numbers as `placeholderLines`, and still has `["First line.", "Last line."]` as `contentLines`. In the same case, it checks that the "Hand-off log" section of the same text, which holds only `<!-- later -->`, has an empty `placeholderLines`.

`cstack/test/audit-conditions.test.ts` builds sections by hand and casts the whole plan with `as unknown as PlanRead` (line 18), so the new field breaks no type check there. Run `npm run typecheck` in `cstack/` before the commit.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "the sections of version 2 > refuses a version 2 plan that has no section Negative criteria", "the sections of version 2 > refuses a version 2 plan that has no section Facts", "the sections of version 2 > refuses a version 2 plan that has no section Changes to what the ticket fixes", "the units, the questions and the pull request > flags unit-no-test at line 47", "the units, the questions and the pull request > flags unit-test-not-in-files at line 47", "the units, the questions and the pull request > flags path-dotdot at line 46", "the units, the questions and the pull request > flags path-dotgit at line 46", "the units, the questions and the pull request > flags path-absolute at line 46", "the units, the questions and the pull request > flags path-dash at line 46", "the units, the questions and the pull request > flags path-semicolon at line 46", and 23 more.

### Unit 2: Refuse to close the ready phase while the Hand-off log is empty or holds a placeholder
- Files: `cstack/src/phases.ts`, `cstack/test/next.test.ts`, `cstack/test/phases.test.ts`, `cstack/test/fixtures/plans/ready-for-review.md`
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done ready refuses an empty Hand-off log, names the section, and closes once it holds an entry
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done ready refuses a Hand-off log whose only entry sits at the end of the file, under History
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done ready refuses a placeholder above a real entry and says to delete it
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done ready refuses a placeholder below the real entries
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done ready refuses a Hand-off log that holds only the placeholder
- Negative criterion 1: cstack next > --done > --done ready refuses an empty Hand-off log, names the section, and closes once it holds an entry
- Negative criterion 2: cstack next > --done > --done ready refuses a placeholder above a real entry and says to delete it
- Negative criterion 3: cstack next > --done > --done ready refuses a Hand-off log that holds only the placeholder
- Changes test: `cstack/test/phases.test.ts`: the done checks and start conditions > ready needs the Pull request and Executor notes sections — The ready phase now also requires the "Hand-off log". The fixture `approved` holds only a comment there, so the check gives three problems instead of two. The case becomes "ready needs the Pull request, Executor notes and Hand-off log sections". It expects three problems on the fixture `approved`, and none on the fixture `ready-for-review`, which now holds a dated entry.
- Changes test: `cstack/test/next.test.ts`: cstack next > --done > --done ready writes Status and the time and keeps every other byte — The publish check runs the old test file with the old fixture `ready-for-review.md`, whose "Hand-off log" is empty. The ready phase now refuses that log, so the old case cannot close the phase. The case stays the same in the new test file, where the fixture holds a dated entry.
- Changes test: `cstack/test/next.test.ts`: cstack next > --done > --done ready names retro when retro was done earlier — The reason is the same as for the case above.
- Minimum code: In `cstack/src/phases.ts`, add and export `handOffLogged: PhaseCheck`, right after `independentReviewLogged`. Put a `// WHY:` comment above it, which says that the runs of #163, #186 and #190 closed the ready phase with an empty "Hand-off log" or with the placeholder of the template left in it (ticket #164). The check finds the section "Hand-off log" of the plan. When the section is not filled, it returns first the message for an empty section, word for word as `## Decisions` gives it. Then it adds one message for each number of the section's `placeholderLines`, in order: `Hand-off log still holds a placeholder at line ${line}. Delete that line, which starts with \`<\`.`. The ready phase gets `done: allOf(filled("Pull request", "Executor notes"), handOffLogged)`, and keeps `start: noOpenQuestion` and its `writes`. In `cstack/test/fixtures/plans/ready-for-review.md`, replace the line `<!-- later -->` of the "Hand-off log" (line 127) with "- 2026-11-18, executor: built the units and drafted the pull request. Returned a done report.". Change no other line of that fixture. In `cstack/test/phases.test.ts`, change the declared case as its `- Changes test:` line says.
- Refactor: none
- Commit message: feat(cli): refuse to close the ready phase while the Hand-off log is empty or holds a placeholder
- Depends on: 1

Each case commits `readyPlan()` with the body of its "Hand-off log" replaced, between the line `## Hand-off log` and the line `## History`. It marks the phases before the ready phase done with `startRun(dir, [...FIRST_NINE, "document", "briefing", "after-build-questions"])`, then runs `--done ready`. A refused run exits with 1. Its standard error starts with "cstack: the phase ready cannot be closed.", the Status of the plan stays `approved`, and the ready phase has no `doneAt`. The placeholder of the cases is the line of the template, word for word: `<one entry per executor run, dated: what the run did and which report it returned. The user's answers go in "Decisions", not here.>`. Each case computes the line number of the placeholder from the text it commits. The entries are dated lines such as "- 2026-11-18, executor: built the units.".

The first case leaves the section empty. The run is refused, and its standard error holds the message for an empty section. Then the case commits the same plan with one dated entry in the section and runs `--done ready` again. That run exits with 0, and the Status becomes `ready for review`.

The second case leaves the section empty and puts a dated entry on the last line of the file, after the text of `## History`. The run is refused with the message for an empty section.

The third case puts the placeholder, then a dated entry. The run is refused with exactly one message for the placeholder, which names its line. Its standard error does not hold "Hand-off log is not filled.".

The fourth case puts two dated entries, then the placeholder. The run is refused with the message for the placeholder, which names its line, and without the message for an empty section.

The fifth case puts only the placeholder. The run is refused with the message for an empty section and the message for the placeholder.

The fixture `ready-for-review.md` feeds the tests of `cstack next`, `cstack/test/plan/read.test.ts` and every test of `cstack publish`, through `cstack/test/helpers/publish-env.ts`. Run the whole suite before the commit, not only the tests of `cstack next`.

### Unit 3: Name the Hand-off log among the sections that the close of the ready phase needs
- Files: `cstack/guides/resolve-issue/ready.md`, `cstack/test/guides/executor-bookkeeping.test.ts`
- Test: `cstack/test/guides/executor-bookkeeping.test.ts`: the end of each executor guide points to the close rule > ready: step 1 names the Hand-off log among the sections that the close needs
- Minimum code: In `cstack/guides/resolve-issue/ready.md`, replace step 1 of the section "Close the build" (line 23) with this line, word for word: "1. Write the executor notes and a dated entry in the "Hand-off log", as your prompt says. Then run `cstack next --done ready --plan <plan file>`. It needs the "Pull request", "Executor notes" and "Hand-off log" sections filled. It also refuses a placeholder line of the template left in the "Hand-off log". It writes the Status `ready for review` and its time into the plan file." Keep steps 2 and 3 as they are.
- Refactor: none
- Commit message: feat(skill): name the Hand-off log among the sections that the close of the ready phase needs
- Depends on: 2

The case uses the helper `guideText("ready")` of the test file. It checks that the guide holds the two sentences "It needs the "Pull request", "Executor notes" and "Hand-off log" sections filled." and "It also refuses a placeholder line of the template left in the "Hand-off log".". In the same case, it checks that the guide no longer holds "It needs the "Pull request" and "Executor notes" sections filled.". Before the commit, also run `cstack/test/skill-size.test.ts` and `cstack/test/e2e/no-orca.test.ts`, which uses `cstack/test/e2e/chain.ts`, and `node cstack/scripts/check-wording.ts` on the new line.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "the bookkeeping rules of the executor prompt > holds the sentence When your context already shows the text of the conventions file, as Claude Code shows the `CLAUDE.md` of the repository, do not read it again.", "the bookkeeping rules of the executor prompt > holds the sentence Otherwise, read it once.", "the bookkeeping rules of the executor prompt > holds the sentence Read the plan file once, when you start, with the Read tool and a limit that stops before the line of `## History`.", "the bookkeeping rules of the executor prompt > holds the sentence `grep -n '^## History' <plan file>` gives that line.", "the bookkeeping rules of the executor prompt > holds the sentence After that, never read the whole plan file again.", "the bookkeeping rules of the executor prompt > holds the sentence When you need a section again, or a section of the History part that a guide asks for, print it with `cstack plan section <name> --plan <plan file>`.", "the bookkeeping rules of the executor prompt > holds the sentence When the Edit tool asks you to read the plan file again, read only the lines of the section that you change, with an offset and a limit.", "the close rules of the executor prompt > holds the sentence Each answer that you give makes the model read your whole context again, so never spend an answer only on closing a phase.", "the close rules of the executor prompt > holds the sentence Run the close in the same shell call as a command of the phase, joined with `&&`, for example `git add <plan file> && git commit -m \"<message>\" && cstack next --done <phase> --plan <plan file>`.", "the close rules of the executor prompt > holds the sentence The close then runs only when the command before it succeeds.", and 21 more.

## Documentation duties

- README: applies, written to `README.md` in the document phase. The paragraph of `cstack next` gets the sentence that `## Decisions` gives word for word, in a `docs:` commit apart from the code.
- Guides of the skill: applies, written to `cstack/guides/resolve-issue/ready.md` by unit 3.
- Specification page: does not apply. US-3 of `docs/projects/run-lessons-into-checks.md` already describes this check, and no answer of this run changes it.
- Comment on the ticket #164: applies, written in the document phase. It says what was built, the two messages of the refusal, and the two cases of the retrospectives that the tests cover.
- Comments on the next tickets #165, #166 and #197: applies, written in the document phase. Each comment says that the ready phase now joins `handOffLogged` to its done check with `allOf`, and that each section of the plan reader now has `placeholderLines`. It also says that test data that closes the ready phase needs a real entry in its "Hand-off log", as the fixture `ready-for-review.md` now has.
- Decision record: does not apply. The plan follows the pattern of `allOf` that #163 set, and takes no new structural decision.
- Release notes: does not apply. They are written when a version is released.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: Two old cases of next.test.ts now fail on purpose
`cstack publish` ran the old `cstack/test/next.test.ts` from `main` against the new code, and it also put back the old fixture `ready-for-review.md`. That fixture has an empty "Hand-off log", which the ready phase now refuses. So two old cases fail. The first is `cstack/test/next.test.ts`: "cstack next > --done > --done ready writes Status and the time and keeps every other byte". The second is `cstack/test/next.test.ts`: "cstack next > --done > --done ready names retro when retro was done earlier". The plan expected them to pass. Both cases still pass on the branch, with the new fixture. Do you accept that these two cases change on purpose, so that the publish check counts them as declared? Answer "Yes" to accept.
- For: the user
- Answer: Yes. The user accepted that both cases change on purpose, through the coordinator, 2026-12-08.


## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes. `handOffLogged` and `placeholderLines` are new, and only `cstack/src/phases.ts`, `cstack/src/plan/read.ts` and their tests use them. The fixture `ready-for-review.md` feeds `next.test.ts`, `plan/read.test.ts` and `helpers/publish-env.ts`, and the full suite passed after its change (122 files). `cstack/test/audit-conditions.test.ts` casts its plan, so the new field breaks nothing there. The usual companions of `phases.ts` are `phases.test.ts` and `next.test.ts`, and both are in the diff. Step 2 of the ready guide is untouched, so `executor-bookkeeping.test.ts` still quotes it. No `WHY:` or `DECISION:` comment conflicts with the change.

Findings. The correctness, security and conventions reviewers found nothing at confidence 80 or above. The simplicity reviewer suggested merging the placeholder scan in `cstack/src/plan/read.ts` into one `flatMap`, which saves about two lines. Declined: it is a style choice, and the current form mirrors the `contentLines` filter next to it. The correctness reviewer noted, at about 50 percent confidence, that a single-tag line inside a code fence in the "Hand-off log", such as `</div>`, would count as a placeholder. Left as it is, because `contentLines` already treats such lines the same way, and the plan accepts a lone `<details>` line (see Decisions). No fix commits.

Independent review: none. The reviewer changed nothing and the tests passed. It raised two judgment calls for the pull request body. First, the README sentence is not there yet, because the document phase writes it. Second, the check refuses any lone line that starts with `<` and ends with `>`, such as `<details>`, and the plan accepts that.

## Briefing

The close of the ready phase now refuses an empty "Hand-off log", and it refuses each example line of the template left in it, with its line number. That covers the three cases of the retrospectives (#163, #186 and #190) and the three negative criteria of the ticket. The build followed the plan. I ran the five test files that the change touches again, including the simulated end-to-end run, and all 219 cases pass.

**What you need to do.**

- The check protects no run until a new version of cstack is released and installed. This ticket leaves the version as it is, as you asked, so you choose when to release it.

**What to watch.**

- This ticket's own plan file still holds the example line of the template, right under `## Hand-off log`. The installed cstack 0.5.0 does not know the new rule, so nothing will refuse it. Before you merge, check that a dated entry replaced it, or this pull request repeats the mistake it fixes.
- The rule refuses any lone line that starts with `<` and ends with `>`, such as `<details>` or a bare link `<https://…>`. If a run is ever refused for such a line, the fix is to require a space inside the brackets, and it would change every section of the plan.
- The ticket that changes `phases.ts` after this one (#197) and the ticket that reads commit hashes from the "Hand-off log" (#165) build on this change. Their tickets have a comment. When #197 merges, check that the ready phase still joins the new check with `allOf`.

#### Details

**What was built.** Unit 1 adds `placeholderLines: number[]` to `PlanSection` (`cstack/src/plan/read.ts`, lines 95 to 96 and 847 to 851). It keeps the 1-based number of each line of a section that is not blank, not inside an HTML comment, and that `isPlaceholder()` accepts once trimmed. These are exactly the lines that the `contentLines` filter drops as placeholders. Unit 2 adds the exported check `handOffLogged` (`cstack/src/phases.ts`, lines 75 to 89) with its `WHY:` comment, and the ready phase now uses `done: allOf(filled("Pull request", "Executor notes"), handOffLogged)` (line 169). The two messages are word for word as `## Decisions` fixes them, and the message for an empty section comes first. The fixture `cstack/test/fixtures/plans/ready-for-review.md` got its dated entry at line 127, and the declared case of `cstack/test/phases.test.ts` now expects three problems. Unit 3 rewrote step 1 of "Close the build" in `cstack/guides/resolve-issue/ready.md` (line 23), and steps 2 and 3 are untouched. The document phase added the README sentence after the one on `--done questions`. On 2026-12-08 I ran `npx vitest run` on `test/next.test.ts`, `test/phases.test.ts`, `test/plan/read.test.ts`, `test/guides/executor-bookkeeping.test.ts` and `test/e2e/resolve-issue.test.ts` in `cstack/`: 5 files and 219 cases passed. The Review log records that the full suite passed (122 files). It does what the ticket asked: scope items 1 to 4 are done, and each acceptance line has its case.

**The release.** The version in `cstack/package.json` stays 0.5.0 on this branch and on `main` (line 3), as the brief of the run asked. The guide and the command ship in the same package, so the new sentence of the guide and the new refusal arrive together, and no agent reads a guide that promises a refusal the command does not make. Until a release and an install, every run uses 0.5.0 and the hole stays open. This is not a question, because the maintainer releases versions as a habit. If nobody acts, the check stays on `main` and protects nothing.

**This ticket's own plan file.** The "Hand-off log" of this plan file holds the template's example line right under its heading. The "Executor notes" hold their own example line too. The executor prompt asks to "replace its placeholder" for the "Executor notes", but for the "Hand-off log" it says only "add a dated entry" (`cstack/skills/resolve-issue/agents/executor.md`, line 49). That difference probably explains why the run of #163 left the line below its entries. The run uses the installed 0.5.0, whose ready close checks only "Pull request" and "Executor notes" (`cstack/src/phases.ts` on `main`, line 153). So the executor must delete that line itself when it writes its entry. If it does not, the merged plan file of this ticket is a counter-example of its own rule. The fix of the executor prompt is out of scope here: the new refusal message tells the executor what to delete, once the version ships.

**False refusals.** `isPlaceholder()` is true for any trimmed line that starts with `<` and ends with `>` (`cstack/src/plan/read.ts`, line 196). The scan skips HTML comments, but not lines inside a code fence and not other HTML. The correctness reviewer noted the case of a fenced `</div>` at about 50 percent confidence, and the plan accepts a lone `<details>` (see `## Decisions`). `contentLines` already drops the same lines, so the reader stays consistent. Each template placeholder has a space inside its brackets, so requiring a space would remove most false refusals. That change would apply to every section, so it belongs to its own ticket if a real refusal ever shows up. A smaller point: when a section holds two placeholder lines, the second message names the line number before the first line is deleted. An agent that deletes by line number in two steps would hit the wrong line. Agents edit by text, and the template has only one placeholder in this section, so I leave it.

**The tickets that come after.** #197 also changes `cstack/src/phases.ts` and the tests of `cstack next`, and #165 reads the "Review log" and the "Hand-off log" to find commit hashes (code mapping). The `## Documentation` section lists the comments posted on #165, #166 and #197. The risk is a merge of #197 that rewrites the ready phase line and drops `handOffLogged`. The test cases of `cstack/test/next.test.ts` would catch that, because five of them close the ready phase through the command. Decision 13 of the specification covers the README, so a conflict in the long paragraph of `cstack next` is left to the update-branch phase.

**The check of the old tests at publish.** The old `cstack/test/guides/executor-bookkeeping.test.ts` on `main` quotes only step 2 of the ready guide (line 77), so it still passes with the new step 1, and unit 3 needs no `- Changes test:` line. The old `next.test.ts` and `plan/read.test.ts` run with the new fixture and assert nothing about its "Hand-off log". The only case that changes on purpose is the one of `phases.test.ts`, and the approved plan declares it.

**Earlier questions.** Questions 1 to 6 and 8 of "Open questions and answers" were accepted by the user on 2026-12-08, and the build follows each answer: the messages, the two retrospective cases as ordinary test cases, no date check, the fixture entry, the README sentence and the unchanged simulated run. Question 7 stays open and out of scope, and it is now the non-blocking question under `## Non-blocking questions`. My earlier point that the check proves an entry exists, not that the current executor run wrote one, still holds. I found no new question.

I also checked security, the data model, scale, failure and rollback, operations and cost, and reversibility, and found nothing: the change adds one check to a local command, reads only the plan file, and reverts with its commits.

## Non-blocking questions

- Should a later ticket also check the "Hand-off log" in the done report of the executor? Today a ready phase that is already done is never checked again, so an executor run after the close, such as an update of the branch, can still leave its entry at the end of the file. For the maintainer.

## Pull request

Title: feat(cli): refuse to close the ready phase while the Hand-off log is empty or holds a placeholder

````markdown
## What this changes

`cstack next --done ready` now also checks the "Hand-off log" of the plan. It refuses the close when the section is empty, and when it still holds a placeholder line of the plan template. Each refusal says what to write to fix it.

The empty section gets a message that asks for a dated entry about this executor run. It adds that an entry at the end of the file does not count, because the section ends at `## History`. Each placeholder line gets its own message, with the line number and the order to delete that line.

Three earlier runs showed the hole. One left the placeholder below the real entries. One left only the placeholder. One wrote its only entry under `## History`. Each case now has a test.

## How it works

- `cstack/src/plan/read.ts`: each plan section has a new list, `placeholderLines`. It reuses `isPlaceholder()` and the comment lines that the reader already finds, so a line inside an HTML comment is never a placeholder.
- `cstack/src/phases.ts`: the new check `handOffLogged` joins the done check of the ready phase through `allOf`. The other checks stay as they were.
- `cstack/guides/resolve-issue/ready.md`: step 1 names the "Hand-off log" among the sections that the close needs.
- `README.md`: one sentence about `--done ready`.
- Tests: the new cases are in `cstack/test/next.test.ts`, `cstack/test/plan/read.test.ts` and `cstack/test/guides/executor-bookkeeping.test.ts`. The fixture `ready-for-review.md` now holds a dated entry. One case of `cstack/test/phases.test.ts` changes on purpose, because the ready phase now gives three problems on the fixture `approved` instead of two.

## Judgment calls and risks

- A lone line that starts with `<` and ends with `>`, such as `<details>`, counts as a placeholder. The plan reader already treats such a line that way, and the plan accepts it.
- The check does not ask for a date in an entry. It also does not look at the log again after the ready phase is closed.
- The independent review changed nothing. The review log in the plan file holds all findings.

Plan file: `docs/plans/2026-12-08-164-refuse-to-close-the-ready-phase-while-the-hand-off-log-is-empty.md`

## Open questions, not needed for this pull request

This pull request can be merged without an answer to the question below.

- Should a later ticket also check the "Hand-off log" in the done report of the executor? Today a ready phase that is already done is never checked again, so an executor run after the close, such as an update of the branch, can still leave its entry at the end of the file. For the maintainer.

Fixes #164
````

## Documentation

- Comment on ticket #164: https://github.com/gambitl/claude-code-stack/issues/164
- Comments on the next tickets: #165 (https://github.com/gambitl/claude-code-stack/issues/165), #166 (https://github.com/gambitl/claude-code-stack/issues/166) and #197 (https://github.com/gambitl/claude-code-stack/issues/197).
- README: `README.md`, paragraph of `cstack next`, one new sentence about `--done ready`.
- Guide: `cstack/guides/resolve-issue/ready.md`, step 1 of "Close the build", written by unit 3.
- Decision record and specification page: not needed, as the plan says.

## Executor notes

- `cstack tracker move` and `cstack tracker comment` refused to run with a `--plan` flag or from the scratchpad folder: "Unknown option '--plan'" and "cannot find the origin remote". I ran them again without the flag and from the repository.
- My first edit of the Hand-off log failed, because the placeholder text also appears in the History part, so the plan file was committed without an entry. I wrote the entries later with a section-bound edit.
- `cstack unit red` printed warnings about passing existing cases of `executor-bookkeeping.test.ts` before any code. The implementer judged it noise.
- The installed ready guide still says the close needs only two sections, because 0.5.0 does not have this check yet.

## Hand-off log

- 2026-12-08, executor run 1: moved ticket #164 to "in progress" and built the three units with implementers (units 1, 2 and 3, all with failing and passing runs saved). Ran the four reviews and the independent review, which found nothing to fix. The branch was already up to date with main. Documented the ticket, the three next tickets and the README, wrote the briefing, and drafted the pull request. Returns a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

I need no answer before I plan. The ticket fixes what the check refuses and what each message says, and nothing here is hard to undo.

**I will do this unless you say no.**

- The two refusals keep the proposed words. An empty section asks for a dated entry under `## Hand-off log` and says that an entry at the end of the file does not count, because that is the mistake one recent retrospective saw. Each example line of the template gives its own refusal, with its line number.
- I do not add the two cases from the retrospectives to the list of negative criteria, unlike the first draft. That list copies the ticket word for word. The two cases, the example line below the entries and the entry at the end of the file, become ordinary test cases.
- The check does not require a date in the entry, as the ticket says.
- The fixture `ready-for-review.md` gets a dated entry, so that the tests of `cstack next` and `cstack publish` can still close the phase. The case of `phases.test.ts` that expects two problems then expects three. I declare it as a test changed on purpose, otherwise the check of the old tests stops the publication.
- The README gets one sentence about `--done ready`, in a documentation commit of its own.
- The simulated end-to-end run stays as it is, because it already fills the section with a real line.

**I checked it myself.**

- The simulated run starts from its own plan, where the section holds `<!-- later -->` and not the example line of the template. So it still closes the phase, but it could never have caught this hole.
- A new field on the sections of the plan reader does not break the hand-built plans of `audit-conditions.test.ts`, because they go through a cast.

**Good to know.**

- The rule for example lines matches any line that starts with `<` and ends with `>`. A line alone such as `<details>`, or a bare link `<https://…>`, would be refused by mistake, with the advice to delete it. I accept that, because the ticket asks to reuse this rule and it already hides those lines today.
- The check proves that the section has at least one entry, not that the current session wrote its own. A second session started before the close passes on the entry of the first one, and the work after the close, such as a branch update or the publication, is never checked.

#### Details

**The words of the two refusals.** This is non-blocking, and I keep the draft recommendation. The ticket fixes what each message says (Scope item 3): an empty section asks for a dated entry for this executor run, and a placeholder asks to delete the line that starts with `<`. The draft words say exactly that and add one sentence: "The section ends at `## History`, so an entry at the end of the file does not count." That sentence comes from the run of #186, where the first entry sat under `### Architecture options` of `## History` (code mapping, "What the three retrospectives saw"). It adds to the message and changes nothing the ticket fixes, so it does not belong in "Changes to what the ticket fixes". Decision 11 of the specification asks that each new done check says what to write, and both messages do. The sentence names `## History` literally. The section after `## Hand-off log` is `## History` in format 2 (`cstack/skills/resolve-issue/templates/plan.md`, line 128). When format 3 ships (#169), the message must change if the order changes. Reading the name of the next section from the order of `sectionNames` in `cstack/src/plan/read.ts` would avoid that, but it adds code for a case that does not exist yet, so I would not do it. If nobody decides, the draft words go in.

**The two extra cases from the retrospectives.** This is non-blocking, and I disagree with the draft on one point. The draft adds two lines to `## Negative criteria`. The comment of that section asks for "one line for each negative criterion of the ticket", "word for word". Lines that are not in the ticket would make that section say something the ticket does not say, and every line there must be covered by a `- Negative criterion <k>:` line of a unit. I recommend that the two cases, "the placeholder below the real entries" (the run of #163) and "the only entry sits under `## History`" (the run of #186), become ordinary `- Test:` lines of the unit, each with its own case. They still fail first and pass after, and the ticket's acceptance criteria stay as they are. If nobody decides, the plan uses ordinary test lines.

**No date required.** This is non-blocking, and I keep the draft recommendation. The ticket asks only for an entry that is not empty and has no placeholder. The simulated run writes "No unit needed a second attempt." without a date (`cstack/test/fixtures/e2e/sections/executor-notes.md`, line 1), so a date check would also change the end-to-end test. If nobody decides, no date is checked.

**The fixture `ready-for-review.md` and the changed case of `phases.test.ts`.** This is non-blocking, and I keep the draft recommendation. The fixture's `## Hand-off log` holds only `<!-- later -->` (`cstack/test/fixtures/plans/ready-for-review.md`, line 127). Two cases of `cstack/test/next.test.ts` close the ready phase with it (code mapping), so it needs a real entry. The case "the done checks and start conditions > ready needs the Pull request and Executor notes sections" (`cstack/test/phases.test.ts`, line 226) expects two problems on the fixture `approved`, and the new check makes three. ADR-PVL-C runs the old test file on the final code without putting back old fixtures (`docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`, line 53). So the plan needs a `- Changes test:` line that names this case exactly as the test report writes it on `main`. Without that line, `cstack publish` stops. I searched the tests that read `ready-for-review.md` for line numbers after its line 127 and found none, so one extra line in that section moves nothing that a test asserts.

**The README sentence.** This is non-blocking, and I keep the draft recommendation. `README.md` line 87 already has the sentence about `--done questions`. One sentence for `--done ready` follows it, in a `docs` commit apart from the code, as the conventions file asks. Decision 13 says that a README change does not make this ticket wait for another one.

**The simulated end-to-end run.** This is non-blocking, and I keep the draft recommendation. I checked the reason. `fill()` replaces a line `<!-- ... -->` right after the heading (`cstack/test/e2e/resolve-issue.test.ts`, line 136), and the simulated plan is `cstack/test/fixtures/e2e/plan.md`, whose `## Hand-off log` holds `<!-- later -->` (line 108). So the simulated run never meets the template's placeholder. It keeps closing the ready phase without a change, which meets decision 11 as the specification explains it: "A new done check makes them fail until their simulated plans meet it, so each ticket that adds a check updates them." (`docs/projects/run-lessons-into-checks.md`, line 228). It also means that the end-to-end tests cannot catch a placeholder left from the real template. A simulated plan built from the template would catch it, but that is out of scope here. `cstack/test/e2e/chain.ts` never closes the ready phase.

**A new field on `PlanSection`.** I checked it. The last assumption but one in `## Decisions` puts the line numbers of the placeholder lines on each section. `cstack/test/audit-conditions.test.ts` builds sections by hand without `contentLines`, and casts the whole plan with `as unknown as PlanRead` (line 18), so a new required field does not break the type check there. `cstack/src/audit/conditions.ts` and `cstack/src/report/reports.ts` read sections but only by name, `filled` and `first`/`last`, so they do not see the new field.

**False refusals of the placeholder rule.** This is non-blocking. `isPlaceholder()` is true for any trimmed line that starts with `<` and ends with `>` (`cstack/src/plan/read.ts`, line 196). The scan skips HTML comments, but not other HTML. So a line alone such as `<details>`, `</details>` or a bare autolink `<https://github.com/...>` in the "Hand-off log" would be refused, and the message would tell the executor to delete it. The ticket asks to reuse `isPlaceholder()` (Scope item 2), and `contentLines` already drops those lines today, so the new check is consistent with the reader. The executor writes plain prose there, and no retrospective saw such a line. If a false refusal ever shows up, the fix is to require a space inside the brackets, which every placeholder of the template has, and that change would apply to every section.

**What the check does not prove.** This is non-blocking, and it extends point 7 of the draft. The check passes when the section has at least one content line. When the executor is started a second time before the ready phase closes, for example after a needs-decision report, the entry of the first run is enough, even if the second run wrote nothing. A ready phase that is done is never checked again (`cstack/src/commands/next.ts`, line 164), so the entries of the update-branch and publish runs are never checked either. Checking "one entry per executor run" would need cstack to count the executor runs, which this ticket does not ask.

I also checked security, the data model, scale, operations and cost, and reversibility, and found nothing: the change is one more check in a local command, with no new dependency, no stored format and nothing that cannot be reverted with the commit.

### Open questions and answers

The run has no blocking question. The ticket fixes what the check refuses and what each message says, and the code mapping answered the rest. Every point below has a recommended answer that the work follows unless the user says no.

1. Non-blocking: the words of the two refusals. Recommended answer: an empty "Hand-off log" gives "Hand-off log is not filled. Under `## Hand-off log`, write a dated entry that says what this executor run did and which report it returns. The section ends at `## History`, so an entry at the end of the file does not count." Each placeholder line gives its own refusal, "Hand-off log still holds a placeholder at line <n>. Delete that line, which starts with `<`.". A section that holds only the placeholder gets both refusals, because it needs an entry and the line removed. The first refusal starts like the generic one of `filled()`, so it names the section. Its last sentence comes from the run of #186, whose first entry went to the end of the file.
   Answer: the recommended answer, accepted by the user, through the coordinator, on 2026-12-08.
2. Non-blocking: the two cases of the retrospectives of 2026-12-08 that the ticket does not name. The run of #163 left the placeholder below the real entries. The run of #186 wrote its only entry at the end of the file, under `## History`. Recommended answer, changed after the advice under "Questions you may not be asking": each case becomes an ordinary `- Test:` line of the unit, with its own case. They do not go into `## Negative criteria`, because that section copies the criteria of the ticket word for word. The run of #190 is the third negative criterion of the ticket.
   Answer: the recommended answer, accepted by the user, through the coordinator, on 2026-12-08.
3. Non-blocking: the check does not require a date in an entry. Recommended answer: it does not, as the ticket says. The simulated run writes an entry without a date, and no retrospective reported an entry without a date. A later ticket can add it.
   Answer: the recommended answer, accepted by the user, through the coordinator, on 2026-12-08.
4. Non-blocking: the fixture `cstack/test/fixtures/plans/ready-for-review.md` gets one dated entry in its "Hand-off log", so that the tests of `cstack next` and `cstack publish` that use it keep a plan that can close. Recommended answer: yes. The case "the done checks and start conditions > ready needs the Pull request and Executor notes sections" of `cstack/test/phases.test.ts` then changes on purpose, because the fixture `approved` gives three problems instead of two. The approval gate asks about that change.
   Answer: the recommended answer, accepted by the user, through the coordinator, on 2026-12-08.
5. Non-blocking: the paragraph of `cstack next` in `README.md` gets one sentence after the one on `--done questions`. Recommended answer: yes, written in the document phase, in a commit apart from the code.
   Answer: the recommended answer, accepted by the user, through the coordinator, on 2026-12-08.
6. Non-blocking: the simulated run of `cstack/test/e2e/resolve-issue.test.ts` stays unchanged. Recommended answer: yes. It already fills the "Hand-off log" with a real line and no placeholder, so it keeps closing the ready phase. The unit tests cover the refusals.
   Answer: the recommended answer, accepted by the user, through the coordinator, on 2026-12-08.
7. Out of scope, open, not needed for this ticket: the done report of the executor does not check the "Hand-off log", and a ready phase that is already done is never checked again. So an executor run after the close, such as an update of the branch, can still leave its entry at the end of the file. The prompt of the executor stays unchanged, because the refusal now says where to write. The same placeholder hole exists in other sections, such as "Executor notes", and no retrospective reported it there.
8. Non-blocking: the three negative criteria of the ticket, copied word for word under `## Negative criteria`. Answer: the user confirmed them, through the coordinator, on 2026-12-08.

### Architecture options

There was no real choice, so no blueprint was drawn.
