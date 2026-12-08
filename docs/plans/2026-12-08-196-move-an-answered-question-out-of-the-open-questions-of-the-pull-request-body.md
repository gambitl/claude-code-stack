# Plan: #196 — C1-6: Move an answered question out of the open questions of the pull request body

Format: cstack-plan/2
Written by: cstack 0.5.0
Date: 2026-12-08
Ticket: https://github.com/gambitl/claude-code-stack/issues/196
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/run-lessons-into-checks.md`), ADRs in `docs/decisions/`
Branch: gambitl/answered-question-move
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-08T09:39:32+01:00
Ready for review at: 2026-12-08T09:57:44+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Since #190, a worker writes a late answer under its question in the drafted pull request body. But the question stays under the heading of the open questions. This ticket moves an answered question out of that heading.

- **What the title means**: A run of `resolve-issue` drafts the body of its pull request before it publishes. The questions that can wait go under the heading "Open questions, not needed for this pull request". When the user answers one of them before the retrospective is committed, #190 makes the worker write the answer under that question.
- **Why we are doing it**: The pull request then shows an answered question under a heading that says it is open. A reader cannot tell at a glance which questions still need an answer. The user asked for this follow-up on 2026-12-08, through the coordinator, after the build of #190.
- **For the user**: The heading of the open questions lists only the questions that are still open. When none is left, the heading disappears.

**Goal.** This ticket makes the worker move an answered question out of the heading of the open questions in the drafted pull request body, and remove the heading when no open question is left.

### Where things are today (read first)

The line numbers below come from the branch of #190. Read the files again on `main` after #190 merges.

* **The late answer**: `cstack/guides/resolve-issue/coordinator-questions.md`, line 58. It tells the worker to write the answer next to its question in the plan file and "under the same question in the drafted pull request body too", then to commit the plan file alone.
* **The heading**: `cstack/guides/resolve-issue/ready.md`, line 19. It adds the heading "Open questions, not needed for this pull request" only when non-blocking questions stay open, and leaves it out when there is none.
* **The plan guide**: `cstack/guides/resolve-issue/plan.md`, line 57, and the template `cstack/skills/resolve-issue/templates/plan.md`, line 108, say that the non-blocking questions go under that heading.
* **The settled decision**: `cstack/skills/resolve-issue/settled-decisions.md`, line 39. A non-blocking question appears in the pull request only under that heading, after the user has seen it.
* **The tests**: `cstack/test/guides/orca-worker.test.ts` checks the sentences of `coordinator-questions.md`.

### Scope

1. Change line 58 of `coordinator-questions.md`. When an answer arrives before the retrospective commit, the worker moves the question and its answer out of the heading of the open questions in the drafted pull request body. When no open question is left, it removes the heading.
2. Decide where the answered question goes in the pull request body. This is a blocking question for the user, because the settled decision of line 39 names only the heading of the open questions.
3. Keep the answer next to its question under `## Non-blocking questions` in the plan file, as today.

### Acceptance (TDD)

* `cstack/test/guides/orca-worker.test.ts`: write first the check of the new sentence of item 1. See it fail, then pass.
* `node cstack/scripts/check-wording.ts` passes on each new sentence.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: S** · Blocked by: #190 · Feeds: none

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

