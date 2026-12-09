# Plan: #165 — C2-3: Refuse to close the update-branch phase while the plan names a commit that is gone

Format: cstack-plan/2
Written by: cstack 0.5.0
Date: 2026-12-09
Ticket: https://github.com/gambitl/claude-code-stack/issues/165
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/run-lessons-into-checks.md`), ADRs in `docs/decisions/`
Branch: gambitl/gone-commit-check
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-09T10:30:35+01:00
Ready for review at: 2026-12-09T11:08:12+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** After the branch of a run is brought up to date, make sure that every commit its logs name still exists on the branch.

- **What the title means**: In the update-branch phase, the executor brings the branch of the run up to date with its target branch. By default it does this with a rebase, which replays the commits of the branch on top of the target and gives each one a new identifier, called its hash. The "Review log" and the "Hand-off log" of the plan file name commits by their hash. A commit that is gone is a hash that no longer points at a commit of the branch.
- **Why we are doing it**: In the runs of #65 and #66, the rebase gave the commits new hashes. The logs of the plan file then named commits that were no longer on the branch, and the reader of the pull request could not follow them.
- **For the user**: The logs of a finished run always point at commits that you can open.

**Goal.** This ticket makes the close of the update-branch phase refuse a commit hash in the logs of the plan file that can be reached neither from the branch nor from its target.

### Where things are today (read first)

* **The update-branch phase**: `cstack/src/phases.ts`, line 117. It has no done check.
* **The context of a check**: `PhaseContext` (`phases.ts`, lines 23 to 30) holds the plan, the unit commits, the times of the phases and the time of the last accepted done report. It carries no path to the repository. `phaseContext()` in `cstack/src/run-progress.ts` (lines 28 to 40) builds it, and it reads the unit commits and the last done report only when a check asks for them, through getters.
* **The special case of the facts**: `cstack/src/commands/next.ts` runs `factProblems(located.root, plan.facts)` only for the plan (line 159), because that check needs the root of the repository. A `WHY:` comment at line 158 says so. `factProblems()` lives in `cstack/src/plan/approval.ts` (line 34).
* **The git helpers**: `cstack/src/plan/commits.ts` → `listUnitCommits()` (line 20) finds the base of the branch, which is the upstream of the target when it has one (lines 28 to 34). Reuse the same base.
* **The setting**: the default of `integration` is `rebase` (`cstack/src/settings.ts`, line 57). With `merge`, the commits keep their hashes.
* **The logs**: the independent review guide asks the executor to list each fix of the reviewer with its commit (`cstack/guides/resolve-issue/independent-review.md`, line 32). The update-branch guide is `cstack/guides/resolve-issue/update-branch.md`. Its section "Update" has five steps (lines 12 to 16).
* **The simulated run**: `cstack/test/e2e/resolve-issue.test.ts` closes the update-branch phase (line 435). Its "Review log" names no commit (`sections/review-log.md`), so it should still close.
* **The tests that read the words of the guides**: `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts`, `skill-size.test.ts` and `e2e/chain.ts`. Run them on the new sentence of the guide before your plan fixes its words.
* **The specification**: US-9 in `docs/projects/run-lessons-into-checks.md`, and decisions 5 and 11 of its section 9.

### Scope

1. Give the checks of the phases a way to reach the repository. Prefer a lazy value in `phaseContext()`, as the unit commits already have, over a second special case in `next.ts`.
2. Add a done check to the update-branch phase. It reads the "Review log" and the "Hand-off log" and finds every word of 7 to 40 hexadecimal characters that git can resolve to a commit.
3. The check refuses a hash that names a commit that can be reached neither from `HEAD` nor from the target branch.
4. A word that git cannot resolve to any commit is not a hash, so the check ignores it.
5. The message names each refused hash and its section, and says to replace it with the hash of the same commit after the rebase.
6. In the update-branch guide, add one sentence after step 4. It says to replace, after a rebase, every hash of the "Review log" and the "Hand-off log" with the new one.

### Acceptance (TDD)

* A test with a git repository: write first a plan whose "Review log" names a commit, then rebase the branch so that this commit is gone. Check that `cstack next --done update-branch` exits with 1 and names the hash. See it fail, then pass.
* The same file: a hash of a commit on the target branch is accepted.
* The same file: a hash of a commit of the branch after the rebase is accepted.
* The same file: a hexadecimal word that names no commit, such as a colour code, is ignored.
* `cstack/test/e2e/resolve-issue.test.ts` passes.
* Negative: a hash of a commit that the rebase replaced is refused.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: #142, #147, #164 · Feeds: #166

---

### CTO review — a narrow check, so that it never refuses by mistake (2026-12-05)

1. Only a hash that can be reached neither from `HEAD` nor from the target branch is refused. A hash of the target branch, quoted in a log, must never stop the run. The user decided this on 2026-12-05, when the evidence for this ticket was judged thin.
2. The repository root reaches the checks through `phaseContext()`. #166 needs the same root for its own done check, so it builds on this ticket.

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

The block names three ADR candidates: ADR-RLC-A (version 3 of the plan format, created by #169), ADR-RLC-B (how the independent reviewer hands its result to the run, created by #166) and ADR-RLC-C (where a comment that needs the pull request link waits, created by #168). None of them concerns this ticket. The ticket points to US-9 and to decisions 5 and 11 of this block.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. A test with a git repository: write first a plan whose "Review log" names a commit, then rebase the branch so that this commit is gone. Check that `cstack next --done update-branch` exits with 1 and names the hash. See it fail, then pass.
2. Negative: a hash of a commit that the rebase replaced is refused.

## Dependencies

clear

On 2026-12-09 the user chose to add the check to `cstack publish` (blocking question 1), knowing that this makes the ticket wait for #168 and #176, which change `cstack/src/commands/publish.ts` too. #176 has an open pull request (#204), and #168 is in its question round. The build goes on now. Risk: a conflict in `cstack/src/commands/publish.ts`, and maybe in `README.md`, when the branch is updated after they merge.

## Code mapping

**Entry points on `main` today.** The ticket's line numbers are older than #163 and #164, so these are the current ones.

- `cstack/src/phases.ts`, line 163: `phase("update-branch", "9", EXEC, ["independent-review"])` has no done check. The ready phase (lines 166 to 170) shows the pattern to copy: `done: allOf(filled("Pull request", "Executor notes"), handOffLogged)`. `allOf` is at lines 92 to 95. The named, exported checks `independentReviewLogged` (line 66) and `handOffLogged` (line 76) each carry a `WHY:` comment that names their ticket.
- `PhaseContext` (`phases.ts`, lines 23 to 34) holds `plan`, `commits`, `doneAt`, `lastAcceptedDoneReportAt`, the required function `fileOnTarget(path)` and the optional `hookTraced`. It has no repository root.
- `phaseContext()` in `cstack/src/run-progress.ts` (lines 29 to 52) binds `fileOnTarget` to the root and the target branch as a plain arrow function, so git runs only when a check calls it (line 37). The values `commits`, `lastAcceptedDoneReportAt` and `hookTraced` are getters made with `Object.defineProperty`, read only when a check asks for them.
- A second builder of `PhaseContext` exists: `checkExecutor()` in `cstack/src/report/reports.ts` (lines 66 to 71) builds a literal context for the done report. A new required field must be added there too. Three test files also build a literal context: `cstack/test/phases.test.ts` (helper `context()`, line 17), `cstack/test/template.test.ts` (line 61) and `cstack/test/run-progress.test.ts` (line 76). `tsc` checks the tests too (`cstack/tsconfig.json` includes `test`). #102 added `fileOnTarget` as a required field and had to change these three test helpers (commit 7898b1f).
- `cstack/src/commands/next.ts`, line 168: the close joins `missingToStart`, the done check of the phase and, for the plan only, `factProblems(located.root, plan.facts)`. The `WHY:` comment at line 167 says that this special case exists because `PhaseContext` carries no root. Line 164: a phase that is already done prints "<phase> is already done." and runs no check at all.
- `cstack/src/plan/commits.ts`: `targetRef()` (line 19) gives the upstream of the target branch when it has one, and the local branch otherwise. It throws `PlanFormatError` when the branch name is invalid or the branch is missing. `fileOnTarget()` (line 43) turns that error into the state `unreadable` instead of throwing. `listUnitCommits()` (line 60) uses `targetRef()` as its base. The new git helper belongs in this file, next to them, and uses the same `targetRef()`.
- `cstack/src/plan/read.ts`: each `PlanSection` has `contentLines` (strings without line numbers; no blank, comment or placeholder line) and `placeholderLines` (line numbers). Lines inside a fenced code block count as content.
- The guide `cstack/guides/resolve-issue/update-branch.md`: the section "Update" has steps 1 to 5 at lines 12 to 16. Step 4 is at line 15. The block of mandatory steps (lines 1 to 4) names `cstack next --done update-branch --plan <plan file>`.

**Tests and fixtures that the change touches.**

- `cstack/test/next.test.ts` closes `update-branch` in the case "cstack next > --done > --done of each executor phase records the close and prints the next guide in the same call" (line 332), with the fixture `ready-for-review.md` in a fresh repository from `makeRepo()` (`cstack/test/helpers/plan-repo.ts`). The helpers `git()`, `makeRepo()`, `commitPlan()` and `commitFiles()` build real git repositories. The tests of the ready phase (lines 368 to 428) show how to write a section of the plan with `withLog()` and how to check a refusal.
- No plan fixture under `cstack/test/fixtures/plans/` holds a word of 7 to 40 hexadecimal characters in its "Review log" or "Hand-off log", so no existing case gets a refusal.
- The simulated run `cstack/test/e2e/resolve-issue.test.ts` closes `update-branch` at line 447. Its "Review log" (`cstack/test/fixtures/e2e/sections/review-log.md`) and its "Hand-off log" (`executor-notes.md`) name no commit, so it still closes.
- `cstack/test/guides/executor-bookkeeping.test.ts` (line 70) checks the closing sentence of `update-branch.md` word for word. The new sentence goes after step 4 and does not touch it. `settings-applied.test.ts`, `helpers-are-sub-agents.test.ts`, `manifest.test.ts`, `skill-size.test.ts` and `e2e/chain.ts` also read the guides.
- `cstack/test/plan/commits.test.ts` tests the git helpers of `commits.ts` with real repositories.

**What the logs look like in real plans.** I ran the rule of the ticket by hand on the merged plans of this repository. In the plans of #141, #163 and #173, git resolves the hashes of the "Hand-off log" and the "Review log", yet none of them is on `main`. In the plan of #195, the three hashes of the "Review log" are on `main`. So the problem is real, and the rule accepts a log that is right. In #163, the hashes went gone in a rebase that came after the run, at the coordinator's request.

**Where a rebase happens after the update-branch phase.** `cstack publish` updates the branch itself before its first push: it rebases when the target branch moved (`cstack/src/commands/publish.ts`, line 220, and `updateBranch()` in `cstack/src/publish/branch.ts`, line 49). The refusal of a commit subject (#167) tells the user to run `git rebase -i --rebase-merges <hash>^` (`cstack/src/publish/commit-subjects.ts`, line 37). The refusal of a home folder path tells the run to rebase with `--autosquash` (`cstack/src/publish/home-folder.ts`, line 142). All three happen in the publish phase, after `update-branch` is closed.

**Governing decisions.** Decision 5 of the specification: refuse only a hash that can be reached neither from `HEAD` nor from the target branch. Decision 11: the message says what to write in the plan file, and the ticket updates the simulated runs of `cstack/test/e2e/`. The CTO review of the ticket: the root reaches the checks through `phaseContext()`, and #166 needs the same root to read the run folder and git. The section 7 of the specification says: "A check that reads git, such as the one of US-9, needs the same path or a root in `PhaseContext`."

**Risks.** `phases.ts` changed in 12 of its last commits and is changed now by #197 too (the refusal of an open blocking question, lines 97 to 105), so this ticket touches only the update-branch line, a new check and `PhaseContext`. A new required field of `PhaseContext` changes three test helpers and `reports.ts`. A hexadecimal word that git can resolve as a branch or tag name would count as a commit. A short word can be ambiguous, and git then resolves it to nothing.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The update-branch phase has no done check on `main`. Source: `cstack/src/phases.ts`, line 163: "phase("update-branch", "9", EXEC, ["independent-review"]),"
- The ready phase joins its two checks with `allOf`, the pattern that #163 added and #164 used. Source: `cstack/src/phases.ts`, line 169: "done: allOf(filled("Pull request", "Executor notes"), handOffLogged),"
- `phaseContext()` binds `fileOnTarget` to the repository root and the target branch as a plain function, so git runs only when a check calls it. Source: `cstack/src/run-progress.ts`, line 37: "fileOnTarget: (path: string) => fileOnTarget(cwd, plan.header["Target branch"], path),"
- The check of a done report builds a second `PhaseContext` of its own, so a new required field of `PhaseContext` must be given there too. Source: `cstack/src/report/reports.ts`, line 70: "fileOnTarget: (path) => fileOnTarget(where.root, plan.header["Target branch"], path),"
- The type check covers the tests, so every test that builds a `PhaseContext` literal must give a new required field. Source: `cstack/tsconfig.json`, line 11: ""include": ["src", "test"]"
- `targetRef()` compares with the upstream of the target branch when it has one, and with the local branch otherwise. Source: `cstack/src/plan/commits.ts`, line 33: "return upstream.status === 0 && upstream.stdout.trim() ? upstream.stdout.trim() : targetBranch;"
- A second `cstack next --done update-branch` on a phase that is already done runs no check at all. Source: `cstack/src/commands/next.ts`, line 165: "io.stdout(`${closed} is already done.\n`);"
- `cstack publish` rebases the branch itself before its first push when the target branch moved, after the update-branch phase is closed, so the new check does not see that rebase. Source: `cstack/src/commands/publish.ts`, line 220: "const updated = remoteBranchHead(branch, options) === undefined && updateBranch(plan.header["Target branch"], settings.integration, options);"
- The rebase that #167 advises for a refused commit subject happens in the publish phase, after the update-branch phase is closed, so the new check does not cover it. Source: `cstack/src/publish/commit-subjects.ts`, line 37: "git rebase -i --rebase-merges ${hashes[0]}^"
- In `cstack publish`, the check of the old tests comes after the update of the branch and its tests, and before the push, so the new check goes right before it. Source: `cstack/src/commands/publish.ts`, line 240: "const old = await checkOldTests({"
- The publish guide already tells the executor to fix any reason of an exit code 1 that it does not name and to run `cstack publish` again. Source: `cstack/guides/resolve-issue/publish.md`, line 43: "Fix any other reason, and run the command again."
- The publish guide already tells the executor to change the plan file only in a fix commit that it pushes. Source: `cstack/guides/resolve-issue/publish.md`, line 13: "In this phase, write to the plan file only inside a fix commit that you push."

## Decisions

- This ticket builds on #163 and #164, which are merged. The line numbers of the ticket are older than both. Read `cstack/src/phases.ts`, `cstack/src/run-progress.ts`, `cstack/src/commands/next.ts` and the guide `cstack/guides/resolve-issue/update-branch.md` again on `main` before the plan. (2026-12-09, from the brief of the run)
- #163 added the function `allOf(...checks)` in `cstack/src/phases.ts`. It runs several checks in order and joins their lists. #164 used it for the ready phase, with the exported check `handOffLogged`. Use `allOf` the same way for the update-branch phase, so that its existing checks stay, and keep it easy for #166 to do the same after this ticket. (2026-12-09, from the brief of the run and the comments of 2026-12-08 on the ticket)
- On `main`, `PhaseContext` has a field `fileOnTarget`, which runs git only when a check calls it. Look at how `phaseContext()` in `cstack/src/run-progress.ts` builds it before choosing how the new check reaches the repository. Scope item 1 of the ticket prefers a lazy value. (2026-12-09, from the brief of the run)
- #167 made `cstack publish` advise `git rebase -i --rebase-merges <hash>^` when a commit subject is refused. That rebase also gives the commits new hashes. The plan says whether the new check covers it, as a fact with its source. (2026-12-09, from the brief of the run)
- The plan phase has no start check any more, so do not rely on one. (2026-12-09, from the comment of 2026-12-08 on the ticket)
- The plan reader counts a blocking question as answered only when its answer holds a real date in the form YYYY-MM-DD. Test data that answers a blocking question needs a date. The test helper `answered()` in `cstack/test/phases.test.ts` writes one. (2026-12-09, from the comment of 2026-12-08 on the ticket)
- Each section of the plan reader has `placeholderLines`, next to `contentLines`. The "Hand-off log" is not the last section of the plan, so an entry written at the end of the file lands under `## History`. Test data that closes the ready phase needs a real entry in its "Hand-off log", as the fixture `cstack/test/fixtures/plans/ready-for-review.md` has. (2026-12-09, from the comment of 2026-12-08 on the ticket)
- Three tickets start at the same time in other worktrees. #197 also changes `cstack/src/phases.ts`: it changes the second line of the refusal of an open blocking question, far from the update-branch phase, and the template `cstack/skills/resolve-issue/templates/plan.md`. #168 changes `cstack/src/commands/tracker-comment.ts`, `cstack/src/commands/publish.ts`, `cstack/src/publish/record.ts`, the audit, `cstack/src/manifest.ts` and the guides `document.md` and `publish.md`. #176 (pull request #204, not merged yet) changes `cstack/src/temporary-patch.ts`, `cstack/src/commands/publish.ts`, `cstack/src/manifest.ts`, the commands `unit red`, `unit green` and `unit break`, the README and ADR-PVL-B. Change only the lines that this ticket needs. #166 waits for this ticket. (2026-12-09, from the brief of the run)
- Several tickets of the wave may change `README.md` or a specification page. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-09, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-09, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-09, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-09, from the brief of the run)
- The run uses the installed `cstack` 0.5.0 and its skills. Follow the installed skill and the guides that `cstack next` prints. Every helper starts as a Claude Code sub-agent, and the units run one after the other. (2026-12-09, from the brief of the run)
- When a guard of `cstack` 0.5.0 refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. The retrospective also lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. (2026-12-09, from the brief of the run)
- Never start an Orca worker for a helper. Nobody runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-09, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-09, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. Never change `.cstack/settings.json` in this branch. (2026-12-09, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-09, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-09, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-09, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-09, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-09, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-09, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-09, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. Give `cstack unit red` and `cstack unit green` the absolute path of the plan file, because a relative path did not work in the run of #176. (2026-12-09, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-09, from the brief of the run)
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. (2026-12-09, from the brief of the run)
- Before `cstack unit red`, make every change of an existing test that a `- Changes test:` line of the unit names. `cstack unit green` replays the copy of the test taken at the red run, so a change made after it is refused. (2026-12-09, from the brief of the run)
- When the user answers a decision after the build and the answer changes code or tests, build it as a unit of the plan, not as a fix commit. Otherwise a changed old test case is not declared, and the check of the old tests stops the push. (2026-12-09, from the brief of the run)
- The check of the old tests also puts back the old version of a fixture under `cstack/test/`. A case whose words do not change can still fail with the old fixture, so declare it in the plan. (2026-12-09, from the brief of the run)
- When the check of the old tests stops the push, the blocking question in the plan quotes each case exactly as the refusal prints it: the test file in backticks, a colon, then the name of the case in quotes. Otherwise the user's "Yes" does not count. (2026-12-09, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-09, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says: the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop. Never answer a question yourself. (2026-12-09, from the brief of the run)
- Orca may wake this run with an automatic message that says the coordinator stopped without answering. That message is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-09, from the brief of the run)
- When this run must tell the coordinator about a problem, it sends it with `orca orchestration ask` and the `--from` value of Orca's preamble. (2026-12-09, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-09, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-09, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-09, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-09, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-09, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-09, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-09, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-09, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-09, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-09, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-09, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-09, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-09, from the brief of the run)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-09, from the brief of the run)

