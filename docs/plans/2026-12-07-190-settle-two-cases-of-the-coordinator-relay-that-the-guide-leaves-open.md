# Plan: #190 — C1-5: Settle two cases of the coordinator relay that the guide leaves open

Format: cstack-plan/2
Written by: cstack 0.5.0
Date: 2026-12-07
Ticket: https://github.com/gambitl/claude-code-stack/issues/190
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/run-lessons-into-checks.md`), ADRs in `docs/decisions/`
Branch: gambitl/relay-open-cases
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-08T07:29:43+01:00
Ready for review at: 2026-12-08T07:52:15+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** The guide that #187 wrote for the coordinator relay leaves two cases open. This ticket settles both, as the user chose and as the run of #187 did.

- **What the title means**: The coordinator relay is the way an Orca worker asks the user since #187. The worker sends each stop to the coordinator with `orca orchestration ask`. The coordinator asks the user with its question tool and replies with the answers, quoted word for word. The rules live in `cstack/guides/resolve-issue/coordinator-questions.md`.
- **Why we are doing it**: The first case is a late answer to a non-blocking question after the build. The guide says that an answer that reaches the worker before the push goes into the plan file. But after the retrospective is committed, that needs one more commit and a change of the pull request body, which is already drafted. On 2026-12-07 the user chose that such an answer stays with the coordinator instead. The second case is Orca's automatic message. Orca sends it while the coordinator shows a dialog to the user, and it asks the worker to decide by itself. It also arrives after a `Not a stop` message. The guide tells the worker to send one escalation and end its turn, which would stop a run that should go on.
- **For the user**: A late answer never adds a commit at the last moment. A run never stops by mistake after it sends its non-blocking questions.

**Goal.** This ticket makes the guide of the coordinator relay say what the worker does in these two cases.

### Where things are today (read first)

The line numbers below come from the branch of #187. Read the file again on `main` after #187 merges.

* **Orca's automatic message**: `coordinator-questions.md`, line 46. It tells the worker to send one `orca orchestration send --type escalation`, to say that it still waits, and to end its turn. It does not say that this applies only to a stop.
* **Questions after the build that can wait**: the same file, lines 54 and 56. Line 54 says that the worker sends them in one `orca orchestration ask` whose first line starts with `Not a stop`, then goes on. Line 56 says that an answer that reaches the worker before the push goes under `## Non-blocking questions` of the plan file. An answer that arrives after the pull request is open never causes a push.
* **What the run of #187 did**: its retrospective, `docs/retros/2026-12-07-187.md`, says in the section "Trial of the coordinator questions" that Orca's automatic message came after the `Not a stop` message. The run sent nothing, answered nothing, and went on.
* **The user's choice**: the plan file of #187, `docs/plans/2026-12-07-187-send-the-questions-of-an-orca-worker-to-the-coordinator.md`, holds the answer of 2026-12-07 to its non-blocking question after the build.
* **The tests**: `cstack/test/guides/orca-worker.test.ts` checks the sentences of the new guide.

### Scope

1. Change line 56 of `coordinator-questions.md`. An answer to a non-blocking question goes into the plan file only when it reaches the worker before the retrospective is committed. After that commit, the worker makes no commit for it. The coordinator keeps the answer for a follow-up ticket.
2. Say in the same guide what the worker does when Orca's automatic message follows a `Not a stop` message. The worker sends nothing, answers nothing, and goes on with the run.
3. Make line 46 say that its escalation applies only to a stop, where the worker waits for the user.

### Acceptance (TDD)

* `cstack/test/guides/orca-worker.test.ts`: write first the checks of the new sentences of items 1 and 2. See them fail, then pass.
* The same file: the sentence about the escalation names a stop, so that it cannot apply to a `Not a stop` message.
* `node cstack/scripts/check-wording.ts` passes on each new sentence.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: S** · Blocked by: #187 · Feeds: none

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

1. The same file: the sentence about the escalation names a stop, so that it cannot apply to a `Not a stop` message.

## Dependencies

clear

## Code mapping

**Entry point.** The change lives in one guide, `cstack/guides/resolve-issue/coordinator-questions.md`, which has 56 lines on `main` (commit b38edef). The line numbers of the ticket still match on `main`. Line 46 is the paragraph about Orca's automatic message, line 54 sends the questions after the build that can wait, and line 56 says where their answers go. `cstack guide coordinator-questions` prints the whole file, and no phase prints it.

**The order of the end of a run.** `cstack/src/phases.ts`, lines 137 to 145, gives the order after the build: `briefing`, `after-build-questions` and `ready` in the executor, then `retro` in the main conversation, then `publish` in a fresh executor. The `ready` phase drafts `## Pull request` in the plan file before the executor returns its **done** report. In the **done** bullet of `cstack/guides/resolve-issue/plan.md` (line 89), the main conversation of an Orca worker sends the questions that can wait to the coordinator and goes on. So the drafted pull request body already exists when that message leaves. The `retro` guide (line 48) commits only the retrospective file, with a `docs` commit. `cstack publish` refuses a tracked file with uncommitted changes (`cstack/src/commands/publish.ts`, line 103). So an answer that the worker writes into the plan file must be committed before `publish`, or `publish` refuses.

**The audit.** The `retro` guide lists the action `commit-retrospective` in its block of mandatory steps. `kindOf()` in `cstack/src/audit/evaluate.ts` (line 97) ignores an action without the condition `big-decision`, so the audit does not read what that commit holds. A retrospective commit that also holds the plan file passes the audit.

