# Plan: #237 — P2-5: Exit with code 5 when git cannot read HEAD in the push, the branch update and the test checks

Format: cstack-plan/3
Written by: cstack 0.6.0
Date: 2026-12-14
Ticket: https://github.com/gambitl/claude-code-stack/issues/237
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/prove-the-ticket-at-the-push.md`), ADRs in `docs/decisions/`
Branch: gambitl/head-reads-in-checks
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-14T18:52:53+01:00
Ready for review at: 2026-12-14T19:44:02+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** the push, the update of the branch and the two test checks of `cstack publish` should stop with "a tool failed" when git cannot tell them which commit the branch is on.

- **What the title means**: `HEAD` is git's name for the commit that the branch points to right now. Before it pushes, `cstack publish` updates the branch onto its target and runs two checks. The check of the new tests proves that they fail on the old code. The check of the old tests runs the old version of each changed test on the new code. An exit code is the number that a command returns when it stops. Code 1 means that a rule refused the push. Code 5 means that a tool that cstack ran failed.
- **Why we are doing it**: #236 checks the three reads of `HEAD` in `publish()` itself. Six other reads, in the code that pushes, updates the branch and runs the two checks, still keep git's output without checking that git succeeded. When git fails there, cstack goes on with an empty commit. The worst case is a false refusal of the push. Its message says that the branch on origin has a commit that the local branch lacks, which is not true. A run would then try to bring remote commits into its branch.
- **For the user**: a broken repository stops `cstack publish` with the right exit code and a true message, instead of a false refusal that sends the run the wrong way.

**Goal.** Each of the six reads of `HEAD` outside `publish()` checks that git succeeded, and `cstack publish` stops with exit code 5 and a message that git could not read `HEAD` when git failed.

### Where things are today (read first)

* **The six unchecked reads**: each one runs `git rev-parse --verify HEAD` and keeps only its output.
  * `cstack/src/publish/branch.ts` → `pushBranch()`, line 26, reads the commit to push.
  * `cstack/src/publish/branch.ts` → `updateBranch()`, line 56, reads the commit before the rebase or the merge onto the target branch.
  * `cstack/src/publish/branch.ts` → `updateBranch()`, line 65, reads the commit after an aborted update, to say whether the branch is back where it was.
  * `cstack/src/publish/new-tests.ts` → `checkNewTests()`, line 158, reads the commit at the start of the check of the new tests, and reads it again to see whether `HEAD` moved.
  * `cstack/src/publish/old-tests.ts` → `checkOldTests()`, line 150, reads the commit at the start of the check of the old tests.
  * `cstack/src/publish/old-tests.ts` → `checkOldTests()`, line 229, reads the commit at the end of that check, to see whether `HEAD` moved.
* **The false refusal**: suppose the branch already exists on origin and git cannot read `HEAD` at line 26. The empty commit differs from the commit on origin, so `pushBranch()` fetches the branch. Then `git merge-base --is-ancestor <remote> HEAD` fails at line 32. `pushBranch()` throws a `PublishFailure` with exit code 1 and the message "The branch <branch> on origin has a commit that your local branch does not have." The publish guide answers code 1 with "fix the reason and run the command again". On a first push, the same empty read lets the push go and records an empty commit in `publish.json`. The window is small, because #236 checks the read of `HEAD` in `publish()` just before.
* **The two checks**: a failing read at the start and at the end gives the same empty string. So the test that `HEAD` did not move passes when it should not, and the record of the check holds an empty commit. Both checks call git with the environment of the process, not with the environment that `cstack publish` gets.
* **What #236 brings**: it makes `publish()` exit with 5 when git cannot read `HEAD`. It extends the description of code 5 in the entry of `cstack publish` in `cstack/src/manifest.ts`. It also lists every cause of code 5 in `cstack/guides/resolve-issue/publish.md`. Follow its pattern, and reuse its way of making git fail at one read only.
* **The tests**: `cstack/test/publish.test.ts`, `cstack/test/new-tests.test.ts` and `cstack/test/old-tests.test.ts`. Because the two checks do not use the environment of `cstack publish`, a fake `git` placed first in that `PATH` does not reach them. A test there needs another way, such as writing `ref: refs/heads/missing` into `.git/HEAD` at the right moment.
* **Work at the same time**: #226 changes only the import on line 9 of `cstack/src/publish/old-tests.ts`. It does not touch `branch.ts` or `new-tests.ts`.

### Scope

1. Check the result of each of the six reads. When git fails, stop with exit code 5 and a message that says git could not read `HEAD`. Push nothing when the failure comes before the push.
2. In `pushBranch()`, make sure that a failing read can no longer lead to the false refusal with code 1.
3. In the two checks, make sure that a failing read can no longer pass the test that `HEAD` did not move, and that no record holds an empty commit.
4. If the description of code 5 or the list of causes in `publish.md` that #236 wrote does not cover these reads, extend it.

### Acceptance (TDD)

* `cstack/test/publish.test.ts`: when the branch exists on origin and git cannot read `HEAD` in `pushBranch()`, `cstack publish` exits with 5 and pushes nothing. Write this case first and see it fail with the false refusal.
* `cstack/test/publish.test.ts`: when git cannot read `HEAD` in `updateBranch()`, `cstack publish` exits with 5 and pushes nothing.
* `cstack/test/new-tests.test.ts` and `cstack/test/old-tests.test.ts`: when git cannot read `HEAD` at the start or at the end of a check, the check reports a failing tool, and it records no empty commit.
* Negative: a working git still gives the same result as today. A branch on origin that really has a commit missing from the local branch is still refused with exit code 1.
* `npm test` and `npm run typecheck` are green, from `cstack/`.

**Size: S** · Blocked by: #236 · Feeds: #228.

### Decisions already taken upstream

The parent epic is #221, "Epic: Prove the ticket at the push" (https://github.com/gambitl/claude-code-stack/issues/221). Its specification page is `docs/projects/prove-the-ticket-at-the-push.md`. This ticket follows up on ticket #236, which followed up on ticket #233. Ticket #233 followed up on user story US-2. This ticket sits in milestone P2. The section "Open questions and decisions" of the epic holds this block, copied word for word:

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

**Open questions.** Section 9 of the specification lists them with a recommendation each: a stop in the middle of a check, going back after P3, runs in progress during the upgrade, the `Cstack-Unit` line of the commits, and the time of a push.

**ADRs to create.**

- ADR-PTP-A, "What proves a ticket at the push", in P1. It replaces ADR-PVL-A and amends ADR-PVL-C.
- ADR-PTP-B, "Plan format version 4", in P2. It replaces ADR-RLC-A.
- ADR-PTP-C, "Results of step 2", in P3.

The block names these ADRs. ADR-MFR-A, "Results of the baseline measure", is accepted, at `docs/decisions/ADR-MFR-A-results-of-the-baseline-measure.md`. ADR-PVL-A, "How cstack checks a changed test", is accepted, at `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`. ADR-PVL-C, "Which old tests the publish step runs", is accepted, at `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`. ADR-RLC-A, "Version 3 of the plan format", is accepted, at `docs/decisions/ADR-RLC-A-plan-format-version-3.md`. ADR-PTP-A, "What proves a ticket at the push", is accepted, at `docs/decisions/ADR-PTP-A-what-proves-a-ticket-at-the-push.md`. Ticket #223 created it in milestone P1. ADR-PTP-B comes with ticket #227 in milestone P2, and ADR-PTP-C comes in milestone P3.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. `cstack/test/publish.test.ts`: when the branch exists on origin and git cannot read `HEAD` in `pushBranch()`, `cstack publish` exits with 5 and pushes nothing. Write this case first and see it fail with the false refusal.
2. `cstack/test/publish.test.ts`: when git cannot read `HEAD` in `updateBranch()`, `cstack publish` exits with 5 and pushes nothing.
3. `cstack/test/new-tests.test.ts` and `cstack/test/old-tests.test.ts`: when git cannot read `HEAD` at the start or at the end of a check, the check reports a failing tool, and it records no empty commit.
4. Negative: a working git still gives the same result as today. A branch on origin that really has a commit missing from the local branch is still refused with exit code 1.

## Dependencies

clear

## Code mapping

**The six reads, as they are on `main` today.** Two line numbers of the ticket moved by one line in `old-tests.ts`.

- `cstack/src/publish/branch.ts`, line 26, in `pushBranch()`. It runs `git rev-parse --verify HEAD` through `runProgram()` with the environment of `cstack publish`, and keeps only the output.
- `cstack/src/publish/branch.ts`, line 56, in `updateBranch()`. It reads the commit before the rebase or the merge, with the environment of `cstack publish`.
- `cstack/src/publish/branch.ts`, line 65, in `updateBranch()`. It reads the commit after `rebase --abort` or `merge --abort`, and compares it with the commit of line 56.
- `cstack/src/publish/new-tests.ts`, line 158, in `checkNewTests()`. It is a small function `head()` that calls `spawnSync()` with the environment of the process. The check calls it at line 159 for the start and at line 232 for the end.
- `cstack/src/publish/old-tests.ts`, line 149, in `checkOldTests()`. It reads the start with `spawnSync()` and the environment of the process.
- `cstack/src/publish/old-tests.ts`, line 228, in `checkOldTests()`. It reads the end the same way.

**What each failing read does today.**

- In `pushBranch()`, an empty `head` differs from the commit on origin. When the branch is on origin, `git merge-base --is-ancestor <remote> HEAD` then fails too, because `HEAD` is broken, so `pushBranch()` throws the false refusal with code 1. When only the read fails and `HEAD` itself is fine, the merge-base passes, the push goes, and `publish()` records an empty commit in `publish.json`.
- In `updateBranch()`, the `merge-base --is-ancestor` of line 54 already fails on a broken `HEAD`, and the code takes that as "the branch needs an update". With `integration` set to `rebase`, the rebase then fails, and the message says "The branch is as it was" with code 5. With `merge`, a test in a scratch repository showed that `git merge` succeeds on a `HEAD` that names a missing branch. It creates that branch at the target commit, so the tests of the update run on the code of the target branch, not on the branch of the ticket.
- After an aborted update, an empty read at line 65 makes `back` false. The message then says "The branch could not be put back on <commit>", which may be false. On a conflict, the exit code stays 8.
- In each check, a failing start read gives an empty `start`. `listNewTests()` and `listOldTests()` then fail on `git merge-base HEAD <target>` and throw a `PublishFailure` with code 5 and the message "git merge-base failed". But `checkNewTests()` returns before that listing when the plan has `No new behaviour:` or the settings have no `testCommands`. It then returns code 0 with an empty `commit` in its record.
- In each check, a failing end read gives an empty `after`. When the start read worked, `after !== start`, so the check stops with code 1 and the false message "HEAD moved from <commit> to  while…". When both reads fail and the listing between them does not, the two empty strings match, and the check passes with an empty `commit`.

**The pattern of #236 to follow.** `readHead()` in `cstack/src/commands/publish.ts`, lines 183 to 187, runs `git rev-parse --verify HEAD` through `runProgram()`. It returns `{ commit }`, or `{ error }` with the error output of git passed through `redact()`. Each caller in `publish()` throws a `PublishFailure` with code 5 and its own message. Each message says that git could not read `HEAD`, where, and what this stops. `readHead()` is private to `publish.ts` today. `PublishFailure` lives in `cstack/src/publish/branch.ts`, and `publish.ts`, `new-tests.ts` and `old-tests.ts` all import it from there. So `branch.ts` is a natural home for a shared `readHead()`. With `env` undefined, `runProgram()` passes no environment to `spawnSync()`, which then uses the environment of the process, so the checks keep their environment.

**How a failing git reaches the caller today.** Both checks have a private `git()` function, at `new-tests.ts` line 36 and `old-tests.ts` line 66. It throws a `PublishFailure` with code 5 when git fails. `publish()` catches every `PublishFailure` at line 411, prints `cstack publish: <message>` and the summary, and returns its code. It writes no record of the check then. A check that stops with `stopHere()` returns its code and writes a record with the result `stopped`.

**Entry points and callers.** `publish()` calls `updateBranch()` at line 247, only when the branch is not on origin yet. It calls `checkNewTests()` at line 309, `checkOldTests()` at line 318, and `pushBranch()` at line 335. `readHead()` in `publish()` runs at lines 255, 272 and 370. Nothing else in `cstack/src/` calls these three functions.

**Text that already covers the six reads.** The entry of `cstack publish` in `cstack/src/manifest.ts`, line 175, and line 51 of `cstack/guides/resolve-issue/publish.md` both name "a git command that reads `HEAD` or updates the branch" and "a git command of a check" among the causes of code 5. The read in `pushBranch()` and the two reads in `updateBranch()` are git commands that read `HEAD`. The four reads in the checks are git commands of a check. So neither text needs a change. Code 8 in the manifest says "The branch was put back as it was", and `README.md` line 150 speaks only of the end-to-end tests.

**Tests and fakes.** `cstack/test/helpers/publish-env.ts` builds a repository, a bare remote with a `post-receive` hook, fake `gh`, `glab` and `ssh`, and a fake test runner. It commits no `.cstack/settings.json`, so the default run has no `testCommands`. `cstack/test/publish.test.ts` holds the cases of #236 in the block "cstack publish exits with 5 when git cannot read HEAD", at line 2257. They break `HEAD` with `echo 'ref: refs/heads/missing' > .git/HEAD` inside a test command, with a fake `git` first in the `PATH` of `deps.env`, or with the `post-receive` hook of the bare remote. The existing case "never forces a push when the remote branch has a commit that the local branch lacks", at line 407, proves the true refusal with code 1. `cstack/test/new-tests.test.ts` and `cstack/test/old-tests.test.ts` test only `listNewTests()`, `judgeNewTests()`, `newTestLines()` and `listOldTests()`. No test calls `checkNewTests()` or `checkOldTests()` directly. Both files load their module with a dynamic `import()` in each case.

**How a test can make git fail at one read only.** The two checks and `runTemporaryPatch()` call git with the environment of the process. `runTemporaryPatch()` uses only `git apply`, which works on a `HEAD` that names a missing branch. So a test command that writes `ref: refs/heads/missing` into `.git/HEAD` at its end breaks only the end read of a check. A `HEAD` broken before a direct call of a check breaks its start read first. `pushBranch()` and `updateBranch()` use the environment of `cstack publish`, so a fake `git` first in the `PATH` of `deps.env` reaches them, and not the checks. To show the false refusal of `pushBranch()`, the fake must really break `.git/HEAD`, because the merge-base must fail too. In `publish()`, the read at line 272 comes before `pushBranch()`, so the fake must let that read pass and break the next one.

**Governing decisions.** ADR-PVL-C, line 43, says: "The check reads `HEAD` before and after, and refuses with exit code 1 when it moved." This ticket keeps that refusal and adds a stop with code 5 when a read fails. The `WHY:` comment of `cstack/src/publish/program.ts`, line 4, says that every git call of `cstack publish` goes through `runProgram()`. The checks call `spawnSync()` directly today. The decision of the brief, taken by the user on 2026-12-14, gives code 5 when git fails in `cstack publish`.

**Risks.** `cstack/src/publish/old-tests.ts` changed in 16 of the last 30 commits that touched it, and `cstack/test/publish.test.ts` changes with all three files. Ticket #227 changes cases of `cstack/test/publish.test.ts` at the same time, so the new cases go into their own `describe` block. A shared `readHead()` in `branch.ts` also changes two lines of `cstack/src/commands/publish.ts`, an import and the removed private function.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `pushBranch()` reads `HEAD` and keeps only the output of git, without checking that git succeeded. Source: `cstack/src/publish/branch.ts`, line 26: "const head = git(["rev-parse", "--verify", "HEAD"]).stdout.trim();"
- `pushBranch()` refuses with code 1 whenever its check of ancestry fails, which also happens when git cannot read `HEAD`. Source: `cstack/src/publish/branch.ts`, line 32: "if (!git(["merge-base", "--is-ancestor", "--end-of-options", remote, "HEAD"]).ok) {"
- `publish()` records the commit that `pushBranch()` returns as the pushed commit. Source: `cstack/src/commands/publish.ts`, line 337: "record.pushes.push({ commit: pushed, time: new Date(deps.now()).toISOString() });"
- `updateBranch()` treats a failing check of ancestry as a branch that needs an update. Source: `cstack/src/publish/branch.ts`, line 54: "if (git(["merge-base", "--is-ancestor", "--end-of-options", ref, "HEAD"]).ok) return false;"
- `updateBranch()` reads `HEAD` before the update without checking that git succeeded. Source: `cstack/src/publish/branch.ts`, line 56: "const before = git(["rev-parse", "--verify", "HEAD"]).stdout.trim();"
- With the setting `integration` set to `merge`, `updateBranch()` runs `git merge`. Source: `cstack/src/publish/branch.ts`, line 60: ": git(["merge", "--no-edit", "--end-of-options", ref]);"
- After an aborted update, `updateBranch()` reads `HEAD` again and compares it with the first read, without checking that git succeeded. Source: `cstack/src/publish/branch.ts`, line 65: "const back = git(["rev-parse", "--verify", "HEAD"]).stdout.trim() === before;"
- A conflict gives code 8 and names the conflicting files, whatever the read after the abort gave. Source: `cstack/src/publish/branch.ts`, line 69: "`Updating the branch onto ${target} with ${integration} has a conflict in: ${files.join(", ")}. Nothing was pushed. ${state}`,"
- `publish()` calls `updateBranch()` only when the branch is not on origin yet. Source: `cstack/src/commands/publish.ts`, line 247: "const updated = !checksOnly && remoteBranchHead(branch, options) === undefined && updateBranch(plan.header["Target branch"], settings.integration, options);"
- `readHead()` of #236 gives the commit, or the error output of git passed through `redact()`. Source: `cstack/src/commands/publish.ts`, line 186: "return r.ok ? { commit: r.stdout.trim() } : { error: redact(r.stderr).trim() };"
- `publish()` reads `HEAD` with `readHead()` and the environment of `cstack publish` before the end-to-end tests, which come before both checks and the push. Source: `cstack/src/commands/publish.ts`, line 272: "const headRead = readHead(options);"
- `publish()` prints a `PublishFailure` as `cstack publish: <message>` followed by the summary, and returns its exit code. Source: `cstack/src/commands/publish.ts`, line 413: "io.stderr(`cstack publish: ${error.message}\n${summary(record, madeNow)}`);"
- `runProgram()` passes its `env` option to `spawnSync()`, so an undefined `env` gives the environment of the process. Source: `cstack/src/publish/program.ts`, line 22: "const r = spawnSync(command, args, { cwd: options.cwd, env: options.env, encoding: "utf8", maxBuffer: options.maxBuffer });"
- The check of the new tests reads `HEAD` with the environment of the process and keeps only the output. Source: `cstack/src/publish/new-tests.ts`, line 158: "const head = () => spawnSync("git", ["rev-parse", "--verify", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim();"
- The record of the check of the new tests takes the commit of the start read. Source: `cstack/src/publish/new-tests.ts`, line 160: "const record: NewTestsRecord = { time: new Date(o.now()).toISOString(), commit: start, result: "proved", runs: [] };"
- With a line `No new behaviour:` in the plan, the check of the new tests returns before any other git command. Source: `cstack/src/publish/new-tests.ts`, line 171: "if (o.noNewBehaviour !== undefined) {"
- With no `testCommands` in the settings, the check of the new tests returns before any other git command. Source: `cstack/src/publish/new-tests.ts`, line 178: "if (commands === undefined) {"
- Any other failing git command of the check of the new tests throws a `PublishFailure` with code 5. Source: `cstack/src/publish/new-tests.ts`, line 39: "throw new PublishFailure(`git ${args[0]} failed: ${redact((r.stderr ?? Buffer.alloc(0)).toString().trim())}`, 5);"
- The listing of the new tests needs `HEAD`, so it fails on a broken `HEAD`. Source: `cstack/src/publish/new-tests.ts`, line 49: "const base = git(root, ["merge-base", "HEAD", ref]).toString().trim();"
- The check of the new tests stops with code 1 when the end read differs from the start read, so a failing end read gives a false "HEAD moved". Source: `cstack/src/publish/new-tests.ts`, line 233: "if (after !== start) {"
- The check of the old tests reads `HEAD` at its start with the environment of the process and keeps only the output. Source: `cstack/src/publish/old-tests.ts`, line 149: "const head = spawnSync("git", ["rev-parse", "--verify", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim();"
- The record of the check of the old tests takes the commit of the start read. Source: `cstack/src/publish/old-tests.ts`, line 150: "const base = { time: new Date(o.now()).toISOString(), commit: head };"
- Any other failing git command of the check of the old tests throws a `PublishFailure` with code 5. Source: `cstack/src/publish/old-tests.ts`, line 69: "throw new PublishFailure(`git ${args[0]} failed: ${redact((r.stderr ?? Buffer.alloc(0)).toString().trim())}`, 5);"
- Before any of the six reads, a rule of `cstack publish` checks that the checked-out branch is the branch of the plan, so a test cannot break `HEAD` before `cstack publish` starts. Source: `cstack/src/commands/publish.ts`, line 124: "const current = git(["symbolic-ref", "--short", "-q", "HEAD"]);"
- The listing of the old tests needs `HEAD`, so it fails on a broken `HEAD`. Source: `cstack/src/publish/old-tests.ts`, line 88: "const base = text(root, ["merge-base", "HEAD", ref]);"
- The check of the old tests reads `HEAD` at its end the same way. Source: `cstack/src/publish/old-tests.ts`, line 228: "const after = spawnSync("git", ["rev-parse", "--verify", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim();"
- The check of the old tests stops with code 1 when the end read differs from the start read. Source: `cstack/src/publish/old-tests.ts`, line 229: "if (after !== head) {"
- The temporary patch of both checks puts files back with `git apply`, which does not read `HEAD`. Source: `cstack/src/temporary-patch.ts`, line 278: "const applyCopy = (...args: string[]) => spawnSync("git", ["apply", ...args, "--recount", copy], { cwd: root, encoding: "utf8" });"
- The manifest already names a git command that reads `HEAD` or updates the branch, and a git command of a check, among the causes of code 5. Source: `cstack/src/manifest.ts`, line 175: "5: "A tool that cstack ran failed. It can be a push, a forge call, a git command that reads `HEAD` or updates the branch, a git command of a check, or a git command after the integration and end-to-end tests."
- The publish guide names the same causes of code 5. Source: `cstack/guides/resolve-issue/publish.md`, line 51: "It can be a push, a forge call, a git command that reads `HEAD` or updates the branch, a git command of a check, or a git command after the integration and end-to-end tests."
- The README says that a check exits with 1 when `HEAD` moves, and this stays true. Source: `README.md`, line 97: "It exits with 1 when `HEAD` moves while a check runs."
- ADR-PVL-C fixes the refusal with code 1 when `HEAD` moves during a check. Source: `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`, line 43: "The check reads `HEAD` before and after, and refuses with exit code 1 when it moved."
- An existing case proves the true refusal with code 1 when origin really has a commit that the local branch lacks. Source: `cstack/test/publish.test.ts`, line 407: "it("never forces a push when the remote branch has a commit that the local branch lacks", async () => {"
- The fake programs of the publish tests come first in the `PATH` of `deps.env`. Source: `cstack/test/helpers/publish-env.ts`, line 182: "PATH: `${fakes}:${process.env.PATH ?? ""}`,"
- A test command with `{report}` gets the path of the report as its second shell argument. Source: `cstack/src/test-run.ts`, line 50: "return commands.file.replace("{file}", () => '"$1"').replace("{report}", () => '"$2"');"
- A test command runs with `/bin/sh` in the root of the repository. Source: `cstack/src/test-run.ts`, line 139: "cwd: root,"
- The commit lock creates the folder of its lock file. Source: `cstack/src/commit-lock.ts`, line 95: "mkdirSync(dirname(lockPath), { recursive: true });"
- `readHead()` is private to `publish.ts` today, with options whose `env` must be given. Source: `cstack/src/commands/publish.ts`, line 184: "function readHead(options: { cwd: string; env: NodeJS.ProcessEnv | undefined }): { commit: string } | { error: string } {"

## Decisions

- When git fails in `cstack publish`, `cstack publish` exits with code 5, the code of a tool that failed. The user chose this on 2026-12-14, so do not ask it again. (2026-12-14, from the brief of the run) Built by Unit 1: cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch > exits with 5 when the branch is on origin and git cannot read HEAD before the push, and pushes nothing
- The user accepted this ticket on 2026-12-14 as the follow-up of #236 for the six other reads of `HEAD`, so do not ask it again. Ask the user only about what the ticket leaves open. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Build on #236 and do not redo it. `publish()` in `cstack/src/commands/publish.ts` reads `HEAD` through the small function `readHead()`, and it throws a `PublishFailure` with code 5 when git fails. Follow the same pattern in `cstack/src/publish/branch.ts`, `cstack/src/publish/new-tests.ts` and `cstack/src/publish/old-tests.ts`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The manifest entry of `cstack publish` and the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md` already name "a git command that reads `HEAD` or updates the branch" and "a git command of a check" among the causes of code 5. Check whether they already cover the six reads before you change them. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Keep the true refusal. A branch on origin that really has a commit missing from the local branch is still refused with exit code 1. Only the false refusal that comes from a failing read of `HEAD` goes. (2026-12-14, from the brief of the run) Built by Unit 1: cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch > refuses with 1 when origin really has a commit that the local branch lacks, then exits with 5 when git cannot read HEAD before the push
- A test of a read of `HEAD` makes git fail at that read only. The two checks call git with the environment of the process, not with the environment that `cstack publish` gets, so a fake `git` in that `PATH` does not reach them. Use another way, such as a command of the test that breaks `HEAD` or a hook of the bare remote, as the tests of #236 in `cstack/test/publish.test.ts` do. The red run of each such case shows that it fails for the right reason. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Ticket #227 runs at the same time as this ticket, in its own worktree and its own pull request. It moves the plan to format version 4. It changes the plan reader, the plan fixtures, the plan template, several guides, `settled-decisions.md` and two decision records. In `cstack/test/publish.test.ts`, it changes the cases that write a plan with the unit lines `Files`, `Test` or `Changes test`, around lines 144 to 177 and line 1413. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Put the new cases of this ticket in their own `describe` block in each shared test file, such as `cstack/test/publish.test.ts`, so that the change of another ticket merges cleanly. Use the plan fixtures through the helpers. Never write new plan text that holds the unit lines `Files`, `Test` or `Changes test`, because #227 removes them from the format. (2026-12-14, from the brief of the run) Not a behaviour rule.
- This ticket owns `cstack/src/publish/branch.ts`, `cstack/src/publish/new-tests.ts` and `cstack/src/publish/old-tests.ts`. Ticket #227 owns the plan reader, the plan fixtures, the plan template and the guides that describe the plan. Each ticket changes only its own paragraphs of `README.md`. Before you change a part that another ticket owns, ask the coordinator. When another ticket merges first, the `update-branch` phase brings its change into this branch. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`. Do not add a runtime dependency. Ticket #228 makes the release after milestone P2. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts` on the new sentence, because the script does not cover them. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The run uses the installed `cstack` 0.6.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. Every helper starts as a Claude Code sub-agent, the units run one after the other, and the plan file stays in format `cstack-plan/3`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The retrospective lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. Never change `.cstack/settings.json` in this branch. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says, and never answer a question yourself. Questions after the build that can wait are not a stop. Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When the run needs to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of the preamble of Orca. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-14, from the brief of the run) Not a behaviour rule.
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never merge the pull request, because the user merges it. Never push a tag that starts with `v`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-14, from the brief of the run) Not a behaviour rule.
- This branch changes the source of the `cstack` that the user and the other runs use. Never run `npm install -g`, `npm link` or `cstack skills install`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, the plan file and the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, and `python3 -B scripts/private_names.py check <that file>` exits with 0. Never print the private list. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never edit anything under the top-level `skills/` folder, which is frozen. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-14, from the brief of the run) Not a behaviour rule.
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never use `git commit -a` for a fix. Run one action per shell call when an action changes files or commits. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Write the path of the plan file itself in every `cstack` command, never a shell variable. `cstack audit` reads the text of each command. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the run stops on a usage limit, resume the same executor with its context when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before an implementer runs `cstack unit red`, it checks each expected value of its tests against what the code will really give. `cstack unit green` refuses a test file that changed after red, so a wrong expected value costs an escalation and a new red run. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts` of this plan. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-14, from the brief of the run) Not a behaviour rule.
- A `- Changes test:` line takes the bare name of the case, without quotes. Take the name from the test file or from a report of the test run, never from the refusal of `cstack publish`, because the refusal prints each name through JSON and so doubles every backslash and adds quotes. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When you add a `- Changes test:` line after the approval of the plan, `cstack publish` 0.6.0 also needs a blocking question under `## Blocking questions`. Its text holds the file in backticks, then the words of the case exactly as the refusal printed them. Its Answer line starts with "Yes". The plan of #223 shows the form. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The check of the old tests in `cstack publish` 0.6.0 runs each changed test file in its version on `main`, and also in its version at each unit commit of the branch. A declaration of a whole file covers only the version on `main`. So change each existing test file in one unit when you can, because a later change of the same file needs its own declaration. (2026-12-14, from the brief of the run) Not a behaviour rule.
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Report with `worker_done` once the run ends, whatever the ending. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective, and say what the user still has to do. Stay available afterwards, because the coordinator may ask for an update of the branch after another pull request merges. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `readHead()` moves from `cstack/src/commands/publish.ts` into `cstack/src/publish/branch.ts`, and `branch.ts` exports it. `publish()`, `pushBranch()`, `updateBranch()`, `checkNewTests()` and `checkOldTests()` all read `HEAD` through it. The two checks call it with no `env`, so they keep the environment of the process. In `publish.ts`, only the import from `branch.ts` and the removed private function change. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- When one of the six reads fails, its caller throws a `PublishFailure` with exit code 5. `publish()` then prints `cstack publish: <message>` and the summary, and returns 5. A check that throws writes no record of its result, as for every other failing git command of a check. (2026-12-14, the user, through the coordinator) Built by Unit 1: cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch > exits with 5 when the branch is on origin and git cannot read HEAD before the push, and pushes nothing
- When the update onto the target branch has a conflict and git then cannot read `HEAD` after the abort, `cstack publish` exits with 5, not 8, and pushes nothing. Its message names the conflicting files and says that git could not read `HEAD` after the abort, so cstack cannot say whether the branch is back where it was. (2026-12-14, the user, through the coordinator) Built by Unit 1: cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch > exits with 5 when the update has a conflict and git then cannot read HEAD after the abort, names the conflicting file and pushes nothing
- Each test case of a failing start read of a check checks the new message, which says that git could not read `HEAD`, and not only the exit code 5. Today a broken `HEAD` there already ends with code 5 through "git merge-base failed". One case of the check of the new tests uses settings with no `testCommands`, where today's code returns 0 with an empty commit. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- `README.md` does not change in this ticket, because its sentence "It exits with 1 when `HEAD` moves while a check runs" stays true, and #227 may change the same long line. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The check of ancestry with `git merge-base --is-ancestor` in `pushBranch()` and `updateBranch()` keeps its shape in this ticket. The question whether it should tell "not an ancestor" from a failing git goes into the pull request as an open question. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The user accepted the four negative criteria of the ticket, and the two checked answers: the manifest and the publish guide do not change, and the read before the update stays before the merge. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- Each check reads `HEAD` first, before it looks at `No new behaviour:` or at `testCommands`, so a failing start read stops it with code 5 even when it would run nothing. (2026-12-14, an assumption not asked) Built by Unit 2: checkNewTests stops with code 5 when git cannot read HEAD > throws a failure with code 5 when git cannot read HEAD at the start, even with no testCommands
- Each message of a failing read of `HEAD` says that git could not read `HEAD`, where it happened, and what this stops. It ends with the error output of git, with the credentials of a URL hidden by `redact()`. (2026-12-14, an assumption not asked) Built by Unit 1: cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch > exits with 5 when the branch is on origin and git cannot read HEAD before the push, and pushes nothing
- A failing end read of a check never gives the refusal with code 1 that says `HEAD` moved. A real move of `HEAD` with a working git still gives that refusal, as ADR-PVL-C says. (2026-12-14, an assumption not asked) Built by Unit 3: checkOldTests stops with code 5 when git cannot read HEAD > throws a failure with code 5 when git cannot read HEAD at the end, and does not say that HEAD moved
- The manifest entry of `cstack publish` and the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md` do not change, because they already name "a git command that reads `HEAD` or updates the branch" and "a git command of a check" among the causes of code 5. (2026-12-14, an assumption not asked) Not a behaviour rule.
- A fake `git` of a test comes first in the `PATH` of `deps.env`, and it calls the real git by the full path that the test finds before it changes `PATH`. To show the false refusal of `pushBranch()`, the fake really writes `ref: refs/heads/missing` into `.git/HEAD`, because the check of ancestry must fail too. A test of a check breaks `.git/HEAD` before a direct call for the start read, or from its test command for the end read. (2026-12-14, an assumption not asked) Not a behaviour rule.
- The user approved the plan, with its three units and no declared change of an existing test. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- This ticket also removes the second argument of `isTestFile()` in `cstack/src/test-files.ts`, and updates its doc comment, which still names the Test line of a unit. Every caller in `cstack/src/publish/new-tests.ts` and `cstack/src/publish/old-tests.ts` passes an empty string, so these calls and the call at line 1202 of `cstack/test/publish.test.ts` lose that argument. The worker of #227 asked it, and the user decided it after the approval of this plan. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- Make the change of `isTestFile()` only after #227 merges, because #227 removes its fourth caller, at line 544 of `cstack/src/plan/read.ts`. First bring `main` into this branch, then make the change in one commit, then run `cstack publish` again for pull request #240. Never change `cstack/src/plan/read.ts` in this branch. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The case "shared test helpers > isTestFile tells a test file from a code file" of `cstack/test/test-files.test.ts` changes on purpose. Its first check becomes `isTestFile("Src/Odd.TEST.ts")`, which is true. A new check says that `isTestFile("Src/Odd.ts")` is false. The other checks only lose their second argument, and the name of the case stays. (2026-12-14, the user, through the coordinator) Not a behaviour rule.

## Architecture

The change is small and the approach is locked by the answers of the question round. Unit 1 moves `readHead()` of #236 from `publish.ts` into `branch.ts`, and uses it at the three reads of `pushBranch()` and `updateBranch()`. Each failing read throws a `PublishFailure` with code 5, which the existing `catch` of `publish()` prints with the summary. Units 2 and 3 do the same at the start and the end of the check of the new tests and of the check of the old tests. The manifest, the publish guide and the README do not change. No new decision since the question round.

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

### Unit 1: Exit with code 5 when git cannot read HEAD in the push and the update of the branch
- Files: `cstack/src/publish/branch.ts`, `cstack/src/commands/publish.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch > exits with 5 when the branch is on origin and git cannot read HEAD before the push, and pushes nothing
- Test: `cstack/test/publish.test.ts`: cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch > exits with 5 when git cannot read HEAD before the update of the branch, pushes nothing and leaves the branch as it was
- Test: `cstack/test/publish.test.ts`: cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch > exits with 5 when the update has a conflict and git then cannot read HEAD after the abort, names the conflicting file and pushes nothing
- Test: `cstack/test/publish.test.ts`: cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch > refuses with 1 when origin really has a commit that the local branch lacks, then exits with 5 when git cannot read HEAD before the push
- Negative criterion 1: cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch > exits with 5 when the branch is on origin and git cannot read HEAD before the push, and pushes nothing
- Negative criterion 2: cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch > exits with 5 when git cannot read HEAD before the update of the branch, pushes nothing and leaves the branch as it was
- Negative criterion 4: cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch > refuses with 1 when origin really has a commit that the local branch lacks, then exits with 5 when git cannot read HEAD before the push
- Changes test: `cstack/test/publish.test.ts`: cstack publish refuses while a unit is not done > refuses a unit with no commit and no Blocked line, and names it — #227 removed the `Files` and `Test` lines from the sample units of this case on `main`, for plan format 4. The version of unit 1 is older than the merge of `main`, so the new code rejects its sample plan with exit code 3. The user decides this change in blocking question 2.
- Changes test: `cstack/test/publish.test.ts`: cstack publish refuses while a unit is not done > names every such unit, in the order of the plan — #227 removed the `Files` and `Test` lines from the sample units of this case on `main`, for plan format 4. The version of unit 1 is older than the merge of `main`, so the new code rejects its sample plan with exit code 3. The user decides this change in blocking question 2.
- Changes test: `cstack/test/publish.test.ts`: cstack publish refuses while a unit is not done > never names a blocked unit — #227 removed the `Files` and `Test` lines from the sample units of this case on `main`, for plan format 4. The version of unit 1 is older than the merge of `main`, so the new code rejects its sample plan with exit code 3. The user decides this change in blocking question 2.
- Changes test: `cstack/test/publish.test.ts`: cstack publish refuses while a unit is not done > lists the unit rule after the Status rule and before the uncommitted files rule — #227 removed the `Files` and `Test` lines from the sample units of this case on `main`, for plan format 4. The version of unit 1 is older than the merge of `main`, so the new code rejects its sample plan with exit code 3. The user decides this change in blocking question 2.
- Minimum code: Move `readHead()` with its comment from `cstack/src/commands/publish.ts`, lines 183 to 187, into `cstack/src/publish/branch.ts`, and export it. Its options become the type `Options` that `branch.ts` already imports, so `env` is optional. Its body stays the same: it runs `git rev-parse --verify HEAD` with `runProgram()`, and gives `{ commit }` when git succeeds, or `{ error }` with `redact(r.stderr).trim()` when git fails. In `publish.ts`, add `readHead` to the import from `../publish/branch.js` on line 14, and remove the private function. Change nothing else in `publish.ts`. In `pushBranch()`, replace the read of line 26 with `readHead(options)`. When git fails, throw `new PublishFailure(<message>, 5)` before any other git command, with this message: `git could not read HEAD before the push, so nothing was pushed. Check the repository, then run cstack publish again.\n<error output>`. In `updateBranch()`, replace the read of line 56 with `readHead(options)`. When git fails, throw `new PublishFailure(<message>, 5)` before the rebase or the merge, with this message: `git could not read HEAD before the update onto ${target}, so nothing was pushed and the branch did not change. Check the repository, then run cstack publish again.\n<error output>`. Replace the read of line 65 with `readHead(options)`. When it succeeds, keep today's two texts of `state` and today's codes: 8 for a conflict, and 5 for another failure. When it fails, `state` becomes `Then git could not read HEAD after the abort, so cstack cannot say whether the branch is as it was. Check it with git status.\n<error output>`, and both the conflict and the other failure throw with code 5. So the conflict message becomes `Updating the branch onto ${target} with ${integration} has a conflict in: ${files.join(", ")}. Nothing was pushed. ${state}`, as today, with code 5. Do not change `remoteBranchHead()`, the check of ancestry at lines 32 and 54, or the refusal with code 1 at line 34.
- Refactor: none.
- Commit message: fix(cli): exit with code 5 when git cannot read HEAD in the push and the update of the branch
- Depends on: none