- The new done check of the update-branch phase is one exported, named check in `cstack/src/phases.ts`, next to `handOffLogged`, with a `WHY:` comment that names #165. The update-branch phase uses it through `allOf`, as the questions and ready phases do, so that a later check joins the same list. Units 3 and 4 build it. (2026-12-09, from the brief of the run)
- The check reads only the content lines of the "Review log" and the "Hand-off log", as `contentLines` of the plan reader gives them. A line inside an HTML comment and a placeholder line do not count. A line inside a fenced code block counts. Unit 3 builds it, with the case "the done checks and start conditions > the commits that the logs name > asks only about the words of 7 to 40 hexadecimal characters of the two logs, outside comments". (2026-12-09, an assumption not asked)
- A word is a run of 7 to 40 characters from 0-9, a-f and A-F, with no letter, digit or underscore right before or after it. Unit 3 builds it, with the same case. (2026-12-09, an assumption not asked)
- A word names a commit only when `git rev-parse --verify --quiet --end-of-options <word>^{commit}` succeeds and gives a hash that starts with the word in lower case. Any other word is ignored: a word that git cannot resolve, an ambiguous prefix, the prefix of a tree or a blob, and a branch or tag name made of hexadecimal characters. Unit 1 builds it, with the case "commitOnBranch > says that a word is not a commit when git cannot resolve it, when it names a tree, or when it is a branch name, and still finds a real commit". (2026-12-09, a tested answer)
- A commit is kept when `git merge-base --is-ancestor` finds it in `HEAD`, or in the target ref that `targetRef()` of `cstack/src/plan/commits.ts` gives, which is the upstream of the target branch when it has one. The check asks the target ref only for a commit that `HEAD` does not hold. Unit 1 builds it, with the cases "commitOnBranch > says that a commit of HEAD is kept, in lower and in upper case", "commitOnBranch > says that a commit that only the target branch holds is kept" and "commitOnBranch > reads the upstream of the target branch when it has one". (2026-12-09, from the ticket)
- The close refuses each commit that is neither in `HEAD` nor in the target ref with one line, word for word, where `<section>` is `Review log` or `Hand-off log`, `<word>` is the word as the plan writes it, and `<ref>` is the target ref: "<section> names the commit `<word>`, which is on neither the branch nor `<ref>`. Under `## <section>`, replace `<word>` with the hash that the same commit has after the rebase, or delete it when the rebase dropped that commit. `git log --oneline <ref>..HEAD` lists the commits of the branch." Unit 3 builds it, with the case "the done checks and start conditions > the commits that the logs name > refuses a gone commit of the Review log with the words that say how to fix it". (2026-12-09, the user, through the coordinator)
- When a commit is not in `HEAD` and cstack cannot read the target branch, the close refuses with its own line, word for word: "<section> names the commit `<word>`, which is not on the branch, and cstack cannot read the target branch `<ref>` to check it. Check the `Target branch` line of the plan, fetch the branch, and run the same command again." Here `<ref>` is the name on the `Target branch` line. Units 1 and 3 build it, with the cases "commitOnBranch > says that it cannot read a target branch that does not exist, and still keeps a commit of HEAD" and "the done checks and start conditions > the commits that the logs name > says when it cannot read the target branch". (2026-12-09, the user, through the coordinator)
- The close gives one message for each refused word and each section where it appears. The "Review log" comes first, then the "Hand-off log", and inside a section the words come in the order of their first appearance. A word repeated in the same section gives one message. Unit 3 builds it, with the case "the done checks and start conditions > the commits that the logs name > names each gone word once per section, the Review log first, in the order of first appearance". (2026-12-09, an assumption not asked)
- The check has no special case for the `integration` setting. With `merge`, the commits keep their hashes, so the check passes. (2026-12-09, an assumption not asked)
- The simulated run of `cstack/test/e2e/resolve-issue.test.ts` stays unchanged. Its "Review log" and "Hand-off log" name no commit, so it still closes the update-branch phase. The unit tests prove the refusals. (2026-12-09, the user, through the coordinator)
- In `cstack/guides/resolve-issue/update-branch.md`, step 4 of the section "Update" gets two more sentences at its end, word for word: "After a rebase, replace each commit hash in the "Review log" and the "Hand-off log" with the new hash of the same commit, because `cstack next --done update-branch` refuses a hash that is no longer on the branch. When the rebase dropped a commit, delete its hash." Steps 1 to 5 keep their numbers. Unit 6 builds it. (2026-12-09, the user, through the coordinator, who accepted the case of a dropped commit; `check-wording.ts` found no problem)
- The paragraph of `cstack next` in `README.md` gets one sentence, right after "The call `--done ready` also refuses while the "Hand-off log" is empty or still holds a placeholder line of the template.". The sentence is, word for word: "The call `--done update-branch` also refuses while the "Review log" or the "Hand-off log" names a commit that is on neither the branch nor its target." The document phase writes it, in a `docs:` commit apart from the code. (2026-12-09, an assumption not asked)
- A hash of a commit that sits only on another branch, such as the branch of another open pull request, is refused too, as decision 5 of the specification says. Unit 1 builds it, with the case "commitOnBranch > says that a commit that only another branch holds is gone". (2026-12-09, the user, through the coordinator)
- The user confirmed the two negative criteria of the ticket, as they stand under `## Negative criteria`. (2026-12-09, the user, through the coordinator)
- The check reaches git through one more function field of `PhaseContext`, which `phaseContext()` in `cstack/src/run-progress.ts` binds to the repository root and the target branch, as it binds `fileOnTarget`. Git runs only when the check calls the function. The check never runs git itself, so `cstack/test/phases.test.ts` tests it with a fake function. The literal context of `checkExecutor()` in `cstack/src/report/reports.ts` and the three test helpers that build a `PhaseContext` give the new field too. The comment that this ticket leaves on #166 says which field it added and that #166 adds its own lazy field the same way. Units 1 and 2 build it. (2026-12-09, the user, through the coordinator)
- `cstack publish` runs the same rule on the plan that it read, with the same message lines as the close of the update-branch phase, from the same code. It runs after its own update of the branch and after the tests that this update starts, and before the check of the old tests and the push. A `WHY:` comment above the call says why it stays after the tests: a refusal before them would leave no test marker, so the next run would push the rebased code untested. When it refuses, it exits with 1, pushes nothing, and prints the lines as broken rules. Unit 5 builds it. (2026-12-09, the user, through the coordinator, who accepted the place in `cstack publish` and its comment)
- The new cases of `cstack publish` go into a new test file, `cstack/test/publish-gone-commits.test.ts`, which uses `cstack/test/helpers/publish-env.ts`, so that this branch does not touch `cstack/test/publish.test.ts`, where #168 and #176 may add cases. (2026-12-09, an assumption not asked)
- The guide `cstack/guides/resolve-issue/publish.md` stays unchanged, because #168 changes it and its part "Exit code 1" already says to fix any other reason and run the command again. The refusal itself says what to write in the plan file, and the guide already says to change the plan file only in a fix commit that you push. (2026-12-09, an assumption not asked)
- The paragraph of `cstack publish` in `README.md` gets one sentence, right after "It brings the branch up to date with its target branch and runs the tests.". The sentence is, word for word: "Then it refuses to push while the "Review log" or the "Hand-off log" of the plan names a commit that is on neither the branch nor its target." The document phase writes it, in the same `docs:` commit as the sentence of `cstack next`. (2026-12-09, an assumption not asked)
- When this run reaches the publish phase, it updates the branch from `main` first. It expects a conflict in `cstack/src/commands/publish.ts` if #168 or #176 merged before. Pull request #204 of #176 is green and waits for the user's merge. (2026-12-09, from the coordinator)
- The first case of `cstack/test/publish-gone-commits.test.ts` goes on after the refusal: it writes the new hash into the plan, commits the plan, runs `cstack publish` again, and checks exit code 0 and exactly one push. Unit 5 builds it. (2026-12-09, the user, through the coordinator)
- The user approved the plan with its six units. The plan declares no change of an existing test. (2026-12-09, the user, through the coordinator)
- Pull request #204 of #176 is merged into `main` at 76b8cca. It changes `cstack/src/commands/publish.ts` (one import and the reading of the review markers), the imports of `cstack/test/publish.test.ts`, and the text of exit code 5 in `cstack/src/manifest.ts`. Keep building as planned. When the branch is updated from `main`, in the update-branch phase and again before publishing, expect these changes and keep both sides of any conflict. (2026-12-09, from the coordinator)

