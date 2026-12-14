# Plan: #225 — P1-3: Ask the implementers and the code map to read in batches

Format: cstack-plan/3
Written by: cstack 0.6.0
Date: 2026-12-14
Ticket: https://github.com/gambitl/claude-code-stack/issues/225
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/prove-the-ticket-at-the-push.md`), ADRs in `docs/decisions/`
Branch: gambitl/read-in-batches
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-14T09:50:53+01:00
Ready for review at: 2026-12-14T10:03:14+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Tell the implementers and the agent that maps the code to ask for all the files they need at once, instead of one by one.

- **What the title means**: Reading in batches means asking for several files in the same answer of the model, as several tool calls at once. The implementer is the helper agent that writes the code of one unit. The code map is the phase where an agent maps the code that a ticket touches.
- **Why we are doing it**: At each call, the model reads the whole conversation again, mostly from a cache. Fewer calls mean fewer tokens read. In the study that the conclusion of #210 describes, three sentences cut the tokens read from the cache by 55 % in short sessions, with the same output.
- **For the user**: Runs read fewer tokens, which matters for the usage limits of the subscription.

**Goal.** The prompts of the implementer and of the escalation implementer, and the guide of the code map phase, hold the three sentences of the study of #210.

### Where things are today (read first)

* **The implementer**: `cstack/skills/resolve-issue/agents/implementer.md` has 74 lines. Its section `## How you work` starts at line 21. Steps 1 and 2 describe the reading (23-24, "Open only the lines you need."). Put the sentences after line 24.
* **The escalation implementer**: `cstack/skills/resolve-issue/agents/implementer-escalation.md` has 19 lines. It is the helper that takes over a unit when the first implementer reports that it is stuck. Its bullet list runs from line 14 to 19. Put a bullet after line 15.
* **The code map**: `cstack/guides/resolve-issue/code-map.md` has 28 lines. Its step 5 (line 23) says to read lines with an offset and a limit. Put the sentences in that step.
* **The sentences**: "Read in batches. Whenever you need several files or line ranges that do not depend on each other, ask for all of them in the same answer, as several tool calls at once. Keep reading this way until the task is done." The last sentence names the task of each place, which is the unit or the map.
* **Tests**: `cstack/test/prompts.test.ts` reads `implementer.md` (58, 63) and `implementer-escalation.md` (205-220). `skill-size.test.ts` counts only `SKILL.md` and `ticket.md`, so these three files do not change its count. `node cstack/scripts/check-wording.ts <draft> <place>` covers all three files.
* **Later work**: #226 rewrites the steps of `implementer.md` later, and it keeps these sentences.
* **Specification**: US-3 of `docs/projects/prove-the-ticket-at-the-push.md`.

### Scope

1. Write the sentences of each place into a draft outside the worktree. Run `node cstack/scripts/check-wording.ts <draft> <place>` from the repository root for each of the three places.
2. Add the sentences to the three files, at the places above, with the last sentence adapted to each place.
3. Add a check to `cstack/test/prompts.test.ts` that each of the three files holds the first two sentences.

### Acceptance (TDD)

* `cstack/test/prompts.test.ts`: the new check fails while a file lacks the sentences, then passes.
* `check-wording.ts` exits with 0 for each of the three places.
* `npm run typecheck` and `npm test` pass in `cstack/`.

**Size: S** · Blocked by: none · Feeds: #226

### Decisions already taken upstream

From the body of epic #221, "Prove the ticket at the push" (https://github.com/gambitl/claude-code-stack/issues/221):

**Decisions taken on 2026-12-11.**

1. The agent writes its code and its tests in the order it wants. The plan keeps its units only to split the work between implementers.
2. The questions about changed tests at the approval gate go away. A changed old test becomes an information line in the summary and in the pull request.
3. Nothing proves any more that each negative test guards its rule. The reviewers become the only safety net for it.
4. An implementer may change files outside its unit.

**Decisions taken on 2026-12-13.**

1. A case that fails on the old code because its code does not exist yet counts as a failure. The summary and the pull request list these cases apart from the cases that fail on an assertion.
2. The plan can say once, with a reason, that the ticket adds no new behaviour. Then the check of the new tests on the old code does not run, and the summary says why.
3. The plan keeps one short list of the negative criteria of the ticket, for the reviewers. `cstack` does not check it.
4. The three sentences about reads in batches go into this step, in the two places that the conclusion of #210 named. The agent recommended a later step, to keep the measure clean.
5. When an integration or end-to-end test fails on the new code, `cstack publish` refuses the push.
6. Both checks run at every push, and the section of the pull request is updated at every push.
7. The blind review ranks the branches of runs 1 to 8.
8. The maintainer decides after reading the results, with no rule written before. The agent recommended writing one alert condition before the runs.
9. Runs 1 to 6 stopped after their retrospective and never ran `cstack publish`, because the sandbox has no forge. The forge is the service that hosts the repository and its pull requests, such as GitHub or GitLab. So `cstack publish` gets an option that runs the checks at the push and stops before it looks for the forge. Runs 7 and 8 use it.