Put the four cases in a new `describe` block named "cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch", at the end of `cstack/test/publish.test.ts`, so that the change of ticket #227 merges cleanly. Give the block its own helpers, and do not reuse the helpers of other blocks by moving them. The default `makePublishEnv()` commits no settings file, so both checks run nothing and the push goes ahead. Do not write any plan text in this block.

Each fake `git` is a `/bin/sh` script in a new temporary folder that the block puts first in `env.deps.env.PATH`. Before it changes `PATH`, the block finds the full path of the real git with `execFileSync("sh", ["-c", "command -v git"], { env: process.env, encoding: "utf8" }).trim()`, as the case of #236 at line 2287 does. Each fake ends with `exec '<full path of the real git>' "$@"`, so the arguments, the exit code and both outputs pass through unchanged. A fake never calls `git` by name, or it calls itself without end. A read of `HEAD` here means a call with exactly the three arguments `rev-parse`, `--verify` and `HEAD`. Only `publish()`, the rules, `pushBranch()` and `updateBranch()` use the `PATH` of `deps.env`. The two checks use the `PATH` of the process, so no fake reaches them. Break `HEAD` only by writing `ref: refs/heads/missing` and a line break into `.git/HEAD` of `env.repo`.

The first fake counts the reads of `HEAD` in a file `reads` of its folder, which the test sets to `0` before each call. At the second read of a call, it writes `ref: refs/heads/missing` into `.git/HEAD` of `env.repo`, then runs the real git, which fails. The first read is the read of `publish()` before the end-to-end tests, at line 272 of `publish.ts`. The second read is the read of `pushBranch()`. The update does not run, because the branch is already on origin.