## Architecture

The approach is locked by the user's answers of 2026-12-09, so no architecture blueprints were drawn. A new function `commitOnBranch()` in `cstack/src/plan/commits.ts` asks git about one word, next to `fileOnTarget()` and with the same `targetRef()`. `PhaseContext` gets a field of the same name, which `phaseContext()` and the done report bind to the repository root, so git runs only when a check calls it. The pure check `noGoneCommit` in `cstack/src/phases.ts` reads the two logs and builds the refusal lines. The update-branch phase uses it through `allOf`. `cstack publish` calls the same check with its own binding, after its update of the branch and its tests, and before the check of the old tests, as `buildDone` is already shared. Security: the words are hexadecimal only and go after `--end-of-options`, so there is no security surface to cover.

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

### Unit 1: Say whether a word of the plan names a commit that the branch or its target holds
- Files: `cstack/src/plan/commits.ts`, `cstack/test/plan/commits.test.ts`
- Test: `cstack/test/plan/commits.test.ts`: commitOnBranch > says that a commit of HEAD is kept, in lower and in upper case
- Test: `cstack/test/plan/commits.test.ts`: commitOnBranch > says that a commit that only the target branch holds is kept
- Test: `cstack/test/plan/commits.test.ts`: commitOnBranch > says that a commit that a rebase replaced is gone, and names the target ref
- Test: `cstack/test/plan/commits.test.ts`: commitOnBranch > says that a commit that a rebase dropped is gone
- Test: `cstack/test/plan/commits.test.ts`: commitOnBranch > says that a commit that only another branch holds is gone
- Test: `cstack/test/plan/commits.test.ts`: commitOnBranch > reads the upstream of the target branch when it has one
- Test: `cstack/test/plan/commits.test.ts`: commitOnBranch > says that a word is not a commit when git cannot resolve it, when it names a tree, or when it is a branch name, and still finds a real commit
- Test: `cstack/test/plan/commits.test.ts`: commitOnBranch > says that it cannot read a target branch that does not exist, and still keeps a commit of HEAD
- Minimum code: in `cstack/src/plan/commits.ts`, export the interface `CommitOnBranch { ref: string; state: "kept" | "gone" | "not-a-commit" | "unreadable" }` and the function `commitOnBranch(repoDir: string, targetBranch: string, word: string): CommitOnBranch`, next to `fileOnTarget()`, with a doc comment. It runs `git rev-parse --verify --quiet --end-of-options <word>^{commit}` through the local `git()` helper, which captures standard error. When that fails, or when the hash it prints does not start with the word in lower case, the state is `not-a-commit`. Otherwise it runs `git merge-base --is-ancestor --end-of-options <hash> HEAD`. When that succeeds, the state is `kept`. Only then does it call `targetRef(repoDir, targetBranch)`. A `PlanFormatError` from it gives the state `unreadable`, with the target branch name as `ref`. Otherwise it runs `git merge-base --is-ancestor --end-of-options <hash> <ref>`, which gives `kept` or `gone`, with that ref as `ref`. In the states `not-a-commit` and `kept` by `HEAD`, `ref` is the target branch name, because the target was not read.
- Refactor: none
- Commit message: feat(cli): say whether a word of the plan names a commit that the branch or its target holds
- Depends on: none

