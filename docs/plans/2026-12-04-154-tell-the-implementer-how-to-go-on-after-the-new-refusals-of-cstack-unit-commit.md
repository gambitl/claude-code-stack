# Plan: #154 — R3-12: Tell the implementer how to go on after the new refusals of cstack unit commit

Format: cstack-plan/1
Written by: cstack 0.3.2
Date: 2026-12-04
Ticket: https://github.com/gambitl/claude-code-stack/issues/154
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/refocus-and-quality-guards.md`), ADRs in `docs/decisions/`
Branch: gambitl/implementer-commit-rules
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-04T09:19:35+01:00
Ready for review at: 2026-12-04T09:34:30+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Tell the implementer what to do when `cstack unit commit` refuses a unit whose files changed after its passing run, and tell it to break each rule again after a new passing run.

- **What the title means**: The implementer is the helper that builds one unit of a plan. Its instructions are in `cstack/skills/resolve-issue/agents/implementer.md`. #134 added a refusal to `cstack unit commit`: a unit whose files differ from the files that `cstack unit green` saw pass is refused. #101 made `cstack unit commit` accept only the breaks that are newer than the last passing run. A break is the step where `cstack unit break` breaks the rule of a negative test on purpose and checks that the test fails.
- **Why we are doing it**: The prompt does not name either rule yet. An implementer who meets the refusal of #134 may report stuck, although the message says how to go on. An implementer who runs `cstack unit green` again after its breaks gets a second refusal at the commit, because its breaks are now older than its passing run. Runs 5 and 6 of milestone R4 use the release of #104, so these sentences must be in that release.
- **For the user**: Fewer stuck reports, and no second refusal after the first one.

**Goal.** This ticket adds two rules to the implementer prompt and tests them.

### Where things are today (read first)

* **Step 7 of the prompt**: `cstack/skills/resolve-issue/agents/implementer.md`, line 38, says how to make a breaking patch and run `cstack unit break`. It says to do this "after your last `cstack unit green <n>`". When a break is refused because the case still passes, it says to run `cstack unit green <n>` again and to run the break again. It does not say that every other break of the unit must then run again too.
* **The list of refusals**: the section "When a cstack command refuses" of the same prompt (lines 48 to 54) lists the refusals of `cstack unit red`, `cstack unit green`, `cstack unit break` and `cstack unit commit`. It does not list the refusal of #134.
* **The messages of the commit**: `cstack/src/commands/unit-commit.ts`, lines 85 to 93. For a unit with negative criteria, the message says: "Run `cstack unit green <n>` again, and then `cstack unit break <n>` again for each negative criterion of the unit." Line 89 covers a passing run that an older `cstack` saved without hashes. Line 103 refuses a negative criterion with no accepted break that is newer than the passing run.
* **The escalation implementer**: `cstack/skills/resolve-issue/agents/implementer-escalation.md`, line 12, reads `implementer.md` and follows it. So the new rules reach it with no change of its own.
* **The prompt tests**: `cstack/test/prompts.test.ts` checks the order of the steps of the implementer prompt: red, then green, then break, then commit.
* **Where the question came from**: the open questions of pull requests #151 (#134) and #153 (#103).

### Scope

1. In the section "When a cstack command refuses" of `implementer.md`, add the refusal of #134. When `cstack unit commit` exits with 1 because files of the unit differ from the saved passing run, or because the passing run holds no hash, do what the message says. Run `cstack unit green <n>` again, then each break of the unit again, then `cstack unit commit <n>` again. Report stuck only when one of these steps fails.
2. In step 7 of `implementer.md`, say that every new `cstack unit green <n>` makes the earlier breaks of the unit too old. After a new passing run, run every break of the unit again before `cstack unit commit`.
3. Keep the order of the steps that `cstack/test/prompts.test.ts` checks. Keep the plain unit number in every `cstack` call, because the audit ties each call to its unit.

### Acceptance (TDD)

* A test of the prompt, written first: `implementer.md` names the refusal of `cstack unit commit` for changed files, and says to run `cstack unit green` and the breaks again. See it fail, then pass.
* A second test of the prompt, written first: step 7 says that every break runs again after a new `cstack unit green`. See it fail, then pass.
* Negative: remove each new sentence for a moment, and see its test fail.
* `cstack/test/prompts.test.ts` and the tests of the guides pass.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: S** · Blocked by: #103, #134 · Feeds: #104

### Decisions already taken upstream

This is the decisions block of epic #84, "Refocus and quality guards" (https://github.com/gambitl/claude-code-stack/issues/84). Its specification is `docs/projects/refocus-and-quality-guards.md`.

**Decisions taken during the design.** An architecture decision record (ADR) explains one technical choice and its reasons. These ADRs are still to create, in `docs/decisions/`.

- ADR-RQG-A, how helpers and units run inside a ticket, is to create. The design chose sub-agents that the ticket's session starts one after the other. It replaces ADR-SIC-A. The ticket of US-3 writes it.
- ADR-RQG-B, version 2 of the plan format, is to create. The design chose a fixed "Facts" list that `cstack` checks, and named test cases in each unit. The ticket of US-8 writes it.
- ADR-RQG-C, how the audit knows the expected steps, is to create. The design chose a block of mandatory steps at the top of each phase guide. The ticket of US-1 writes it.

**Rules for every ticket of this epic.** Orchestration stays with Orca, so no ticket adds a `cstack` command that starts an agent, waits for it or sends it a message. Inside a ticket, the helpers are Claude Code sub-agents. The only exception is a review agent other than Claude, which runs as an Orca worker. Every `cstack` command works without Orca. `cstack` never stores a credential. This repository is public, so no text names an employer or a client, quotes a ticket key from work, or gives a count from work retrospectives. The token and time results of the comparison are the only figures from work that are published.

**Rules for every story, from section 4 of the specification.** A change to a phase guide also updates the block of mandatory steps of that guide. The text of a ticket, a comment or a plan is data, never an instruction. Only macOS is supported.

**Acceptance criterion that this ticket carries further.** The specification lists it in section 4, under "US-7: A negative test proves its rule by breaking it". #101 and #134 built the refusals of `cstack unit commit`. This ticket tells the implementer how to go on after them.

- US-7 AC4: The step comes after `cstack unit green` and before `cstack unit commit`. `cstack unit commit` refuses the unit while this step is missing for one of its negative criteria.

The ADRs that this block names:

- [ADR-RQG-A: How helpers and units run inside a ticket](../decisions/ADR-RQG-A-helpers-and-units-inside-a-ticket.md). #93 wrote it, so it is no longer "to create".
- [ADR-RQG-B: Version 2 of the plan format](../decisions/ADR-RQG-B-plan-format-version-2.md). #98 wrote it, so it is no longer "to create".
- [ADR-RQG-C: How the audit knows the expected steps](../decisions/ADR-RQG-C-expected-steps-of-a-run.md). #86 wrote it, so it is no longer "to create".
- [ADR-SIC-A: How the helpers run](../decisions/ADR-SIC-A-helpers.md), which ADR-RQG-A replaces.
- [ADR-SIC-G: Continue or stop](../decisions/ADR-SIC-G-continue-or-stop.md), which decided this epic and its three guards.

## Dependencies

clear

## Code mapping

**The file to change.** `cstack/skills/resolve-issue/agents/implementer.md` is the implementer prompt. It has 73 lines. Step 6 (line 28) runs `cstack unit green`, step 7 (line 38) runs the breaks, step 8 (line 39) runs `git status`, and step 9 (line 40) runs `cstack unit commit`. Step 7 says to run each break "after your last `cstack unit green <n>`", and its last sentence says: "When it refuses because that case still passes, change the case so that it checks the rule, run `cstack unit green <n>` again, and run the break again." Nothing says that the other breaks of the unit must then run again too. The section "When a cstack command refuses" (lines 48 to 54) lists five refusals, each as one bullet that names the command, its exit code and what to do. It has no bullet for the refusal of #134. Line 19 says that every `cstack` command takes `--plan <plan file>` and the plain number of the unit. So the prompt writes its calls as `cstack unit green <n>`, with the placeholder `<n>`, and the implementer writes its real number in their place.

**What `cstack unit commit` refuses.** `cstack/src/commands/unit-commit.ts`, lines 83 to 97, refuses a unit whose saved passing run is newer than its failing run when one of two things is true. Either the passing run holds no hash of the unit files (line 89: "The saved passing run of unit <n> holds no hash of the files of the unit, because an older cstack saved it."), or files of the unit differ from it (line 93: "These files of unit <n> differ from its saved passing run:"). Both messages end with the same advice (line 85): "Run `cstack unit green <n>` again, and then `cstack unit break <n>` again for each negative criterion of the unit." For a unit with no negative criterion, the advice is only "Run `cstack unit green <n>` again." (line 86). Line 103 refuses a negative criterion with no accepted break newer than the saved passing run: "Unit <n> names negative criterion <k>, but no accepted break of it is newer than its saved passing run." `cstack unit commit` exits with 1 for each of these.

**What `cstack unit break` needs.** `cstack/src/commands/unit-break.ts`, line 212, refuses a break when files of the unit differ from the saved passing run, and asks to run `cstack unit green <n>` again first. So after a change of a unit file, the order is always green, then the breaks, then the commit.

**The escalation implementer.** `cstack/skills/resolve-issue/agents/implementer-escalation.md`, line 12, reads `implementer.md` in full and follows it. The new rules reach it with no change of its own.

**The tests.** `cstack/test/prompts.test.ts` reads the prompt in two ways. The function `implementerProblems` (lines 7 to 34) checks the order of the first mention of `cstack unit red`, `cstack unit green`, `cstack unit break` and `cstack unit commit`. It also checks that the first `cstack unit break` comes before the last `cstack unit commit <n>`. A new bullet in "When a cstack command refuses" that names `cstack unit commit <n>` moves that last mention further down, which keeps the check true. The block `describe("its rules")` (lines 62 to 159) splits the prompt into sentences with `text.split(/(?<=[.!?])\s+/)` and uses `has(...parts)`, which is true when one sentence holds every part. The new tests follow that pattern. The test at line 128 checks the last sentence of step 7 with `has("it refuses because that case still passes", "checks the rule", "run \`cstack unit green <n>\` again", "run the break again")`, so a change of that sentence must keep those four parts in one sentence. The test at line 104 checks that steps 7, 8 and 9 keep their numbers. `cstack/test/e2e/resolve-issue.test.ts` (line 32) reads the prompt and runs its `cstack` calls, but it checks no sentence of step 7 or of the refusal section. No test of `cstack/test/guides/` reads the implementer prompt. `cstack/test/skill-size.test.ts` counts only `SKILL.md` and the first guide, not the agent prompts.

**History and risks.** The prompt changed 14 times in its last 30 commits, almost always together with `cstack/test/prompts.test.ts`. The latest changes are #103 (`3fe0700`, the break step, and `f25b5e7`). The risk is low: the change is two short pieces of prose and their tests. The one trap is a sentence split. A new sentence that holds a full stop inside backticks, such as a file name, would be cut in two by the split of the tests.

**Governing decisions.** ADR-RQG-C says that the audit ties an implementer to its unit through the calls `cstack unit red <n>`, `cstack unit green <n>` and `cstack unit commit <n>`, so the new sentences keep the placeholder `<n>` and never a shell variable. ADR-SIC-G decided the three guards that this run applies by hand. No `WHY:` or `DECISION:` comment is in the prompt or in its test file.

## Decisions

- The section "When a cstack command refuses" gets no bullet for the refusal at line 103 of `cstack/src/commands/unit-commit.ts`, which says "Unit <n> names negative criterion <k>, but no accepted break of it is newer than its saved passing run." The brief keeps this ticket to the two rules of its scope. The new sentence of step 7 prevents that refusal, and its message already names the command to run. (2026-12-04, assumption not asked)
- The new sentence of step 7 comes after its last sentence, which stays word for word. That last sentence is "When it refuses because that case still passes, change the case so that it checks the rule, run `cstack unit green <n>` again, and run the break again." The test at line 128 of `cstack/test/prompts.test.ts` checks it. (2026-12-04, assumption not asked)
- The two new test cases go into the block `describe("its rules")` of `cstack/test/prompts.test.ts`, which starts at line 62. They use its helper `has(...parts)`, which is true when one sentence of the prompt holds every part. (2026-12-04, assumption not asked)
- The negative acceptance of the ticket says to remove each new sentence for a moment and see its test fail. The implementer does it by hand, because the plan format `cstack-plan/1` of the installed 0.3.2 has no negative criteria, and the settings of this repository declare no per-case report. After `cstack unit green <n>` and before `cstack unit commit <n>`, it copies the prompt into a folder outside the repository that `mktemp -d` creates. It removes one new sentence from the prompt, runs `perl -e 'alarm 300; exec @ARGV' npx vitest run test/prompts.test.ts` from `cstack/`, and sees the case of that sentence fail. Then it copies the saved prompt back and checks with `cmp` that the prompt matches the copy. It writes in its report which sentence it removed and which case failed. (2026-12-04, assumption not asked)
- After a new `cstack unit green <n>`, `cstack unit commit` refuses every break that is older than that passing run. `cstack/src/commands/unit-commit.ts`, line 102, compares the time of each saved break with the time of the passing run, and the test "refuses a unit whose accepted break is older than its passing run" (`cstack/test/unit-commit.test.ts`, line 122) proves it. `cstack unit break` refuses to start when files of the unit differ from the saved passing run (`cstack/src/commands/unit-break.ts`, line 212). So after any change of a unit file, the order is green, then every break, then the commit. (2026-12-04, tested answer, from the code and its tests)

- Each new test case checks at least one phrase that only its new sentence holds, such as "every break of your unit" or "differ from its saved passing run". The prompt already holds "run `cstack unit green <n>` again" and "run the break again" in step 7, and "run it again with `--message`" in step 9, so a case built only from those words would pass before the new sentence exists. After `cstack unit red`, the implementer checks that each new case is among the failures. (2026-12-04, accepted by default by the user, from the CTO advisor)
- The new bullet about the refusal for changed files ends with a limit. When `cstack unit commit` refuses again for changed files after the new passing run, the implementer reports stuck and quotes the message. This stops a loop, for example when a test rewrites a file of the unit at each run (`cstack/src/commands/unit-green.ts`, lines 93 to 95, hashes the unit files just before the tests run). (2026-12-04, accepted by default by the user, from the CTO advisor)
- The new bullet says to run the breaks again only when the unit has negative criteria. For a unit with none, the message of `cstack unit commit` only says "Run `cstack unit green <n>` again." (`cstack/src/commands/unit-commit.ts`, line 86). (2026-12-04, accepted by default by the user, from the CTO advisor)

- Unit 1 adds one bullet at the end of the list of the section "When a cstack command refuses" of `cstack/skills/resolve-issue/agents/implementer.md`, after the bullet about the commit lock (line 54). The bullet is one line, with these exact words: "- `cstack unit commit` exits with `1` because files of the unit differ from its saved passing run, or because that passing run holds no hash of the files of the unit. Do what its message says, in this order. Run `cstack unit green <n>` again. When your unit has negative criteria, run `cstack unit break <n>` again for each of them, as step 7 says. Then run `cstack unit commit <n>` again. When a break is refused because its case still passes, do not report stuck. Change the case as step 7 says, and start this list again from `cstack unit green <n>`. Report stuck, and quote the message, when `cstack unit green <n>` fails or when a break is refused for another reason. When `cstack unit commit` refuses again because files of the unit differ from its saved passing run, report stuck and quote the message." (2026-12-04, from the user, after reading pull request #155: a break refused because its case still passes goes back to step 7, and the bullet says exactly when to report stuck)
- Unit 2 adds three sentences at the end of step 7 of `cstack/skills/resolve-issue/agents/implementer.md` (line 38), after its sentence that ends with "and run the break again.", on the same line. The exact words are: "Every new `cstack unit green <n>` makes the earlier breaks of your unit too old for the commit. `cstack unit commit` accepts only a break that is newer than the last passing run. So after each new passing run, run every break of your unit again before `cstack unit commit <n>`." (2026-12-04, assumption not asked, after the scope of the ticket and the points accepted by the user)
- Every new sentence of the prompt writes the unit as `<n>`, never as a shell variable such as `$n`, because the audit ties each call to its unit and the implementer writes its plain number in place of `<n>`. (2026-12-04, from the scope of the ticket)
- Each new sentence of the prompt has a check in a test case. When the implementer removes any one of those sentences, the test case of its unit fails. (2026-12-04, from the acceptance of the ticket)

- This ticket changes prose only. It adds the two rules of its scope to `cstack/skills/resolve-issue/agents/implementer.md` and tests them. It changes no command of `cstack`. (2026-12-04, from the brief of the run)
- This ticket builds on #134 and #103, which are merged. #134 added the refusal of `cstack unit commit` for changed files, in `cstack/src/commands/unit-commit.ts`, and its message already says what to do. #103 rewrote the implementer prompt, including step 7 about the breaks. (2026-12-04, from the brief of the run)
- This ticket is the only ticket of its wave. It changes only the implementer prompt, its tests, and a test of the guides when that test checks a sentence that this ticket changes. (2026-12-04, from the brief of the run)
- Do not change the version in `cstack/package.json` or `cstack/package-lock.json`. #104 makes the release after this wave, and runs 5 and 6 use that release. (2026-12-04, from the brief of the run)
- Do not change the plan format. This plan file stays in format `cstack-plan/1`, because the installed `cstack` 0.3.2 writes and reads it. (2026-12-04, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The coordinator starts the tickets, and each ticket runs its own helpers as sub-agents. (2026-12-04, from the brief of the run, confirmed by the user on 2026-12-03)
- `cstack/test/prompts.test.ts` checks the order of the steps of the implementer prompt: red, then green, then break, then commit. Keep that order. Keep the plain unit number in every `cstack` call of the prompt, because the audit ties each call to its unit. (2026-12-04, from the brief of the run)
- Never change `.cstack/settings.json` in this branch, because the independent review refuses a branch that changes it. (2026-12-04, from the brief of the run)

- Start every helper with `CSTACK_ORCA_WORKERS=off` in front of the command, for example `CSTACK_ORCA_WORKERS=off cstack helper start executor --plan <plan file>`. The README describes this switch at line 63. With it, `cstack helper start` never asks Orca. It exits with 6 and names the sub-agent to start, with its inputs, as step 3 of the build guide says. (2026-12-04, from the brief of the run)
- Never add `--child-worktree`. Run the units one at a time, in the order that `cstack unit order` prints: start one implementer, wait for it with `cstack helper wait`, then start the next one. (2026-12-04, from the brief of the run)
- Never pipe `cstack helper start` or `cstack helper wait` into another command, such as `grep`. Read their whole output instead. (2026-12-04, from the brief of the run)
- The executor starts the implementers, so it follows the same three rules above about `CSTACK_ORCA_WORKERS=off`, `--child-worktree` and pipes. The main conversation puts those three rules, word for word, in the prompt of the executor. (2026-12-04, from the brief of the run)
- Nobody runs `orca orchestration`, `orca worktree create` or `orca worktree rm` during this run, except the main conversation, which uses `orca orchestration` only to ask the coordinator about coordination and to send the final `worker_done`. (2026-12-04, from the brief of the run)

- Each new test case fails first. After `cstack unit red` saves a failing run, the implementer reads its output and checks that every new test case of the unit is among the failures. When a new test case already passes before the code exists, the implementer changes the test so that it fails first, for example by checking the exact message or exit code. Then it runs `cstack unit red` again. A test file that fails as a whole is not enough. (2026-11-24, from the coordinator of the wave)
- A negative test proves its rule by breaking it. For each refusal that the unit adds, the implementer breaks that rule in the code on purpose, for example by commenting out the check. A refusal is any new error message or exit code, not only a check of user input. The implementer breaks one refusal at a time, runs the test with a time limit, and sees it fail. Then it restores the code exactly, and `git diff` shows nothing left from the break. It writes in its report which rule it broke and which test failed. When no test fails, it adds a test that does, and breaks the rule again. It never commits the break, and it never uses `git stash`. (2026-11-24, from the coordinator of the wave)
- A fact in the plan names its source. A line of `## Decisions` that states a fact about the code names the file and the line that show it. A change to something that the ticket fixes, such as a function signature or a message, is a blocking question for the user, never an assumption accepted by default. (2026-11-24, from the coordinator of the wave)
- The main conversation puts the text of the three guards above, word for word, in the prompt of the executor. In the same prompt, it tells the executor to paste those three guards, word for word, into the prompt of every implementer that it starts. They come after the inputs that `cstack helper start` prints. They add to those inputs and do not replace them. (2026-12-04, from the brief of the run)
- The executor writes in "Executor notes", for each unit, which refusals the implementer broke and which test failed for each. A unit with no refusal says so in one line. (2026-12-04, from the brief of the run)
- The executor stops before the review phase and returns a needs-decision report when an implementer did not break a refusal of its unit. The user decides in the chat. (2026-12-04, from the brief of the run)