The first case sets the scenario `{ "gh pr create": { stdout: "https://github.com/o/r/pull/7\n" } }`. It pushes the commit before `HEAD` to origin as the branch, with `git(env.repo, "push", "-q", "origin", "HEAD~1:refs/heads/gambitl/units")`, so origin holds an ancestor of `HEAD`. It saves `env.pushes().length`, puts the first fake in `PATH`, and runs `cstack publish --grace 0`. It checks the exit code 5, that the error output contains "cstack publish: git could not read HEAD before the push, so nothing was pushed.", and that it does not contain "has a commit that your local branch does not have". It also checks that `env.pushes()` still has the saved length, and that no `gh pr create` call happened. In the red run, the old code reads an empty `HEAD`, fetches the branch, fails the check of ancestry and refuses with 1 and the false message. Check that the case fails for that reason.

The second case uses a fake that fails every read of `HEAD`: it prints `fatal: the fake git cannot read HEAD` on the error output and exits with 128. The case moves `main` on the remote, as `moveMain()` of the block of #236 at line 2262 does: it checks out `main`, commits `main.txt` with `commitFiles()`, pushes `main` to origin, and checks out `gambitl/units` again. The branch is not on origin, so `cstack publish` runs `updateBranch()`. The case saves `git(env.repo, "rev-parse", "HEAD")`, puts the fake in `PATH` and runs `cstack publish --grace 0`. It checks the exit code 5, that the error output contains "cstack publish: git could not read HEAD before the update onto main, so nothing was pushed and the branch did not change.", that `git(env.repo, "rev-parse", "HEAD")` still gives the saved commit, and that no push of `refs/heads/gambitl/units` reached the remote. In the red run, the old code rebases the branch, and the read of #236 before the end-to-end tests then stops with 5. Check that the case fails because the message is missing and `HEAD` changed.