The tests build real repositories with the helpers that `commits.test.ts` already has. A rebase test commits on a branch, commits on `main`, then runs `git rebase main` on the branch, so the old hash still resolves but is on neither side. A dropped commit is a branch commit whose change `main` already holds, so `git rebase main` skips it. The module `commits.ts` exists, so a static named import of `commitOnBranch` only leaves it undefined until the code exists, and the other cases of the file still run. I checked this with vitest 5.1.0 on 2026-12-09.

### Unit 2: Give the checks of the phases a way to ask git about a commit
- Files: `cstack/src/phases.ts`, `cstack/src/run-progress.ts`, `cstack/src/report/reports.ts`, `cstack/test/run-progress.test.ts`, `cstack/test/phases.test.ts`, `cstack/test/template.test.ts`
- Test: `cstack/test/run-progress.test.ts`: the target branch check of the phase context > says through the phase context whether a word names a commit that the branch or its target holds
- Minimum code: add the required field `commitOnBranch: (word: string) => CommitOnBranch` to `PhaseContext` in `cstack/src/phases.ts`, with the doc comment "Says whether a word of the plan names a commit that HEAD or the target branch holds. Git runs only when it is called.". In `phaseContext()` of `cstack/src/run-progress.ts`, bind it next to `fileOnTarget`, as `(word: string) => commitOnBranch(cwd, plan.header["Target branch"], word)`. In `checkExecutor()` of `cstack/src/report/reports.ts`, bind it the same way with `where.root`. In the three test helpers that build a `PhaseContext` literal (`context()` in `cstack/test/phases.test.ts`, the context of `cstack/test/template.test.ts` and the context of the `missingToStart` block of `cstack/test/run-progress.test.ts`), add `commitOnBranch: () => ({ ref: "main", state: "kept" })`, so that `npm run typecheck` passes. No existing case changes what it checks.
- Refactor: none
- Commit message: feat(cli): let the checks of the phases ask git whether a commit is still on the branch
- Depends on: 1

The new case uses the `setup()` of the block "the target branch check of the phase context": it commits on the branch `work`, and checks that `context.commitOnBranch(<that hash>)` is `kept` and that `context.commitOnBranch("ffaa0099")` is `not-a-commit`.

### Unit 3: Find the commits of the two logs that are gone
- Files: `cstack/src/phases.ts`, `cstack/test/phases.test.ts`
- Test: `cstack/test/phases.test.ts`: the done checks and start conditions > the commits that the logs name > refuses a gone commit of the Review log with the words that say how to fix it
- Test: `cstack/test/phases.test.ts`: the done checks and start conditions > the commits that the logs name > says when it cannot read the target branch
- Test: `cstack/test/phases.test.ts`: the done checks and start conditions > the commits that the logs name > names each gone word once per section, the Review log first, in the order of first appearance
- Test: `cstack/test/phases.test.ts`: the done checks and start conditions > the commits that the logs name > asks only about the words of 7 to 40 hexadecimal characters of the two logs, outside comments
- Test: `cstack/test/phases.test.ts`: the done checks and start conditions > the commits that the logs name > passes kept commits and words that are not commits
- Minimum code: in `cstack/src/phases.ts`, next to `handOffLogged`, export `noGoneCommit = ({ plan, commitOnBranch }: Pick<PhaseContext, "plan" | "commitOnBranch">): string[]`, with the comment "// WHY: after the rebase of the update-branch phase, the logs of the runs of #65, #66, #141, #163 and #173 named commits that were no longer on the branch (ticket #165)." It reads the `contentLines` of the section "Review log", then of the section "Hand-off log". In each section it finds the words with `/(?<![0-9A-Za-z_])[0-9A-Fa-f]{7,40}(?![0-9A-Za-z_])/g`, keeps the first appearance of each word, and calls `commitOnBranch(word)` once for each. A `gone` result gives the line "<section> names the commit `<word>`, which is on neither the branch nor `<ref>`. Under `## <section>`, replace `<word>` with the hash that the same commit has after the rebase, or delete it when the rebase dropped that commit. `git log --oneline <ref>..HEAD` lists the commits of the branch." An `unreadable` result gives the line "<section> names the commit `<word>`, which is not on the branch, and cstack cannot read the target branch `<ref>` to check it. Check the `Target branch` line of the plan, fetch the branch, and run the same command again." The other results give no line. The update-branch phase does not use the check yet: unit 4 adds it.
- Refactor: none
- Commit message: feat(cli): find the commits of the Review log and the Hand-off log that a rebase made gone
- Depends on: 2

The cases call `noGoneCommit` with the helper `context()` of the file and a fake `commitOnBranch` that records the words it is asked about and answers from a table. The case "asks only about…" puts a word in each of these places and checks the list of asked words: a word of 7 characters and one of 40 in the Review log (asked), an upper-case word in the Hand-off log (asked), a word on a line inside a fenced code block of the Review log (asked), a word of 6 and one of 41 characters (not asked), a word glued to a letter, such as `abc1234x` (not asked), a word inside an HTML comment of the Review log (not asked), and a word in the "Briefing" (not asked).