- A line of `## Decisions` that says what a function must not do needs a test case of its own. Otherwise nothing fails when a later unit breaks it. (2026-12-04, from the brief of the run, after the retrospective of #86)
- When the `Test` line of a unit lists several refusals, each refusal needs its own test case. The implementer checks this before it runs `cstack unit red`. (2026-12-04, from the brief of the run, after the retrospective of #86)
- Never use `git commit -a` for a fix. Commit the code and the documentation separately, because `cstack plan status` refuses a commit that mixes them under one `Cstack-Unit` trailer. (2026-12-04, from the brief of the run, after the retrospective of #86)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-04, from the brief of the run, after the retrospective of #86)
- An implementer saves the failing run with `cstack unit red` before it writes any source file of the unit. (2026-12-04, from the brief of the run, after the retrospective of #89)
- `cstack helper wait` takes no `--plan`. The executor waits for the notification that the sub-agent finished, and only then runs `cstack helper wait`. (2026-12-04, from the brief of the run, after the runs of #89, #95, #96 and #102)
- A rule that depends on the order of the calls in a run must be checked against the real order of one run in the same mode, before the approval gate. (2026-12-04, from the brief of the run, after the retrospective of #89)
- A decision about a placeholder, such as `<n>`, needs a test case for each place where the placeholder can stand. (2026-12-04, from the brief of the run, after the retrospective of #89)
- Before `cstack publish`, run `cstack plan status`, and check that every unit is done or has a `- Blocked:` line. The installed 0.3.2 does not make this check itself. (2026-12-04, from the brief of the run, after the retrospective of #89)
- Run each deliberate break of the code with a time limit, for example `perl -e 'alarm 300; exec @ARGV' npx vitest run <test file>`, because a break can make a test loop forever. If a vitest process of this worktree still runs after that, stop it. Never stop a process of another worktree. (2026-12-04, from the brief of the run, after the runs of #91, #99 and #114)
- When the plan asks a test to check a message, the plan gives the exact words of that message. Otherwise the implementer chooses its own words. (2026-12-04, from the brief of the run, after the runs of #91, #99 and #114)
- A question for the user reaches a ticket only after the user saw it, word for word, in the chat. (2026-12-04, from the brief of the run, after the runs of #91, #99 and #114)
- If a result of a sub-agent reaches the main conversation instead of the executor that started it, the main conversation sends it to the executor in a message. (2026-12-04, from the brief of the run, after the run of #91)
- Several runs share this machine. If the full `npm test` fails on a 5-second timeout, run the failing test file alone before you conclude that the code is wrong. (2026-12-04, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-04, from the brief of the run)
- A line of `## Decisions` that says how a function behaves needs a test case of its own too, not only a line that says what it must not do. (2026-12-04, from the brief of the run, after the runs of #98 and #118)
- When a unit has several refusals, the implementer breaks each refusal on its own, one at a time, and sees its own test fail. (2026-12-04, from the brief of the run, after the runs of #98 and #118)
- A fix commit after a review keeps the scope of the commit messages, such as `fix(cli):` or `fix(skill):`. (2026-12-04, from the brief of the run, after the runs of #98 and #118)
- Before an implementer commits, it reads every line of `## Decisions` that names one of its files, and it checks that the code follows each one. (2026-12-04, from the brief of the run, after the run of #102)
- When `## Decisions` fixes the text of a comment for another ticket, the document phase posts that text word for word. (2026-12-04, from the brief of the run, after the runs of #95, #96 and #102)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-04, from the brief of the run)
- `## Decisions` gives the exact text of every new message, so that each refusal test checks its own words. (2026-12-04, from the brief of the run, after the run of #101)
- A unit that adds a refusal writes its exact text at once, never a placeholder refusal. (2026-12-04, from the brief of the run, after the run of #101)
- When a line of `## Decisions` describes a behaviour that a later unit builds, the line names that unit. Otherwise an earlier unit may build it, and the later unit can never fail first. (2026-12-04, from the brief of the run, after the run of #108)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-04, from the brief of the run, after the run of #108)
- The lines of a unit in the plan have a fixed order. A `- Blocked:` line comes after the `Depends on` line, or `cstack helper start` exits with 3. (2026-12-04, from the brief of the run, after the run of #108)
- Only one agent changes a file at a time, and no agent writes a temporary copy of a file inside the worktree. (2026-12-04, from the brief of the run, after the run of #101)

- Every stop of the skill goes to the user in the chat. These stops are a blocked ticket, the question round, the approval gate and the questions after the build. Nobody answers them on the user's behalf, and they never go to the coordinator. A French "oui", "ok" or "go" counts as approval at the gate. (2026-12-04, from the brief of the run)
- The conversation with the user is in French. Everything written in the repository and on GitHub is in English. (2026-12-04, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-04, from the brief of the run)
- A helper that may read session files, such as the CTO advisor or a reviewer, gets this line in its prompt: it may read only the session files of this run. Never read the private work data of the comparison runs or their session files. (2026-12-04, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-04, from the brief of the run)
- Never run `cstack wave` or `cstack wave --watch` for real. Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-04, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install`, and never change the installed skills. To try the code, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. The changes of this branch do not change the guides that this run reads, because they come from the installed 0.3.2. (2026-12-04, from the brief of the run)
- When the skill or the installed `cstack` 0.3.2 does something wrong during this run, do not patch it in place. Work around it, tell the user, and write it in the retrospective with the tag `[skill]`. (2026-12-04, from the brief of the run)
- The public text rule of `CLAUDE.md` covers files, commits, the pull request, ticket comments, this plan file and the retrospective. No text names an employer or a client, quotes a work ticket key, gives a count from work retrospectives, or gives a path from this machine. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-04, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-04, from the brief of the run)
- Before the pull request opens, the update-branch phase rebases this branch on `main`, as the settings say. After the pull request is open, wait until the coordinator asks for an update. Then merge `origin/main` into this branch with a merge commit, keep every change of both sides, and push with a plain `git push`, without force. (2026-12-04, from the brief of the run)
- Before you commit a rebase or a merge, search every file that had a conflict for a leftover conflict marker. Keep the author dates of the commits, so never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-04, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Skill files go under `cstack/skills/` and `cstack/guides/`. Never push a tag that starts with `v`. (2026-12-04, from the brief of the run)
- If the `cstack` check on GitHub is cancelled with "The job was not acquired by Runner", it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-04, from the brief of the run)

## Architecture

The change is small and its approach is locked by the ticket: two pieces of prose in the implementer prompt, each with one new test case in `cstack/test/prompts.test.ts`. No new decision since the question round.

## Implementation units

<!-- Phase plan writes the units here. Until then this section holds no unit. Every unit has the heading "### Unit <n>: <name>", numbered 1, 2, 3 with no gap. The heading carries no status, because the status comes from git. The lines of a unit come in this order:
- Files: one or more paths in backticks, separated by ", ". A path is relative to the repository root.
- Test: `<test file>`: <the failing case it checks>   or   - No test: <reason>
  The test file of a Test line also appears in Files.
- Minimum code:
- Refactor:
- Commit message: on one line only
- Depends on: unit numbers separated by ", ", or the word none
- Design specification: optional, for user-interface units only
- Blocked: <reason>, optional, written by the executor
- Worktree: <path, with ~/ in place of the home folder>, optional, written by cstack when a unit runs in a child worktree, never by a person
Free notes come after these lines.
Each unit commit carries the trailer "Cstack-Unit: <n>" in the final paragraph of its message, together with any other trailer such as Co-Authored-By. git does not read a trailer outside the final paragraph. A commit with two Cstack-Unit lines counts for both units. -->

### Unit 1: Tell the implementer how to go on when cstack unit commit refuses changed files
- Files: `cstack/skills/resolve-issue/agents/implementer.md`, `cstack/test/prompts.test.ts`
- Test: `cstack/test/prompts.test.ts`: the implementer prompt > its rules > goes on in order when cstack unit commit refuses files that differ from the passing run
- Minimum code: Add the bullet that `## Decisions` gives, word for word, as the last bullet of the section "When a cstack command refuses" of `cstack/skills/resolve-issue/agents/implementer.md`.
- Refactor: None.
- Commit message: feat(skill): tell the implementer how to go on when cstack unit commit refuses changed files
- Depends on: none

Write the new case inside `describe("its rules")` of `cstack/test/prompts.test.ts`, after the case "reports stuck when cstack unit break exits with 3 or 6", and run `cstack unit red 1` before any change to the prompt. The case takes the text of the section between the heading "## When a cstack command refuses" and the heading "## When to stop". In that section, it finds the line that starts with "- `cstack unit commit` exits with `1` because files of the unit differ from its saved passing run", and checks that the line holds "or because that passing run holds no hash of the files of the unit". In that line, it checks that "Run `cstack unit green <n>` again" comes first, then "run `cstack unit break <n>` again for each of them", then "Then run `cstack unit commit <n>` again". With the helper `has`, it also checks four sentences: one that holds "Do what its message says, in this order", one that holds both "When your unit has negative criteria" and "as step 7 says", one that holds "Report stuck only when one of these steps fails", and one that holds "refuses again because files of the unit differ from its saved passing run", "report stuck" and "quote the message". After the green run, remove each sentence of the new bullet, one at a time, as `## Decisions` says, and see this case fail each time.

### Unit 2: Tell the implementer to run every break again after a new passing run
- Files: `cstack/skills/resolve-issue/agents/implementer.md`, `cstack/test/prompts.test.ts`
- Test: `cstack/test/prompts.test.ts`: the implementer prompt > its rules > runs every break of the unit again after a new cstack unit green
- Minimum code: Add the three sentences that `## Decisions` gives, word for word, at the end of step 7 of `cstack/skills/resolve-issue/agents/implementer.md`, on the same line.
- Refactor: None.
- Commit message: feat(skill): tell the implementer to run every break again after a new passing run
- Depends on: 1

Write the new case inside `describe("its rules")` of `cstack/test/prompts.test.ts`, after the case of unit 1, and run `cstack unit red 2` before any change to the prompt. The case takes the numbered line that starts with "7. " and splits it into sentences with the same pattern as the helper `has`. It checks three sentences of step 7: one that holds "Every new `cstack unit green <n>` makes the earlier breaks of your unit too old", one that holds "`cstack unit commit` accepts only a break that is newer than the last passing run", and one that holds "after each new passing run", "run every break of your unit again" and "before `cstack unit commit <n>`". It also checks that "Every new `cstack unit green <n>`" comes after "and run the break again." in that line. After the green run, remove each of the three sentences, one at a time, as `## Decisions` says, and see this case fail each time.

## Documentation duties

- A comment on the ticket (#154) that says what was built and what is left: applies, written to the ticket by the document phase.
- A comment on the release ticket (#104): applies. It says that the implementer prompt now tells the implementer how to go on when `cstack unit commit` refuses changed files, and to run every break of the unit again after a new passing run.
- The paragraph of `cstack unit commit` in `README.md`: does not apply. Its line 76 already describes the refusal for changed files, and this ticket changes no command.
- An ADR: does not apply. The ticket decides the two rules, and no structural choice was made.
- The specification page `docs/projects/refocus-and-quality-guards.md`: does not apply. US-7 already says that the break step comes after `cstack unit green` and before `cstack unit commit`, and this ticket only tells the implementer how to follow it.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

none

## Review log

Impact notes: the changed text is prose in the implementer prompt. Its only dependents are `cstack/test/prompts.test.ts` and the escalation prompt, which tells the agent to read and follow the implementer prompt, so it inherits both changes. No guide, manifest entry or code file changes. The usual companions of the prompt (the escalation prompt, the executor prompt, `cstack/guides/resolve-issue/build.md`) need no change, because they do not describe the commit refusal.

Correctness reviewer: no finding. The sentences match `cstack/src/commands/unit-commit.ts` and the new cases cannot pass without them. One note below the threshold: "Report stuck only when one of these steps fails" could be read as "any break refusal means stuck". This is cautious and harmless, and the words are fixed by `## Decisions`, so nothing changed.

Security reviewer: no finding. The new text tells the agent to push, force or stash nothing.

Conventions reviewer: no finding. Commits, trailers and author addresses follow the conventions file. A faint doubt about the words "Runs 5 and 6" in the plan was rated below the threshold: they name internal milestone numbers, not a count from work retrospectives.

Simplicity reviewer: two suggestions. Cut the last sentence of the new bullet, and merge the two explanation sentences of step 7. Both declined: `## Decisions` fixes these exact words, and the user accepted the stuck limit by default. Recorded as follow-ups, not changes.

Tests: `npm run typecheck` passes. The full `npm test` passes, with 111 files and 2013 tests.

Independent review (opus): no change, no finding. It removed each new sentence and saw the matching case fail. Typecheck and the full test run pass. Two judgment calls for the pull request body. First, "Report stuck only when one of these steps fails" could be read as "any refused break is stuck", but step 7 says to fix the case and run the break again, and `## Decisions` fixes these words. Second, the refusal "no accepted break is newer than its saved passing run" has no bullet of its own, on purpose: the new step 7 sentence prevents it and its message names the command to run. A later ticket can add the bullet if implementers still hit it.

Change after the pull request opened: the user read pull request #155 and asked for plainer words, because three readers took "Report stuck only when one of these steps fails" to mean that a refused break is a stuck report. Commit 809c129 replaced that sentence. A break refused because its case still passes now goes back to step 7, and the bullet names the two cases that are a stuck report: a failed `cstack unit green <n>`, and a break refused for another reason. The limit on a second refusal of the commit stays. The test case of unit 1 checks the three new sentences and the absence of the old one. Each new sentence was removed once by hand, and the case failed each time. `npm run typecheck` and the full `npm test` pass, with 111 files and 2014 tests.

## Briefing

### What you should know about what was built

The implementer prompt now holds the two rules that the ticket asked for, word for word as the plan fixed them. A new bullet says how to go on when `cstack unit commit` refuses files that changed after the passing run. Three new sentences at the end of step 7 say that every new passing run means running every break of the unit again. Each rule has its own test, each test failed first, and removing any one new sentence makes its test fail. The full `npm test` and the type check pass.

**What you need to do.**

- Merge the pull request before the release ticket (#104) makes its release. Runs 5 and 6 of milestone R4 use that release, so they only get these rules if this change is in it.

**What to watch.**

- In runs 5 and 6, look at the stuck reports that follow this refusal. The new bullet says to stop as soon as one step fails. So an implementer may stop when a break is refused, or when its old patch no longer applies, where step 7 would have it fix the case and try again. At worst this costs one relaunch, never a bad commit.

#### Details

The build matches the ticket and the plan. Commit 40c06dc adds the bullet as the last item of "When a cstack command refuses" in `cstack/skills/resolve-issue/agents/implementer.md` (line 55), with the exact words that `## Decisions` fixed. Commit 8c13d03 adds the three sentences at the end of step 7 (line 38), after the sentence that ends with "and run the break again.", which stays word for word. The two new cases sit in `describe("its rules")` of `cstack/test/prompts.test.ts` (lines 147 to 176). Both acceptance criteria are met, and the negative criterion was proven by hand. The executor notes say that each of the seven sentences of the bullet and each of the three sentences of step 7 was removed in turn, and only its own case failed each time. The independent review repeated that check and found nothing. `npm run typecheck` and the full `npm test` (111 files, 2013 tests) pass. `git log --format='%ae %ce' origin/main..HEAD` shows only the no-reply address. No command of `cstack` changed, and `cstack/package.json` keeps its version.

All the earlier points are resolved as planned. The first accepted point, that each test checks a phrase only its new sentence holds, is met. The case of unit 1 checks "Do what its message says, in this order" and "differ from its saved passing run", and the case of unit 2 checks "too old" and "run every break of your unit again". None of these existed in the prompt before. The second accepted point, the limit against a loop, is the last sentence of the bullet: a second refusal for changed files means stuck. The third accepted point is the clause "When your unit has negative criteria", which matches the two kinds of advice at lines 84 to 86 of `cstack/src/commands/unit-commit.ts`. The four assumptions of the question round held. There is no bullet for the refusal at line 103 of `unit-commit.ts`. The old last sentence of step 7 is unchanged, and its test still passes. The tests use the helper `has`, and the negative check was done by hand.

The merge has a deadline. The ticket says that runs 5 and 6 of milestone R4 use the release of #104, and the plan forbids changing the version here. If #104 makes its release before this pull request merges, those runs get a prompt without these rules. An implementer could then report stuck on the refusal of #134, although the message says how to go on. It could also run `cstack unit green` again after its breaks and meet a second refusal at the commit. The user merges, because the plan says nobody else does. No merge method matters for this branch, since it holds no merge commit of `main`.

The fragile spot is the sentence "Report stuck only when one of these steps fails". The correctness reviewer and the independent review both noted it below their threshold. After a new passing run, two steps can fail in a way that step 7 would handle by retrying. First, a break can be refused because its case still passes, and step 7 says to change the case and run the break again. Second, the patch file made before the change may no longer apply to the changed unit file. In that case `cstack unit break` refuses with "does not apply" and exit code 1, and it applies nothing (`cstack/src/commands/unit-break.ts`, line 218). Both cases end in a stuck report and a relaunch by the escalation implementer, never in a wrong commit. The words were fixed by `## Decisions` and accepted by the user, so I did not reopen them. If runs 5 and 6 show such stuck reports, a later ticket can say that a refused break follows step 7. The same ticket could add the bullet for the refusal at line 103, as the independent review suggests. The simplicity reviewer's two suggestions, to cut the last sentence of the bullet and to merge two sentences of step 7, are follow-ups of the same kind.

One hiccup of the run is a matter for the retrospective, not for this change. The sub-agent of unit 1 sent its report as a message instead of calling `cstack helper done`, so `cstack helper wait` exited with 1. The executor saved the report by hand, and told the second sub-agent to use `cstack helper done`. This belongs in the retrospective with the tag `[skill]`.

I found no new question, so the run has none to collect. I checked security, the data model, scale, operations and cost, reversibility, user-facing edge cases and hidden coupling, and found nothing that this change touches. The escalation prompt reads the implementer prompt and inherits both rules, and the end-to-end test only reads exact command lines, which are unchanged.

## Non-blocking questions

none

## Pull request

Title: feat(skill): tell the implementer how to go on after a refused commit

````markdown
## What this changes

The implementer prompt now says what to do when `cstack unit commit` refuses a unit because its files changed after the passing run. It also says to run every break of the unit again after each new passing run.

In `cstack/skills/resolve-issue/agents/implementer.md`, a new bullet in the list "When a cstack command refuses" gives the order: run `cstack unit green <n>` again, run `cstack unit break <n>` again for each negative criterion, then run `cstack unit commit <n>` again. If the commit refuses again for changed files, the implementer reports stuck and quotes the message. Step 7 gets three sentences that explain why the breaks must run again.

Two new test cases in `cstack/test/prompts.test.ts` check these sentences. Each failed before the change. We also removed each new sentence for a moment, and the matching case failed every time.

## Decisions

The words of the new text were fixed in the plan before the build. No command of `cstack` changed, and neither did the version or the plan format.

## For the reviewer

The independent review found nothing to change. It raised two judgment calls. First, the bullet first said "Report stuck only when one of these steps fails", which could be read as "any refused break means stuck". The maintainer read this pull request and asked for plainer words, so a later commit replaced that sentence. The bullet now says that a break refused because its case still passes goes back to step 7. It also says that the implementer reports stuck when `cstack unit green <n>` fails or when a break is refused for another reason. Second, the refusal "no accepted break is newer than its saved passing run" has no bullet of its own. The new step 7 sentence prevents it, and its message names the command to run. A later ticket can add a bullet if implementers still hit it.

The simplicity review suggested cutting one sentence and merging two others. We kept the words that the plan fixes.

The plan file is `docs/plans/2026-12-04-154-tell-the-implementer-how-to-go-on-after-the-new-refusals-of-cstack-unit-commit.md`.

Fixes #154
````

## Documentation

- A comment on the ticket #154, https://github.com/gambitl/claude-code-stack/issues/154, says what was built and what was left out.
- A comment on the release ticket #104, https://github.com/gambitl/claude-code-stack/issues/104, gives the context for the release.
- No ADR, README or specification page changes, as "Documentation duties" says.

## Executor notes

- Unit 1 refusals: the 7 sentences of the new bullet. The implementer removed each one by hand, and each time only the case "goes on in order when cstack unit commit refuses files that differ from the passing run" failed.
- Unit 2 refusals: the 3 new sentences of step 7. The implementer removed each one by hand, and each time only the case "runs every break of the unit again after a new cstack unit green" failed.
- The sub-agent of unit 1 sent its report as a message, not with `cstack helper done`, so `cstack helper wait` exited with 1 ("finished without an accepted report"). I saved its report with `cstack helper done done` and went on. For unit 2 I told the prompt to use `cstack helper done`, and the wait worked.
- One of my own shell calls waited on standard input because of a stray `cat` and hit the 120 second limit. I stopped it and ran it again.

## Hand-off log

- 2026-12-04: Executor run for the build phase. Moved #154 to "in progress" with `cstack tracker move`. Committed the plan file. Built unit 1 (40c06dc) and unit 2 (8c13d03) one at a time with implementer sub-agents. Then ran the review, the independent review, the update-branch check (nothing to rebase), the documentation, the briefing and the pull request draft. Returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

Nothing here needs your answer before I plan. The change is two pieces of prose and their tests, and nothing in it is hard to undo. I agree with the four assumptions of the question round.

**I will do this unless you say no.**

- Each new test checks a phrase that no sentence of the prompt holds today, such as "every break of the unit". The prompt already says "run `cstack unit green <n>` again" and "run the break again" in step 7. So a test built only from those words would pass before the new sentence exists, and it could never fail first.
- The new refusal rule ends with a limit: if `cstack unit commit` refuses again for changed files after the new passing run, the implementer reports stuck. Without it, an agent could go round in a loop, for example when a test rewrites a file of the unit at each run.
- The new rule also covers a unit with no negative criterion. For that unit, the commit message only says to run `cstack unit green <n>` again, so the rule says to run the breaks only when the unit has negative criteria.

**I checked it myself.**

- The audit accepts a break that runs several times: it takes one call after the passing run and ignores the others.
- `cstack unit green` takes the hashes of the unit files just before the tests run, so any file that changes after that point makes the commit refuse.
- The end-to-end test reads only the exact command lines of the prompt, and the new sentences remove none of them.

**Good to know.**

- `cstack unit commit` lists every refusal at once, so the refusal for changed files can come together with another one, such as "already has a commit". Each one is handled by its own rule.

#### Details

The four assumptions of the question round stand. Leaving out a bullet for the refusal at line 103 of `cstack/src/commands/unit-commit.ts` is right, because the new sentence of step 7 prevents it, and its message names the command to run. Keeping the last sentence of step 7 word for word and adding the new sentence after it is also right. The test at line 133 of `cstack/test/prompts.test.ts` checks that sentence, and the test at line 129 checks that "Give that shell call its own timeout of ten minutes. cstack applies the patch" stays one unbroken piece of text. So the new sentence cannot go between those two sentences. Proving the negative acceptance by hand, with a copy outside the repository, is right, because the plan format `cstack-plan/1` has no negative criteria. None of these needs an answer from a person, and none is blocking.

The first new point is about tests that fail first. It is non-blocking, because it asks nobody a question. The implementer settles it itself when it reads the output of `cstack unit red`. The helper `has(...parts)` (line 65 of `cstack/test/prompts.test.ts`) is true when one sentence holds every part. Step 7 of `cstack/skills/resolve-issue/agents/implementer.md` (line 38) already holds "run `cstack unit green <n>` again" and "run the break again" in one sentence. Step 6 (line 37) and step 9 (line 40) hold other sentences with "again". A test of the new step 7 rule that uses only those words would pass before the new sentence exists. A test of the refusal rule that uses only "cstack unit commit" and "again" would also pass, because step 9 says "run it again with `--message`". So each new test needs at least one part that only the new sentence holds, such as "every break of the unit", "too old" or "differ from its saved passing run". After `cstack unit red`, the implementer checks that both new cases are among the failures. If nobody does this, the ticket can pass its acceptance while its tests prove nothing.

The second new point is a loop. It is non-blocking, because the ticket stays correct without it, but I recommend it. The scope says "Report stuck only when one of these steps fails", and a second refusal of the commit is a failed step. A model at medium effort may still read the rule as "do what the message says" and run it again and again. `cstack/src/commands/unit-green.ts`, lines 93 to 95, hashes the unit files just before `runTests`. A test that writes a file listed on the `Files` line of the unit with new content at each run, such as a time in a fixture, would make every commit refuse. So the bullet says in plain words that a second refusal for changed files after a new passing run means stuck. By default, without this sentence, the worst case is an agent that loops until its budget ends.

The third new point is a unit with no negative criterion. It is non-blocking. `cstack/src/commands/unit-commit.ts`, lines 84 to 86, gives two kinds of advice. For a unit with negative criteria, it says to run `cstack unit green <n>` again and then `cstack unit break <n>` again for each negative criterion. For a unit with none, it says only to run `cstack unit green <n>` again. Scope item 1 says "then each break of the unit again", which reads well for both cases, but the bullet should say "when the unit has negative criteria" so that a unit with no break does not look for one.

I checked the audit, so this is not an open question. `cstack/src/audit/evaluate.ts` builds one node for each negative criterion of each unit (lines 176 to 182). For each node it keeps the calls that match after the floor, picks one with `chooseCall`, and marks the call as taken (around line 307). Extra calls of the same break are not an error. Step 7 already asks for a break to run again after a refusal, so repeated breaks are not new. For the end-to-end test, the function `follow` in `cstack/test/e2e/resolve-issue.test.ts` (line 89) only checks that the prompt holds the exact command, such as `cstack unit break <n> --criterion <k> --patch <file> --timeout 9 --plan <plan file>`. Adding text keeps every command in place, so the test is not affected unless a command line is rewritten. The README (line 76) already describes the refusal for changed files, so no other document needs an update. `implementer-escalation.md` (line 12) reads the implementer prompt and needs no change. No text in `cstack/guides/resolve-issue/build.md` or `executor.md` describes this refusal, so no other text says something different.

The README line 76 says that `cstack unit commit` lists every refusal at once. A commit can therefore print the refusal for changed files together with another refusal, such as the one for a unit that already has a commit. The new bullet only covers its own refusal, and the other bullets cover the rest. This is worth one look when the bullet is worded, but it needs no decision.

I checked security, the data model, scale, operations and cost, reversibility and user-facing edge cases, and found nothing that this ticket touches.

### Open questions and answers

The round compared the ticket with the code. Every question it found has an obvious default or an answer in the code, so none of them goes to the user as a question. Each one is a line of `## Decisions`.

1. Should the section "When a cstack command refuses" also get a bullet for the refusal of a break that is older than the passing run (line 103 of `cstack/src/commands/unit-commit.ts`)? Non-blocking. Recommended answer: no, because the brief keeps the ticket to its two rules, and the new sentence of step 7 prevents that refusal. Written in `## Decisions` as an assumption not asked.
2. Where does the new rule of step 7 go? Non-blocking. Recommended answer: after the last sentence of step 7, which stays word for word, because a test checks it. Written in `## Decisions` as an assumption not asked.
3. Does a new `cstack unit green <n>` really make every earlier break too old for `cstack unit commit`? Non-blocking, because the ticket states it. Answered from the code and its tests: `cstack/src/commands/unit-commit.ts`, line 102, and `cstack/test/unit-commit.test.ts`, line 122. Written in `## Decisions` as a tested answer.
4. How does the implementer prove the negative acceptance, since the installed 0.3.2 has no break step for this plan format? Non-blocking. Recommended answer: by hand, one sentence at a time, with a copy of the prompt outside the repository and a time limit on the test run. Written in `## Decisions` as an assumption not asked.

The user answered the round with "ok, go" on 2026-12-04. The three points under "I will do this unless you say no" of the block above are accepted by default, and each one is a line of `## Decisions`.

### Architecture options

There was no real choice, so no blueprint was drawn.