The third case uses a fake that runs the real git for `rebase --abort`, then creates a file `aborted` in its folder, and exits with the code of the real git. When the file `aborted` exists, the fake fails every read of `HEAD` as the second fake does. Every other call goes to the real git. The case checks out `main`, commits `conflict.txt` with the text `main` and a line break, pushes `main` to origin, and checks out `gambitl/units` again. Then it commits `conflict.txt` with the text `branch` and a line break on the branch. It puts the fake in `PATH` and runs `cstack publish --grace 0`. It checks the exit code 5, that the error output contains "has a conflict in: conflict.txt. Nothing was pushed. Then git could not read HEAD after the abort, so cstack cannot say whether the branch is as it was.", that it does not contain "could not be put back", and that no push of `refs/heads/gambitl/units` reached the remote. In the red run, the old code gives 8 and says that the branch could not be put back. Check that the case fails for that reason.

The fourth case first builds the state of the existing case "never forces a push when the remote branch has a commit that the local branch lacks", at line 407: it checks out a new branch `other` from `main`, commits `other.txt`, pushes `other` to origin as `refs/heads/gambitl/units`, and checks out `gambitl/units` again. It saves `env.pushes().length`. The first call runs `cstack publish --grace 0` with the normal `PATH`, and must give 1 with "never forces a push" and "has a commit that your local branch does not have" in the error output. Then the case puts the first fake in `PATH`, sets its file `reads` to `0`, and runs `cstack publish --grace 0` again. The second call must give 5 with "cstack publish: git could not read HEAD before the push, so nothing was pushed." in the error output. At the end, `env.pushes()` still has the saved length. In the red run, the second call gives 1 again, so the case fails on the second exit code.