### Unit 4: Refuse to close the update-branch phase while a log names a gone commit
- Files: `cstack/src/phases.ts`, `cstack/test/next.test.ts`
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done update-branch refuses a commit of the Review log that a rebase replaced, and names the hash
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done update-branch refuses a commit of the Hand-off log that a rebase replaced
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done update-branch accepts the hash of a commit of the branch after the rebase
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done update-branch accepts the hash of a commit on the target branch
- Test: `cstack/test/next.test.ts`: cstack next > --done > --done update-branch ignores a hexadecimal word that names no commit, such as a colour code
- Negative criterion 1: cstack next > --done > --done update-branch refuses a commit of the Review log that a rebase replaced, and names the hash
- Negative criterion 2: cstack next > --done > --done update-branch refuses a commit of the Review log that a rebase replaced, and names the hash
- Minimum code: in `PHASES` of `cstack/src/phases.ts`, give the update-branch phase `{ done: allOf(noGoneCommit) }`.
- Refactor: none
- Commit message: feat(cli): refuse to close the update-branch phase while a log of the plan names a gone commit
- Depends on: 3

Each case builds its repository with `makeRepo()` and the helpers of `cstack/test/helpers/plan-repo.ts`, switches to a branch named `gambitl/units` (the `Branch` line of the fixture), commits on it with `commitFiles()`, and writes the plan from the fixture `ready-for-review.md` with that hash in its "Review log" or "Hand-off log". A rebase case then commits on `main` and runs `git rebase main` on the branch, so the hash in the plan is gone. It starts the run with the phases before update-branch marked done, as the tests of the ready phase do. A refused close exits with 1, prints "cstack: the phase update-branch cannot be closed.", prints the line of unit 3 with the old hash and with `main` as the ref, and leaves the phase not done. In the same case, a check of something present proves that the close works: after the plan names the new hash, the same close exits with 0. The colour code case writes `#ffaa0099` in the Review log next to the new hash of a real commit, and the close exits with 0.

Escalated on 2026-12-09: the first implementer saved a failing run with a broken test setup and could not reach green, so the second attempt discarded its code line and ran `cstack unit red 4` again. Departures from the unit as written: the three cases that accept a commit or a colour code also name the old commit that the rebase replaced, so that they can fail first. They check that the first close names only the old hash, then rewrite the plan and check exit code 0. The target-branch commit sits only on `main`, added after the rebase. The successful close checks that stderr does not contain "cannot be closed", because `cstack next` also prints a hook warning there.

### Unit 5: Refuse the push while a log names a gone commit
- Files: `cstack/src/commands/publish.ts`, `cstack/test/publish-gone-commits.test.ts`
- Test: `cstack/test/publish-gone-commits.test.ts`: cstack publish checks the commits that the plan names > refuses after its own rebase when the Review log names a commit that the rebase replaced, and pushes nothing
- Test: `cstack/test/publish-gone-commits.test.ts`: cstack publish checks the commits that the plan names > refuses a commit of the Hand-off log that a rebase made gone before it ran
- Test: `cstack/test/publish-gone-commits.test.ts`: cstack publish checks the commits that the plan names > pushes when the Review log names a commit of the branch and the target did not move
- Minimum code: in `publish()` of `cstack/src/commands/publish.ts`, right before `const old = await checkOldTests({`, call `noGoneCommit({ plan, commitOnBranch: (word) => commitOnBranch(located.root, plan.header["Target branch"], word) })`. When it gives lines, print "cstack publish: nothing was pushed, because <n> rule(s) are broken." on standard error, then each line after "- ", then the `summary()` of the record, and return 1. Put this comment right above the call: "// WHY: this check comes after the tests of the update. A refusal before them would leave no test marker, so the next run would push the rebased code untested (plan of ticket #165)." Import `noGoneCommit` from `../phases.js`, next to `buildDone`, and `commitOnBranch` from `../plan/commits.js`, next to `listUnitCommits`. Change no other line of the file.
- Refactor: none
- Commit message: feat(cli): refuse to push while a log of the plan names a commit that a rebase made gone
- Depends on: 1, 3

The new test file follows `cstack/test/publish.test.ts`: it uses `makePublishEnv()` from `cstack/test/helpers/publish-env.ts`, the same `run()` helper, a fake scenario with `gh pr create`, and a 30-second test timeout. To name a unit commit in the plan, a case writes its hash into the "Review log" or the "Hand-off log" of the plan file and commits the plan. The first case then puts a new commit on `main` of the remote, as the `moveMain()` helper of `publish.test.ts` does, so that `cstack publish` rebases. The second case rebases the branch itself onto a new local commit of `main` before it runs `cstack publish`. Both check exit code 1, the refusal line of unit 3 with the old hash, and that no push reached the remote. The first case then goes on: it writes the new hash of the same commit into the plan, commits the plan, runs `cstack publish` again, and checks exit code 0 and exactly one push, so the test proves the way out of the refusal too. The new file needs its own small helper to commit the plan again, because the helpers of `publish.test.ts` are local to that file. The ref in that line is the one that `targetRef()` gives in the test repository, so a case does not assume `origin/main`. The third case checks exit code 0 and one push.

### Unit 6: Tell the executor to replace the hashes of the logs after a rebase
- Files: `cstack/guides/resolve-issue/update-branch.md`, `cstack/test/guides/executor-bookkeeping.test.ts`
- Test: `cstack/test/guides/executor-bookkeeping.test.ts`: the end of each executor guide points to the close rule > update-branch: step 4 says to replace each commit hash of the logs after a rebase
- Minimum code: at the end of step 4 of the section "Update" of `cstack/guides/resolve-issue/update-branch.md`, add these two sentences, word for word: "After a rebase, replace each commit hash in the "Review log" and the "Hand-off log" with the new hash of the same commit, because `cstack next --done update-branch` refuses a hash that is no longer on the branch. When the rebase dropped a commit, delete its hash." Steps 1 to 5 keep their numbers, and no other line changes.
- Refactor: none
- Commit message: feat(skill): tell the executor to replace the commit hashes of the logs after a rebase
- Depends on: 4

The case checks that the guide holds both sentences word for word, and that step 5 still reads "5. Run the commands of the `testCommands` setting again.".

## Documentation duties