The epic names these ADRs:

- ADR-MFR-A, "Results of the baseline measure": `docs/decisions/ADR-MFR-A-results-of-the-baseline-measure.md`.
- ADR-PVL-A, "How cstack checks a changed test": `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`. ADR-PTP-A replaces it in P1.
- ADR-PVL-C, "Which old tests the publish step runs": `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`. ADR-PTP-A amends it in P1.
- ADR-RLC-A, "Version 3 of the plan format": `docs/decisions/ADR-RLC-A-plan-format-version-3.md`. ADR-PTP-B replaces it in P2.
- ADR-PTP-A, "What proves a ticket at the push", ADR-PTP-B, "Plan format version 4", and ADR-PTP-C, "Results of step 2", do not exist yet. Other tickets of the epic create them.

The specification adds, for US-3: "AC2: No other prompt or guide gets the sentences in this project. US-5 measures their effect."

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

none

## Dependencies

clear

## Code mapping

**Entry points.** The line numbers of the ticket still match `main` at 276a25b.

- `cstack/skills/resolve-issue/agents/implementer.md` has 74 lines. Step 1 of `## How you work` is line 23, and it tells the implementer which plan sections to read. Step 2 is line 24, and it ends with "Open only the lines you need." Step 3 starts on line 25.
- `cstack/skills/resolve-issue/agents/implementer-escalation.md` has 19 lines. Its bullet list runs from line 14 to line 19. Line 15 is the bullet that starts "Start from the stuck report". The escalation implementer reads `implementer.md` in full and follows it, so it also gets the sentences of `implementer.md`.
- `cstack/guides/resolve-issue/code-map.md` has 28 lines. Step 5 is line 23, "**Source, only what is needed.**", and it ends with "Never read a file from start to end when a few symbols answer the question."

**Patterns.** `cstack/test/prompts.test.ts` reads a prompt with `read("../skills/resolve-issue/agents/<file>")`, relative to the test file. It splits the text into sentences with `text.split(/(?<=[.!?])\s+/)` and checks with `sentences.some(...)` or with `toContain`. The block `describe("the escalation prompt", ...)` starts at line 204. No case of `prompts.test.ts` reads a guide today. A guide sits at `../guides/resolve-issue/code-map.md` from the test file.

**Constraints.**

- The steps of `implementer.md` are numbered, and other text points to them by number. Line 55 says "as step 7 says" twice, and `prompts.test.ts` lines 167 and 169 check these words. A new numbered step before step 7 would break both. So the sentences go inside step 2, not into a new step.
- The `<!-- mandatory steps -->` block at the top of `code-map.md` (lines 1 to 4) is read by `cstack/src/guide-steps.ts` and checked by `cstack/test/guides/steps-blocks.test.ts`. The change must not touch it.
- `cstack/test/e2e/resolve-issue.test.ts` reads `implementer.md` and follows the `cstack` commands it names. `cstack/test/pack.test.ts` lists the three files by path. The new sentences name no command and no path, so neither test changes.
- The case "the agent prompts > name neither git stash, --amend nor git push" in `prompts.test.ts` scans every prompt. The sentences name none of these.
- `skill-size.test.ts` counts only `SKILL.md` and `ticket.md`, so it does not count these three files.
- `node cstack/scripts/check-wording.ts <draft> <place>` covers the three places.

**Risks.** `implementer.md` changed 19 times in its last 30 commits, always together with `prompts.test.ts`. The risk is a renumbered step, which the constraint above avoids. #226 rewrites the steps of `implementer.md` later and keeps these sentences.