**Tests.** `cstack/test/guides/orca-worker.test.ts` has a block "the guide coordinator-questions" (line 183) with one case per rule of the guide. Each case checks exact sentences with `toContain`. Two existing cases read the sentences that this ticket changes. The case "never answers after Orca's automatic message and sends at most one waiting message for each stop" (line 272) checks the escalation command and the limit of one message for each stop. The case "sends the questions after the build that can wait with one ask and goes on at once" (line 284) checks the sentence "An answer that arrives after the pull request is open never causes a push." The case "cstack guide coordinator-questions prints the whole guide" (line 188) compares the output with the file, so it follows any change. Other tests read every guide: `planning-guides.test.ts`, `build-guides.test.ts`, `executor-launch.test.ts`, `executor-bookkeeping.test.ts`, `phases-have-guides.test.ts`, `audit.test.ts` and the e2e tests `no-orca.test.ts` and `resolve-issue.test.ts`. `helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker. `node cstack/scripts/check-wording.ts` runs four of these wording checks on a draft.

**Dependents.** Three other files mention the guide: `README.md` line 84, `cstack/skills/resolve-issue/settled-decisions.md` line 42, and US-10 of `docs/projects/run-lessons-into-checks.md` (lines 153 to 164). None of them describes the two cases, so none needs to change for the code. US-10 AC4 says that Orca's automatic message is not the user's answer, and that stays true.

**History.** The guide has two commits, both from #187 (503a023 and 948a25a). It changes together with `orca-worker.test.ts`, `settled-decisions.md` and `phases-have-guides.test.ts`. No file was fixed again and again.

**Governing decisions.** `settled-decisions.md` line 40 allows one push only, in the `publish` phase, and the retrospective is written before the push. Line 42 settles the relay of the coordinator. The plan of #187 explains the late-answer problem in its History part (the paragraph "A late answer to the questions that can wait"). Its retrospective, `docs/retros/2026-12-07-187.md`, says in "Trial of the coordinator questions" that Orca's automatic message came after the `Not a stop` message, and that the run sent nothing, answered nothing and went on. No `WHY:` or `DECISION:` comment governs these lines.

**Risks.** The risk is small. The exact sentences of two existing cases may change, and then the plan must declare a `- Changes test:` line for each. A new sentence about the `retro` commit must not contradict the `retro` guide, which commits "the file". Files of the parallel tickets (#163, #185, #186) are not touched.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- Today the guide sends the escalation after Orca's automatic message without saying that it applies only to a stop. Source: `cstack/guides/resolve-issue/coordinator-questions.md`, line 46: "Send the coordinator one `orca orchestration send --type escalation`, with the values of Orca's preamble, and say that you still wait for the answers."
- After the `Not a stop` message, the worker goes on without ending its turn. Source: `cstack/guides/resolve-issue/coordinator-questions.md`, line 54: "Then go on with the run at once, without ending your turn."
- Today an answer to a question that can wait goes into the plan file whenever it arrives before the push. Source: `cstack/guides/resolve-issue/coordinator-questions.md`, line 56: "When the answers reach you before the push, write each one next to its question under `## Non-blocking questions`, with its source and its date."
- The main conversation of an Orca worker sends the questions that can wait after the done report, when the `ready` phase has already drafted the pull request body. Source: `cstack/guides/resolve-issue/plan.md`, line 89: "When this session is an Orca worker, also send them to the coordinator as `cstack guide coordinator-questions` says, then go on without waiting."
- The `retro` phase runs in the main conversation before the `publish` phase. Source: `cstack/src/phases.ts`, line 144: "phase("retro", "11", MAIN, []),"
- The `publish` phase comes after `retro`. Source: `cstack/src/phases.ts`, line 145: "phase("publish", "12", EXEC, ["ready", "retro"], { start: publishStart }),"
- The `retro` guide commits only the retrospective file. Source: `cstack/guides/resolve-issue/retro.md`, line 48: "Commit the file on the current branch with a `docs` commit."
- `cstack publish` refuses a tracked file with uncommitted changes, so an answer written into the plan file must be committed before it. Source: `cstack/src/commands/publish.ts`, line 103: "These tracked files have uncommitted changes, and they would not leave with the push"
- The drafted pull request body lists only the questions that can wait and stay open. Source: `cstack/guides/resolve-issue/ready.md`, line 19: "When non-blocking questions stay open, add one heading, "Open questions, not needed for this pull request""
- The audit does not read what the retrospective commit holds, because it ignores an action without the condition `big-decision`. Source: `cstack/src/audit/evaluate.ts`, line 100: "return proved && step.condition === "big-decision" && conditions.bigDecision ? "git" : undefined;"
- The run of #187 met Orca's automatic message after its `Not a stop` message, and it sent nothing, answered nothing and went on. Source: `docs/retros/2026-12-07-187.md`, line 95: "The run sent nothing, did not answer the question, and went on."
- An existing case checks the sentence about an answer after the pull request is open. Source: `cstack/test/guides/orca-worker.test.ts`, line 289: "An answer that arrives after the pull request is open never causes a push."
- An answer to a question that can wait that reaches an Orca worker after the retrospective commit stays with the coordinator, for a follow-up ticket. Source: the user, on 2026-12-07

## Decisions