The block names three ADR candidates: ADR-RLC-A (version 3 of the plan format, created by #169), ADR-RLC-B (how the independent reviewer hands its result to the run, created by #166) and ADR-RLC-C (where a comment that needs the pull request link waits, created by #168). None of them exists yet in `docs/decisions/`.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

none

## Dependencies

clear

## Code mapping

**Entry point.** The sentence to change is the second sentence of line 58 of `cstack/guides/resolve-issue/coordinator-questions.md` on `main`. Line 58 is the same on `main` as on the branch of #190. It is the third paragraph of the section "Questions after the build that can wait". Today it says: "Write it under the same question in the drafted pull request body too." The first sentence of that paragraph writes the answer under `## Non-blocking questions` in the plan file, and the last two sentences commit the plan file alone with a `docs` commit. Scope item 3 keeps both as they are.

**What the drafted body is.** The `ready` phase drafts the pull request body inside the plan file, under `## Pull request`, in a fenced block. Line 19 of `cstack/guides/resolve-issue/ready.md` adds the heading "Open questions, not needed for this pull request" only when non-blocking questions stay open. It says in one sentence that the pull request can be merged without their answers, and it leaves the heading out when no question stays open. The run of #190 wrote that heading as a level-2 heading inside the body.

**Timing.** The phases run in this order: `after-build-questions`, `ready`, `retro`, `publish` (`cstack/src/phases.ts`, lines 150 to 157). So an answer that reaches the worker before the retrospective commit finds the body already drafted, and `cstack publish` pushes that body later. The worker sends the questions that can wait after the done report, as line 89 of `cstack/guides/resolve-issue/plan.md` says.

**Tests.** `cstack/test/guides/orca-worker.test.ts` has a describe block "the guide coordinator-questions" (line 183). Its case "records an answer that arrives before the retrospective commit in the plan file and the drafted body and commits it at once" (line 321) checks the sentence "Write it under the same question in the drafted pull request body too." (line 326). Replacing that sentence breaks this case. So the unit that changes it needs a `- Changes test:` line for this case. The file has the helpers `section()` and `between()`, which cut a section or a range of lines out of a guide. `cstack/test/guides/phases-have-guides.test.ts` also reads `coordinator-questions.md`, but only to check that the guide exists.

**No code reads the heading.** A search of `cstack/src`, `cstack/test`, `cstack/skills` and `cstack/guides` finds the words "Open questions, not needed for this pull request" only in four places of prose. These are `ready.md` line 19, `plan.md` line 57, the plan template line 108 and `settled-decisions.md` line 39. No test checks them, and no `cstack` command parses the body.

**Governing decisions.** `cstack/skills/resolve-issue/settled-decisions.md` line 39 says: "A non-blocking question appears in the pull request only under the heading "Open questions, not needed for this pull request", after the user has seen it". A new place for an answered question in the body changes what this settled decision says. That is why scope item 2 is a blocking question. Line 42 of the same file records the relay of the coordinator, settled on 2026-12-07. The run of #190 decided, through blocking question 2 of its plan, that the worker writes an early answer under its question in the drafted body, in the same commit as the plan file. Its CTO advisor and its non-blocking question then proposed this ticket. The guides hold no `WHY:` or `DECISION:` comment.

**Files that other tickets of the wave change.** #164 changes `ready.md` and the plan template, and #197 changes the plan template after #164. No ticket of the wave changes `settled-decisions.md`, `plan.md` or `coordinator-questions.md`. So a change to `ready.md` or to the template would collide with #164. A change to `settled-decisions.md` would collide with no ticket of the wave.

**History and risk.** `coordinator-questions.md` has four commits, all from #187 and #190. It changes together with `orca-worker.test.ts` every time, and once with `settled-decisions.md`. The risk is low, because the change is one or two sentences of prose and their test. One risk is a wording test that scans every guide: `node cstack/scripts/check-wording.ts` covers four of them, and the plan runs it on each new sentence.

**Specification page.** `docs/projects/run-lessons-into-checks.md` holds US-10 at line 154, "an Orca worker sends each stop to the coordinator". Its acceptance line AC5 (#190) is at line 164. The document phase may add one acceptance line for #196 there.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The guide tells the worker to write an early answer under its question in the drafted pull request body. Source: `cstack/guides/resolve-issue/coordinator-questions.md`, line 58: "Write it under the same question in the drafted pull request body too."
- The `ready` phase adds the heading of the open questions only when non-blocking questions stay open, and leaves it out when none is left. Source: `cstack/guides/resolve-issue/ready.md`, line 19: "When non-blocking questions stay open, add one heading, "Open questions, not needed for this pull request""
- Under that heading, the `ready` phase writes one sentence that says the pull request can be merged without the answers. Source: `cstack/guides/resolve-issue/ready.md`, line 19: "Say in one sentence that it can be merged without their answers."
- The settled decision names only the heading of the open questions as the place of a non-blocking question in the pull request. Source: `cstack/skills/resolve-issue/settled-decisions.md`, line 39: "A non-blocking question appears in the pull request only under the heading"
- The `publish` phase starts only after the `ready` and `retro` phases, so the drafted body exists before an early answer arrives and is pushed after it. Source: `cstack/src/phases.ts`, line 157: "phase("publish", "12", EXEC, ["ready", "retro"], { start: publishStart }),"
- The worker sends the questions that can wait after the done report, when the body is already drafted. Source: `cstack/guides/resolve-issue/plan.md`, line 89: "When this session is an Orca worker, also send them to the coordinator as `cstack guide coordinator-questions` says, then go on without waiting."
- An existing case checks the sentence that writes the answer under its question in the drafted body. Source: `cstack/test/guides/orca-worker.test.ts`, line 326: "expect(t).toContain("Write it under the same question in the drafted pull request body too.");"
- The drafted body ends with the closing reference that the tracker understands, after the plan file path. Source: `cstack/guides/resolve-issue/ready.md`, line 17: "It ends with the closing reference that the tracker understands"
- The heading of the open questions uses the forge's own word, so it says "merge request" on GitLab. Source: `cstack/guides/resolve-issue/ready.md`, line 19: "and use the forge's own word, "merge request" on GitLab"

## Decisions

- This run builds on #190, which is merged. The line numbers of the ticket come from the branch of #190. Read the guide `coordinator-questions.md`, the guides `ready.md` and `plan.md`, the template of the plan and `settled-decisions.md` again on `main` before the plan. (2026-12-08, from the brief of the run)
- This run changes a guide that it follows. The run follows the guide that `cstack` 0.5.0 installed, not the one that it changes. So the changed guide applies to the runs after the next release, not to this one. (2026-12-08, from the brief of the run)
- Four other tickets run at the same time in their own worktrees. #164 changes the guide `ready.md`, `cstack/src/phases.ts` and the template of the plan. #167 changes the guide `publish.md`. #176 changes the messages about leftover markers. #195 changes the eval cases. #197 waits for #164, and it changes the template of the plan too. (2026-12-08, from the brief of the run)
- Change only `cstack/guides/resolve-issue/coordinator-questions.md` and its test, unless the plan shows that another file needs a change. Then the plan names the ticket that also changes that file. (2026-12-08, from the brief of the run)
- Several tickets of the wave may change `README.md` or a specification page. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-08, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-08, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-08, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. It runs four of the wording checks of the test suite. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-08, from the brief of the run)
- The installed `cstack` is 0.5.0. Follow the installed skill and the guides that `cstack next` prints. Every helper starts as a Claude Code sub-agent, and the units run one after the other. (2026-12-08, from the brief of the run)
- `cstack` 0.5.0 enforces guards by itself. A hook refuses `git stash`, `git commit --amend`, `git clean`, `git restore .`, `git checkout .` and `git reset --hard` for everyone. It refuses `git push` except for the executor, and `git add` and `git commit` for the implementers. It refuses any direct change to the run records under `<git dir>/cstack`, and it asks the user when the hook itself fails. `cstack next` refuses to start the build until the hook has written its trace. `cstack unit green` checks a test that changed after `cstack unit red` with two extra runs. `cstack publish` runs the old version of each test that the branch changed, on the final code, before it pushes. A unit can declare an intended change of an existing test with a `- Changes test:` line, and the approval gate asks each one as its own question. (2026-12-08, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator with `orca orchestration ask`, and write it in the retrospective with the tag `[guard]`. The retrospective also lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. (2026-12-08, from the brief of the run)
- Never start an Orca worker for a helper. Never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-08, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-08, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. Never change `.cstack/settings.json` in this branch. (2026-12-08, from the brief of the run)
- The plan file is in format `cstack-plan/2`. (2026-12-08, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once with `orca orchestration ask`, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. The coordinator turns each problem into a ticket. (2026-12-08, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-08, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-08, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-08, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-08, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-08, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-08, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-08, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead, because the auto mode of Claude Code holds such a call for a permission that nobody sees. (2026-12-08, from the brief of the run)
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. (2026-12-08, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-08, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says. The stops are the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop, as that guide says. Never answer a question of the user yourself. (2026-12-08, from the brief of the run)
- Orca may wake the run with an automatic message that says the coordinator stopped without answering. That message is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-08, from the brief of the run)
- When this run must tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of Orca's preamble. (2026-12-08, from the brief of the run)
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
- The answer stays next to its question under `## Non-blocking questions` in the plan file, with its source and its date, as line 58 of `coordinator-questions.md` says today. The worker still commits the plan file alone with a `docs` commit, at once. Unit 1 keeps these sentences word for word, so the existing case "the guide coordinator-questions > records an answer that arrives before the retrospective commit in the plan file and the drafted body and commits it at once" stays green and does not change. (2026-12-08, from scope item 3 of the ticket)
- When an answer reaches the worker before it commits the retrospective, the worker moves the question and its answer out of the heading of the open questions in the drafted pull request body. It puts them under a second heading, "Answered questions, not needed for this pull request". That heading goes after the whole section of the open questions, which ends with its last question. Unit 1 builds this, with the case "the guide coordinator-questions > moves an answered question to the heading of the answered questions in the drafted body". The review fix 16775d7 changed the first words, "right after the heading of the open questions", because they put the new heading inside that section. After the build, the user picked "Oui, garder (Recommandé)", which stands for the option "Oui, je garde la correction (recommandé) : le guide garde « after the whole section of the open questions », et j'aligne la ligne de décision du plan." (2026-12-08, the user, through the coordinator)
- Line 39 of `cstack/skills/resolve-issue/settled-decisions.md` names the heading of the answered questions too, so that the settled decision stays true. No ticket of the wave changes that file. Unit 2 builds this, with the case "the guide coordinator-questions > settled-decisions.md names the heading of the answered questions next to the heading of the open questions". (2026-12-08, the user, through the coordinator)
- When no question stays under the heading of the open questions, the worker removes that whole section from the drafted body. The section holds the heading and the sentence under it that says the pull request can be merged without their answers, because `ready.md` writes that sentence with the heading. The review fix 16775d7 changed the first words, "remove that heading and the sentence under it", and the user kept that correction after the build. Unit 1 builds this, with the case "the guide coordinator-questions > removes the heading of the open questions and the sentence under it when no question stays open". The user picked "Elle disparaît (Recommandé)", which stands for the option "Oui, elle disparaît avec le titre (recommandé) : la description ne garde que le titre des questions répondues." (2026-12-08, the user, through the coordinator)
- When the worker removes the heading of the open questions, the line with the plan file path and the closing reference, such as `Fixes #<n>`, stay at the end of the body. The new sentence of the guide says so. Unit 1 builds this, with the case "the guide coordinator-questions > keeps the plan file path and the closing reference at the end of the body". The user picked "Oui, la phrase le dit (Recommandé)", which stands for the option "Oui, la phrase le dit (recommandé) : le nouveau test vérifie aussi cette phrase." (2026-12-08, the user, through the coordinator)
- The new sentence names the heading of the open questions by its role, not by its exact GitHub text, because `ready.md` writes "merge request" in it on GitLab. The heading of the answered questions uses the forge's own word too. Unit 1 builds this, with the case "the guide coordinator-questions > names the heading of the open questions by its role and uses the forge's own word in the new heading". The user picked "Par son rôle (Recommandé)", which stands for the option "Oui, par son rôle, avec le mot de la forge (recommandé) : la règle marche sur GitHub comme sur GitLab." (2026-12-08, the user, through the coordinator)
- Only `cstack/guides/resolve-issue/coordinator-questions.md`, its test `cstack/test/guides/orca-worker.test.ts` and `cstack/skills/resolve-issue/settled-decisions.md` change. The guides `ready.md` and `plan.md` and the plan template do not change, because the answer arrives after the `ready` phase drafted the body. This keeps this branch away from the files of #164 and #197. The user picked "Oui, sans changement (Recommandé)", which stands for the option "Oui, seul `coordinator-questions.md` change, plus `settled-decisions.md` si tu choisis un nouveau titre (recommandé) : aucun conflit avec #164 ni #197." (2026-12-08, the user, through the coordinator)
- #197 is not running yet, because it waits for #164. The follow-up for a session that is not an Orca worker is not decided. It stays a non-blocking question of this plan, and the coordinator asks the user at the end of the run. (2026-12-08, from the coordinator)
- The two cases "the guide coordinator-questions > moves an answered question to the heading of the answered questions in the drafted body" and "the guide coordinator-questions > removes the heading of the open questions and the sentence under it when no question stays open" change as the review fix 16775d7 changed them. `cstack publish` may push with these two changed cases. The user picked "Oui, accepter (Recommandé)", which stands for the option "Oui, j'accepte les deux changements (recommandé) : je relance `cstack publish`, qui ouvre la pull request." (2026-12-08, the user, through the coordinator)
- The user approved the plan at the approval gate. The user picked "Je valide le plan (Recommandé)", which stands for the option "Oui, je valide le plan (recommandé) : je lance la construction des deux unités." (2026-12-08, the user, through the coordinator)

## Architecture

The change is small: one paragraph of one guide, one sentence of the settled decisions, and five new cases in one test file. No new decision since the question round.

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

### Unit 1: move an answered question to its own heading in the drafted body
- Files: `cstack/guides/resolve-issue/coordinator-questions.md`, `cstack/test/guides/orca-worker.test.ts`
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > moves an answered question to the heading of the answered questions in the drafted body
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > removes the heading of the open questions and the sentence under it when no question stays open
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > keeps the plan file path and the closing reference at the end of the body
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > names the heading of the open questions by its role and uses the forge's own word in the new heading
- Changes test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > moves an answered question to the heading of the answered questions in the drafted body — the review fix 16775d7 says that the new heading goes after the whole section of the open questions, not right after its heading
- Changes test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > removes the heading of the open questions and the sentence under it when no question stays open — the review fix 16775d7 says that the whole section of the open questions is removed, not only its heading and one sentence
- Minimum code: in `cstack/guides/resolve-issue/coordinator-questions.md`, section "Questions after the build that can wait", replace the paragraph that starts "When an answer reaches you before you commit the retrospective," with the two paragraphs given below, word for word.
- Refactor: none
- Commit message: fix(skill): move an answered question to its own heading in the drafted pull request body
- Depends on: none

The paragraph to replace is the third paragraph of the section, line 58 on `main`. The paragraph that starts "When an answer reaches you after you commit the retrospective," stays as it is, after the new text. The two new paragraphs are these:

```markdown
When an answer reaches you before you commit the retrospective, write it next to its question under `## Non-blocking questions`, with its source and its date. Write it under the same question in the drafted pull request body too.

In that body, the `ready` phase put the question under the heading of the open questions. Move the question and its answer from there to the heading "Answered questions, not needed for this pull request". When that heading is not there yet, add it right after the heading of the open questions. Use the forge's own word in it, as the heading of the open questions does. When no question stays under the heading of the open questions, remove that heading and the sentence under it. Keep the plan file path and the closing reference at the end of the body. Then commit the plan file alone with a `docs` commit, at once. `cstack publish` refuses to push while the plan file has uncommitted changes.
```

The four new cases go at the end of the block `describe("the guide coordinator-questions", ...)` in `cstack/test/guides/orca-worker.test.ts`, after the case "makes no commit for an answer after the retrospective commit and tells the coordinator that it came too late". Each case reads the guide inside the case with the existing `text()` helper.

The case "moves an answered question to the heading of the answered questions in the drafted body" checks the three sentences "In that body, the `ready` phase put the question under the heading of the open questions.", "Move the question and its answer from there to the heading "Answered questions, not needed for this pull request"." and "When that heading is not there yet, add it right after the heading of the open questions.".

The case "removes the heading of the open questions and the sentence under it when no question stays open" checks the sentence "When no question stays under the heading of the open questions, remove that heading and the sentence under it.".

The case "keeps the plan file path and the closing reference at the end of the body" checks the sentence "Keep the plan file path and the closing reference at the end of the body.".

The case "names the heading of the open questions by its role and uses the forge's own word in the new heading" checks the sentence "Use the forge's own word in it, as the heading of the open questions does.". In the same case, it checks that the guide does not hold the text "Open questions, not needed for this pull request", because the guide names that heading by its role.

The existing case "records an answer that arrives before the retrospective commit in the plan file and the drafted body and commits it at once" checks three sentences that the new text keeps word for word. They are "When an answer reaches you before you commit the retrospective, write it next to its question under `## Non-blocking questions`, with its source and its date.", "Write it under the same question in the drafted pull request body too." and "Then commit the plan file alone with a `docs` commit, at once.". So that case stays green and does not change. The same holds for the case "sends the questions after the build that can wait with one ask and goes on at once", whose sentence stays in the next paragraph.

`node cstack/scripts/check-wording.ts` passed on the two paragraphs, with `cstack/guides/resolve-issue/coordinator-questions.md` as the place. The only command that they mention in inline code is `cstack publish`, which the guide already names, so `cstack/test/e2e/chain.ts` sees no change. `skill-size.test.ts` counts only `SKILL.md` and `ticket.md`, which no unit changes.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "an Orca worker sends each stop to the coordinator > questions.md sends the stop to the coordinator as the guide coordinator-questions says", "an Orca worker sends each stop to the coordinator > plan.md sends the stop to the coordinator as the guide coordinator-questions says", "an Orca worker sends each stop to the coordinator > dependencies.md sends the stop to the coordinator as the guide coordinator-questions says", "an Orca worker sends each stop to the coordinator > questions.md counts a message of the coordinator only when it quotes the user's choice", "an Orca worker sends each stop to the coordinator > plan.md counts a message of the coordinator only when it quotes the user's choice", "an Orca worker sends each stop to the coordinator > dependencies.md counts a message of the coordinator only when it quotes the user's choice", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 1", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 2", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 3", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 4", and 6 more.

### Unit 2: name the heading of the answered questions in the settled decision
- Files: `cstack/skills/resolve-issue/settled-decisions.md`, `cstack/test/guides/orca-worker.test.ts`
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > settled-decisions.md names the heading of the answered questions next to the heading of the open questions
- Changes test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > moves an answered question to the heading of the answered questions in the drafted body — the review fix 16775d7 says that the new heading goes after the whole section of the open questions, not right after its heading
- Changes test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > removes the heading of the open questions and the sentence under it when no question stays open — the review fix 16775d7 says that the whole section of the open questions is removed, not only its heading and one sentence
- Minimum code: in `cstack/skills/resolve-issue/settled-decisions.md`, section "Settled decisions", add one sentence at the end of the line that starts "- Blocking questions are answered before the plan", line 39 on `main`. The sentence is given below, word for word. The rest of that line does not change.
- Refactor: none
- Commit message: fix(skill): name the heading of the answered questions in the settled decision on questions
- Depends on: 1

The sentence to add, after "and the plan from being built on an unanswered question.", with one space before it:

```markdown
Since 2026-12-08, an Orca worker moves a non-blocking question to a second heading, "Answered questions, not needed for this pull request", when the user answers it before the retrospective commit.
```

The new case goes at the end of the block `describe("the guide coordinator-questions", ...)`, after the cases of unit 1. It reads the file inside the case with the existing `settled()` helper. It finds the line that starts with "- Blocking questions are answered before the plan". It checks that this line still holds the text "A non-blocking question appears in the pull request only under the heading "Open questions, not needed for this pull request"", and that it holds the new sentence word for word.

`node cstack/scripts/check-wording.ts` passed on the sentence, with `cstack/skills/resolve-issue/settled-decisions.md` as the place. No other test reads that line, and the existing case "settled-decisions.md records the relay of the coordinator and its limit" reads another line of the same section.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "an Orca worker sends each stop to the coordinator > questions.md sends the stop to the coordinator as the guide coordinator-questions says", "an Orca worker sends each stop to the coordinator > plan.md sends the stop to the coordinator as the guide coordinator-questions says", "an Orca worker sends each stop to the coordinator > dependencies.md sends the stop to the coordinator as the guide coordinator-questions says", "an Orca worker sends each stop to the coordinator > questions.md counts a message of the coordinator only when it quotes the user's choice", "an Orca worker sends each stop to the coordinator > plan.md counts a message of the coordinator only when it quotes the user's choice", "an Orca worker sends each stop to the coordinator > dependencies.md counts a message of the coordinator only when it quotes the user's choice", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 1", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 2", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 3", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 4", and 6 more.

## Documentation duties

- README: does not apply. No command, option or output of `cstack` changes.
- Specification page: applies, written to `docs/projects/run-lessons-into-checks.md`. US-10 gets one acceptance line for #196, after AC5. It says that an Orca worker moves a question that the user answers before the retrospective commit to the heading of the answered questions, and removes the heading of the open questions when none is left.
- Ticket comment: applies, written to #196, as the documentation phase says.
- Dependent tickets: does not apply, because the ticket feeds no other ticket.
- Decision record: does not apply. The choice amends a settled decision of the skill, which unit 2 writes into `cstack/skills/resolve-issue/settled-decisions.md`, and the epic names no decision record for this ticket.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: Where an answered question goes in the drafted body
An answer to a question that can wait reaches the worker before it commits the retrospective. The worker moves the question and its answer out of the heading "Open questions, not needed for this pull request" of the drafted pull request body. Where does that question go in the body?
- For: the user, as the maintainer of cstack
- Answer: under a second heading, "Answered questions, not needed for this pull request", placed right after the heading of the open questions, or in its place when that heading goes. Line 39 of `settled-decisions.md` names this second heading too. The user picked "Second titre (Recommandé)", which stands for the option "Sous un second titre « Answered questions, not needed for this pull request » (recommandé) : il se place juste après le titre des questions ouvertes, ou à sa place quand ce titre disparaît, et la ligne 39 de `settled-decisions.md` nomme aussi ce titre." (2026-12-08, the user, through the coordinator)

### Question 2: The review fix changes two cases of unit 1
`cstack publish` found that two cases of unit 1 fail on the final code. The review fix 16775d7 changed the words of the guide on purpose, because the first wording put the new heading inside the section of the open questions. The first case is "the guide coordinator-questions > moves an answered question to the heading of the answered questions in the drafted body". It used to check "When that heading is not there yet, add it right after the heading of the open questions." and now checks "When that heading is not there yet, add it after the whole section of the open questions, which ends with its last question." The second case is "the guide coordinator-questions > removes the heading of the open questions and the sentence under it when no question stays open". It used to check "remove that heading and the sentence under it." and now checks "remove that whole section." Do you accept that these two cases change? Answer "Yes" to accept.
- For: the user, as the maintainer of cstack
- Answer: Yes. The user accepts that the two cases change. The user picked "Oui, accepter (Recommandé)", which stands for the option "Oui, j'accepte les deux changements (recommandé) : je relance `cstack publish`, qui ouvre la pull request." (2026-12-08, the user, through the coordinator)

### Question 3: The same two changed cases, seen in unit 2
`cstack publish` also runs the old cases in the version of unit 2 (commit 333c703), because unit 2 touches the same test file. The two cases fail there for the same reason as in question 2: the review fix 16775d7 changed the words of the guide on purpose. The first case is "the guide coordinator-questions > moves an answered question to the heading of the answered questions in the drafted body". It used to check "When that heading is not there yet, add it right after the heading of the open questions." and now checks "When that heading is not there yet, add it after the whole section of the open questions, which ends with its last question." The second case is "the guide coordinator-questions > removes the heading of the open questions and the sentence under it when no question stays open". It used to check "remove that heading and the sentence under it." and now checks "remove that whole section." Unit 2 declares both cases with a `- Changes test:` line. Do you accept that these two cases change? Answer "Yes" to accept.
- For: the user, as the maintainer of cstack
- Answer: open

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes: the branch changes the guide coordinator-questions.md, the settled-decisions.md line on non-blocking questions, and their cases in orca-worker.test.ts. No code reads the two headings (searched cstack/src). Older plans repeat the open-questions heading as history. ready.md, plan.md and the plan template describe the draft before any answer, so they stay correct.

Review findings. Correctness and conventions both found that "right after the heading of the open questions" could put the new heading above the sentence and the questions that stay open. Fixed in a fix commit: the guide now says to add it after the whole section of the open questions, and to remove that whole section when no question stays open. The test changed with it. Security and simplicity found nothing. Follow-up, not fixed: plan.md line 57 and the plan template still say a non-blocking question appears only under the open heading, but settled-decisions.md now carries the exception. Full typecheck and npm test passed (122 files, 2357 tests) before the fix, and the two touched test files passed after it.

Independent review: no change to the branch, and no bug found. Full typecheck and npm test passed. Judgment calls for the pull request body: (1) line 39 of settled-decisions.md still says "only under" the open heading and the next sentence adds the exception, which could read as a contradiction; (2) plan.md line 57 and the plan template still name only the open heading, left for their own tickets; (3) the plan's decision says the answered heading goes "right after the heading of the open questions", while the guide now says "after the whole section of the open questions" to avoid splitting that section.

## Briefing

The branch does what the ticket asked, and the full test suite passed. When the user answers a question that can wait before the retrospective commit, the worker now moves that question out of the open questions of the drafted pull request body. It goes under a new heading, "Answered questions, not needed for this pull request". When no open question is left, the whole open section goes, and the plan file line and `Fixes #<n>` stay at the end. The settled decision on questions names the new heading, and five new test cases check the new sentences. Beyond your usual review and merge, you have nothing to do.

**What to watch**

- The new rule applies only after the next release of cstack, because this run followed the guide of 0.5.0. The first worker that gets an early answer is the real test. Check in its pull request that `Fixes #<n>` is still the last line, because nothing in cstack checks that the closing reference survives.
- The guide says nothing about an answer that asks for a change to the code. The worker would file it under "not needed for this pull request" and publish without the change. This gap exists since the ticket that writes a late answer into the body (#190).
- The settled decision now says that a question appears "only under" the open heading, and the next sentence adds the exception. I would leave it like that, as the amendment on the line just above it does.

**What changed since the plan**

- You chose to put the new heading "right after the heading of the open questions". The review showed that this would put it between the open heading and its own questions. The guide now says "after the whole section of the open questions", which is what you meant. The decision line in the plan file still has the old words.

### Details

The build matches the plan. Unit 1 (commit 0a987e7) replaced the paragraph on an early answer in `cstack/guides/resolve-issue/coordinator-questions.md` with two paragraphs, now lines 58 and 60. Unit 2 (commit 333c703) added one sentence at the end of line 39 of `cstack/skills/resolve-issue/settled-decisions.md`. The fix commit 16775d7 changed the placement sentence after the review. Five new cases sit at the end of the block "the guide coordinator-questions" in `cstack/test/guides/orca-worker.test.ts`, lines 340 to 378. The existing case on an early answer still finds its three sentences, so it did not change. The review log records a full `npm test` and typecheck before the fix, and the independent review ran them again on the final branch.

Blocking question 1, where an answered question goes, is resolved: the second heading, as the user chose. Points 2, 5 and 6 of the question round are built and tested. The sentence under the open heading now goes with the whole section, and the case "removes the heading of the open questions and the sentence under it when no question stays open" checks the sentence "When no question stays under the heading of the open questions, remove that whole section.". Its title still speaks of the sentence, which is harmless. Point 3 held: `ready.md`, `plan.md` and the plan template did not change. Point 7, the follow-up for a session that is not an Orca worker, stays open under `## Non-blocking questions`.

The placement changed after the review, and the user should know it. The decision of the plan says that the answered heading goes "right after the heading of the open questions". Read literally, that puts it above the sentence of `ready.md` line 19 and above the questions that stay open, which splits the open section. The correctness and conventions reviewers both found this. The guide now says, at line 60: "When that heading is not there yet, add it after the whole section of the open questions, which ends with its last question.". This keeps the intent of the user's answer, which was to keep the two groups side by side. The decision line under `## Decisions` was not rewritten, so a later reader may see a gap between the decision and the guide. If nobody objects, the guide text stands.

The end of the body is protected only by prose. `cstack/guides/resolve-issue/ready.md` line 17 puts the closing reference at the end of the body, and a search of `cstack/src` finds no check that it is still there when `cstack publish` pushes. The new sentence "Keep the plan file path and the closing reference at the end of the body." is the only guard. The rule ships only with the next release, because this run followed the guide that cstack 0.5.0 installed. So the first real use comes later, and its pull request is worth a look.

An answer that asks for a change is not covered. The section "Questions after the build that can wait" of `coordinator-questions.md` assumes that every answer leaves the work as it is. If the user answers such a question with a request to change the code, the worker still files it under the heading of the answered questions, which says "not needed for this pull request", and publishes. This gap comes from #190 and this ticket does not widen it, so it is non-blocking. The question, word for word: "When the user answers a question that can wait with a request to change the code, before the retrospective commit, should an Orca worker make the change in this pull request, or keep the answer for a follow-up ticket? For: the user, as the maintainer of cstack." By default, the worker records the answer and makes no change.

The wording of the settled decision is a judgment call that the independent review raised. Line 39 of `settled-decisions.md` keeps "A non-blocking question appears in the pull request only under the heading" and adds the exception in a new sentence that starts "Since 2026-12-08". Line 38 of the same file amends a settled decision the same way, with "Amendment:". Rewriting the old sentence would hide when the rule changed, so I recommend keeping it. `plan.md` line 57 and the plan template line 108 still name only the open heading. They describe the body before any answer, so they stay true, and changing them would collide with the tickets that change the template.

No other branch of the wave changes `coordinator-questions.md`, `settled-decisions.md` or `orca-worker.test.ts`. The branch of the commit subjects adds two lines to `docs/projects/run-lessons-into-checks.md`, in section 9, far from the line AC6 that this branch adds under US-10, so the update of the branch should merge them without a conflict. The branch contains the current `main`.

I checked security and authorization, data model lock-in, scale and performance, operations and cost, and reversibility, and found nothing there: the change is prose and its tests, and a revert undoes it.

## Non-blocking questions

- Should a follow-up ticket give a session that is not an Orca worker the same rule for an answer to a question after the build that arrives before the retrospective commit? For: the user, as the maintainer of cstack.
  Answer: yes, a follow-up ticket. The user picked "Oui, suivi (Recommandé)", which stands for the option "Oui, un ticket de suivi (recommandé) : une session ordinaire suivra la même règle pour une réponse tardive." Source: the user, through the coordinator, on 2026-12-08.
- When the user answers a question that can wait with a request to change the code, before the retrospective commit, should an Orca worker make the change in this pull request, or keep the answer for a follow-up ticket? For: the user, as the maintainer of cstack.
  Answer: the worker keeps the answer for a follow-up ticket. The user picked "Ticket de suivi (Recommandé)", which stands for the option "Il la garde pour un ticket de suivi (recommandé) : la pull request reste celle que tu as validée." Source: the user, through the coordinator, on 2026-12-08.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: fix(skill): move an answered question out of the open questions of the pull request body

````markdown
## What this changes

When the user answers a question that can wait before the retrospective is committed, an Orca worker now moves that question and its answer out of the open questions of the drafted pull request body. The question goes under a new heading, "Answered questions, not needed for this pull request". The worker adds that heading after the whole section of the open questions. When no question stays open, the worker removes the open-questions section. The plan file path and the closing reference stay at the end of the body.

## Files touched

- `cstack/guides/resolve-issue/coordinator-questions.md` has the new paragraph.
- `cstack/skills/resolve-issue/settled-decisions.md` names the new heading in the settled decision on non-blocking questions.
- `cstack/test/guides/orca-worker.test.ts` has five new cases for the new sentences.
- `docs/projects/run-lessons-into-checks.md` has a new acceptance line, AC6 under US-10.

## Decisions and review

The user chose a second heading. The other two options were the key decisions of the body, or the plan file alone. A review found that "right after the heading of the open questions" could split the open section from its own questions. The guide now says "after the whole section of the open questions". The user kept that correction after the build, and the plan's decision line now uses the same words.

The full typecheck and test suite pass. The independent review changed nothing. It left two judgment calls that still hold. The settled decision still says "only under" the open heading and adds the exception in the next sentence. `plan.md` and the plan template still name only the open heading, and other tickets own them.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- Should a follow-up ticket give a session that is not an Orca worker the same rule for an answer to a question after the build that arrives before the retrospective commit? For: the user, as the maintainer of cstack.
- When the user answers a question that can wait with a request to change the code, before the retrospective commit, should an Orca worker make the change in this pull request, or keep the answer for a follow-up ticket? For: the user, as the maintainer of cstack.

Plan file: `docs/plans/2026-12-08-196-move-an-answered-question-out-of-the-open-questions-of-the-pull-request-body.md`

Fixes #196
````

## Documentation

Ticket comment posted on #196 (https://github.com/gambitl/claude-code-stack/issues/196). Specification page `docs/projects/run-lessons-into-checks.md` gets AC6 (#196) under US-10. No dependent tickets and no decision record apply.

## Executor notes

The Monitor tool needed its schema loaded first, so my first wait call was refused; I waited with a shell loop on the git log instead. Several long shell loops were moved to the background by the harness, so I waited for the sub-agent reports instead.

## Hand-off log

2026-12-08: executor run started. Moved #196 to "in progress" with cstack tracker move. Built units 1 and 2 with implementers (commits 0a987e7 and 333c703), both done with red and green runs saved. Review, independent review, documentation, briefing and the question sort done. Drafted the pull request. Returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

I need one answer from you before I plan. Everything else is either a default I will apply or a fact to keep in mind.

**I need your answer before I plan**

**Where does an answered question go in the drafted pull request body?** The settled decision on questions says that a question that can wait appears in the pull request only under the heading "Open questions, not needed for this pull request". Any other place for an answered question changes that settled decision, and only you can change it. Dropping the answered question from the body would undo what you chose in the ticket that writes a late answer into the body (#190), which is to keep the answer visible in the pull request. I recommend a second heading, "Answered questions, not needed for this pull request", right after the heading of the open questions, or in its place when that heading goes. Each question keeps its answer under it, and line 39 of `settled-decisions.md` will name this second heading too. This choice touches neither `ready.md` nor the plan template, which another ticket of the wave (#164) is changing right now.

**I will do this unless you say no**

- When I remove the heading of the open questions, I keep the end of the body, which is the line with the plan file path and `Fixes #<n>`. In the body of #190 these two lines come right after the questions, and no code checks the closing reference. So an agent that deletes "the heading and everything under it" would silently stop GitHub from closing the ticket. The new sentence says so.
- The new sentence names the heading by its role, "the heading of the open questions", and not by its exact English text. On GitLab, `ready.md` writes "merge request" in that heading, and the new heading follows the same rule.
- When the heading goes, the sentence under it, which says the pull request can be merged without the answers, goes with it.
- I change neither `ready.md`, `plan.md` nor the plan template. A late answer always arrives after the body was drafted.

**Good to know**

- The rule covers only a session that runs as an Orca worker. Since #190, a session in plain chat has no rule at all for an answer that arrives before the retrospective commit. I suggest a follow-up ticket rather than widening this one.

#### Details

**Where an answered question goes.** This is a blocking question, and no test can answer it, because it is a choice of wording and a change to a settled decision. It is for the user, as the maintainer of cstack. The settled decision is `cstack/skills/resolve-issue/settled-decisions.md`, line 39, which names only the heading of the open questions. The header of that file, line 25, says that reopening a settled decision is always the user's call. I keep the recommendation of the draft: a second heading, "Answered questions, not needed for this pull request", placed right after the heading of the open questions, or in its place when no open question is left. The heading name already tells a reviewer that the answer did not change the code, so it needs no extra sentence under it. Line 39 of `settled-decisions.md` then names both headings, so the settled decision stays true. No ticket of the wave changes `settled-decisions.md`, so this adds no collision, and no test reads line 39. I rejected two options. Writing the answer among the key decisions of the body mixes an answer given after the build with the decisions that shaped the code, so a reviewer could believe the answer drove the code. Leaving the answered question out of the body keeps line 39 true without a change, but it reverses blocking question 2 of the plan of #190, where the user chose to show a late answer in the pull request body. If nobody decides, the plan cannot be written, because scope item 2 of the ticket asks for this choice.

**Keeping the end of the body.** This is non-blocking, with a default I apply. `cstack/guides/resolve-issue/ready.md`, line 17, says that the body ends with the closing reference, after the plan file path. The drafted body of #190 (its plan file, section "Pull request") shows the order: the heading of the open questions, its sentence, the question, then the line "Plan file:" and "Fixes #190". A search for "Fixes", "Closes" and "closing reference" in `cstack/src` finds nothing, so `cstack publish` does not check that the closing reference is still there. An agent that removes the heading together with every line under it, which is the natural reading of "remove the heading", deletes the closing reference, and GitHub then does not close the ticket at the merge. The new sentence of `coordinator-questions.md` must say that the plan file line and the closing reference stay at the end of the body, and the new test case checks that sentence. By default, nothing protects these two lines.

**Naming the heading by its role.** This is non-blocking, with a default I apply. `cstack/guides/resolve-issue/ready.md`, line 19, uses the forge's own word in the heading, so on GitLab it reads "Open questions, not needed for this merge request". A sentence in `coordinator-questions.md` that quotes only the GitHub text would not match the body of a GitLab run. The new sentence calls it "the heading of the open questions", and it says that the new heading uses the forge's word too. The test checks the exact new sentence either way.

**The sentence under the heading.** This is the draft's question 2, non-blocking, and I keep its default. `ready.md`, line 19, writes one sentence under the heading that says the pull request can be merged without the answers. That sentence belongs to the heading and goes with it.

**No change to `ready.md`, `plan.md` or the plan template.** This is the draft's question 3, non-blocking, and I keep its default after checking the timing. `cstack/src/phases.ts`, lines 150 to 157, put `ready` before `retro` and `publish`. Step 3 of `ready.md` (line 25) submits the done report at the end of `ready`, and `plan.md`, line 89, sends the questions after the build to the coordinator only after that report. So every late answer finds the body already drafted, and only the guide that the worker reads at that moment needs the new rule. This also keeps the branch away from `ready.md` and the plan template, which #164 and #197 change.

**Sessions that are not Orca workers.** This is non-blocking. The rule of line 58 lives in `coordinator-questions.md`, which only an Orca worker reads. Line 48 of that guide says that a message in the worker's own chat counts as an answer, but a session in plain chat never reads this guide, and `plan.md`, line 89, gives it no rule for a late answer. The gap exists since #190, and this ticket does not widen it. The question, word for word: "Should a follow-up ticket give a session that is not an Orca worker the same rule for an answer to a question after the build that arrives before the retrospective commit? For: the user, as the maintainer of cstack." By default, such a session handles a late answer by its own judgment.

The decisions of the epic, taken on 2026-12-05, do not touch this point. I checked security and authorization, data model lock-in, scale and performance, operations and cost, and reversibility, and found nothing there: the change is prose and its test, and a commit reverts it.

### Open questions and answers

1. **Where an answered question goes in the drafted body.** Blocking question 1. The run cannot test it, because it is a choice of wording and of the settled decision of line 39. Recommended answer: under a second heading, "Answered questions, not needed for this pull request", right after the heading of the open questions, or in its place when that heading goes. Each question keeps its answer under it. Line 39 of `settled-decisions.md` then names this second heading too, so that the settled decision stays true. The two other options are to write the answer among the key decisions of the body, or to leave the answered question out of the body, where the plan file keeps it. For the user, through the coordinator.
2. **What happens to the sentence under the heading of the open questions.** Non-blocking, with an obvious default. `ready.md` line 19 writes one sentence under that heading that says the pull request can be merged without the answers. When the heading goes, the sentence goes with it. Written under `## Decisions` as an assumption not asked.
3. **Whether `ready.md`, `plan.md` or the plan template change.** Non-blocking, with an obvious default. The answer arrives after the `ready` phase drafted the body (`cstack/src/phases.ts`, line 157, and `plan.md`, line 89). So only `coordinator-questions.md` needs the new rule. Written under `## Decisions` as an assumption not asked.
4. **Where the decisions and the documentation are written.** Dropped. The conventions file `CLAUDE.md` names the specification page and `docs/decisions/`.
5. **Keeping the end of the body.** From the CTO advisor, an item that I do unless the user says no. When the worker removes the heading of the open questions, the line with the plan file path and the closing reference `Fixes #<n>` stay at the end of the body. The new sentence of the guide says so. Asked in the question round.
6. **Naming the heading by its role.** From the CTO advisor, an item that I do unless the user says no. The new sentence says "the heading of the open questions", not its exact GitHub text, because `ready.md` writes "merge request" in it on GitLab. The new heading uses the forge's own word too. Asked in the question round.
7. **Sessions that are not Orca workers.** From the CTO advisor, non-blocking, for the user, as the maintainer of cstack. "Should a follow-up ticket give a session that is not an Orca worker the same rule for an answer to a question after the build that arrives before the retrospective commit?" Open, not needed for this ticket. Shown to the user in the short version of the question round.

Points 2 and 3 above are also asked in the question round, as items that I do unless the user says no.

The user answered the round through the coordinator on 2026-12-08 and picked the recommended option each time. Point 1 is answered under "Blocking questions". Points 2, 3, 5 and 6 are accepted, and their rules are in `## Decisions`. Point 7 stays open, not needed for this ticket, and the coordinator asks the user at the end of the run.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