**Governing decisions.** The three files and the test hold no `WHY:` or `DECISION:` comment. Decision 4 of 2026-12-13 in epic #221 puts the sentences into this step. US-3 of the specification fixes their words, and its AC2 says that no other prompt or guide gets them in this project. The conclusion of #210 (point 4 of its recommendations) asks to watch the grouping of reads in the runs of this step, because nobody tested it in a long session. The section "Lessons applied" of `cstack/skills/resolve-issue/settled-decisions.md` lists only the changes of `digest-retros`, so this ticket adds no line there.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- Step 2 of the implementer prompt ends with the sentence "Open only the lines you need." Source: `cstack/skills/resolve-issue/agents/implementer.md`, line 24: "Open only the lines you need."
- Step 3 of the implementer prompt starts on the next line. Source: `cstack/skills/resolve-issue/agents/implementer.md`, line 25: "3. On every file the unit will touch"
- The implementer prompt points to its step 7 by number. Source: `cstack/skills/resolve-issue/agents/implementer.md`, line 55: "as step 7 says"
- A case of the test checks the words "as step 7 says". Source: `cstack/test/prompts.test.ts`, line 167: "as step 7 says"
- The escalation implementer reads the whole implementer prompt and follows it. Source: `cstack/skills/resolve-issue/agents/implementer-escalation.md`, line 12: "Read it in full, skip its header, and follow it"
- The second bullet of the escalation prompt is the bullet about the stuck report and the uncommitted changes. Source: `cstack/skills/resolve-issue/agents/implementer-escalation.md`, line 15: "- Start from the stuck report and from the uncommitted changes the first implementer left."
- Step 5 of the code map guide is the step about reading the source. Source: `cstack/guides/resolve-issue/code-map.md`, line 23: "5. **Source, only what is needed.**"
- The code map guide opens with the block of mandatory steps that `cstack` reads. Source: `cstack/guides/resolve-issue/code-map.md`, line 1: "<!-- mandatory steps"
- The prompt test reads a file relative to the test file. Source: `cstack/test/prompts.test.ts`, line 4: "readFileSync(new URL(path, import.meta.url)"
- The escalation block of the prompt test starts with its describe line. Source: `cstack/test/prompts.test.ts`, line 204: "the escalation prompt"

## Decisions