For `cstack unit break`, each patch weakens one rule of `cstack/src/publish/branch.ts` only. For criterion 1, the patch lets `pushBranch()` go on with an empty commit when the read fails. For criterion 2, it lets `updateBranch()` go on with an empty commit when the read before the update fails. For criterion 4, it changes the code of the true refusal at line 35 from 1 to 5.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 2: Exit with code 5 when git cannot read HEAD in the check of the new tests
- Files: `cstack/src/publish/new-tests.ts`, `cstack/test/new-tests.test.ts`
- Test: `cstack/test/new-tests.test.ts`: checkNewTests stops with code 5 when git cannot read HEAD > throws a failure with code 5 when git cannot read HEAD at the start, even with no testCommands
- Test: `cstack/test/new-tests.test.ts`: checkNewTests stops with code 5 when git cannot read HEAD > throws a failure with code 5 when git cannot read HEAD at the end, and does not say that HEAD moved
- Negative criterion 3: checkNewTests stops with code 5 when git cannot read HEAD > throws a failure with code 5 when git cannot read HEAD at the start, even with no testCommands
- Minimum code: In `checkNewTests()` of `cstack/src/publish/new-tests.ts`, remove the function `head()` of line 158. Import `readHead` from `./branch.js`, next to `PublishFailure`. As the first git command of the check, before the record is built, call `readHead({ cwd: root })`. With no `env`, git gets the environment of the process, as today. When git fails, throw `new PublishFailure(<message>, 5)` with this message: `git could not read HEAD at the start of the check of the new tests, so nothing was pushed. Check the repository, then run cstack publish again.\n<error output>`. Otherwise `start` is the commit. This read comes before the tests of `No new behaviour:` and of `testCommands`. At the end, after the loop over the files, call `readHead({ cwd: root })` again. When git fails, throw `new PublishFailure(<message>, 5)` with this message: `git could not read HEAD at the end of the check of the new tests, so cstack cannot say whether HEAD moved. Every file is back. Nothing was pushed. Check the repository, then run cstack publish again.\n<error output>`. Otherwise compare the commit with `start`, and keep today's refusal with code 1 when it differs. Change nothing else in the file.
- Refactor: none.
- Commit message: fix(cli): exit with code 5 when git cannot read HEAD in the check of the new tests
- Depends on: 1

Put the two cases in a new `describe` block named "checkNewTests stops with code 5 when git cannot read HEAD", at the end of `cstack/test/new-tests.test.ts`. Load the module with `load()` in each case, as the other cases of the file do. Both cases call `checkNewTests()` directly with these options: `root` is the repository, `runDir` is a new temporary folder, `targetBranch` is `"main"`, `io` comes from `collect()` of `./helpers/plan-repo.js`, `home` is undefined, `lock` is `{ path: join(<another new temporary folder>, "commit.lock"), waitMs: 0 }`, and `now` is `() => 0`. Catch the result with `.then(() => undefined, (e) => e)`, so a case can check what was thrown.

The first case builds a repository with `repoWith({ "src/code.ts": "c0\n" })`, and commits `test/new.test.ts` on the branch. Then it writes `ref: refs/heads/missing` and a line break into `.git/HEAD`, and calls the check with `commands: undefined`. It checks that the thrown value has `exitCode` 5 and a message that contains "git could not read HEAD at the start of the check of the new tests, so nothing was pushed.". In the red run, the old code returns exit code 0 with an empty `commit` in its record and throws nothing. Check that the case fails for that reason.

The second case builds the same repository, with `HEAD` intact. Only a test file changed, so the check runs the test file without a temporary patch. Its `commands` are `{ all: "true", file: "printf '<testsuites><testsuite><testcase name=\"t\"></testcase></testsuite></testsuites>' > {report}; echo 'ref: refs/heads/missing' > .git/HEAD", report: "junit" }`. So the test command writes a report that `cstack` can read, then breaks `HEAD` from the root of the repository. The case checks that the thrown value has `exitCode` 5 and a message that contains "git could not read HEAD at the end of the check of the new tests, so cstack cannot say whether HEAD moved.". It also checks that the error output of `collect()` does not contain "HEAD moved". In the red run, the old code returns exit code 1 and prints "HEAD moved from". Check that the case fails for that reason, and not because the report could not be read.

For `cstack unit break`, the patch weakens the start read in `cstack/src/publish/new-tests.ts` only: when git fails, the check goes on with an empty commit.

### Unit 3: Exit with code 5 when git cannot read HEAD in the check of the old tests
- Files: `cstack/src/publish/old-tests.ts`, `cstack/test/old-tests.test.ts`, `cstack/test/test-files.test.ts`
- Test: `cstack/test/old-tests.test.ts`: checkOldTests stops with code 5 when git cannot read HEAD > throws a failure with code 5 that names HEAD when git cannot read HEAD at the start
- Test: `cstack/test/old-tests.test.ts`: checkOldTests stops with code 5 when git cannot read HEAD > throws a failure with code 5 when git cannot read HEAD at the end, and does not say that HEAD moved
- Negative criterion 3: checkOldTests stops with code 5 when git cannot read HEAD > throws a failure with code 5 when git cannot read HEAD at the end, and does not say that HEAD moved
- Changes test: `cstack/test/test-files.test.ts`: shared test helpers > isTestFile tells a test file from a code file — the second argument of `isTestFile()` goes away, so the first check of the case, which was true only through that argument, becomes a check of a test file name in upper and lower case. The user accepted this change after the approval of the plan, in blocking question 1.
- Minimum code: In `checkOldTests()` of `cstack/src/publish/old-tests.ts`, import `readHead` from `./branch.js`, next to `PublishFailure`. Replace the read of line 149 with `readHead({ cwd: root })`, as the first git command of the check. With no `env`, git gets the environment of the process, as today. When git fails, throw `new PublishFailure(<message>, 5)` with this message: `git could not read HEAD at the start of the check of the old tests, so nothing was pushed. Check the repository, then run cstack publish again.\n<error output>`. Replace the read of line 228 with `readHead({ cwd: root })`. When git fails, throw `new PublishFailure(<message>, 5)` with this message: `git could not read HEAD at the end of the check of the old tests, so cstack cannot say whether HEAD moved. Every file is back. Nothing was pushed. Check the repository, then run cstack publish again.\n<error output>`. Otherwise compare the commit with the start commit, and keep today's refusal with code 1 when it differs. Change nothing else in the file.
- Refactor: none.
- Commit message: fix(cli): exit with code 5 when git cannot read HEAD in the check of the old tests
- Depends on: 1

Put the two cases in a new `describe` block named "checkOldTests stops with code 5 when git cannot read HEAD", at the end of `cstack/test/old-tests.test.ts`. Load the module with `load()` in each case, as the other cases of the file do. Both cases call `checkOldTests()` directly with these options: `root` is the repository, `runDir` is a new temporary folder, `targetBranch` is `"main"`, `io` comes from `collect()` of `./helpers/plan-repo.js`, `home` is undefined, `lock` is `{ path: join(<another new temporary folder>, "commit.lock"), waitMs: 0 }`, and `now` is `() => 0`. Catch the result with `.then(() => undefined, (e) => e)`, so a case can check what was thrown.

The first case builds a repository with `repoWith({ "test/a.test.ts": "a0\n" })` of the file, and commits `test/a.test.ts` with `a1` and a line break on the branch. Then it writes `ref: refs/heads/missing` and a line break into `.git/HEAD`, and calls the check with `commands: undefined`. It checks that the thrown value has `exitCode` 5, a message that contains "git could not read HEAD at the start of the check of the old tests, so nothing was pushed.", and a message that does not contain "git merge-base failed". In the red run, the old code throws "git merge-base failed" with code 5 from its listing. Check that the case fails on the message for that reason.