- README: applies, written to `README.md` in the document phase. The paragraph of `cstack next` and the paragraph of `cstack publish` each get the sentence that `## Decisions` gives word for word, in one `docs:` commit apart from the code.
- Guides of the skill: applies, written to `cstack/guides/resolve-issue/update-branch.md` by unit 6. The guide `publish.md` does not change.
- Specification page: applies, written to US-9 of `docs/projects/run-lessons-into-checks.md` in the document phase. It says that `cstack publish` runs the same check before the push, as the user decided on 2026-12-09, and that the check reaches git through a function of the phase context instead of a plain root.
- Comment on the ticket #165: applies, written in the document phase. It says what was built, the two refusal lines, and that `cstack publish` runs the same check, as the user chose.
- Comment on the next ticket #166: applies, written in the document phase. It says that `PhaseContext` now has the function field `commitOnBranch`, bound in `phaseContext()` and in `checkExecutor()` of `cstack/src/report/reports.ts`, that the user chose a bound function over a plain root on 2026-12-09, and that #166 adds its own lazy field for the run folder the same way, including in the three test helpers that build a `PhaseContext`.
- Decision record: does not apply. The new field follows the pattern of `fileOnTarget`, and the choice is recorded in the plan, the ticket comments and the specification page.
- Release notes: does not apply. They are written when a version is released.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: Rebases after the update-branch phase
The new check runs once, when the update-branch phase closes. It does not see a rebase that comes later: the rebase that `cstack publish` makes before its first push when the target branch moved, the rebase that the refusal of a commit subject asks the user to run (#167), the autosquash rebase that the refusal of a home folder path asks for, or a branch update after the run. In the plan of #163, the hashes of the "Hand-off log" went gone in such a later rebase. Should this ticket keep its scope and leave these later rebases to a follow-up ticket, or should it also run the same check in `cstack publish` before the push?
- For: the user
- Answer: Also run the check in `cstack publish`. The user picked "Ajouter aussi le contrôle à `cstack publish` : le ticket grossit et touche `publish.ts`, ce qui le fait attendre #168 et #176." The user, through the coordinator, on 2026-12-09.

### Question 2: How the check reaches git
Item 2 of the CTO review block of the ticket says that the repository root reaches the checks through `phaseContext()`, and the body of #166 counts on that root. I recommend another shape: one more function field of `PhaseContext`, which `phaseContext()` binds to the repository root and the target branch, as it binds `fileOnTarget` today, so git runs only when the check calls it and the check can be tested with a fake. #166 would then add its own lazy field for the run folder, which also needs the plan file path. May the check reach git through such a bound function field, instead of a plain `root` field?
- For: the user
- Answer: Yes, a bound function field. The user picked "Fonction liée, comme fileOnTarget (recommandé) : le contrôle reste testable sans vrai dépôt ; #166 ajoute son propre champ." The user, through the coordinator, on 2026-12-09.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- `cstack publish` also refuses to push while the "Review log" or the "Hand-off log" of the plan names a commit that is on neither the branch nor its target. It checks after its own update of the branch and the tests, before the check of the old tests and the push, so it sees the rebase that it made itself and any rebase made before it ran. Blocking question: 1
- `PhaseContext` gets one more function field, which `phaseContext()` binds to the repository root and the target branch, instead of a plain repository root as item 2 of the ticket's CTO review block words it. #166 adds its own lazy field the same way. Blocking question: 2

## Review log

Impact notes. The new field `commitOnBranch` of `PhaseContext` is built in three places in `cstack/src`, which are `phaseContext()`, `checkExecutor()` and the call in `cstack publish`, and in three test helpers. Typecheck shows no other builder. The usual companions of `cstack/src/phases.ts` are its tests, `run-progress.ts` and `reports.ts`, and all of them changed. The `WHY:` comments of the changed files do not conflict with the plan.

Findings of the four reviewers. Correctness found nothing at confidence 80 or above, and its full `npm test` passed with 2418 tests. Security found nothing, because words reach git only as hexadecimal text after `--end-of-options`. Conventions found nothing. Simplicity found nothing to cut. Two style notes were declined: `allOf(noGoneCommit)` wraps one check on purpose, so that #166 can add its own (plan decision), and the guide sentence stays word for word as the user approved it. No fix commit was needed.

Independent review: changed nothing, no bug found. Judgment calls for the pull request body. First, git cannot resolve an ambiguous short hash, so the check ignores it, and a gone commit written that way slips through, as does one that `git gc` already deleted. Second, a word made only of digits, such as a date, is also asked to git, which is harmless unless it starts the hash of a gone commit. Third, `cstack publish` fetches the target branch, but `cstack next --done update-branch` reads only local refs, so a hash of a commit that local `main` has and `origin/main` lacks counts as gone.

## Briefing

**What you should know about what was built**

The branch does what the ticket asked, and one thing more that you chose. `cstack next --done update-branch` now refuses a hash in the "Review log" or the "Hand-off log" that is on neither the branch nor its target. The refusal names the hash and says to replace it, or to delete it when the rebase dropped the commit. As you decided, `cstack publish` runs the same check after its own rebase and tests, right before the push. I ran the type check and the six changed test files again: 153 cases pass. The full suite passed after the rebase onto `main`.

**What you need to do**

Merge the pull request once it is open and its checks are green. Nothing else needs your decision.

**What to watch**

- The check catches the usual case, not every case. A gone hash passes without a word when it is too short to be unique, when `git gc` already deleted the old commit, or in a fresh clone. The close of the branch update phase also reads only local refs, so it trusts the last fetch.
- Before the first push, each `cstack publish` rebases again when `main` moved, and the hashes you just fixed are gone again. In a busy wave, expect one or two refusals, each after a full test run of about 90 seconds.
- I tried the merge with the branch of the ticket that posts the comments that need the pull request link (#168). `publish.ts` merges cleanly, but `README.md` conflicts on the `cstack next` and `cstack publish` lines, because both tickets add a sentence there. Whoever merges second keeps both sentences. The open pull request #205 merges cleanly.

**What changed since the plan**

- Three cases of the branch update close also name the commit that the rebase replaced, so that they could fail before the code existed. Each checks the refusal first, then fixes the plan and checks that the close passes.

### Details

The build matches the approved plan. `commitOnBranch()` in `cstack/src/plan/commits.ts` (lines 68 to 85) asks git about one word: `git rev-parse --verify --quiet --end-of-options <word>^{commit}`, then `git merge-base --is-ancestor` against `HEAD`, and only then against the ref of `targetRef()`. `PhaseContext` has the new function field `commitOnBranch` (`cstack/src/phases.ts`, line 33), bound in `phaseContext()` (`cstack/src/run-progress.ts`, line 38) and in `checkExecutor()` (`cstack/src/report/reports.ts`, line 71). The pure check `noGoneCommit` (`cstack/src/phases.ts`, lines 93 to 112) reads the content lines of the two logs and builds the two refusal lines that `## Decisions` fixes word for word. The update-branch phase uses it through `allOf` (`cstack/src/phases.ts`, line 186). `cstack publish` calls it right before `checkOldTests()`, under its `WHY:` comment (`cstack/src/commands/publish.ts`, lines 250 to 255). Step 4 of `cstack/guides/resolve-issue/update-branch.md` carries the two approved sentences. On 2026-12-09 I ran `npm run typecheck` and vitest on `plan/commits.test.ts`, `phases.test.ts`, `next.test.ts`, `publish-gone-commits.test.ts`, `run-progress.test.ts` and `guides/executor-bookkeeping.test.ts`: the type check passed and 153 cases passed. The "Hand-off log" says the full suite passed after the rebase, and the correctness reviewer ran 2418 tests green.

The earlier questions are all resolved. Blocking question 1 (the rebases after the branch update phase) was answered by adding the check to `cstack publish`, which unit 5 built, with the recovery case that the plan added. Blocking question 2 (how the check reaches git) was answered with the bound function field, which unit 2 built, and the comment on #166 that explains it is posted. The dropped commit case is in both the refusal line and the guide sentence. The conflict risk with #176 is gone: its pull request #204 merged at 76b8cca, which is now both `origin/main` and the merge base of this branch, and the rebase had no conflict. The limit about a fresh clone, noted before the plan, still holds and is part of the first item below.

The first item to watch comes from the independent review, and it is non-blocking. The check ignores any word that git cannot resolve to exactly one commit, so an ambiguous short hash, a commit that `git gc` pruned, or a fresh clone lets a gone hash through. The close of the branch update phase compares with the ref of `targetRef()`, which is the upstream `origin/main` when the local branch has one (`cstack/src/plan/commits.ts`, line 33), and it does not fetch. Step 1 of the update guide fetches first, so this matters only when local `main` holds commits that `origin/main` lacks. A word made only of digits, such as a date written without dashes, is also asked to git, which is harmless unless it starts the hash of a gone commit. I propose no change: making the check stricter would turn a missing object into a refusal, which goes against decision 5 and the narrow check the user chose on 2026-12-05. By default these limits go into the pull request body as judgment calls of the review.

The refusal loop in `cstack publish` is non-blocking. Before the first push, each call fetches and rebases when the target moved (`cstack/src/commands/publish.ts`, line 220), runs the full suite, and then the new check refuses the hashes that the rebase replaced. The loop ends when `main` stays still between two calls. A fix would need `cstack publish` to rewrite the plan itself, which only a fix commit of the run may do, so I keep the plan's choice.

The conflicts are non-blocking. On 2026-12-09 I ran `git merge-tree --write-tree` of this branch with `gambitl/waiting-comments` (the branch of #168) and with `gambitl/date-form` (pull request #205 of #197). With the first, `cstack/src/commands/publish.ts`, `cstack/src/manifest.ts`, `cstack/test/publish.test.ts` and `cstack/test/audit.test.ts` merged without conflict, and `README.md` conflicted on the bullet of `cstack next` and the bullet of `cstack publish`, where each branch adds its own sentence. Decision 13 of the specification says the branch update phase resolves such a conflict, so whoever merges second keeps both sentences. With the second, the merge was clean, although both branches change `cstack/src/phases.ts`, `cstack/test/next.test.ts` and `cstack/test/template.test.ts`.

Two things changed from the plan, both in tests or tooling, not in behaviour. Unit 4 was escalated once, and its three accepting cases also name the old hash so that they can fail first, then rewrite the plan and check a clean close; the successful close checks that standard error does not hold "cannot be closed", because `cstack next` also prints a hook warning there. The review phase used `git diff 22513b7..HEAD` instead of the stale `git diff origin/main` after #204 merged. The executor notes also record that `cstack unit red` appended a warning note to the plan file during unit 6, which belongs in the retrospective. This run uses the installed `cstack` 0.5.0, so the new check does not guard this run itself; its own logs name no commit anyway.

I found no new question after the build. I checked security and authorization, data model lock-in, scale and performance, failure modes and rollback, operations and cost, reversibility and hidden coupling, and found nothing more to raise: words are hexadecimal only and go after `--end-of-options`, each log holds a few hashes asked once per section, the field is internal, a revert removes the check cleanly, and every builder of `PhaseContext` gives the new field.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): refuse to close the update-branch phase while the plan names a gone commit

````markdown
## What this does

After a rebase, the commits that the "Review log" and the "Hand-off log" name can get new hashes. Then the logs point at commits that are no longer on the branch. This change makes `cstack next --done update-branch` refuse such a hash. The message names the hash and its section. It says to write the hash that the same commit has after the rebase, or to delete it when the rebase dropped the commit.

The check finds every word of 7 to 40 hexadecimal characters in the two logs. It keeps only words that git resolves to a commit. A colour code is ignored. A commit that `HEAD` or the target branch holds is accepted.

## Decisions and why

- `cstack publish` runs the same check, with the same messages, after its own update of the branch and its tests, and before the push. The user chose this, because a rebase that comes after the update-branch phase also makes hashes gone. It stays after the tests so that a refusal leaves a test marker.
- The check reaches git through a new function field of `PhaseContext`, `commitOnBranch`, bound like `fileOnTarget`. It does not use a plain repository root. This keeps the check testable with a fake function, and the next ticket (#166) adds its own field the same way.
- The update-branch guide has two new sentences in step 4. The README and the specification page describe the check.

## Files touched

`cstack/src/plan/commits.ts`, `cstack/src/phases.ts`, `cstack/src/run-progress.ts`, `cstack/src/report/reports.ts`, `cstack/src/commands/publish.ts`, `cstack/guides/resolve-issue/update-branch.md`, their tests, `README.md` and `docs/projects/run-lessons-into-checks.md`.

## Judgment calls from the independent review

The reviewer changed nothing. It raised three limits that are accepted. An ambiguous short hash, or a commit that `git gc` already deleted, is ignored, so a gone commit written that way is not caught. A word made only of digits, such as a date, is also asked to git, which is harmless. The close of the update-branch phase reads only local refs, while `cstack publish` fetches first, so a commit that only local `main` holds counts as gone.

## Risk

This pull request changes `cstack/src/commands/publish.ts` and `README.md`, as #168 does. The sentences of the README may conflict when the second one merges. Keep both sentences.

The plan file is `docs/plans/2026-12-09-165-refuse-to-close-the-update-branch-phase-while-the-plan-names-a-commit-that-is-gone.md`.

Fixes #165
````

## Documentation

- Comment on the ticket #165, posted with `cstack tracker comment`: https://github.com/gambitl/claude-code-stack/issues/165
- Comment on the next ticket #166: https://github.com/gambitl/claude-code-stack/issues/166
- `README.md`: one sentence each in the paragraphs of `cstack next` and `cstack publish`.
- Specification page `docs/projects/run-lessons-into-checks.md`: two lines added to US-9.
- Guide `cstack/guides/resolve-issue/update-branch.md`: written by unit 6.
- Decision record: none, as the plan says.

## Executor notes

- Unit 4 got stuck: the first implementer saved a failing run with a broken test setup, and `cstack unit green 4` refused the fixed test. The escalated implementer discarded its code line and ran `cstack unit red 4` again.
- `cstack unit red` appended a warning note to the plan file during unit 6, and the implementer restored the file with `git restore`.
- The review phase listed `git diff origin/main` that was stale after #204 merged, so I gave the reviewers `git diff 22513b7..HEAD`.

## Hand-off log

- 2026-12-09: executor run started the build and moved the ticket #165 to "in progress".
- 2026-12-09: the same run built the six units (unit 4 was escalated once), reviewed the branch, rebased it onto `main` with no conflict, and documented the ticket. The full tests passed after the rebase.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan**

**Should this ticket keep its scope, and leave the rebases that come later to a follow-up ticket?** The check runs once, when the branch update phase closes. It does not see the rebase that `cstack publish` makes when the target moved, the rebases that its refusals ask for, or a branch update after the pull request opens. In a wave, `main` moves several times a day, so the rebase of `cstack publish` may well be the most common case. Until the follow-up ships, a pushed plan can still name commits that are gone. I recommend keeping the scope, because a check before the push would change `publish.ts`, which two tickets of this wave (#168, #176) change now. I will propose the follow-up in the pull request.

**May the check reach git through a function that `phaseContext()` binds, instead of a plain repository root?** The review block of the ticket says that "the repository root reaches the checks", and the ticket that saves the reviewer's report (#166) counts on that root. A bound function works like `fileOnTarget` and `hookTraced` today, and the check stays testable with a fake. The cost is that #166 adds its own lazy field instead of reusing a root. I recommend the bound function, and I will say so in the comment on #166.

**I will do this unless you say no**

- A commit that the rebase dropped, because the target already holds the same change, has no new hash. So the refusal and the guide sentence will also say to delete the hash in that case. I will run the wording check again on the new sentence.
- The refusal gives one line for each hash and section, names the target, and points to `git log --oneline <target>..HEAD`.
- When a hash is not on the branch and the target cannot be read, the close refuses and says how to fix the `Target branch` line.
- A hash that sits only on another branch is refused too, as decision 5 of the specification wants.
- The simulated run stays unchanged, because its logs name no commit.

**I checked it myself**

- With git 2.55.0, the word rule resolves a 7-character prefix in both cases, and it ignores a colour code, the prefix of a tree and a branch named `deadbeef1`.
- After a rebase, a dropped commit still resolves, and it is on neither the branch nor the target, so the check refuses it.

**Good to know**

The check sees a gone hash only while git still keeps the old commit, which the reflog does for weeks. In a fresh clone, a gone hash resolves to nothing, and the check lets it pass without a word.

#### Details

The rebases after the branch update phase are blocking question 1 of the plan. No test can answer it, so the user has to. I keep the draft recommendation: keep the scope and propose a follow-up. The gap is real. `cstack publish` rebases before its first push when the target moved (`cstack/src/commands/publish.ts`, line 220; `updateBranch()` in `cstack/src/publish/branch.ts`, line 49, with the rebase at line 59). The refusal of a commit subject advises an interactive rebase (`cstack/src/publish/commit-subjects.ts`, line 37). A second `cstack next --done update-branch` prints that the phase is already done and runs no check (`cstack/src/commands/next.ts`, line 165). I added one fact to the draft: in a wave, the target moves often between the close of this phase and the push, so the rebase of `cstack publish` is likely the most frequent source of gone hashes, as in the plan of #163. A check in `cstack publish` before the push is the right place for the follow-up. It must wait for #168 and #176, which change `publish.ts`, under decision 14 of the specification. If nobody decides, the run keeps the scope of the ticket, and the user-facing promise of the ticket holds only up to the push.

How the check reaches git is a new blocking question for the user, and no test can answer it. The draft put it under "I will do this unless you say no", but item 2 of the ticket's own review block reads: "The repository root reaches the checks through `phaseContext()`. #166 needs the same root for its own done check, so it builds on this ticket." The body of #166 repeats it: "#165 lets the checks of the phases reach the repository through `phaseContext()` ... The new done check needs it to read the run folder and git." A function field departs from the letter of that locked text, so the user should confirm it instead of letting it pass by default. I still recommend the function field. `phaseContext()` already binds `fileOnTarget` as a plain function (`cstack/src/run-progress.ts`, line 37) and reads the run folder through a getter (`cstack/src/run-progress.ts`, line 49: `get: () => traceExists(runFolder(cwd, planFile))`). So #166 can add its own getter for its report in the same way, and it needs the plan file path anyway, which a bare root does not give. The rejected option is a plain `root` field. It would let any check spawn git itself, and the check would need a real repository in `cstack/test/phases.test.ts`. Either way, the new field must also appear in the literal context of `checkExecutor()` in `cstack/src/report/reports.ts` (line 66, with `fileOnTarget` at line 70) and in the three test helpers that the code mapping lists. The comment on #166 in the document phase should say which field this ticket added and how #166 adds its own. If nobody decides, the plan follows the draft, and #166 reads a ticket text that no longer matches the code.

A commit that the rebase drops is non-blocking, and I tested it. In a scratch repository with git 2.55.0, a branch commit whose change also landed on `main` was skipped by `git rebase main` with the hint "use --reapply-cherry-picks to include skipped commits". Its old short hash still resolved with `git rev-parse --verify --quiet --end-of-options <hash>^{commit}`, and `git merge-base --is-ancestor` found it in neither `HEAD` nor `main`. So the check refuses it, which is right, but the draft message ("replace it with the hash that the same commit has after the rebase") gives an instruction that cannot be followed. The same holds for a fixup commit that an autosquash folds into another one. The message and the guide sentence of `## Decisions` should add that, when the rebase dropped the commit, you delete the hash or name the commit that now holds the change. The new guide sentence must go through `node cstack/scripts/check-wording.ts` again, together with `skill-size.test.ts` and `e2e/chain.ts`. Without this change, an executor that meets the case may guess, or report that it is stuck.

The other draft items stay as they are, and all are non-blocking. The message of the refusal follows decision 11 of the specification, and the target ref it names should be the one that `targetRef()` gives (`cstack/src/plan/commits.ts`, line 33). The refusal when the target cannot be read matches the `unreadable` state that `fileOnTarget()` already returns (`cstack/src/plan/commits.ts`, line 43). Refusing a hash that sits only on another branch is decision 5 of the specification, which is locked, so I do not reopen it. The simulated run stays unchanged because its logs name no commit, as the code mapping shows.

The word rule is non-blocking, and I checked the draft's evidence again. With git 2.55.0, `bff6674` and `BFF6674` both resolved to the full hash, `ffaa0099` resolved to nothing, a tree prefix resolved to nothing, and `deadbeef1` resolved to the commit of a branch with that name, so the rule "the resolved hash starts with the word in lower case" is needed and works. For a tree prefix, git prints "error: ... expected commit type" on standard error even with `--quiet`. The `git()` helper of `cstack/src/plan/commits.ts` captures standard error through `spawnSync`, so nothing leaks, but a new helper must keep capturing it.

The check relies on the local object store. After a rebase, the reflog keeps the old commits reachable for weeks, so git resolves a gone hash and the check refuses it. In a fresh clone, or after the reflog expires and `git gc` prunes, a gone hash resolves to nothing and the rule ignores it as a word that is not a hash. That is acceptable for a check that runs in the worktree right after the rebase, but it means the check cannot be reused as is in continuous integration.

I checked security and authorization, data model lock-in, scale and performance, operations and cost, and reversibility, and found nothing to raise: the words are hexadecimal only and go after `--end-of-options`, a log holds a few hashes at most, and the new field of `PhaseContext` is internal and easy to change.

**Added after the plan was drafted**

Nothing here needs your answer. The place of the check inside `cstack publish` is the right one, and I add two small things.

**I will do this unless you say no**

- The check in `cstack publish` stays after the tests, and a `WHY:` comment says why. If it ran before the tests, a refusal right after the rebase would leave no test marker, the file that tells the next publish to test again. The next `cstack publish` would then find nothing to update and push the rebased code untested. The comment stops #168, #176 or a later change from moving the check up to fail sooner.
- The first new publish case goes on after the refusal. It writes the new hash into the plan, commits it, runs `cstack publish` again, and checks that it pushes once. That proves the way out, not only the refusal.

**I checked it myself**

- The open pull request of #176 (#204) changes `publish.ts` only at one import and around the reading of the markers. #168 has no commit yet, and its ticket works after the push. So the lines that this plan adds should not conflict.
- After its own update, `HEAD` holds every commit of the target on `origin`. So in `cstack publish`, the check cannot refuse a commit of the target by mistake.

**Good to know**

- Before the first push, each `cstack publish` rebases again when `main` moved. It runs the full tests again, about 90 seconds, and the hashes you just fixed are gone again. In a busy wave, expect one or two rounds.
- Once the branch is pushed, `cstack publish` never rebases. After a rebase by hand, it first refuses the gone hashes, then refuses the push, because it never forces one.

#### Details

The place of the check in `cstack publish` is non-blocking, and I keep the plan's choice. `cstack publish` updates the branch only before the first push (`cstack/src/commands/publish.ts`, line 220). It runs the tests when it updated the branch or when the test marker exists (line 221), writes the marker when they fail (line 229) and removes it when they pass (line 236). The check of the old tests comes next (line 240). I rejected three other places. Inside `brokenRules()` (lines 71 to 130), the check would run before the update and miss the rebase that `cstack publish` makes itself, which is the case the user's answer to blocking question 1 is about. Right after `updateBranch()` and before the tests, a refusal would save one test run, but the marker would not exist. The next publish would get `false` from `updateBranch()` (`cstack/src/publish/branch.ts`, line 54) and no marker, so it would push code that no test ran on after the rebase. Writing the marker before that refusal would fix it, but it ties the new check to the marker for a small saving. After `checkOldTests()`, the refusal would come later and after a write of the publish record, with no gain. The risk of the chosen place is only that a later change moves it up, so the call carries a `WHY:` comment that names the test marker. If nobody decides, the plan stands without the comment.

The recovery of unit 5 is non-blocking. The first case of `cstack/test/publish-gone-commits.test.ts` already checks something present, the refusal line, so it satisfies the rule of the brief. It does not prove that the next publish pushes after the fix. I extend that case: after the refusal, it writes the hash that the commit has after the rebase into the "Review log", commits the plan, runs `cstack publish` again, and checks exit code 0 and one push. `cstack/test/publish.test.ts` already runs publish three times in one case, with the helper `recommit()` between the runs (the case at line 1492). So the helpers support it. The case name of the plan stays the same, because the change only adds steps. If nobody decides, the way out stays untested, and a mistake in the marker handling would show only in a real run.

The conflicts with #168 and #176 are non-blocking, and I checked them by reading the code. The diff of pull request #204 (#176) changes `cstack/src/commands/publish.ts` at the import of `reviewMarkers` (line 32), in `PublishDeps` (lines 43 to 48) and around the reading of the markers (lines 198 to 210). Unit 5 adds two imports at lines 6 and 8 and a few lines before line 240, more than three lines away from each hunk. The branch `gambitl/waiting-comments` of #168 has no commit beyond `main`, and its ticket names the lines that come after the push (the pull request link, the wait for the checks and the final print). Its negative criterion says that a waiting comment is never posted when `cstack publish` stopped before green checks, and a refusal of a gone hash stops before the push, so the two agree. The update of the branch before the publish phase, which `## Decisions` already plans, remains the place where a conflict would show.

The check cannot refuse a commit of the target by mistake in `cstack publish`, and I checked it by reading the code. `updateBranch()` fetches `refs/remotes/origin/<target>` and returns early only when that ref is an ancestor of `HEAD` (`cstack/src/publish/branch.ts`, line 54). Otherwise it rebases or merges onto it (lines 59 and 60). So after the update, every commit of the target on `origin` is in `HEAD`. When the local target branch has no upstream, `targetRef()` gives the local branch (`cstack/src/plan/commits.ts`, line 33), whose commits normally sit on `origin` too.

A loop of refusals is possible but short. Before the first push, every `cstack publish` fetches the target and rebases when it moved (`cstack/src/commands/publish.ts`, line 220). Each round then runs the full tests, about 90 seconds as the conventions file says, and gives the commits new hashes again, including the ones just fixed in the plan. It ends as soon as the target stays still between two runs. I propose no change, because any fix would need `cstack publish` to rewrite the plan itself, and only a fix commit of the run may change it.

After the first push, `cstack publish` never rebases (`cstack/src/commands/publish.ts`, line 220 needs `remoteBranchHead(...) === undefined`), and `pushBranch()` refuses a remote branch that is not an ancestor of `HEAD` (`cstack/src/publish/branch.ts`, line 34). So after a rebase by hand, such as the one of the plan of #163, the new check refuses first, and the refusal of the push comes on the next run. The check covers that case only when someone runs `cstack publish` after the rebase.

I checked security and authorization, data model lock-in, scale and performance, operations and cost, and reversibility for the new place of the check, and found nothing to raise.

### Open questions and answers

1. Blocking question 1: the rebases after the update-branch phase. Recommended answer: keep the scope of the ticket, because the user chose a narrow check on 2026-12-05, and a check in `cstack publish` would change `cstack/src/commands/publish.ts`, which #168 and #176 change now (decision 14 makes such tickets wait for each other). Propose a follow-up ticket in the pull request, under the open questions. The user chose the other option on 2026-12-09: also run the check in `cstack publish` (see blocking question 1). Evidence: the facts on `cstack/src/commands/publish.ts` line 220, `cstack/src/publish/commit-subjects.ts` line 37 and `cstack/src/commands/next.ts` line 165, and the "Hand-off log" of `docs/plans/2026-12-07-163-refuse-to-close-the-questions-phase-while-a-blocking-question-is-open.md`, whose three hashes resolve in this repository but are not on `main`.
2. Blocking question 2: how the check reaches the repository. The CTO advisor moved it up from "I will do this unless you say no", because the bound function departs from the words of item 2 of the ticket's review block and from the body of #166. Recommended answer: `PhaseContext` gets one more function field, which `phaseContext()` binds to the repository root and the target branch, exactly as it binds `fileOnTarget`. Git runs only when the check calls it. The check stays a pure function of its context, so `cstack/test/phases.test.ts` can test it with a fake. #166 then adds its own lazy field the same way, for the run folder. The other way is a plain `root` field, as the CTO review block words it. It would let every check run git itself, and #166 would still need the plan file path to find the run folder. The user chose the bound function field on 2026-12-09 (see blocking question 2).
3. Non-blocking, "I will do this unless you say no": the words of the refusal. Recommended answer: one line for each refused hash and section, such as: "Review log names the commit `4c4bcc1`, which is on neither the branch nor `origin/main`. Under `## Review log`, replace `4c4bcc1` with the hash that the same commit has after the rebase, or delete it when the rebase dropped that commit. `git log --oneline origin/main..HEAD` lists the commits of the branch." The CTO advisor added the case of a dropped commit, which it tested: a rebase skips a commit whose change the target already holds, so that commit has no new hash. The user accepted the dropped commit case and this format on 2026-12-09.
4. Non-blocking, tested: which words count as a commit. I checked it with git 2.55.0 in a scratch repository. `git rev-parse --verify --quiet --end-of-options <word>^{commit}` resolves a 7-character prefix in lower and in upper case, fails on the colour code `ffaa0099`, fails on the prefix of a tree, and resolves `deadbeef1` when a branch has that name. So the rule below ignores a word whose resolved hash does not start with the word, which leaves out branch and tag names. The rule also gave the expected result on the merged plans of #141, #163, #173 and #195 (see "Code mapping").
5. Non-blocking, an assumption not asked: what happens when a hash is not on the branch and cstack cannot read the target branch. Recommended answer: the close refuses, and the message says that cstack cannot check the hash and how to fix the `Target branch` line, as the plan phase does for a declared test file. The user accepted it on 2026-12-09.
6. Non-blocking, an assumption not asked: the simulated run of `cstack/test/e2e/resolve-issue.test.ts` stays unchanged. The ticket says that its "Review log" names no commit, so it still closes. The user chose the same for #164 on 2026-12-08, and accepted it for this ticket on 2026-12-09.
7. Non-blocking, an assumption not asked: the words of the new guide sentence and of the README sentence, written under `## Decisions`. `node cstack/scripts/check-wording.ts` found no problem in the guide sentences on 2026-12-09, after the advisor added the case of a dropped commit. `skill-size.test.ts` reads only `SKILL.md` and the ticket guide, and `e2e/chain.ts` reads no word of `update-branch.md`, so the new sentences do not concern them.
8. Non-blocking, an assumption not asked: a hash of a commit that sits only on another branch, such as the branch of another open pull request, is refused too, because decision 5 accepts only `HEAD` and the target branch. The logs of a run name the commits of its own branch, so this case should be rare. The user accepted it on 2026-12-09.
9. The negative criteria and the tested answers: the user said on 2026-12-09 that they are fine as they stand.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