- Keep the words of the three sentences of the study that the conclusion of #210 describes, because the study measured these exact words. Adapt only the last sentence, so that it names the task of each place: "the unit" in the two implementer prompts, and "the map" in the guide `code-map.md`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- This is a small ticket. Keep the plan short, with one or two units. (2026-12-14, from the brief of the run) Not a behaviour rule.
- This branch changes the prompts of the implementers and the guide of the code map. This run follows the installed prompts and guides of `cstack` 0.6.0, not the ones that this branch changes. (2026-12-14, from the brief of the run) Not a behaviour rule.
- This ticket is one of three tickets of milestone P1 of epic #221, which start at the same time. #223 and #224 change `cstack publish` and its tests. This ticket changes only `cstack/skills/resolve-issue/agents/implementer.md`, `cstack/skills/resolve-issue/agents/implementer-escalation.md`, `cstack/guides/resolve-issue/code-map.md` and `cstack/test/prompts.test.ts`. Change no other file, except the plan file and the retrospective of this run. (2026-12-14, from the brief of the run) Not a behaviour rule.
- No ticket of this wave changes the version in `cstack/package.json` or `cstack/package-lock.json`. No ticket adds a runtime dependency or changes `.cstack/settings.json`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Do not remove the unit commands or their checks, because #226 removes them in milestone P2. New code must not depend on a part that #226 will delete. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Do not change the plan format. It stays `cstack-plan/3` in this wave. If the ticket seems to need a change of the format, put it to the user as a blocking question. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. The script does not cover `skill-size.test.ts` and `e2e/chain.ts`, so run these two tests on the new sentence too. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The run uses the installed `cstack` 0.6.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. Every helper starts as a Claude Code sub-agent, and the units run one after the other. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When a guard of `cstack` refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. The retrospective also lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never start an Orca worker for a helper. Nobody in this run runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. Never change `.cstack/settings.json` in this branch. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-14, from the brief of the run) Not a behaviour rule.
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-14, from the brief of the run) Not a behaviour rule.
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never use `git commit -a` for a fix. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says: the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop. Never answer a question yourself. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Long plans tire the user. Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Orca may wake this run with an automatic message that says the coordinator stopped without answering. That message is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When this run must tell the coordinator about a problem, it sends it with `orca orchestration ask` and the `--from` value of Orca's preamble. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never merge the pull request. The user merges it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-14, from the brief of the run) Not a behaviour rule.
- In `implementer.md`, add the three sentences at the end of step 2, on the same line, after "Open only the lines you need." Do not add a new numbered step, because the prompt and `prompts.test.ts` point to step 7 by its number. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- In `implementer-escalation.md`, add the three sentences as a new bullet right after the bullet that starts "Start from the stuck report". (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- In `code-map.md`, add the three sentences at the end of step 5, on the same line, after "Never read a file from start to end when a few symbols answer the question." Do not touch the block of mandatory steps at the top of the guide. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The third sentence reads "Keep reading this way until the unit is done." in the two implementer prompts, and "Keep reading this way until the map is done." in `code-map.md`. (2026-12-14, an assumption not asked) Not a behaviour rule.
- The new check of `cstack/test/prompts.test.ts` checks all three sentences in each of the three files. The two implementer prompts must hold the third sentence with "the unit", and `code-map.md` must hold it with "the map". (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The whole change is one unit: the test and the three texts, with one commit. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The test does not check that the other prompts and guides lack the sentences. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The wording of the three new lines stays as drafted, because the wording check found no problem at the three places. (2026-12-14, the user, through the coordinator) Not a behaviour rule.

## Architecture

The change is small. It adds three sentences of prose to two agent prompts and one guide, and one block of three cases to `cstack/test/prompts.test.ts`. No new decision since the question round.

## Implementation units

### Unit 1: Add the sentences about reading in batches and their check
- Files: `cstack/test/prompts.test.ts`, `cstack/skills/resolve-issue/agents/implementer.md`, `cstack/skills/resolve-issue/agents/implementer-escalation.md`, `cstack/guides/resolve-issue/code-map.md`
- Test: `cstack/test/prompts.test.ts`: the sentences about reading in batches > are in the implementer prompt, ending with the unit
- Test: `cstack/test/prompts.test.ts`: the sentences about reading in batches > are in the escalation prompt, ending with the unit
- Test: `cstack/test/prompts.test.ts`: the sentences about reading in batches > are in the code map guide, ending with the map
- Minimum code: Add the three sentences to the three files, and change nothing else in them. In `cstack/skills/resolve-issue/agents/implementer.md`, append them to the end of step 2 (line 24), on the same line, after "Open only the lines you need.", separated by one space. In `cstack/skills/resolve-issue/agents/implementer-escalation.md`, add a new bullet right after line 15, the bullet that starts "- Start from the stuck report". In `cstack/guides/resolve-issue/code-map.md`, append them to the end of step 5 (line 23), on the same line, after "Never read a file from start to end when a few symbols answer the question.", separated by one space. The two implementer prompts get these exact words: "Read in batches. Whenever you need several files or line ranges that do not depend on each other, ask for all of them in the same answer, as several tool calls at once. Keep reading this way until the unit is done." The guide `code-map.md` gets the same words, except that the third sentence reads "Keep reading this way until the map is done."
- Refactor: none
- Commit message: feat(skill): ask the implementers and the code map to read in batches
- Depends on: none

The test is one new top-level `describe("the sentences about reading in batches", ...)` block at the end of `cstack/test/prompts.test.ts`, with three `it` cases named as the Test lines say. Each case reads its file with the existing `read()` helper of line 4, relative to the test file. The paths are `../skills/resolve-issue/agents/implementer.md`, `../skills/resolve-issue/agents/implementer-escalation.md` and `../guides/resolve-issue/code-map.md`. Each case checks with `toContain` that the file holds the three sentences of its place as one string, in the exact words of "Minimum code". The first two sentences are the same in every place, so keep them in one constant and add the third sentence of each place to it. Before the change, no file holds the sentences, so each of the three cases fails first. Write the three new lines in one line each, as the files keep each step and each bullet on one line.

## Documentation duties

- Comment on the ticket #225: applies, written to the ticket #225 on GitHub. It says where the three sentences went, and that the new block of `cstack/test/prompts.test.ts` checks all three sentences in each place.
- Comment on the dependent ticket #226: applies, written to the ticket #226 on GitHub. #226 rewrites the steps of `implementer.md`. The comment says that the sentences sit at the end of step 2, and that the block "the sentences about reading in batches" of `cstack/test/prompts.test.ts` fails if a rewrite drops or changes them.
- Comment on the ticket that runs the new version twice and measures it (#229): applies, written to the ticket #229 on GitHub. The comment says that the guide of the code map is read by the main conversation, among many other phases that do not get the sentences. So the effect of the guide shows only if the measure looks at the code map phase on its own.
- Decision record: does not apply. Epic #221 and US-3 of the specification already record the decision, and this ticket makes no new technical choice.
- `README.md`: does not apply. The README does not describe how the agents read files.
- Specification page `docs/projects/prove-the-ticket-at-the-push.md`: does not apply. It already describes US-3, and this ticket does not change it.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: Check the third sentence too
Should the new test of `cstack/test/prompts.test.ts` also check the third sentence, with the ending of each place? That means "Keep reading this way until the unit is done." in the two implementer prompts, and "Keep reading this way until the map is done." in `code-map.md`. The scope of the ticket asks only for the first two sentences. The recommended answer is to check all three sentences, because the next ticket that rewrites `implementer.md` (#226) could lose the third one, and only this test would notice.
- For: the user
- Answer: Yes. The test checks all three sentences, with the ending of each place. The user picked "Vérifier les trois phrases (recommandé)", through the coordinator, on 2026-12-14.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes. The change adds prose to the end of step 2 of `implementer.md`, to a new bullet of `implementer-escalation.md`, and to the end of step 5 of `code-map.md`. It adds a block to `prompts.test.ts`. No step is renumbered, so the references to step 7 still hold, and the block of mandatory steps of `code-map.md` is untouched. `pack.test.ts`, `e2e/resolve-issue.test.ts` and `skill-size.test.ts` do not depend on the new words. The usual companion of these files is `prompts.test.ts`, which the branch changes.

Reviewers. The correctness, security, conventions and simplicity reviewers found nothing at confidence 80 or above. Two reviewers noted below that threshold that `build.md` already uses "batches" for groups of units. The meaning is clear in context, so nothing changes.

Tests. `npm run typecheck` and the full `npm test` pass in `cstack/`: 125 files, 2515 tests.

Independent review: none. The reviewer changed nothing. It raised two judgment calls. First, the new bullet of `implementer-escalation.md` repeats step 2 of `implementer.md`, which that prompt already tells the helper to follow. The ticket asks for the bullet, so it stays. Second, step 6 of `code-map.md` says that the code-explorer helpers follow the same steps, so they may also pick up the batch reading. The measure of #229 may want to split its result by family of agents.

## Briefing

### What you should know about what was built

The three sentences about reading in batches are now in place. They end step 2 of the implementer prompt, they form a new bullet of the escalation implementer prompt, and they end step 5 of the code map guide. A new test block checks all three sentences in each file, with the ending of each place ("the unit" or "the map"). This is what the ticket asked for, and the full test suite passes.

**What you need to do**

Merge the pull request yourself once its checks are green. Nothing else waits on you.

**What to watch**

- The sentences change nothing until a version of `cstack` that holds them is installed. This run used 0.6.0, so only runs 7 and 8, in the ticket that measures the new version (#229), will show an effect.
- Step 6 of the code map guide says that the code explorer helpers "follow the same steps". Their own prompt does not hold the sentences, but the brief that the main conversation writes for them may repeat them. If the measure shows grouped reads in the explorers, this is the likely reason, not a leak in the prompts.
- When one search of a batch finds nothing, `grep` exits with 1, and Claude Code can cancel the other calls of the same batch. If runs 7 and 8 show many cancelled calls, they probably come from there.

### Details

The build followed the plan. Commit a422fb3 appends the three sentences to step 2 of `cstack/skills/resolve-issue/agents/implementer.md` (line 24), adds them as a new bullet on line 16 of `cstack/skills/resolve-issue/agents/implementer-escalation.md`, and appends them to step 5 of `cstack/guides/resolve-issue/code-map.md` (line 23). The words match the plan exactly, with "until the unit is done" in both implementer prompts and "until the map is done" in the guide. No numbered step moved, so "as step 7 says" on line 55 of `implementer.md` still points to the right step. The block of mandatory steps on lines 1 to 4 of `code-map.md` is untouched. The new block "the sentences about reading in batches" at the end of `cstack/test/prompts.test.ts` holds the two shared sentences in one constant and checks the full three-sentence string in each file with `toContain`. The review log records that `npm run typecheck` and the full `npm test` pass, with 125 files and 2515 tests.

The only action left for the user is the merge, because the decisions of the plan forbid the run to merge. There is no special merge method to pick: the branch holds one feature commit and plan commits, and no merge of another branch.

The sentences reach no agent before a release. The run uses the installed `cstack` 0.6.0 and its skills, and the escalation implementer reads the installed copy of `implementer.md` under the user's skills folder (`implementer-escalation.md`, line 12). No ticket of this wave changes the version. So this branch has no effect on the runs of the wave itself, and the first runs that read the sentences are runs 7 and 8 of the measuring ticket (#229). This matters only if someone looks for an effect earlier.

The code explorer helpers may pick up the sentences indirectly. Step 6 of `code-map.md` (line 24) says that they "follow the same steps". Their prompt, `cstack/skills/resolve-issue/agents/code-explorer.md`, line 9, describes the search and the reads but does not hold the sentences, so AC2 of US-3 holds at the level of the files. But the main conversation writes the brief of each explorer after it has read the guide, and it may copy the new instruction into that brief. The independent reviewer raised the same point. The comment already posted on #229 asks to measure the code map phase on its own, but it does not mention the explorers. This leads to one new question, below.

The risk of cancelled batches is a behaviour of Claude Code, not of this repository. When a shell call in a group of parallel calls exits with an error, the other calls of the group can return a cancellation instead of their output. A `grep` with no match exits with 1. The sentences talk about "files or line ranges", so file reads are the main target, but an agent may batch its searches too. This was raised at the question round as a fact worth knowing. It becomes a thing to watch now that the sentences exist, because a low share of grouped calls in runs 7 and 8 could come from cancellations and not from the sentences being ignored.

Earlier questions. Blocking question 1, whether the test checks the third sentence too, was answered yes on 2026-12-14, and the test checks all three sentences with the ending of each place. The places of the sentences, the single unit, and the choice not to test the absence of the sentences elsewhere were all accepted and built as recommended. The wording check of the question round still holds, because the built lines are the drafted lines.

New question, non-blocking, for the maintainer, to be answered in the measuring ticket (#229): "The code map guide now tells the main conversation to read in batches, and its step 6 says that the code explorer helpers follow the same steps. The main conversation may copy the instruction into the brief of each explorer, even though the explorer prompt does not hold it. Should the measure of runs 7 and 8 count the code explorers as their own family of agents, so that any grouped reads there are not mistaken for an effect of the implementer prompts?" The work of this ticket is complete and correct whatever the answer, because the question is only about how #229 reads its numbers. No test can answer it, since it is a choice about the measure.

I checked security and authorization, data model lock-in, scale and performance, failure modes and rollback, user-facing edge cases, operations and cost, reversibility and hidden coupling, and found nothing beyond the points above. The change adds prose to two prompts and one guide, plus three test cases, and a revert removes it.

## Non-blocking questions

"The code map guide now tells the main conversation to read in batches, and its step 6 says that the code explorer helpers follow the same steps. The main conversation may copy the instruction into the brief of each explorer, even though the explorer prompt does not hold it. Should the measure of runs 7 and 8 count the code explorers as their own family of agents, so that any grouped reads there are not mistaken for an effect of the implementer prompts?" For: the maintainer, to answer in #229.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(skill): ask the implementers and the code map to read in batches

````markdown
## What this does

It tells the implementers and the agent that maps the code to read in batches. Reading in batches means asking for all the files you need in the same answer, as several tool calls at once. At each call the model reads the whole conversation again, so fewer calls mean fewer tokens read.

The three sentences come word for word from the study that the conclusion of #210 describes. Only the last sentence changes: it ends with "the unit is done" in the two implementer prompts and with "the map is done" in the code map guide.

## Where the sentences went

- `cstack/skills/resolve-issue/agents/implementer.md`: at the end of step 2, on the same line. I added no numbered step, because the prompt and its test point to step 7 by number.
- `cstack/skills/resolve-issue/agents/implementer-escalation.md`: a new bullet after the bullet that starts "Start from the stuck report".
- `cstack/guides/resolve-issue/code-map.md`: at the end of step 5. The block of mandatory steps at the top is untouched.
- `cstack/test/prompts.test.ts`: a new block, "the sentences about reading in batches". It checks all three sentences in each of the three files, so a later rewrite of the steps (#226) cannot drop them without a failing test. This goes beyond the ticket, which asked for the first two sentences only.

No other prompt or guide gets the sentences, as AC2 of US-3 asks.

## Checks

`npm run typecheck` and the full `npm test` pass in `cstack/`. The new cases failed first, while the files lacked the sentences. The independent reviewer put the three files back to their version on `main` and saw the same failures.

## Judgment calls from the independent review

- The new bullet of the escalation prompt repeats step 2 of `implementer.md`, which that prompt already tells the helper to follow. The ticket asks for the bullet, so it stays.
- Step 6 of `code-map.md` says that the code-explorer helpers follow the same steps, so they may also read in batches through this guide. The measure of #229 may want to split its result by family of agents.

The plan file is `docs/plans/2026-12-14-225-ask-the-implementers-and-the-code-map-to-read-in-batches.md`.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- For the maintainer, to answer in #229: "The code map guide now tells the main conversation to read in batches, and its step 6 says that the code explorer helpers follow the same steps. The main conversation may copy the instruction into the brief of each explorer, even though the explorer prompt does not hold it. Should the measure of runs 7 and 8 count the code explorers as their own family of agents, so that any grouped reads there are not mistaken for an effect of the implementer prompts?"

Fixes #225
````

## Documentation

- Ticket #225: a comment is saved as a waiting comment. `cstack publish` posts it once the checks are green, with the link of the pull request.
- Ticket #226: comment posted. It says that the sentences end step 2 of `implementer.md` and that the new test block fails if a rewrite drops them.
- Ticket #229: comment posted. It says that the code map guide is one of many guides that the main conversation reads, so the measure should look at the code map phase on its own.
- Decision record, `README.md` and the specification page: not needed, as the plan says.

## Executor notes

- `cstack/node_modules` was missing in the worktree, so the implementer ran `npm ci` once. It changed no tracked file.

## Hand-off log

- 2026-12-14, executor run 1: moved ticket #225 to "in progress" with `cstack tracker move`. Started the build on branch `gambitl/read-in-batches`.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan**

**Should the new test also check the third sentence, "Keep reading this way until the unit is done."?** The ticket asks the test to check only the first two sentences in each file. The third one is the sentence that asks the agent to keep grouping its reads until the end of the task. The conclusion of #210 says that nobody tested this grouping in a long session. The ticket that rewrites the implementer prompt (#226) comes right after this one, and only this test would stop it from losing that sentence by accident. I recommend checking all three sentences, with the ending of each place ("the unit" or "the map"), because it costs one line per file and it protects the measure of runs 7 and 8.

**I will do this unless you say no**

- I put everything in one unit: the test and the three texts. These are four small additions, so one unit is enough, with one saved failure and one commit.
- I add the sentences at the end of step 2 of the implementer prompt, as a new bullet after the bullet about the stuck report in the escalation prompt, and at the end of step 5 of the code map guide. I add no numbered step, because the prompt and its test point to "step 7" by its number.
- The test does not check that the other prompts lack the sentences. The ticket does not ask for it, and it would be a new rule.

**I checked it myself**

I ran the wording check again on the three drafted lines, and it found no problem at any of the three places.

**Good to know**

- In Claude Code, when one shell call of a batch fails, the other calls of the same batch can be cancelled. A grep that finds nothing exits with 1, so this hits batches of searches more than batches of file reads.
- The escalation implementer will read the sentences twice, in its own prompt and in the implementer prompt that it follows. The ticket asks for both places, so this is expected.
- The measure of runs 7 and 8 counts grouped calls for each family of agents. The code map is one phase among many in the main conversation, so its effect will only show if the measure looks at that phase on its own.

#### Details

The question about the third sentence in the test is blocking, because the answer changes what the test of this ticket checks. No test can answer it, so the user decides. Scope item 3 of the ticket and the decision recorded as an assumption ("checks only the first two sentences") fix the check to two sentences. The draft question 3 of the question round recommended the same. I disagree with that part only. The third sentence varies by place, which is probably why the ticket left it out, but a check per file is still one line: the two implementer prompts must contain "Keep reading this way until the unit is done." and the guide `code-map.md` must contain "Keep reading this way until the map is done.". The conclusion of #210 (point 4 of its recommendations, quoted in "Code mapping" under "Governing decisions") asks to watch the grouping in long sessions, which is the case the third sentence addresses. The ticket #226 rewrites the steps of `cstack/skills/resolve-issue/agents/implementer.md` and is told to keep the sentences, but nothing enforces that except this test. The specification says that US-5 measures the effect of the sentences (`docs/projects/prove-the-ticket-at-the-push.md`, line 72), so a lost sentence would skew runs 7 and 8 without anyone noticing. If nobody decides, the plan follows the ticket and checks two sentences, and the work is still correct for this ticket.

Putting the work in one unit is non-blocking. The change is one test case and three one-line additions. Two units would force the second unit's case to fail first after the first unit is committed, in the same test file, which adds steps and no safety. The default is one unit whose files are `cstack/test/prompts.test.ts`, `cstack/skills/resolve-issue/agents/implementer.md`, `cstack/skills/resolve-issue/agents/implementer-escalation.md` and `cstack/guides/resolve-issue/code-map.md`.

The places of the sentences are non-blocking, and I agree with the draft questions 1 and 2. A new numbered step in `implementer.md` would shift step 7, which line 55 of that prompt names twice ("as step 7 says") and which `cstack/test/prompts.test.ts` checks on line 167. The escalation prompt reads the implementer prompt in full and follows it (`implementer-escalation.md`, line 12), and its stuck-report bullet is line 15. Step 5 of `cstack/guides/resolve-issue/code-map.md` is line 23, and the block of mandatory steps on lines 1 to 4 stays untouched.

Leaving out a check that the other prompts lack the sentences is non-blocking. I agree with the draft question 3 on this part. AC2 of US-3 (`docs/projects/prove-the-ticket-at-the-push.md`, line 72) says that no other prompt or guide gets the sentences in this project, but the ticket does not ask for a test of it. A scan of every prompt and guide would be a permanent rule that outlives the project.

I checked the wording myself. I wrote the three drafted lines (step 2 of the implementer prompt with the three sentences appended, the new bullet of the escalation prompt, and step 5 of the code map guide with the three sentences appended) into drafts outside the worktree. I ran `node cstack/scripts/check-wording.ts <draft> <place>` from the repository root for each place on 2026-12-14. Each run printed "No problem found by: the values that the settings own, the rule against starting Orca workers, the scan of command mentions." and exited with 0. This confirms the draft question 4. `cstack/test/e2e/chain.ts` names neither the implementer prompts nor `code-map.md`, and `skill-size.test.ts` counts only `SKILL.md` and `ticket.md`.

The risk of cancelled batches comes from Claude Code, not from this repository. When a shell call in a group of parallel tool calls exits with an error, Claude Code can cancel the other calls of that group, and each of them returns a cancellation message instead of its output. `grep` exits with 1 when it finds nothing, so a batch of searches where one search is empty can lose the others. The agent then repeats them, which costs calls instead of saving them. The fixed words of the sentences speak of "files or line ranges", so file reads are the main target. Nothing to change in this ticket, because US-3 fixes the words. The measure of US-5 may want to count cancelled calls if the share of grouped calls looks low.

The escalation implementer gets the sentences in its own bullet and in `implementer.md`, which it reads in full (`implementer-escalation.md`, line 12). AC1 of US-3 (`docs/projects/prove-the-ticket-at-the-push.md`, line 71) names both prompts, so the duplicate is intended and costs a few dozen tokens.

The specification says that US-5 measures the share of grouped calls for each family of agents (`docs/projects/prove-the-ticket-at-the-push.md`, line 178). The code map guide is read by the main conversation, which runs many other phases that do not get the sentences, so a share over the whole main conversation would dilute the effect of the guide. The code explorers of step 6 (`code-map.md`, line 24) have their own prompt, which does not read the guide (`cstack/skills/resolve-issue/agents/code-explorer.md`, line 9), so they do not get the sentences either, as AC2 wants. This does not change this ticket. It is worth a line in the comment that the documentation phase leaves for the ticket that releases and measures the new version, so that it measures the code map phase on its own.

I checked security and authorization, data model lock-in, scale and performance, failure modes and rollback, user-facing edge cases, operations and cost, and reversibility, and found nothing: the change adds prose to two prompts and one guide, plus one test case, and a revert removes it.

### Open questions and answers

The ticket, the epic and the specification answer almost everything. The words of the sentences are fixed, the three places are named, and the test is named. I found no question that needs the user's answer before the plan. The points below had an obvious default, so each one is written in `## Decisions` as an assumption not asked.

1. Where do the sentences go in `implementer.md`? Non-blocking. Recommended answer: at the end of step 2, on the same line. A new numbered step would shift steps 3 to 9. Line 55 of the prompt and line 167 of `prompts.test.ts` point to "step 7" by its number, so a shift would break both.
2. Where do the sentences go in `implementer-escalation.md`? Non-blocking. Recommended answer: a new bullet after line 15, as the ticket says. The escalation implementer also reads `implementer.md` in full, so it will read the sentences twice. The ticket asks for both places, so that is intended.
3. Does the new check also cover the adapted third sentence? The advisor made this Blocking question 1, because the answer changes what the test checks. My first draft recommended no, as the scope of the ticket says. The advisor recommends yes.
4. Does the new check also cover the absence of the sentences from the other prompts and guides (AC2 of US-3 in the specification)? Non-blocking. Recommended answer: no. The scope of the ticket does not ask for it, and a check of the absence would be a new rule that nobody asked for. It goes to the user as an item that I do unless they say no.
5. Does the whole change fit in one unit? Non-blocking. Recommended answer: yes, one unit with the test and the three texts. It goes to the user as an item that I do unless they say no.
6. Do the new words pass the wording checks? I checked it. I wrote each new line into a draft outside the worktree and ran `node cstack/scripts/check-wording.ts <draft> <place>` for the three places, on 2026-12-14. Each run printed "No problem found by: the values that the settings own, the rule against starting Orca workers, the scan of command mentions." and exited with 0. `skill-size.test.ts` counts only `SKILL.md` and `ticket.md`, so it does not read these files.

No question goes to someone else.

The user answered on 2026-12-14, through the coordinator, and picked the recommended option of each question. Question 3 is Blocking question 1, answered "Vérifier les trois phrases (recommandé)". Question 5 got "Oui, une seule unité (recommandé)". Questions 1 and 2 got "Oui, ces emplacements (recommandé)". Question 4 got "D'accord, pas de ce test (recommandé)". Question 6 got "C'est bon (recommandé)".

### Architecture options

No real choice remained after the question round, so no blueprint was drawn.
- 2026-12-14, executor run 1: built unit 1 with one implementer (commit a422fb3), no escalation. Failing and passing runs are saved.
- 2026-12-14, executor run 1, later: reviewed, documented, wrote the briefing and drafted the pull request. Returned a done report.