The second case builds the same repository, with `HEAD` intact. Its `commands` are `{ all: "true", file: "printf '<testsuites><testsuite><testcase name=\"t\"></testcase></testsuite></testsuites>' > {report}; echo 'ref: refs/heads/missing' > .git/HEAD", report: "junit" }`. So the old version of `test/a.test.ts` runs once with a passing case, then the test command breaks `HEAD`. The temporary patch puts the file back with `git apply`, which works with that `HEAD`. The case checks that the thrown value has `exitCode` 5 and a message that contains "git could not read HEAD at the end of the check of the old tests, so cstack cannot say whether HEAD moved.". It also checks that the error output of `collect()` does not contain "HEAD moved", and that `test/a.test.ts` holds `a1` and a line break again. In the red run, the old code returns exit code 1 and prints "HEAD moved from". Check that the case fails for that reason, and not because the report could not be read or the file is not back.

For `cstack unit break`, the patch weakens the end read in `cstack/src/publish/old-tests.ts` only: when git fails, the check compares an empty commit, as today.

## Documentation duties

- Manifest: does not apply, because the meaning of code 5 in the entry of `cstack publish` in `cstack/src/manifest.ts` already names a git command that reads `HEAD` or updates the branch, and a git command of a check.
- Guide: does not apply, because the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md` already names the same causes of code 5.
- README: does not apply, because the sentence "It exits with 1 when `HEAD` moves while a check runs" of `README.md` stays true, as the user chose.
- Decision record: does not apply. The exit codes follow the common meanings of `cstack/src/manifest.ts`, and the refusal with code 1 of ADR-PVL-C, when `HEAD` really moves during a check, stays as it is.
- Ticket comment: applies, written to #237 when the pull request is open. It names the six reads of `HEAD` that now exit with 5, the false refusal of `pushBranch()` that is gone, and the conflict after which a failing read now gives 5 instead of 8.
- Dependent tickets: applies. A comment on #228, which makes the release, says that the release notes must name the new causes of exit code 5 of `cstack publish`.
- Specification page: does not apply, because the user stories of `docs/projects/prove-the-ticket-at-the-push.md` stay true.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: The changed case of isTestFile
Removing the second argument of `isTestFile()` changes an existing case, `cstack/test/test-files.test.ts`: "shared test helpers > isTestFile tells a test file from a code file". Its first check, `isTestFile("Src/Odd.ts", "src/odd.TS")`, is true only because the path equals the second argument. The proposed change makes it `isTestFile("Src/Odd.TEST.ts")`, which is true, adds a check that `isTestFile("Src/Odd.ts")` is false, and removes the second argument of the other checks. Do you accept this change of the case?
- For: the user
- Answer: Yes. The user picked « J'accepte ce changement du cas (recommandé) », through the coordinator, on 2026-12-14.

### Question 2: Four old cases of publish.test.ts from before the merge of main
The commit that removes the second argument of `isTestFile()` changes one line of `cstack/test/publish.test.ts`. So the installed `cstack publish` 0.6.0 also runs the version of that file from unit 1 (commit eae8b77) on the new code. That version is older than the merge of `main`. Four of its cases build a sample plan whose units hold `Files` and `Test` lines. The code of plan format 4 from #227 rejects that plan with exit code 3, so the cases expect 1 and get 3. #227 changed the same cases on `main` in commit 2d1723d, and their version on `main` passes on the new code. The four cases are `cstack/test/publish.test.ts`: "cstack publish refuses while a unit is not done > refuses a unit with no commit and no Blocked line, and names it", `cstack/test/publish.test.ts`: "cstack publish refuses while a unit is not done > names every such unit, in the order of the plan", `cstack/test/publish.test.ts`: "cstack publish refuses while a unit is not done > never names a blocked unit" and `cstack/test/publish.test.ts`: "cstack publish refuses while a unit is not done > lists the unit rule after the Status rule and before the uncommitted files rule". Do you accept that these four cases change? Answer "Yes" to let the push go. Answer "No" to take the removal of the second argument of `isTestFile()` out of this pull request, before any push, and to do it in a ticket of its own after this pull request merges.
- For: the user
- Answer: Yes. The user picked « Oui, j'accepte ces quatre cas (recommandé) », through the coordinator, on 2026-12-14.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- `isTestFile(path, testFile)` in `cstack/src/test-files.ts` becomes `isTestFile(path)`, by a decision of the user after the approval of this plan, and its existing case changes. Blocking question: 1

## Review log

Phase review. Impact notes: `readHead` moved from `commands/publish.ts` to `publish/branch.ts` and is exported. Its only callers are `publish.ts`, `branch.ts`, `new-tests.ts` and `old-tests.ts`. The four functions that now throw a `PublishFailure` with code 5 are called only inside the inner `try` of `publish()`, which returns the code. The wording of `manifest.ts` (line 175) and of `publish.md` (line 51) already covers these reads, so neither needs an edit.

Findings of the four reviewers. Correctness: none. Security: none. Conventions: none. Simplicity: one helper next to `readHead` could replace five repeated blocks and save about 20 lines. I declined it. Each block has its own message, and the plan fixed those words. A helper would hide the throw at each site and would need a new run of the tests for no change in behaviour. A low-confidence note says `end-to-end-tests.ts` still reads `HEAD` inline. It already handles a failure itself and is outside the ticket scope, so it is a possible follow-up.

Tests: `npm run typecheck` and `npm test` pass from `cstack/` (122 files, 2304 tests).

Independent review: none. The reviewer changed nothing. Judgment calls for the pull request body: (1) the push test breaks HEAD at the second read that goes through the environment of `cstack publish`, so a later extra read before the push would make it point at the wrong read; (2) when a check throws, `publish.json` keeps the results of the previous push, while a normal stop deletes the old-tests result; (3) a conflict followed by a failing read after the abort exits with 5, not 8, as the plan records.

## Briefing

The six reads of `HEAD` in the push, the update of the branch and the two test checks now stop `cstack publish` with exit code 5. Each message says that git could not read `HEAD`, where it happened, and what this stops. The false refusal with code 1 before the push is gone, and a test proves that the true refusal with code 1 still works. With this branch, every read of `HEAD` in `cstack/src` checks that git succeeded, because the two other reads already did. The build followed the plan.

**What you need to do.** Merge the pull request yourself once its checks are green. Nothing else waits on you. The comment on #237 posts itself with the link of the pull request, and the comment on the release ticket (#228) is already posted.

**What to watch.**

- When a check stops because git cannot read `HEAD`, `publish.json` keeps the check results of the previous push. This was already true for every other git failure inside a check, and each result carries its commit. Any future code that reads that file must compare the commit before it trusts a result.
- The push test breaks `HEAD` at the second read of `HEAD` that goes through the environment of `cstack publish`. If someone later adds a read of `HEAD` before the push, this test fails with the wrong message. It will not pass silently, but whoever adds the read must also update the fake git of that test.
- After a conflict during the update, a failing read of `HEAD` now gives 5, not 8. This is on purpose. The guide answers 5 with a failure report, instead of sending the run to resolve a conflict in a broken repository.

### Details

The build matches the approved plan and the ticket. `readHead()` now lives in `cstack/src/publish/branch.ts`, line 14, and is exported. `publish.ts` lost its private copy and imports it at line 14. `pushBranch()` reads `HEAD` through it at line 32, `updateBranch()` at line 69 before the rebase or the merge, and at line 85 after the abort. `checkNewTests()` reads at `cstack/src/publish/new-tests.ts`, line 158, before the test of `No new behaviour:` at line 177, and again at line 238. `checkOldTests()` reads at `cstack/src/publish/old-tests.ts`, lines 149 and 235. Both checks call `readHead()` with no `env`, so git keeps the environment of the process, as before. Each failure throws a `PublishFailure` with code 5 and the words that the plan fixed, followed by the error output of git passed through `redact()`. The review log records green `npm run typecheck` and `npm test` (122 files, 2304 tests). All commits of the branch carry the no-reply address as author and committer.

I also looked for any read of `HEAD` left unchecked in `cstack/src`. Two remain outside the scope of the ticket, and both already check git. `cstack/src/publish/end-to-end-tests.ts`, line 55, returns "tool failed" when the read fails. `cstack/src/commands/report-submit.ts`, line 93, throws a `RunStateError`. So the low-confidence note of the simplicity reviewer about `end-to-end-tests.ts` needs no follow-up ticket.

The first point to watch comes from the independent review. When a check throws, `publish()` catches the failure at `cstack/src/commands/publish.ts`, line 411, and returns before `writePublishRecord()` at line 314. The file `publish.json` then keeps the `newTests` and `oldTests` results of the previous push. A normal stop of the check of the new tests deletes the old-tests result at line 307 for that reason. The user chose this behaviour in the question round (question 3), because it matches every other failing git command of a check. It is safe today, because both checks run at every push (decision 6 of 2026-12-13) and nothing skips a check on the strength of an old record. It becomes a trap only if some later code, such as the report page of the roadmap, reads those results without comparing their `commit` with the pushed commit. Nobody needs to decide anything now.

The second point is the shape of the push test, in the block at `cstack/test/publish.test.ts`, line 2346. Its fake `git` counts the reads of `HEAD` that go through the `PATH` of `deps.env` and breaks `.git/HEAD` at the second one. The first read is the one of `publish()` before the end-to-end tests, and the second is the one of `pushBranch()`. A new read of `HEAD` through that environment, between those two, would move the break to the new read. That read would then have to be checked too, and its message would differ, so the test would fail on its message assertion and not pass silently. The cost is maintenance only.

The third point is the change from 8 to 5 after a conflict followed by a failing read after the abort, at `cstack/src/publish/branch.ts`, line 92. The user chose it in the question round (question 1). The message still names the conflicting files. A conflict with a working git still gives 8, and the two existing cases of the conflict, with rebase and with merge, passed before and after the change, as the note of `cstack unit red` in Unit 1 shows.

The earlier questions are all resolved as the user answered them. Question 1 (code 5 after a conflict and a failing read) is built at `branch.ts`, line 92. Question 2 (`readHead()` moved into `branch.ts`) is built, and `publish.ts` changed only in its import and the removed function. Questions 3 and 4 (a check throws with code 5, saves no record, and reads `HEAD` before any early return) are built, and the case with no `testCommands` covers the early return. Question 5 (the words of the messages) is built with the exact words of the plan. Questions 6 and 7 (manifest, publish guide and README unchanged) hold: `cstack/src/manifest.ts`, line 175, and `cstack/guides/resolve-issue/publish.md`, line 51, already name these causes of code 5, and `README.md`, line 97, stays true. Question 8, whether the check of ancestry with `git merge-base --is-ancestor` should tell "not an ancestor" from a failing git, stays open and non-blocking, under "Non-blocking questions" for the maintainer. Question 9 (how the tests break `HEAD` at one read only) is built as planned. My own point from the question round, that each case of a failing start read checks the new message and not only code 5, is built: the old-tests case also checks that the message does not contain "git merge-base failed".

No new question came up after the build. Ticket #227, which moves the plan to format version 4, is still open. It changes cases of `cstack/test/publish.test.ts` around lines 144 to 177 and 1413, and the new cases of this ticket sit in their own block at the end of the file, so a merge conflict is unlikely.

I checked security and the leak of data through messages, the data model, scale, operations and cost, user experience and reversibility, and found nothing beyond the points above.

## Non-blocking questions

- Should `cstack publish` tell 'not an ancestor' (exit code 1 of `git merge-base --is-ancestor`) from a failing git (exit code 128) in `pushBranch()` and `updateBranch()`, in a follow-up ticket? For: the maintainer.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: fix(cli): exit with code 5 when git cannot read HEAD in the push and the checks

````markdown
## What this changes

`cstack publish` now stops with exit code 5 when git cannot read `HEAD` in six more places. These are the push, the two reads in the update of the branch, and the start and the end of the check of the new tests and of the check of the old tests. Before, each read kept git's output without checking that git had succeeded, so a failure gave an empty commit and the run went on.

The worst case is gone. A failing read in `pushBranch()` could look like a branch on origin with a commit that the local branch lacks, and the run ended with a false refusal and exit code 1. Now it ends with code 5 and says that git could not read `HEAD`. A branch that really lacks a commit is still refused with code 1.

This follows #236, which did the same for the three reads in `publish()` itself.

## Key decisions

The function `readHead()` moved from `cstack/src/commands/publish.ts` to `cstack/src/publish/branch.ts` and is exported, so all reads use one function. The two checks call it without an `env`, so they keep the environment of the process, as before.

A check that throws writes no record, like every other failing git command of a check. A failing end read never gives the refusal with code 1 that says `HEAD` moved.

When the update has a conflict and git then cannot read `HEAD` after the abort, the exit code is 5, not 8. Cstack cannot say whether the branch is back where it was, and the guide sends code 5 to a failed report. The message still names the conflicting files.

The manifest entry and the publish guide already named these causes of code 5, so they did not change. `README.md` did not change either.

This pull request also removes the second argument of `isTestFile()` in `cstack/src/test-files.ts`. Plan format 4, from #227, has no Test line in a unit, so every caller passed an empty string. The maintainer asked for this removal after the plan was approved. It changes one existing case on purpose, "isTestFile tells a test file from a code file". Its first check now uses a test file name with capital letters, and a new check shows that a plain code file is not a test file. The maintainer accepted this change of the case.

## Files

The code is in `cstack/src/publish/branch.ts`, `new-tests.ts` and `old-tests.ts`, and in `cstack/src/commands/publish.ts`, which only lost its private copy of `readHead()`. The tests are new `describe` blocks in `cstack/test/publish.test.ts`, `new-tests.test.ts` and `old-tests.test.ts`. The removal of the second argument of `isTestFile()` changes `cstack/src/test-files.ts`, its callers and `cstack/test/test-files.test.ts`. The plan is `docs/plans/2026-12-14-237-exit-with-code-5-when-git-cannot-read-head-in-the-push-and-the-checks.md`.

## Tests

`npm run typecheck` and `npm test` pass from `cstack/`. Each new case failed first, and each negative criterion was proved with `cstack unit break`.

## Judgment calls from the independent review

The reviewer changed nothing. It raised three points.

1. The push test breaks `HEAD` at the second read that goes through the environment of `cstack publish`. A later extra read before the push would make the test point at the wrong read. Its message check would still catch it.
2. When a check throws, `publish.json` keeps the results of the previous push. A normal stop deletes the old-tests result. Each result carries its commit.
3. A conflict followed by a failing read exits with 5, not 8, as explained above.

## Open questions, not needed for this pull request

This pull request can be merged without these answers.

- Should `cstack publish` tell "not an ancestor" (exit code 1 of `git merge-base --is-ancestor`) from a failing git (exit code 128) in `pushBranch()` and `updateBranch()`, in a follow-up ticket? For: the maintainer.

Fixes #237
````

## Documentation

- Ticket comment on #237: saved as a waiting comment (https://github.com/gambitl/claude-code-stack/issues/237). `cstack publish` posts it with the pull request link once the checks are green.
- Dependent ticket comment on #228, the release ticket: posted (https://github.com/gambitl/claude-code-stack/issues/228). It asks that the release notes name the new causes of exit code 5.
- No decision record, manifest, guide, README or specification page changed, as "Documentation duties" says.

## Executor notes

- The first close of `independent-review` was refused: the reviewer ran only seven test files, and my own full-suite run started at the same time as the reviewer's. The newest report then showed one timeout in `test/e2e/no-orca.test.ts` (5000 ms), a load effect. I submitted the report again with no other run going, and it passed.

## Hand-off log

2026-12-14, executor run 1: moved the ticket to "in progress" and committed the plan file. Building the units next.

2026-12-14, executor run 1 (continued): built the three units, ran the four reviews and the independent review (no change), found the branch up to date with main, documented the ticket and #228, and got the briefing. Report to return: done.

2026-12-14, executor run 2: ran `cstack publish`, which pushed the branch once and opened pull request #240. Its checks are green, and the old tests passed with no declared case. Report: published.

2026-12-14, after the publish: the user added the removal of the second argument of `isTestFile()` to this ticket, to be done after #227 merges, as `## Decisions` says.