- This run changes the guide that it follows. #187 wrote `cstack/guides/resolve-issue/coordinator-questions.md`, and `cstack` 0.5.0 installed it. The run follows the installed guide, not the one that it changes. The line numbers of the ticket come from the branch of #187, so read the guide again on `main` before the plan. (2026-12-07, from the brief of the run)
- The two cases of the ticket come from the user and from the run of #187. On 2026-12-07 the user chose that an answer that arrives after the retrospective commit stays with the coordinator. The run of #187 met the second case, Orca's automatic message after a `Not a stop` message. Read the plan and the retrospective of #187 for both. (2026-12-07, from the brief of the run)
- Four other tickets run at the same time in their own worktrees. #163 changes the guide `questions.md`, `cstack/src/commands/next.ts` and `cstack/src/phases.ts`. #185 changes the output of `cstack/src/commands/publish.ts` and the guide `publish.md`. #186 changes `cstack/src/publish/old-tests.ts` and ADR-PVL-C. #148 runs the eval cases and changes no code. Do not change their files. (2026-12-07, from the brief of the run)
- Several tickets of the wave may change `README.md` or a specification page. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-07, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-07, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-07, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. It runs four of the wording checks of the test suite. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-07, from the brief of the run)
- The installed `cstack` is 0.5.0. Follow the installed skill and the guides that `cstack next` prints. Every helper starts as a Claude Code sub-agent, and the units run one after the other. (2026-12-07, from the brief of the run)
- `cstack` 0.5.0 enforces guards by itself. A hook refuses `git stash`, `git commit --amend`, `git clean`, `git restore .`, `git checkout .` and `git reset --hard` for everyone. It refuses `git push` except for the executor, and `git add` and `git commit` for the implementers. It refuses any direct change to the run records under `<git dir>/cstack`, and it asks the user when the hook itself fails. `cstack next` refuses to start the build until the hook has written its trace. `cstack unit green` checks a test that changed after `cstack unit red` with two extra runs. `cstack publish` runs the old version of each test that the branch changed, on the final code, before it pushes. A unit can declare an intended change of an existing test with a `- Changes test:` line, and the approval gate asks each one as its own question. (2026-12-07, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator with `orca orchestration ask`, and write it in the retrospective with the tag `[guard]`. The retrospective also lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. (2026-12-07, from the brief of the run)
- Never start an Orca worker for a helper. Never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-07, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-07, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. Never change `.cstack/settings.json` in this branch. (2026-12-07, from the brief of the run)
- The plan file is in format `cstack-plan/2`. (2026-12-07, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once with `orca orchestration ask`, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. The coordinator turns each problem into a ticket. (2026-12-07, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-07, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-07, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-07, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-07, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-07, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-07, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-07, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead, because the auto mode of Claude Code holds such a call for a permission that nobody sees. (2026-12-07, from the brief of the run)
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. (2026-12-07, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-07, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says. The stops are the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop, as that guide says. Never answer a question of the user yourself. (2026-12-07, from the brief of the run)
- Orca may wake the run with an automatic message that says the coordinator stopped without answering. That message is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-07, from the brief of the run)
- When this run must tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of Orca's preamble. (2026-12-07, from the brief of the run)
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
- The change touches only `cstack/guides/resolve-issue/coordinator-questions.md` and `cstack/test/guides/orca-worker.test.ts`. The guides `retro.md`, `plan.md` and `ready.md` do not change. (2026-12-07, assumption not asked)
- In the section "When Orca wakes you" of `coordinator-questions.md`, the sentence that sends the escalation after Orca's automatic message names a stop. It reads: "At a stop, where you wait for the user, send the coordinator one `orca orchestration send --type escalation`, with the values of Orca's preamble, and say that you still wait for the answers." The rest of that paragraph stays as it is. Unit 1 builds this, with the case "the guide coordinator-questions > sends the escalation only at a stop, where it waits for the user", which proves negative criterion 1. (2026-12-08, from scope item 3 of the ticket, and the negative criterion accepted by the user, through the coordinator)
- The test of negative criterion 1 checks the whole phrase "At a stop, where you wait for the user,". It never checks only "a stop", because "Not a stop" also holds those words. (2026-12-08, the user, through the coordinator)
- The rule for Orca's automatic message outside a stop depends on whether the worker waits at a stop, not on the order of the messages. A real stop can still come after the `Not a stop` message, and Orca's message does not say which question it is about. (2026-12-08, the user, through the coordinator)
- In the section "Questions after the build that can wait", a new paragraph comes right after the one that sends those questions. It reads: "When Orca's automatic message comes while you wait for no stop, for example after the `Not a stop` message, send nothing and answer nothing. Go on with the run." Unit 1 builds this, with the case "the guide coordinator-questions > sends nothing after Orca's automatic message while it waits for no stop and goes on". (2026-12-08, from scope item 2 of the ticket, the user, through the coordinator)
- An answer to a question that can wait goes into the branch only when it reaches the worker before the worker commits the retrospective. The worker then writes it next to its question under `## Non-blocking questions`, with its source and its date. It also writes it under the same question in the drafted pull request body. Then it commits the plan file alone with a `docs` commit, at once, because `cstack publish` refuses to push while the plan file has uncommitted changes. Unit 2 builds this, with the case "the guide coordinator-questions > records an answer that arrives before the retrospective commit in the plan file and the drafted body and commits it at once". (2026-12-08, from scope item 1 of the ticket, the user, through the coordinator)
- When an answer reaches the worker after it commits the retrospective, the worker makes no commit for it. It sends the coordinator one `orca orchestration send --type status`, with the values of Orca's preamble. That message says that the answer came too late for this pull request, and that the coordinator keeps it for a follow-up ticket. Unit 2 builds this, with the case "the guide coordinator-questions > makes no commit for an answer after the retrospective commit and tells the coordinator that it came too late". (2026-12-08, from scope item 1 of the ticket, the user, through the coordinator)
- The message about a late answer uses the type `status`, because it informs the coordinator and asks for no action now. Orca's help says that every message between a worker and its coordinator wakes the other, status included. The user picked "Oui, type status (Recommandé)", which stands for the option "Oui (recommandé)". (2026-12-08, the user, through the coordinator)
- The sentence "An answer that arrives after the pull request is open never causes a push." stays in the guide, at the end of the paragraph about an answer after the retrospective commit. No existing test changes, so the plan has no `- Changes test:` line. (2026-12-08, the user, through the coordinator)
- The old sentence "When the answers reach you before the push, write each one next to its question under `## Non-blocking questions`, with its source and its date." leaves the guide. Unit 2 checks that it is gone, in the same case that checks the new paragraph about an answer before the retrospective commit. (2026-12-08, from scope item 1 of the ticket)
- The specification page `docs/projects/run-lessons-into-checks.md` gets one acceptance line under US-10 for #190, in the documentation phase. It says what the worker does with a late answer and with Orca's automatic message outside a stop. (2026-12-08, assumption not asked)
- The user approved the plan at the approval gate. The user picked "Oui, je valide (Recommandé)", which stands for the option "Oui, je valide le plan (recommandé)". (2026-12-08, the user, through the coordinator)

## Architecture

The change is small: two edits of one guide, and four new cases in its test file. No new decision since the question round.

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

### Unit 1: the escalation after Orca's automatic message applies only at a stop
- Files: `cstack/guides/resolve-issue/coordinator-questions.md`, `cstack/test/guides/orca-worker.test.ts`
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > sends the escalation only at a stop, where it waits for the user
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > sends nothing after Orca's automatic message while it waits for no stop and goes on
- Negative criterion 1: the guide coordinator-questions > sends the escalation only at a stop, where it waits for the user
- Minimum code: in `cstack/guides/resolve-issue/coordinator-questions.md`, section "When Orca wakes you", replace the sentence "Send the coordinator one `orca orchestration send --type escalation`, with the values of Orca's preamble, and say that you still wait for the answers." with the sentence "At a stop, where you wait for the user, send the coordinator one `orca orchestration send --type escalation`, with the values of Orca's preamble, and say that you still wait for the answers.". In the section "Questions after the build that can wait", add a new paragraph right after the first one, the one that ends "as the plan guide says.". The new paragraph is the exact text "When Orca's automatic message comes while you wait for no stop, for example after the `Not a stop` message, send nothing and answer nothing. Go on with the run.", with one empty line before and after it.
- Refactor: none
- Commit message: fix(skill): send the escalation after Orca's automatic message only at a stop
- Depends on: none

The two new cases go at the end of the block `describe("the guide coordinator-questions", ...)` in `cstack/test/guides/orca-worker.test.ts`, after the case "settled-decisions.md records the relay of the coordinator and its limit". Each case reads the guide inside the case with the existing `text()` helper.

The case "sends the escalation only at a stop, where it waits for the user" checks that the guide holds the text "At a stop, where you wait for the user, send the coordinator one `orca orchestration send --type escalation`". In the same case, it checks that the guide no longer holds the text "Send the coordinator one `orca orchestration send --type escalation`", with a capital S. Its break patch changes "At a stop, where you wait for the user, send the coordinator one" back into "Send the coordinator one" in the guide.

The case "sends nothing after Orca's automatic message while it waits for no stop and goes on" reads only the section "Questions after the build that can wait", with the existing `section()` helper. It checks that this section holds the sentence "When Orca's automatic message comes while you wait for no stop, for example after the `Not a stop` message, send nothing and answer nothing." and the sentence "Go on with the run.".

The existing case "never answers after Orca's automatic message and sends at most one waiting message for each stop" checks the text "`orca orchestration send --type escalation`", which the new sentence still holds. So it stays green and does not change.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "an Orca worker sends each stop to the coordinator > questions.md sends the stop to the coordinator as the guide coordinator-questions says", "an Orca worker sends each stop to the coordinator > plan.md sends the stop to the coordinator as the guide coordinator-questions says", "an Orca worker sends each stop to the coordinator > dependencies.md sends the stop to the coordinator as the guide coordinator-questions says", "an Orca worker sends each stop to the coordinator > questions.md counts a message of the coordinator only when it quotes the user's choice", "an Orca worker sends each stop to the coordinator > plan.md counts a message of the coordinator only when it quotes the user's choice", "an Orca worker sends each stop to the coordinator > dependencies.md counts a message of the coordinator only when it quotes the user's choice", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 1", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 2", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 3", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 4", and 6 more.

### Unit 2: an answer that can wait goes into the branch only before the retrospective commit
- Files: `cstack/guides/resolve-issue/coordinator-questions.md`, `cstack/test/guides/orca-worker.test.ts`
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > records an answer that arrives before the retrospective commit in the plan file and the drafted body and commits it at once
- Test: `cstack/test/guides/orca-worker.test.ts`: the guide coordinator-questions > makes no commit for an answer after the retrospective commit and tells the coordinator that it came too late
- Minimum code: in `cstack/guides/resolve-issue/coordinator-questions.md`, section "Questions after the build that can wait", replace the last paragraph, which starts "When the answers reach you before the push," and ends "The coordinator keeps it for a follow-up ticket.", with the two paragraphs given below.
- Refactor: none
- Commit message: fix(skill): keep an answer that arrives after the retrospective commit with the coordinator
- Depends on: 1

The two new cases go at the end of the block `describe("the guide coordinator-questions", ...)`, after the cases of unit 1. Each case reads the guide inside the case with the existing `text()` helper.

The case "records an answer that arrives before the retrospective commit in the plan file and the drafted body and commits it at once" checks the three sentences "When an answer reaches you before you commit the retrospective, write it next to its question under `## Non-blocking questions`, with its source and its date.", "Write it under the same question in the drafted pull request body too." and "Then commit the plan file alone with a `docs` commit, at once.". In the same case, it checks that the guide no longer holds the text "When the answers reach you before the push".

The case "makes no commit for an answer after the retrospective commit and tells the coordinator that it came too late" checks the three sentences "When an answer reaches you after you commit the retrospective, make no commit for it.", "Send the coordinator one `orca orchestration send --type status`, with the values of Orca's preamble." and "Say that the answer came too late for this pull request, and that the coordinator keeps it for a follow-up ticket.".

The existing case "sends the questions after the build that can wait with one ask and goes on at once" checks the sentence "An answer that arrives after the pull request is open never causes a push.". The new text keeps that sentence word for word, so the case stays green and does not change.

The two new paragraphs, between the two fence lines of tildes:

~~~~markdown
When an answer reaches you before you commit the retrospective, write it next to its question under `## Non-blocking questions`, with its source and its date. Write it under the same question in the drafted pull request body too. Then commit the plan file alone with a `docs` commit, at once. `cstack publish` refuses to push while the plan file has uncommitted changes.

When an answer reaches you after you commit the retrospective, make no commit for it. Send the coordinator one `orca orchestration send --type status`, with the values of Orca's preamble. Say that the answer came too late for this pull request, and that the coordinator keeps it for a follow-up ticket. An answer that arrives after the pull request is open never causes a push.
~~~~

After both units, the section "Questions after the build that can wait" holds four paragraphs, in this order: the paragraph that sends the questions, unchanged; the paragraph of unit 1 about Orca's automatic message; then the two paragraphs of unit 2.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "an Orca worker sends each stop to the coordinator > questions.md sends the stop to the coordinator as the guide coordinator-questions says", "an Orca worker sends each stop to the coordinator > plan.md sends the stop to the coordinator as the guide coordinator-questions says", "an Orca worker sends each stop to the coordinator > dependencies.md sends the stop to the coordinator as the guide coordinator-questions says", "an Orca worker sends each stop to the coordinator > questions.md counts a message of the coordinator only when it quotes the user's choice", "an Orca worker sends each stop to the coordinator > plan.md counts a message of the coordinator only when it quotes the user's choice", "an Orca worker sends each stop to the coordinator > dependencies.md counts a message of the coordinator only when it quotes the user's choice", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 1", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 2", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 3", "an Orca worker sends worker_done once its pull request is open > plan.md, report of the publish phase, sentence 4", and 6 more.

## Documentation duties

- README: does not apply. Its line about `cstack guide` says that it prints the guide `coordinator-questions`, and that stays true.
- Specification page: applies, written to `docs/projects/run-lessons-into-checks.md`. US-10 gets one acceptance line for #190. It says that an answer that can wait and arrives after the retrospective commit stays with the coordinator, and that Orca's automatic message outside a stop stops nothing.
- Ticket comment: applies, written to #190, as the documentation phase says.
- Dependent tickets: does not apply, because the ticket feeds no other ticket.
- Decision record: does not apply. The choices are rules of one guide, and the epic names no decision record for this ticket.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: Commit an answer that arrives before the retrospective commit
An answer to a question that can wait may reach an Orca worker before the retrospective commit, and the worker writes it into the plan file. Must that change of the plan file be committed before `cstack publish`, and in which commit?
- For: the user, as the maintainer of cstack
- Answer: a `docs` commit of the plan file alone, made as soon as the worker writes the answer. The user picked "Un commit docs à part (Recommandé)", which stands for the option "Un commit `docs` du seul fichier du plan, fait dès qu'il écrit la réponse (recommandé)". The user also accepted the tested answer that the change must be committed before `cstack publish`, with "Ils me conviennent (Recommandé)" (2026-12-08, the user, through the coordinator). Evidence of the tested answer: `cstack publish` refuses a tracked file with uncommitted changes (`cstack/src/commands/publish.ts`, line 103), and the `retro` guide commits only the retrospective file (`cstack/guides/resolve-issue/retro.md`, line 48).

### Question 2: Update the drafted pull request body
When an answer to a question that can wait reaches the worker before the retrospective commit, should the worker also write it under the same question in the drafted pull request body, so that the pull request does not show an answered question as open?
- For: the user, as the maintainer of cstack
- Answer: yes, the worker writes the answer under its question in the drafted pull request body, in the same commit as the plan file. The user picked "Oui, sous sa question (Recommandé)", which stands for the option "Oui, sous sa question, dans le même commit (recommandé)" (2026-12-08, the user, through the coordinator).

### Question 3: Tell the coordinator that a late answer stays with it
The guide says that the coordinator keeps an answer that arrives too late for a follow-up ticket. The coordinator does not read the guides, and it cannot see when the worker makes the retrospective commit. How does the coordinator learn that an answer came too late?
- For: the user, as the maintainer of cstack
- Answer: when an answer reaches the worker after the retrospective commit, the worker sends the coordinator one message. That message says that the answer came too late for this pull request and that the coordinator keeps it for a follow-up ticket. The user picked "Message du worker (Recommandé)", which stands for the option "Le worker lui envoie un message quand une réponse arrive après le commit de la rétrospective (recommandé)" (2026-12-08, the user, through the coordinator).

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes. The change touches one guide and its test file. `README.md` line 84 and `cstack/skills/resolve-issue/settled-decisions.md` line 42 name the guide but describe neither case, so they stay as they are. The other tests that read every guide pass. The `retro` guide commits only the retrospective file, which fits the new rule that the plan file gets its own `docs` commit. `cstack/src/commands/publish.ts` line 103 refuses uncommitted tracked files, which matches the new sentence. No `WHY:` or `DECISION:` comment conflicts with the change.

Four reviewers (correctness, security, conventions, simplicity) found nothing at confidence 80 or above. Two low-confidence remarks, not fixed. The phrase "while you wait for no stop" is awkward, but the user approved that exact wording in the plan. The `retro` guide allows an uncommitted retrospective when no branch exists, and the new rule does not cover that rare case.

Tests. `npm run typecheck` and the full `npm test` pass in `cstack/` (122 files, 2314 tests).

Independent review: no fixes, the reviewer changed nothing. Judgment calls for the pull request body:
- An answered question stays under the heading "Open questions, not needed for this pull request" of the drafted body, because the guide says to write the answer under the same question. A follow-up could say to move an answered question out of that heading.
- The late-answer message uses `--type status`, as the user chose. Orca's guide says that a status may not wake the other side, so the coordinator may see the message later. The message asks for no action, so this does no harm.
- A run with no branch, where the retrospective stays uncommitted, is not covered by the new rule. The case is rare.

## Briefing

### What you should know about what was built

The guide of the coordinator relay now settles the two cases that the ticket named, and it does what the ticket asked. The escalation after Orca's automatic message now goes out only at a stop, where the worker waits for the user. Outside a stop, the worker sends nothing and goes on. An answer that can wait enters the branch only before the retrospective commit, in its own `docs` commit. After that commit, the worker makes no commit and tells the coordinator with one `status` message. Four new test cases check these sentences, and the full test suite and the type check pass.

The independent reviewer worried that a `status` message may not wake the coordinator. I read the help of `orca orchestration send`. Between a worker and its coordinator, every message wakes the other, status included. So that remark does not belong in the pull request description.

**What to watch**

- An answered question stays under the heading "Open questions, not needed for this pull request" of the description, because the guide says to write the answer under its question. A reader may think that it is still open. A small follow-up could move answered questions out of that heading.
- The new rules reach a worker only once the next version of cstack is installed. On the first Orca worker after that, check two things. An early answer gives a separate `docs` commit of the plan file, and a late answer gives one message and no commit.

#### Details

**What was built and whether it matches the ticket.** Two commits change the guide and its tests: e2e2228 (unit 1) and a0ea54f (unit 2). In `cstack/guides/resolve-issue/coordinator-questions.md`, line 46 now starts its escalation sentence with "At a stop, where you wait for the user,". Line 56 adds the rule for Orca's automatic message outside a stop. Lines 58 and 60 replace the old paragraph about answers before the push. Scope items 1, 2 and 3 of the ticket are covered. Negative criterion 1 is proved by the case at `cstack/test/guides/orca-worker.test.ts` line 305. That case checks the whole phrase "At a stop, where you wait for the user," and checks that the old sentence with a capital S is gone, so "Not a stop" cannot satisfy it. The review log records that `npm run typecheck` and the full `npm test` pass (122 files, 2314 tests). The specification page got AC5 under US-10 (commit c060ea4). Nothing that the ticket fixes changed, and the build followed the plan.

**The independent reviewer's doubt about `status`.** The review log repeats a judgment call that a `status` message may not wake the coordinator. The help of `orca orchestration send` has two rules in its notes. The general rule says "Status never wakes". The next sentence says "Between a worker and its coordinator, every send wakes the other, status included." The second rule is the one that applies here, and it matches the reason recorded in `## Decisions` for the choice of `status`. So the drafted pull request description should not list this as a risk. If it does anyway, the description says something wrong but harmless, because the message asks for no action.

**An answered question under a heading that says "open".** Line 58 of the guide tells the worker to write an early answer under its question in the drafted body. `cstack/guides/resolve-issue/ready.md` line 19 puts every open question under "Open questions, not needed for this pull request". So an answered question stays under a heading that calls it open. Before the plan, I suggested moving it out of that list. The user chose "under its question" (blocking question 2), and the plan kept that choice, so I do not reopen it. If nobody acts, a reviewer of a future pull request may read an answered question as open, but the answer sits right under it. This gives one new question, non-blocking, for the user: "Should a follow-up ticket change the guide coordinator-questions so that an answered question moves out of the heading 'Open questions, not needed for this pull request' of the drafted pull request body, and the heading disappears when no question stays open?"

**When the new rules reach a worker.** A worker follows the guide that the installed cstack prints, not the guide on `main` (`## Decisions`, the first entry). This branch does not change the version in `cstack/package.json`. So the rules apply only after the next release is installed, and the workers of the current wave still follow the old text. On the first real use, check that an answer before the retrospective commit gives a `docs` commit of the plan file alone, and that an answer after it gives one `status` message and no commit. If a worker forgets the commit, `cstack publish` refuses to push and names the plan file (`cstack/src/commands/publish.ts`, line 103). Nothing is lost, but the run stops on a failed publish.

**The case with no branch.** The code reviewers noted that `cstack/guides/resolve-issue/retro.md` line 48 leaves the retrospective uncommitted when the run stopped before a branch existed. That case cannot meet the new rule. Questions after the build exist only after the build phase, and the build commits on the branch (`cstack/src/phases.ts`, lines 132 to 145). So no change is needed, and it should not appear as an open risk in the description.

**The earlier questions.** Blocking question 1 is resolved by line 58: the worker commits the plan file alone with a `docs` commit, at once. Blocking question 2 is resolved by the same line: the answer also goes under its question in the drafted body. Blocking question 3 is resolved by line 60: the worker sends one `status` message when an answer comes too late. The wording that depends on whether the worker waits at a stop is at line 56. The sentence "An answer that arrives after the pull request is open never causes a push." stays at line 60, so no existing test changed and the plan has no `- Changes test:` line. All of them were built as the user answered.

**Areas with nothing to report.** I checked security, the data model, scale, failure and rollback, edge cases, recurring cost, reversibility and hidden coupling, and found nothing more. The change is prose and tests, and a revert undoes it. The tests that read every guide pass. `README.md` and `settled-decisions.md` describe neither case, so they stay as they are.

## Non-blocking questions

- Should a follow-up ticket change the guide coordinator-questions so that an answered question moves out of the heading "Open questions, not needed for this pull request" of the drafted pull request body, and the heading disappears when no question stays open? For: the user, as the maintainer of cstack.

## Pull request

Title: fix(skill): settle two cases of the coordinator relay that the guide leaves open

````markdown
## What this changes

The guide `cstack guide coordinator-questions` now says what an Orca worker does in two cases that it left open. Orca sends an automatic message when the coordinator stops without answering. The worker now sends its escalation after that message only at a stop, where it waits for the user. When no stop is open, for example after the `Not a stop` message, the worker sends nothing, answers nothing and goes on with the run.

The second case is a late answer to a question that can wait. An answer that reaches the worker before it commits the retrospective goes under its question in the plan file and in the drafted pull request body. The worker commits the plan file alone with a `docs` commit, at once, because `cstack publish` refuses to push while that file has uncommitted changes. An answer that reaches the worker after the retrospective commit gets no commit. The worker sends the coordinator one `status` message, and the coordinator keeps the answer for a follow-up ticket.

## Decisions and why

The user chose these rules in the question round of the plan. The separate `docs` commit, the update of the pull request body and the message to the coordinator were each answered as a blocking question. The message type is `status` because Orca's help says that between a worker and its coordinator every message wakes the other, status included.

## Files touched

- `cstack/guides/resolve-issue/coordinator-questions.md`: the three changed or new paragraphs.
- `cstack/test/guides/orca-worker.test.ts`: four new cases, one for each new rule. No existing case changed.
- `docs/projects/run-lessons-into-checks.md`: one acceptance line under US-10.
- `docs/plans/2026-12-07-190-settle-two-cases-of-the-coordinator-relay-that-the-guide-leaves-open.md`: the plan file of this run.

## Review

The four reviewers and the independent reviewer found nothing to fix. The typecheck and the full test suite pass.

Judgment calls from the independent review:

- An answered question stays under the heading "Open questions, not needed for this pull request" of the drafted body, because the guide says to write the answer under its question.
- A run with no branch cannot meet the new rule, because questions after the build exist only after the build has committed on the branch.

The new rules reach a worker only once the next version of `cstack` is installed, because a worker follows the installed guide.

## Open questions, not needed for this pull request

This pull request can be merged without an answer to this question.

- Should a follow-up ticket change the guide coordinator-questions so that an answered question moves out of the heading "Open questions, not needed for this pull request" of the drafted pull request body, and the heading disappears when no question stays open? For: the user, as the maintainer of cstack.

Plan file: `docs/plans/2026-12-07-190-settle-two-cases-of-the-coordinator-relay-that-the-guide-leaves-open.md`

Fixes #190
````

## Documentation

- Ticket comment on #190, posted with `cstack tracker comment`: https://github.com/gambitl/claude-code-stack/issues/190
- Specification page `docs/projects/run-lessons-into-checks.md`: one acceptance line, AC5, under US-10 (commit c060ea4).
- Dependent tickets: none, because the ticket feeds no other ticket.
- Decision record: none, as the plan says.

## Executor notes

- Two foreground `sleep` commands were refused by the tool, so I waited with loops that I started in the first place, and some of them moved to the background.
- The first try to load the `Monitor` tool failed with a missing `description` parameter, until I loaded its schema with ToolSearch.
- The first full `npm test` ran longer than three minutes and moved to the background, but it passed (122 files, 2314 tests).
- A sub-agent hand-back came as a message while I waited on a file, and my file checks gave false results twice, so I trusted the messages instead.

## Hand-off log

<one entry per executor run, dated: what the run did and which report it returned. The user's answers go in "Decisions", not here.>

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

**1. An answer that arrives before the retrospective commit: does the worker commit it at once, in its own `docs` commit?** `cstack publish` refuses to push while the plan file has an uncommitted change, so a commit is needed. The draft put it into the retrospective commit. But the retrospective guide says to commit "the file", and this ticket does not change that guide. The instruction would then sit in a guide that the worker read earlier, and it is easy to forget. I recommend a `docs` commit of the plan file alone, made when the worker writes the answer, because the rule and the action then sit in the same paragraph.

**2. Does the same answer also go into the drafted pull request body?** The body is drafted before the questions leave, and it lists them as open. Without an update, the pull request shows a question that you already answered as open. I recommend yes: the answer goes under its question, in the same commit as item 1.

**3. How does the coordinator learn that an answer came too late?** The draft added a sentence to the context part of the `Not a stop` message. I would rather do something else. That part is in French and speaks to you, and the coordinator cannot know when the retrospective commit happens, so it cannot apply the rule. I recommend that the worker, when an answer reaches it after that commit, sends the coordinator one message: the answer came too late and stays with the coordinator for a follow-up ticket.

**I will do this unless you say no.**

- The sentence about Orca's automatic message depends on the worker's state, not on the order of messages: "when you wait for no stop, for example after the `Not a stop` message, send nothing and answer nothing". A stop can come after the `Not a stop` message, such as a decision that the publish report needs, and Orca's message does not say which question it is about.
- I keep the sentence "An answer that arrives after the pull request is open never causes a push." It stays true, and keeping it means no existing test changes, so the approval gate has one question less.

**I checked it myself.**

- Starting the escalation sentence with "At a stop, where you wait for the user," keeps the existing escalation test green, because it checks only the command name.
- A reply from the coordinator can reach the worker while it goes on, without ending its turn: the run that built the relay (#187) saw it with Orca's automatic message.

**Good to know.**

- The window between the `Not a stop` message and the retrospective commit lasts a few minutes, so most answers will come too late and stay with the coordinator.

#### Details

**Committing an answer that arrives before the retrospective commit.** This is blocking. I checked by reading the code that a commit is needed, but only the user can choose which commit. `cstack publish` lists every tracked file with uncommitted changes and refuses (`cstack/src/commands/publish.ts`, line 103), so an answer written into `## Non-blocking questions` must be committed before the publish phase. The draft recommended putting the plan file into the retrospective's `docs` commit. That works for the audit, because `kindOf()` ignores every action without the condition `big-decision` (`cstack/src/audit/evaluate.ts`, line 100), so neither option trips the audit. But `cstack/guides/resolve-issue/retro.md` line 48 says "Commit the file on the current branch with a `docs` commit", and `## Decisions` (the assumption that `retro.md`, `plan.md` and `ready.md` do not change) keeps it so. The worker reads `coordinator-questions.md` when it sends the questions, then runs the audit and writes the retrospective before it commits, so the extra file would rely on memory across two guides. I recommend that the worker commits the plan file alone with a `docs` commit right after it writes the answer, in the same paragraph of `coordinator-questions.md` that tells it to write the answer. The conventions file asks for code and documentation in separate commits, which this respects, and the plan file must be named explicitly, never with `git commit -a` (`## Decisions`). If nobody decides, a worker that forgets the commit meets the refusal of `cstack publish`, which names the plan file: nothing is lost or pushed, but the run stops on a failed publish report.

**Updating the drafted pull request body.** This is blocking, and only the user can answer it. `cstack/guides/resolve-issue/plan.md` line 89 sends the questions after the done report, when the `ready` phase has already drafted `## Pull request`, and `cstack/guides/resolve-issue/ready.md` line 19 puts the open questions under "Open questions, not needed for this pull request". I keep the draft recommendation: write the answer under its question in the drafted body, in the same commit as the plan-file answer. The plan should settle one detail of wording: an answered question then sits under a heading that says "open". Moving it out of that list, and dropping the heading when none stays open as `ready.md` line 19 already does, reads better. If nobody decides, the pull request shows an answered question as open.

**How the coordinator learns that an answer came too late.** This is blocking, and only the user can answer it. I disagree with the draft. The context part of the message is written in the conversation language and is what the user reads (`coordinator-questions.md`, line 27), while the words for the coordinator are a fixed English text copied word for word (line 24). A coordinator rule hidden in the French context breaks that split. More important, the coordinator cannot see when the worker makes its retrospective commit, so a rule announced in advance ("an answer after the retrospective commit stays with you") is one it cannot apply. Only the worker knows the timing. The CTO advice of #187 already recommended that the worker tells the coordinator when a late answer arrives (`docs/plans/2026-12-07-187-send-the-questions-of-an-orca-worker-to-the-coordinator.md`, line 590), and the final guide dropped it: line 56 only states "The coordinator keeps it for a follow-up ticket." I recommend one sentence in that paragraph: when an answer reaches you after the retrospective commit, send the coordinator one message saying that it came too late and stays with the coordinator for a follow-up ticket, and change nothing in the branch. The other options for the question dialog are a fixed English sentence for the coordinator added only to the `Not a stop` message, both, or no change. If nobody decides, the coordinator never learns that an answer was dropped, and the follow-up ticket depends on its memory.

**The sentence about Orca's automatic message.** This is non-blocking, and a careful developer would accept the default. Scope item 2 words the case as "when Orca's automatic message follows a `Not a stop` message". After the `Not a stop` message the run can still reach a stop, for example a needs-decision report of the publish phase (`cstack/guides/resolve-issue/plan.md`, line 99). Orca's automatic message says that the coordinator stopped without answering, not which question is pending. So the rule must key on whether the worker waits at a stop. I recommend: "When Orca's automatic message comes while you wait for no stop, for example after the `Not a stop` message, send nothing and answer nothing. Go on with the run." The new escalation wording "At a stop, where you wait for the user," (`## Decisions`) is the other half of the same split. Together they satisfy the negative criterion, as long as the test checks the full phrase "At a stop, where you wait for the user," and not only "a stop", which "Not a stop" also contains. If nobody decides, the plan follows the wording of the ticket, which is ambiguous when a stop follows the `Not a stop` message.

**Keeping the sentence about the open pull request.** This is non-blocking. `## Decisions` assumes that "An answer that arrives after the pull request is open never causes a push." leaves the guide, with a `- Changes test:` line for the case at `cstack/test/guides/orca-worker.test.ts` line 284, whose check sits at line 289. The sentence stays true under the new rule, and it is the one that a worker woken after the end of its run needs. Keeping it means the existing case does not change, the approval gate drops one question, and the check of old tests in `cstack publish` runs the old file on the final code without a declared failure. I recommend keeping it and dropping the `- Changes test:` line. If nobody decides, the plan follows the assumption in `## Decisions`, which also works but costs one gate question.

**What I checked by reading.** The existing case "never answers after Orca's automatic message and sends at most one waiting message for each stop" (`orca-worker.test.ts`, lines 272 to 278) checks the substring "`orca orchestration send --type escalation`" and three sentences that this ticket does not change, so the new start "At a stop, where you wait for the user, send the coordinator one ..." keeps it green. No other test reads the sentences of lines 46 and 56 (a search of `cstack/test/` for their phrases finds only `orca-worker.test.ts`). The help of `orca orchestration ask` says that from a worker "ask returns at once: end your turn, and Orca wakes you with the answer as mail". The retrospective of #187 shows a message arriving while the worker went on without ending its turn (`docs/retros/2026-12-07-187.md`, line 95), so an answer can reach the worker during the retrospective phase, and the cut-off at the retrospective commit is real.

**The size of the window.** This is only good to know. Between the `Not a stop` message and the retrospective commit, the main conversation only runs `cstack next`, the audit and the retrospective (`cstack/src/phases.ts`, lines 144 and 145). The user has a few minutes to answer, so most answers will take the late path.

**Locked decisions and empty areas.** The user's choice of 2026-12-07 that a late answer stays with the coordinator is recorded in `## Facts` and `## Decisions`, and I do not reopen it. `settled-decisions.md` line 40, one push only in the `publish` phase, stays as it is. I checked security, data model lock-in, scale, recurring cost and reversibility, and found nothing: the change is prose and tests, and a revert undoes it.

### Open questions and answers

1. Blocking question 1, blocking, with a tested answer. My draft recommended the retrospective commit. After the advice before the plan, the recommendation is a `docs` commit of the plan file alone, made when the worker writes the answer.
2. Blocking question 2, blocking. Recommended: yes, write the answer under its question in the drafted pull request body too, in the same commit.
3. Blocking question 3, blocking. My draft recommended one sentence in the context part of the `Not a stop` message. After the advice before the plan, the recommendation is a message of the worker to the coordinator when a late answer arrives.
4. How the sentence about Orca's automatic message after a `Not a stop` message is worded. Non-blocking, asked as "I will do this unless you say no". Recommended: it depends on whether the worker waits at a stop, not on the order of the messages. "When Orca's automatic message comes while you wait for no stop, for example after the `Not a stop` message, send nothing and answer nothing. Go on with the run." It goes into the section "Questions after the build that can wait". Answer: accepted. The user picked "Oui, selon l'état (Recommandé)", which stands for the option "Oui (recommandé)" (2026-12-08, the user, through the coordinator).
5. Whether the sentence "An answer that arrives after the pull request is open never causes a push." stays. Non-blocking, asked as "I will do this unless you say no". My draft removed it, with a change of the existing case. After the advice before the plan, the recommendation is to keep it, so that no existing test changes. Answer: accepted, the sentence stays. The user picked "Oui, la garder (Recommandé)", which stands for the option "Oui (recommandé)" (2026-12-08, the user, through the coordinator).
6. The negative criterion, and the tested answer of blocking question 1. Asked as one question with the options "they are fine" and "I want to change them", as `cstack guide coordinator-questions` asks. Answer: both are fine. The user picked "Ils me conviennent (Recommandé)" (2026-12-08, the user, through the coordinator).

The coordinator asked the six questions in one round and replied once. Before that reply, Orca sent its automatic message that the coordinator stopped without answering. The run sent one escalation that said it still waited, as the installed guide says, and ended its turn.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>

- 2026-12-08: executor run 1 moved #190 to "in progress", built units 1 and 2 with implementers, reviewed the branch with four reviewers and the independent reviewer, found nothing to fix, documented the ticket and the project page, wrote the briefing and drafted the pull request. It returns a done report.