2026-12-14, after #227 merged: the merge commit e62db36 brought `main` into the branch with no conflict. Commit ca06d0b removed the second argument of `isTestFile()`. The type check and the full suite pass, with 123 files and 2256 cases. Next, `cstack publish` runs again for pull request #240.

2026-12-14, second publish: `cstack publish` refused and pushed nothing. Four old cases of `cstack/test/publish.test.ts`, in the version of unit 1, fail on the new code with exit code 3. #227 changed the same cases on `main`, for plan format 4. Unit 1 now declares them, and blocking question 2 waits for the user.

2026-12-14, after blocking question 2: the user answered yes, so `cstack publish` runs again.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

Nothing here needs your answer before I plan. I agree with every draft recommendation, and I add one point about the tests.

**I will do this unless you say no.**

- When the update hits a conflict and git then cannot read `HEAD` after the abort, `cstack publish` exits with 5, not 8. The message names the conflicting files and says that git could not read `HEAD`. So nobody is sent to resolve a conflict in a broken repository.
- `readHead()` moves from `cstack/src/commands/publish.ts` into `cstack/src/publish/branch.ts`, next to `PublishFailure`, so the seven checked reads share one function. The two checks call it without the environment of `cstack publish`, as they do today.
- Both checks read `HEAD` first, and they throw a failure with code 5 when git fails, even when they would run nothing. They then save no record, so no record holds an empty commit.
- Each test of a failing start read checks the new message, not only the code 5. Today that read already ends with code 5, because the listing of the tests then fails with "git merge-base failed". A case that checks only the code would pass on the old code and prove nothing. For the check of the new tests, one case also uses settings without `testCommands`, where today's code returns 0 with an empty commit.
- `README.md` stays as it is. Its sentence about code 1 when `HEAD` moves stays true, and the ticket that moves the plan to format 4 (#227) may edit the same long line.
- The check of ancestry in `pushBranch()` keeps its shape in this ticket. When git fails there for another reason, such as a damaged object, it still gives the refusal with code 1. I checked that git exits with 128 there on an error and with 1 for "not an ancestor", so a follow-up ticket can fix it in a few lines.

**I checked it myself.**

- The entry of `cstack publish` in the manifest and the publish guide already name "a git command that reads `HEAD`" and "a git command of a check" among the causes of code 5, so neither text changes.
- In a scratch repository whose `HEAD` names a missing branch, `git rebase` fails, but `git merge` succeeds and creates that branch at the target commit. So the read before the update must stay before the merge, where it is today.
- The quoted facts of the plan all match their files today.

**Good to know.** Moving `readHead()` changes the import on line 14 and lines 183 to 187 of `publish.ts`. The plan of #227 touches at most line 288 of that file, so a conflict is unlikely.

#### Details

The two locked choices of 2026-12-14 stand and are not reopened. A failing git in `cstack publish` gives exit code 5, and this ticket is the follow-up of #236 for the six other reads of `HEAD`. ADR-PVL-C, line 43, keeps the refusal with code 1 when `HEAD` really moves during a check, and nothing below changes it. No item is blocking. Every draft question keeps its recommendation and its non-blocking label. Each item of "I will do this unless you say no" counts as accepted when the reply of the user does not object to it.

The order of exit codes after an aborted update follows draft question 1. Today the conflict path at `cstack/src/publish/branch.ts`, line 69, throws code 8 whatever the read at line 65 gave. An empty read there makes `back` false, so the message says "could not be put back", which may be false. Scope item 1 of the ticket asks for code 5 at each of the six reads, and #236 chose code 5 with both problems named for failing tests followed by a failing read (`cstack/src/commands/publish.ts`, line 259). I rejected keeping 8, because the guide answers 8 with "resolve the conflict", and a run cannot do that safely while git cannot read `HEAD`. The non-conflict path at line 73 already gives 5, so it only needs the new words. The read at line 56 must keep its place before the rebase or the merge. I checked in a scratch repository with only local refs: with `.git/HEAD` set to `ref: refs/heads/missing`, `git rev-parse --verify HEAD` exits with 128, `git merge-base --is-ancestor` exits with 128, `git rebase` exits with 128, and `git merge --no-edit` exits with 0 and creates `refs/heads/missing` at the target commit. So with `integration` set to `merge`, today's code would run the tests of the update on the code of the target branch. The fix stops at line 56, before the merge changes anything.

The shared function follows draft question 2. `readHead()` is private at `cstack/src/commands/publish.ts`, line 184, and its only callers are lines 255, 272 and 370. `PublishFailure` lives in `cstack/src/publish/branch.ts`, line 4, and both checks import it from there (`cstack/src/publish/new-tests.ts`, line 11). `branch.ts` already imports `runProgram` and `redact`, so the move adds no import there. The type of the options of `readHead()` needs `env` to accept undefined, which commit 32b733f already allowed. I rejected a second copy of the function in `branch.ts`, because the maintainer prefers to reuse a mechanism and remove the old copy. The change in `publish.ts` is the import at line 14 and the removal of lines 183 to 187. The plan of #227, in its own worktree, says that it changes at most the lines of `publish.ts` about the approved plan, around line 288. So a conflict is unlikely, and the `update-branch` phase would resolve a small one.

The way a check reports a failing read follows draft questions 3 and 4. Both checks already throw a `PublishFailure` with code 5 for every other failing git command (`cstack/src/publish/new-tests.ts`, line 39, and `cstack/src/publish/old-tests.ts`, line 69). `publish()` catches it at line 411 and writes no record of the check, so `publish.json` keeps what the previous run saved, as it does today for those commands. I considered a stop through `stopHere()` with code 5 at the end read, which would save a record with the valid start commit and the result `stopped`. I rejected it for consistency with the other git failures of a check, and because a stop of the check of the new tests also deletes the result of the old tests (`cstack/src/commands/publish.ts`, line 313). The start read comes before the test of `No new behaviour:` at `new-tests.ts` line 171 and the test of `testCommands` at line 178. Otherwise those two early returns keep saving an empty commit, which scope item 3 forbids.

The point about the tests is my own. On today's code, a broken `HEAD` at the start of a check already ends with code 5. `listNewTests()` runs `git merge-base HEAD <target>` at `new-tests.ts` line 49, and `listOldTests()` does the same at `old-tests.ts` line 88. Both throw "git merge-base failed" with code 5. So a case that only expects exit code 5 at the start read passes on the old code. It then proves nothing, and `cstack unit red` and the check of the new tests at the push of this ticket would show it. Each start-read case must also check the new message, which says that git could not read `HEAD`. For `checkOldTests()`, the message is the only difference, because no early return comes before its listing. For `checkNewTests()`, one case should also use settings without `testCommands`, or a plan with `No new behaviour:`, where today's code returns 0 and saves an empty commit. That case fails on the old code on the exit code itself. The end-read cases have a clear red run, because today's code gives the false "HEAD moved" with code 1 (`new-tests.ts` line 233, `old-tests.ts` line 229). The cases of `pushBranch()` and of the read after the abort also have a clear red run, with codes 1 and 8. The case of the read before the update gives code 5 on the old code through the read of #236, so, as draft question 9 says, it must check that the branch did not change. If nobody acts on this point, the implementer meets it at `cstack unit red` and loses one escalation.

The README follows draft question 7. `README.md`, line 97, says "It exits with 1 when `HEAD` moves while a check runs", which stays true. It does not list the other git failures of a check either. Line 97 is one long line that #227 may edit too.

The check of ancestry follows draft question 8, and it stays open for a follow-up. My scratch test confirms the draft: `git merge-base --is-ancestor` exits with 128 on an error and with 1 for "not an ancestor". So `pushBranch()` at `branch.ts` line 32 could refuse with code 1 only on exit code 1, and stop with 5 otherwise. The same shape at line 54 of `updateBranch()` only leads to an update attempt. I keep it out, because the ticket asks only about the reads of `HEAD`, and after the fix a broken `HEAD` stops at the read before the check of ancestry. This is a question for the maintainer, and it can wait: "Should `cstack publish` tell 'not an ancestor' (exit code 1 of `git merge-base --is-ancestor`) from a failing git (exit code 128) in `pushBranch()` and `updateBranch()`, in a follow-up ticket?" Non-blocking.

The checked answer of draft question 6 holds. `cstack/src/manifest.ts`, line 175, and `cstack/guides/resolve-issue/publish.md`, line 51, both contain "a git command that reads `HEAD` or updates the branch, a git command of a check". The guide answers code 5 with a failed report, which is the right answer for a broken repository. I also checked each quoted fact of `## Facts` with a script. Each quoted text is on its line today, some as a part of a longer line. One small correction to the code mapping: the private `git()` of `cstack/src/publish/old-tests.ts` starts at line 66, and its throw is at line 69. The plan may want two more facts. `cstack/src/publish/old-tests.ts`, line 69, holds the throw with code 5 of the check of the old tests. `cstack/src/commands/publish.ts`, line 124, checks before any of the six reads that the checked-out branch is the branch of the plan, so `pushBranch()` pushing `refs/heads/<branch>` while it reads `HEAD` is consistent.

I checked security and the leak of data through messages, the data model, scale, operations and cost, user experience and reversibility, and found nothing beyond the points above. The messages pass the error output of git through `redact()`, as #236 does.

### Open questions and answers

The user made two choices of this ticket on 2026-12-14, before the run. A failing git in `cstack publish` gives exit code 5. This ticket is the follow-up of #236 for the six other reads of `HEAD`. Neither is asked again. The brief also says to keep the true refusal with code 1, when origin really has a commit that the local branch lacks.

1. **Which exit code wins when the update conflicts and git then cannot read `HEAD` after the abort?** Non-blocking, because the ticket answers it. Scope item 1 says that each of the six reads stops with 5 when git fails, and the read after the abort is one of them. In #236, the user chose the same order for failing tests followed by a failing read: code 5, with both problems named. I recommend 5, with a message that names the conflicting files and says that git could not read `HEAD` after the abort. So cstack cannot say whether the branch is back where it was. With code 8, the publish guide would send the run to resolve the conflict in a repository where git cannot read `HEAD`. I will do this unless the user says no.
2. **Where does the shared function that reads `HEAD` live?** Non-blocking, answered as an assumption not asked. I recommend moving `readHead()` from `cstack/src/commands/publish.ts` into `cstack/src/publish/branch.ts`, and exporting it. `branch.ts` already holds `PublishFailure`, and the three files of this ticket import from it. The seven checked reads then share one function. This changes two places of `publish.ts`: its import from `branch.ts`, and the private function that goes away. No other ticket of this wave owns `publish.ts`. The checks keep the environment of the process, because they call `readHead()` with no `env`.
3. **How does a check report a failing read of `HEAD`?** Non-blocking, answered as an assumption not asked. I recommend that both checks throw a `PublishFailure` with code 5, as their private `git()` functions already do for every other git command. `publish()` catches it, prints the message with the summary, and returns 5. A stop through `stopHere()` at the start would write a record with an empty commit, which the ticket forbids. A throw at the end also leaves the result of the check unsaved, as today when any other git command of a check fails.
4. **Does a check stop on a failing start read even when it would run nothing?** That is the case of a plan with `No new behaviour:` or of settings with no `testCommands`. Non-blocking, answered as an assumption not asked. Yes: the read comes first and stops with 5. Otherwise the record holds an empty commit, which scope item 3 forbids. In `publish()`, `readHead()` has just read `HEAD` at line 272, so this happens only when `HEAD` breaks in between.
5. **What do the messages say?** Non-blocking, answered as an assumption not asked. They follow the rule of #236. Each message says that git could not read `HEAD`, where, and what this stops. It ends with the error output of git, with the credentials of a URL hidden by `redact()`. The plan fixes the exact words.
6. **Do the manifest and the publish guide change?** Non-blocking. I checked it: no. Line 175 of `cstack/src/manifest.ts` and line 51 of `cstack/guides/resolve-issue/publish.md` already name "a git command that reads `HEAD` or updates the branch" and "a git command of a check" among the causes of code 5. The six reads are such commands.
7. **Does `README.md` change?** Non-blocking. Line 97 says "It exits with 1 when `HEAD` moves while a check runs", which stays true. It does not list the other git failures of a check either. Line 97 is one long line that #227 may change too, so an edit here would likely conflict. I recommend no change. I will do this unless the user says no.
8. **Should `pushBranch()` also tell "not an ancestor" from "git failed" in its check of ancestry?** Non-blocking, open, not needed for this ticket. After the fix, the read of `HEAD` comes first, so a broken `HEAD` gives 5 before the check of ancestry. A check of ancestry that fails for another reason, such as a damaged object, would still give the refusal with code 1. `git merge-base --is-ancestor` exits with 1 for "not an ancestor" and with 128 for an error, so the fix would be small. The check of ancestry at line 54 of `updateBranch()` has the same shape, but there a failure only leads to an update attempt. I recommend leaving both for a follow-up, because the ticket asks only about the reads of `HEAD`.
9. **How do the tests make git fail at one read only?** Non-blocking, answered as an assumption not asked. I checked in a scratch repository that `git rebase` fails on a `HEAD` that names a missing branch, and that `git merge` succeeds there and creates that branch at the target commit. For `pushBranch()`, the branch is first pushed to origin at an earlier commit. A fake `git` first in the `PATH` of `deps.env` lets the read of `HEAD` in `publish()` pass. At the next read, it writes `ref: refs/heads/missing` into `.git/HEAD`, then runs the real git. On the old code this gives the false refusal with code 1, as the ticket asks. For the read before the update, a fake `git` fails every read of `HEAD`, the branch is not on origin, and `main` moved. On the old code, the rebase runs, and the read of #236 stops later, so the case checks that the branch did not change. For the read after the abort, `main` gets a conflicting change, and the fake `git` fails the reads of `HEAD` only after `rebase --abort`. On the old code this gives code 8 and "could not be put back". For the checks, the cases call `checkNewTests()` and `checkOldTests()` directly. A broken `.git/HEAD` before the call breaks the start read first. A test command that breaks `.git/HEAD` at its end breaks only the end read, because the temporary patch uses only `git apply`. Each fake `git` calls the real git by its full path, as in #236.

**Answers of the user.** The question round went to the user through the coordinator on 2026-12-14, with seven questions, and the user picked the recommended option of each one. Question 1 above is answered with code 5, with both problems named. Question 2 is answered with yes: `readHead()` moves into `branch.ts`, so `publish.ts` changes in two places. Question 3 is answered with yes: both checks stop with 5 and save no record. The point of the advisor about the tests is accepted: each case of a failing start read checks the new message, not only the code. Question 7 is answered with yes: `README.md` does not change. Question 8 is answered with yes: the check of ancestry stays as it is, and the question goes into the pull request as an open question. The user also accepted the two checked answers, which include question 6, and the four negative criteria. Questions 4, 5 and 9 stay as assumptions not asked, because the user did not object to the short version that described them. The coordinator sent the same answers twice, the second time as a reply to my reminder.

### Architecture options

No real choice remained after the question round, so no blueprint was drawn.
