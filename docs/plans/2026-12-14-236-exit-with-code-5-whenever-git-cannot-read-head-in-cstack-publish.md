# Plan: #236 — P2-4: Exit with code 5 whenever git cannot read HEAD in cstack publish

Format: cstack-plan/3
Written by: cstack 0.6.0
Date: 2026-12-14
Ticket: https://github.com/gambitl/claude-code-stack/issues/236
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/prove-the-ticket-at-the-push.md`), ADRs in `docs/decisions/`
Branch: gambitl/check-head-reads
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-14T17:11:59+01:00
Ready for review at: 2026-12-14T18:12:29+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** `cstack publish` should stop with "a tool failed" whenever git cannot tell it which commit it is about to push, and its guide should list every reason for that answer.

- **What the title means**: `HEAD` is git's name for the commit that the branch points to right now. `cstack publish` asks git for it several times while it tests, pushes and waits for the checks. An exit code is the number that a command returns when it stops. Code 1 means that a rule refused the push. Code 5 means that a tool that cstack ran failed. The publish guide is the page that tells a run what to do with each exit code.
- **Why we are doing it**: ticket #233 made `cstack publish` exit with 5 when git fails inside the check of the end-to-end tests. Three other places in `publish()` still ask git for `HEAD` and never check whether git answered. When git fails there, cstack carries on with an empty commit. It can then save a wrong test marker, test the wrong commit or wait for checks on a commit that does not exist. Also, the publish guide still says that code 5 means only a failed push or forge call, so a run that gets code 5 for another reason reads the wrong advice.
- **For the user**: a broken repository stops the push at once with the right exit code, instead of a confusing message or a long wait, and the run's report names the real cause.

**Goal.** Every read of `HEAD` in `publish()` checks that git succeeded and makes `cstack publish` exit with code 5 when it did not, and the publish guide lists every cause of code 5.

### Where things are today (read first)

* **The three unchecked reads**: `cstack/src/commands/publish.ts` → `publish()` runs `git rev-parse --verify HEAD` and keeps only its output, with no check of `.ok`.
  * Line 249 reads the commit after a failing full test run. It saves that commit in the test marker, a file that tells the next `cstack publish` to test again.
  * Line 260 reads the commit just before `checkEndToEnd()`, which then compares it with the commit after the tests.
  * Line 351 reads the pushed commit, and `waitForChecks()` then waits for checks on it.
* **The check that #233 fixed**: `cstack/src/publish/end-to-end-tests.ts` → `checkEndToEnd()` now returns the kind `tool failed` when git fails, and `publish()` turns it into exit code 5 (line 262). Follow the same pattern.
* **The exit codes**: `cstack/src/manifest.ts` line 244, in the entry of `cstack publish`. Code 5 says "A tool that cstack ran failed, such as a push, a forge call or a git command after the integration and end-to-end tests, or a test file could not run in a check."
* **The guide**: `cstack/guides/resolve-issue/publish.md` line 51 says "Exit code `5` means that a push or a forge call failed." It does not name a failing git command or a test file that could not run in the check of the old tests.
* **The README**: `README.md` line 158 describes code 5 only for git failures after the end-to-end command.
* **The tests**: `cstack/test/publish.test.ts` uses `makePublishEnv()` from `cstack/test/helpers/publish-env.ts`. That helper uses the real git, with fake `gh` and `glab` programs placed first in `PATH` (line 182). #233 breaks `HEAD` with `ref: refs/heads/missing` in `.git/HEAD`. A `HEAD` broken before the run makes an earlier step fail first, so a test of one of these three reads needs git to fail at that read only.
* **Work at the same time**: #226 changes only line 44 of `publish.ts` (an import) and the entries of the `cstack unit` commands and of `cstack plan status` in `manifest.ts`. This ticket changes neither.

### Scope

1. Check the result of each of the three reads of `HEAD` in `publish()`. When git fails, print a message that says git could not read `HEAD`, push nothing, and exit with 5.
2. At line 249 the full test run has already failed. Decide in the question round which exit code wins when git also fails there, and make the message name both problems.
3. Extend the description of code 5 in the manifest entry of `cstack publish` so that it covers every git command of `publish()`, not only the one after the end-to-end tests.
4. Change line 51 of `publish.md` so that it lists the same causes of code 5 as the manifest entry. Check the new sentence with `node cstack/scripts/check-wording.ts`, as the conventions file says.
5. Update the sentence about code 5 in `README.md` if it no longer matches.

### Acceptance (TDD)

* `cstack/test/publish.test.ts`: when git cannot read `HEAD` just before the end-to-end check, `cstack publish` exits with 5 and pushes nothing. Write this case first and see it fail.
* `cstack/test/publish.test.ts`: when git cannot read `HEAD` after the push, `cstack publish` exits with 5 and does not wait for the checks.
* `cstack/test/publish.test.ts`: when the full test run fails and git cannot read `HEAD`, the exit code is the one that the question round chose, and the message names both problems.
* Negative: a working git still gives the same result as today, and a failing test run with a working git still exits with 1.
* A test of the prompts checks that `publish.md` names a failing git command among the causes of code 5.
* `npm test` and `npm run typecheck` are green, from `cstack/`.

**Size: S** · Blocked by: none · Feeds: #228.

### Decisions already taken upstream

The parent epic is #221, "Epic: Prove the ticket at the push" (https://github.com/gambitl/claude-code-stack/issues/221). Its specification page is `docs/projects/prove-the-ticket-at-the-push.md`. This ticket follows up on ticket #233, which followed up on user story US-2, and it sits in milestone P2. The section "Open questions and decisions" of the epic holds this block, copied word for word:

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

1. `cstack/test/publish.test.ts`: when git cannot read `HEAD` just before the end-to-end check, `cstack publish` exits with 5 and pushes nothing.
2. `cstack/test/publish.test.ts`: when git cannot read `HEAD` after the push, `cstack publish` exits with 5 and does not wait for the checks.
3. Negative: a working git still gives the same result as today, and a failing test run with a working git still exits with 1.

## Dependencies

clear

## Code mapping

**Entry point.** `publish()` in `cstack/src/commands/publish.ts` holds the three reads of the ticket. Each one runs `runProgram("git", ["rev-parse", "--verify", "HEAD"], options).stdout.trim()` and never looks at `.ok`.

- Line 249 runs only when the full test run fails after an update or a test marker. It runs only without `--checks-only`, because line 242 skips the full test run with `--checks-only`. It writes the commit into the test marker `publish-tests.json`, then returns 1.
- Line 260 runs on every call that passes the rules, with and without `--checks-only`. It passes the commit to `checkEndToEnd()`.
- Line 351 runs only after the push and the forge calls, so never with `--checks-only`. It gives the commit that `waitForChecks()` waits for.

**The pattern to follow.** `publish()` already turns a failing tool into exit code 5 in two ways. The first is the kind `tool failed` of `checkEndToEnd()`, which #233 added. `publish()` prints it as `cstack publish: <message>`, then the summary, and returns 5 (lines 262 to 264). The second is the class `PublishFailure` of `cstack/src/publish/branch.ts`, which carries an exit code. The `catch` at line 385 prints `cstack publish: <message>` and the summary, and returns that code. `remoteBranchHead()`, `pushBranch()`, `updateBranch()`, the forge calls and the git calls of the two checks already throw `PublishFailure` with code 5. A failing read of `HEAD` in `publish()` can throw the same class, so the output has the same shape as every other failing tool. The messages of #233 say "git could not read HEAD after the integration and end-to-end tests, so nothing was pushed. Check the repository, then run cstack publish again." Then they give the error output of git through `redact()`.

**The test marker.** `cstack/src/publish/record.ts` defines `TestMarker` as `{ commit: string; time: string }`. Nothing reads its `commit` field. `publish()` only checks whether the marker exists, at line 242. The marker matters for safety: when the full test run fails after a rebase, the next call is no longer an update, so only the marker makes it test again. The `WHY:` comment at line 272 says the same about the check of gone commits. So a failing read at line 249 must still leave the marker behind, or the next call would push untested code.

**Other unchecked reads of `HEAD`, outside `publish()`.** `pushBranch()` reads `HEAD` at line 26 of `cstack/src/publish/branch.ts`, and `updateBranch()` reads it at lines 56 and 65. `checkNewTests()` reads it at line 158 of `cstack/src/publish/new-tests.ts`. `checkOldTests()` reads it at lines 150 and 229 of `cstack/src/publish/old-tests.ts`. None of them checks that git succeeded. The ticket names only the three reads in `publish()`, and the brief lists the files of this ticket, which do not include these three files.

**Which git a test can replace.** The fake programs of the tests sit first in the `PATH` of `deps.env`. Only the calls that pass `options` or `deps.env` use that `PATH`: the calls in `publish()`, `brokenRules()`, `branch.ts` and `forge.ts`. `checkEndToEnd()`, `checkNewTests()`, `checkOldTests()` and `listUnitCommits()` call git with the environment of the process, so they always use the real git. Before line 260, no call with `deps.env` runs `git rev-parse --verify HEAD` with exactly these arguments, unless `updateBranch()` rebases. `pushBranch()` runs it once more between line 260 and line 351.

**How each read can fail alone in a test.** A `HEAD` broken before the call breaks the rules first: `git symbolic-ref` then names another branch, and `git status` lists every file. #233 broke `HEAD` from inside a command that runs in the middle of `cstack publish`, by writing `ref: refs/heads/missing` into `.git/HEAD`. The same idea works here.

- For line 249, `testCommands.all` can break `HEAD` and exit with 1. The update comes from a new commit on `main` of the remote, as the helper `moveMain()` of `cstack/test/publish.test.ts` does.
- For line 260 without `--checks-only`, `testCommands.all` can break `HEAD` and exit with 0.
- For line 351, the `post-receive` hook of the bare remote runs during the push. `makePublishEnv()` already writes that hook, and a test can add a line that breaks `HEAD` in the working repository.
- For line 260 with `--checks-only`, no command of the test runs before the read. A fake `git` first in the `PATH` of `deps.env` can fail on `rev-parse --verify HEAD` and hand every other call to the real git. It hits only line 260, because the checks use the real git.

In the red run, the old code goes on with an empty commit. A later git call can then fail and exit with 5 for another reason, for example a `git diff` of the check of the new tests. So each case checks the new message, and not only the exit code. Without the fix, a failing read at line 351 makes `waitForChecks()` wait for an empty commit until the timeout, which gives 7. A failing read at line 249 gives 1 with an empty commit in the marker.

**The documentation of code 5.** The entry of `cstack publish` in `cstack/src/manifest.ts` (line 244) names "a push, a forge call or a git command after the integration and end-to-end tests, or a test file could not run in a check". The case "names a git command after the integration and end-to-end tests among the examples of code 5 in the manifest" of `cstack/test/publish.test.ts` checks that exact phrase. Line 51 of `cstack/guides/resolve-issue/publish.md` says "Exit code `5` means that a push or a forge call failed." `cstack/test/guides/publish-guards.test.ts` reads the section "Exit codes 4 and 5" of that guide. ADR-RLC-C (`docs/decisions/ADR-RLC-C-where-a-comment-waits-for-the-pull-request.md`, line 38) says that the text of code 5 in the manifest and in the guide does not yet name a failed post of a waiting comment, and that a follow-up adds it. Not every failing git command gives 5. A failing `git log` in the rules before the push gives 1, as the cases "reports a git log failure without the advice about the target branch" and "refuses when git log fails" show. `README.md` line 158 talks only about git failing after `testCommands.endToEnd`, which stays true. The long paragraph about `cstack publish` at `README.md` line 105 also lists several causes of code 5, and #226 is likely to rewrite parts of it.

**Risks.** `publish.ts` changed in 28 of its last 30 commits together with `cstack/test/publish.test.ts`, so most changes touch both. #226 changes line 44 of `publish.ts` and many shared tests at the same time. The new cases go into their own `describe` block at the end of `cstack/test/publish.test.ts`. A change of the wording of code 5 in the manifest breaks the case of #233 that checks the phrase, unless the new wording keeps it.

**Governing decisions.** ADR-SIC-B (`docs/decisions/ADR-SIC-B-run-state.md`) puts `publish.json` and the test marker in the run folder. ADR-SIC-H (`docs/decisions/ADR-SIC-H-how-a-cstack-command-starts-and-ends.md`) says that no code calls `process.exit()`. ADR-RLC-C asks a follow-up to add a failed comment post to the text of code 5. The `WHY:` comment at line 272 of `publish.ts` explains why a refusal must not come before the tests of an update.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The full test run of an update, and the read of `HEAD` after it fails, never run with `--checks-only`. Source: `cstack/src/commands/publish.ts`, line 242: "if (!checksOnly && (updated || readTestMarker(folder) !== undefined)) {"
- After a failing full test run, `publish()` reads `HEAD` without checking that git succeeded, and writes the result into the test marker. Source: `cstack/src/commands/publish.ts`, line 249: "const commit = runProgram("git", ["rev-parse", "--verify", "HEAD"], options).stdout.trim();"
- Just before the end-to-end check, `publish()` reads `HEAD` without checking that git succeeded, with and without `--checks-only`. Source: `cstack/src/commands/publish.ts`, line 260: "const head = runProgram("git", ["rev-parse", "--verify", "HEAD"], options).stdout.trim();"
- With `--checks-only`, `publish()` stops before the push, so the read of `HEAD` after the push never runs with that option. Source: `cstack/src/commands/publish.ts`, line 311: "if (checksOnly || detected === undefined) {"
- After the push and the forge calls, `publish()` reads `HEAD` without checking that git succeeded, and waits for the checks of that commit. Source: `cstack/src/commands/publish.ts`, line 351: "const pushedCommit = runProgram("git", ["rev-parse", "--verify", "HEAD"], options).stdout.trim();"
- `publish()` prints a `PublishFailure` as `cstack publish: <message>` followed by the summary, and returns its exit code. Source: `cstack/src/commands/publish.ts`, line 387: "io.stderr(`cstack publish: ${error.message}\n${summary(record, madeNow)}`);"
- The test marker holds a commit, but nothing reads it: `publish()` only checks that the marker exists. Source: `cstack/src/publish/record.ts`, line 8: "commit: string;"
- `pushBranch()` also reads `HEAD` without checking that git succeeded, outside `publish()`. Source: `cstack/src/publish/branch.ts`, line 26: "const head = git(["rev-parse", "--verify", "HEAD"]).stdout.trim();"
- `checkNewTests()` reads `HEAD` with the environment of the process and does not check that git succeeded. Source: `cstack/src/publish/new-tests.ts`, line 158: "const head = () => spawnSync("git", ["rev-parse", "--verify", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim();"
- A failing git command in the check of the new tests already stops `cstack publish` with exit code 5. Source: `cstack/src/publish/new-tests.ts`, line 39: "throw new PublishFailure(`git ${args[0]} failed: ${redact((r.stderr ?? Buffer.alloc(0)).toString().trim())}`, 5);"
- The message of #233 for a failing read of `HEAD` after the end-to-end tests says what git could not do, that nothing was pushed, and what to do next. Source: `cstack/src/publish/end-to-end-tests.ts`, line 58: "git could not read HEAD after the integration and end-to-end tests, so nothing was pushed. Check the repository, then run cstack publish again."
- The manifest entry of `cstack publish` describes code 5 with a push, a forge call and a git command after the integration and end-to-end tests as examples. Source: `cstack/src/manifest.ts`, line 244: "5: "A tool that cstack ran failed, such as a push, a forge call or a git command after the integration and end-to-end tests, or a test file could not run in a check."
- An existing case checks the phrase of #233 in the manifest text of code 5. Source: `cstack/test/publish.test.ts`, line 2251: "expect(entry.exitCodes[5]).toContain("a git command after the integration and end-to-end tests");"
- The publish guide names only a push and a forge call as causes of code 5. Source: `cstack/guides/resolve-issue/publish.md`, line 51: "Exit code `5` means that a push or a forge call failed."
- A failing `git log` in the rules before the push refuses with 1, not 5. Source: `cstack/test/publish.test.ts`, line 1029: "expect(out.stderr).toContain("cstack could not read the commits of the push");"
- ADR-RLC-C leaves to a follow-up the case of a failed post of a waiting comment in the text of code 5. Source: `docs/decisions/ADR-RLC-C-where-a-comment-waits-for-the-pull-request.md`, line 38: "The text of exit code 5 in the manifest and in the publish guide does not yet say that a failed comment post also uses it."
- The fake programs of the publish tests come first in the `PATH` of `deps.env`. Source: `cstack/test/helpers/publish-env.ts`, line 182: "PATH: `${fakes}:${process.env.PATH ?? ""}`,"
- `makePublishEnv()` writes a `post-receive` hook into the bare remote, which runs during every push of a test. Source: `cstack/test/helpers/publish-env.ts`, line 165: "const hook = join(bare, "hooks", "post-receive");"
- The README sentence about code 5 talks only about git failing after `testCommands.endToEnd`, which stays true after this ticket. Source: `README.md`, line 158: "When git fails after the command, for example when it cannot read `HEAD` or list the changed files, `cstack publish` exits with code 5 and pushes nothing."
- After a failing full test run, `publish()` writes the test marker only after its read of `HEAD`, so a read that stops first leaves no marker. Source: `cstack/src/commands/publish.ts`, line 250: "writeTestMarker(folder, { commit, time: new Date(deps.now()).toISOString() });"
- Before the read of `HEAD` after the push, `publish()` has already saved the push and the link of the pull request in `publish.json`. Source: `cstack/src/commands/publish.ts`, line 349: "writePublishRecord(folder, record);"
- When `pushBranch()` cannot read `HEAD` and the branch is already on origin, its check of ancestry fails, and it refuses with code 1 and a message that says origin has a commit that the local branch lacks. Source: `cstack/src/publish/branch.ts`, line 32: "if (!git(["merge-base", "--is-ancestor", "--end-of-options", remote, "HEAD"]).ok) {"
- The publish guide already tells the run to call `cstack publish` once more when the push is done and a later step failed. Source: `cstack/guides/resolve-issue/publish.md`, line 53: "When the reason says that the section of the checks in the pull request is out of date, the push is done and the pull request is open. Run `cstack publish --plan <plan file>` once more. When it fails again, submit the `published` report, and say that the section is out of date."

## Decisions

- When git fails in `cstack publish`, `cstack publish` exits with code 5, the code of a tool that failed. The user chose this on 2026-12-14, so do not ask it again. (2026-12-14, from the brief of the run) Built by Unit 1: cstack publish exits with 5 when git cannot read HEAD > exits with 5 when git cannot read HEAD before the integration and end-to-end tests, and pushes nothing
- The guide `cstack/guides/resolve-issue/publish.md` lists every cause of exit code 5. The user chose this on 2026-12-14, so do not ask it again. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The user accepted this ticket as a follow-up of #233 on 2026-12-14, so do not ask it again. Ask the user only about what the ticket leaves open, such as which exit code wins when the full test run fails and git then cannot read `HEAD`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Build on #233 and do not redo it. `checkEndToEnd()` already returns the kind `tool failed` when git fails, and `publish()` already turns it into exit code 5. Leave `cstack/src/publish/end-to-end-tests.ts` alone unless the plan shows a real need, and follow the same pattern in `publish()`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When a read of `HEAD` in `publish()` also runs with `cstack publish --checks-only`, `cstack publish --checks-only` exits with 5 there too when git fails, and a test proves it. (2026-12-14, from the brief of the run) Built by Unit 1: cstack publish exits with 5 when git cannot read HEAD > exits with 5 with --checks-only when git cannot read HEAD before the integration and end-to-end tests, and runs neither check
- A test of a read of `HEAD` makes git fail at that read only, because a `HEAD` broken before the run makes an earlier step of `cstack publish` fail first. The red run of each such case shows that it fails for that reason. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Leave `testCommands.endToEnd` unset in the `.cstack/settings.json` of this repository, and never change that file in this branch. The tests use a temporary repository. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Change only the files of this ticket. They are the reads of `HEAD` in `publish()` in `cstack/src/commands/publish.ts`, the entry of `cstack publish` in `cstack/src/manifest.ts`, the guide `cstack/guides/resolve-issue/publish.md`, the paragraph of `README.md` about code 5, and their tests. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Ticket #226 runs at the same time as this ticket, in its own worktree and its own pull request. It removes the unit commands and rewrites `build.md`, the implementer prompts, `cstack plan status`, the audit and many shared tests. In `cstack/src/commands/publish.ts`, it changes only line 44, which is an import. In `cstack/src/manifest.ts`, it removes the entries of the unit commands and changes the entry of `cstack plan status`, so this ticket changes only the entry of `cstack publish` there. In `README.md`, each ticket changes only its own paragraphs. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When this ticket and #226 add checks to the same test file, such as `cstack/test/prompts.test.ts`, put the checks of this ticket in their own `describe` block, so that the change of #226 merges cleanly. When #226 merges first, the `update-branch` phase brings its change into this branch. Before you change a part that #226 owns, ask the coordinator. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Do not change the version in `cstack/package.json` or `cstack/package-lock.json`. Do not add a runtime dependency. Ticket #228 makes the release after milestone P2. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Do not change the plan format, which stays `cstack-plan/3` in this wave. Ticket #227 moves it to version 4. If this ticket seems to need a change of the format, put it to the user as a blocking question. (2026-12-14, from the brief of the run) Not a behaviour rule.
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The run uses the installed `cstack` 0.6.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints, not the guides of this worktree. The units run one after the other, and the plan file stays in format `cstack-plan/3`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-14, from the brief of the run) Not a behaviour rule.
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The retrospective lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-14, from the brief of the run) Not a behaviour rule.
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The settings of this repository declare a per-case test report, so the check of the old tests works here. Never change `.cstack/settings.json` in this branch. (2026-12-14, from the brief of the run) Not a behaviour rule.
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
- A `- Changes test:` line takes the bare name of the case, without quotes. (2026-12-14, from the brief of the run) Not a behaviour rule.
- The check of the old tests in `cstack publish` 0.6.0 runs each changed test file in its version on `main`, and also in its version at each unit commit of the branch. A declaration of a whole file covers only the version on `main`. So change each existing test file in one unit when you can, because a later change of the same file needs its own declaration. (2026-12-14, from the brief of the run) Not a behaviour rule.
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-14, from the brief of the run) Not a behaviour rule.
- Report with `worker_done` once the run ends, whatever the ending. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective, and say what the user still has to do. Stay available afterwards, because the coordinator may ask for an update of the branch after another pull request merges. (2026-12-14, from the brief of the run) Not a behaviour rule.
- One small function in `cstack/src/commands/publish.ts` reads `HEAD` for `publish()`. When git fails, it throws a `PublishFailure` with exit code 5, so `publish()` prints `cstack publish: <message>` followed by the summary and returns 5. (2026-12-14, an assumption not asked) Built by Unit 1: cstack publish exits with 5 when git cannot read HEAD > exits with 5 when git cannot read HEAD before the integration and end-to-end tests, and pushes nothing
- Each message of a failing read of `HEAD` says that git could not read `HEAD`, where it happened, and what this stops. It ends with the error output of git, with the credentials of a URL hidden by `redact()`. (2026-12-14, an assumption not asked) Built by Unit 1: cstack publish exits with 5 when git cannot read HEAD > exits with 5 when git cannot read HEAD after the push, says that the push is done, and does not wait for the checks
- The description of code 5 in the manifest entry of `cstack publish` and line 51 of `cstack/guides/resolve-issue/publish.md` list the same causes. They are a push, a forge call, a git command after the rules of the push passed, a test file that could not run in a check, a test file that is not back after a check, a section of the checks that could not be updated, and a waiting comment that could not be posted. The text never says that every git command gives 5, because the rules before the push give 1 when their git fails. (2026-12-14, an assumption not asked) Built by Unit 2: publish guide: every cause of code 5 > the part on exit codes 4 and 5 lists the same causes of code 5 as the manifest
- The new text of code 5 in the manifest keeps the phrase "a git command after the integration and end-to-end tests", so the case of #233 that checks it stays as it is. (2026-12-14, an assumption not asked) Not a behaviour rule.
- The check that `publish.md` names a failing git command among the causes of code 5 goes into `cstack/test/guides/publish-guards.test.ts`, in a new `describe` block of its own. (2026-12-14, an assumption not asked) Not a behaviour rule.
- When the full test run of an update fails and git then cannot read `HEAD`, `cstack publish` exits with 5 and pushes nothing. Its message names both problems: the tests failed, and git could not read `HEAD`. (2026-12-14, the user, through the coordinator) Built by Unit 1: cstack publish exits with 5 when git cannot read HEAD > exits with 1 when the tests fail with a working git, then with 5 when git cannot read HEAD after them, names both problems and keeps the test marker
- When git cannot read `HEAD` after a failing full test run, `cstack publish` still writes the test marker `publish-tests.json`, with an empty `commit` field, before it stops. So the read at that place never throws before `writeTestMarker()`, and the next call runs the tests again. (2026-12-14, the user, through the coordinator) Built by Unit 1: cstack publish exits with 5 when git cannot read HEAD > exits with 1 when the tests fail with a working git, then with 5 when git cannot read HEAD after them, names both problems and keeps the test marker
- When git cannot read `HEAD` after the push, `cstack publish` exits with 5 and does not wait for the checks. Its message says that the push is done and that the pull request is open, never that nothing was pushed. (2026-12-14, the user, through the coordinator) Built by Unit 1: cstack publish exits with 5 when git cannot read HEAD > exits with 5 when git cannot read HEAD after the push, says that the push is done, and does not wait for the checks
- The section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md` tells the run, when git could not read `HEAD` after the push, to run `cstack publish --plan <plan file>` once more, and to submit a failed report when it fails again. This is the same advice as for a section of the checks that is out of date. (2026-12-14, the user, through the coordinator) Built by Unit 2: publish guide: every cause of code 5 > the part on exit codes 4 and 5 says to run cstack publish once more when git could not read HEAD after the push
- The six reads of `HEAD` outside `publish()` stay as they are in this ticket: `pushBranch()` and `updateBranch()` in `cstack/src/publish/branch.ts`, `checkNewTests()` in `cstack/src/publish/new-tests.ts`, and `checkOldTests()` in `cstack/src/publish/old-tests.ts`. A follow-up ticket fixes them, and it names the false refusal with code 1 of `pushBranch()`. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- `README.md` does not change in this ticket, because its sentence about code 5 at line 158 stays true. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The user accepted the three negative criteria of the ticket, and the checked answer that nothing reads the `commit` field of the test marker. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- Send the coordinator, in one message, the description of the six reads of `HEAD` outside `publish()` and of the false refusal of `pushBranch()`. The coordinator shows the draft of the follow-up ticket to the user before it creates the ticket. Do not wait for that ticket to plan. (2026-12-14, from the coordinator) Not a behaviour rule.
- The user approved the plan, with its two units and no declared change of an existing test. (2026-12-14, the user, through the coordinator) Not a behaviour rule.
- The fake `git` of a test comes first in the `PATH` of `deps.env`, so it calls the real git by the full path that the test finds before it changes `PATH`. It passes the arguments, the exit code and both outputs of every other call through unchanged. The `post-receive` hook of the bare remote breaks `HEAD` by writing the file `.git/HEAD` of the working repository directly, without running git there. (2026-12-14, an assumption not asked) Not a behaviour rule.

## Architecture

The change is small and the approach is locked. Unit 1 adds one function to `publish.ts` that reads `HEAD` and says whether git succeeded. The read before the end-to-end check and the read after the push throw a `PublishFailure` with code 5 when git fails, so the existing `catch` prints the message and the summary. The read after failing tests writes the test marker first, then throws a `PublishFailure` with code 5 whose message names both problems. Unit 1 also lists the causes of code 5 in the manifest entry of `cstack publish`. Unit 2 writes the same causes into the publish guide, with the advice to run `cstack publish` once more when git could not read `HEAD` after the push. No new decision since the question round.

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

### Unit 1: Exit with code 5 when git cannot read HEAD in publish()
- Files: `cstack/src/commands/publish.ts`, `cstack/src/manifest.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish exits with 5 when git cannot read HEAD > exits with 5 when git cannot read HEAD before the integration and end-to-end tests, and pushes nothing
- Test: `cstack/test/publish.test.ts`: cstack publish exits with 5 when git cannot read HEAD > exits with 5 with --checks-only when git cannot read HEAD before the integration and end-to-end tests, and runs neither check
- Test: `cstack/test/publish.test.ts`: cstack publish exits with 5 when git cannot read HEAD > exits with 5 when git cannot read HEAD after the push, says that the push is done, and does not wait for the checks
- Test: `cstack/test/publish.test.ts`: cstack publish exits with 5 when git cannot read HEAD > exits with 1 when the tests fail with a working git, then with 5 when git cannot read HEAD after them, names both problems and keeps the test marker
- Test: `cstack/test/publish.test.ts`: cstack publish exits with 5 when git cannot read HEAD > names a git command that reads HEAD and a waiting comment among the causes of code 5 in the manifest
- Negative criterion 1: cstack publish exits with 5 when git cannot read HEAD > exits with 5 when git cannot read HEAD before the integration and end-to-end tests, and pushes nothing
- Negative criterion 2: cstack publish exits with 5 when git cannot read HEAD > exits with 5 when git cannot read HEAD after the push, says that the push is done, and does not wait for the checks
- Negative criterion 3: cstack publish exits with 5 when git cannot read HEAD > exits with 1 when the tests fail with a working git, then with 5 when git cannot read HEAD after them, names both problems and keeps the test marker
- Minimum code: In `cstack/src/commands/publish.ts`, add one function that runs `git rev-parse --verify HEAD` with the options of `publish()`. It gives the commit when git succeeds, and the error output of git passed through `redact()` and trimmed when git fails. Use it at the three reads of `HEAD` in `publish()`, and nowhere else. Before the end-to-end check, when git fails, throw `new PublishFailure(<message>, 5)` with this message: `git could not read HEAD before the integration and end-to-end tests, so nothing was pushed. Check the repository, then run cstack publish again.\n<error output>`. After the push, when git fails, throw `new PublishFailure(<message>, 5)` with this message: `git could not read HEAD after the push, so cstack publish did not wait for the checks. The push is done and the pull request is open. Run cstack publish again to wait for the checks.\n<error output>`. After a failing full test run, read `HEAD` without throwing. Write the test marker first, with the commit when git succeeded and an empty string when it failed. When git succeeded, keep today's message and `return 1`. When git failed, throw `new PublishFailure(<message>, 5)` with this message: `${why} Then git could not read HEAD, so nothing was pushed. The branch now holds the update, and the next run will test again. Check the repository, then run cstack publish again.\n${redact(lastLines(tests.output))}\n<error output>`. Here `why` is today's "The tests failed." or "The tests timed out.". The `catch` of `PublishFailure` at the end of `publish()` already prints `cstack publish: <message>` and the summary and returns the code, so add no other branch. In the entry of `cstack publish` in `cstack/src/manifest.ts`, replace the meaning of code 5 with this text, word for word: "A tool that cstack ran failed. It can be a push, a forge call, a git command that reads `HEAD` or updates the branch, a git command of a check, or a git command after the integration and end-to-end tests. It can also be a test file that could not run in a check, or test files that are not back after a check. When the files are not back after a check, the marker stays, and you put the files back with `cstack marker fix` before anything else. After a push, it can also be a section of the checks in the pull request that could not be updated, or a waiting comment that could not be posted." Change no other entry of the manifest, because #226 changes the entries of the unit commands and of `cstack plan status`. Do not change line 44 of `publish.ts`, `cstack/src/publish/branch.ts`, `cstack/src/publish/new-tests.ts`, `cstack/src/publish/old-tests.ts`, `cstack/src/publish/end-to-end-tests.ts` or `cstack/src/publish/record.ts`.
- Refactor: none.
- Commit message: fix(cli): exit with code 5 when git cannot read HEAD in cstack publish
- Depends on: none

Put the five cases in a new `describe` block named "cstack publish exits with 5 when git cannot read HEAD", at the end of `cstack/test/publish.test.ts`, so that the change of ticket #226 merges cleanly. Give the block its own small helpers, built like `moveMain()` and `settings()` of the block "cstack publish brings the branch up to date and runs the tests". The settings file is committed as `.cstack/settings.json` with `{ version: 1, testCommands: ... }`. Break `HEAD` only by writing `ref: refs/heads/missing` into the file `.git/HEAD` of the working repository, so that `HEAD` names a branch that does not exist. Never write garbage there, because git would then look for a repository in the parent folders.

The first case sets the scenario `{ "gh pr create": { stdout: "https://github.com/o/r/pull/7\n" } }`. Its settings hold `{ ...env.runner.commands, all: "touch all-ran && echo 'ref: refs/heads/missing' > .git/HEAD", endToEnd: "touch e2e-ran" }`. Then it moves `main` on the remote, so that `cstack publish` updates the branch and runs `testCommands.all`. It runs `cstack publish --grace 0`. It checks the exit code 5, that `all-ran` exists, that `e2e-ran` does not exist, and that the error output contains "cstack publish: git could not read HEAD before the integration and end-to-end tests, so nothing was pushed." It also checks that the remote received no push of the branch and that no `gh pr create` call happened. In the red run, the old code goes on with an empty commit and runs `testCommands.endToEnd`, which then fails on the read of #233. So the red run may already give 5: check that the case fails because `e2e-ran` exists and the message of the new read is missing.

The second case writes a fake `git` into a new temporary folder, and puts that folder first in `env.deps.env.PATH`. Before that, it finds the full path of the real git with `command -v git` and the `PATH` of the process. The fake is a `/bin/sh` script. When it gets exactly the three arguments `rev-parse`, `--verify` and `HEAD`, it prints `fatal: the fake git cannot read HEAD` on the error output and exits with 128. Otherwise it runs `exec '<full path of the real git>' "$@"`, so the arguments, the exit code and both outputs pass through unchanged. The fake must never call `git` by name, or it calls itself without end. Its settings hold `{ ...env.runner.commands, all: "true", endToEnd: "touch e2e-ran" }`, and the branch has no other change. It runs `cstack publish --checks-only`. It checks the exit code 5, that the error output contains "cstack publish: git could not read HEAD before the integration and end-to-end tests, so nothing was pushed.", that `e2e-ran` does not exist, that `env.runner.log()` is empty, that the output does not contain "the checks are done", that the remote received no push and that no `gh` or `glab` call happened. Only `publish()` and the rules use the `PATH` of `deps.env`, and no rule runs exactly `git rev-parse --verify HEAD`, so the fake fails only the read before the end-to-end check. In the red run, the old code runs `testCommands.endToEnd` and refuses with 1, because `HEAD` seems to move from an empty commit.

The third case sets the same scenario as the first case and commits no settings file, so the two checks do not run and the push goes ahead. It appends one line to the hook `hooks/post-receive` of `env.bare`: `printf 'ref: refs/heads/missing\n' > '<the path of .git/HEAD in env.repo>'`. The hook runs inside the bare remote during the push, so it writes the file directly and never runs git in the working repository. It runs `cstack publish --grace 0 --timeout 1 --poll 30`, so the old code ends quickly in the red run. It checks the exit code 5, that the remote received exactly one push of the branch, and that the error output contains "cstack publish: git could not read HEAD after the push, so cstack publish did not wait for the checks. The push is done and the pull request is open." It also checks that no `gh pr checks` and no `gh pr view` call happened. In the red run, the old code waits for an empty commit until the timeout and gives 7. If `git push` itself fails because the hook broke `HEAD`, stop and report it, and do not change the test to fit. A fake `git` that fails only its third call of `rev-parse --verify HEAD` is the fallback.

The fourth case sets the same scenario as the first case. Its settings hold `{ all: "echo boom-line; test -f break-head && echo 'ref: refs/heads/missing' > .git/HEAD; exit 1" }`. Then it moves `main` on the remote. The first `cstack publish --grace 0` must give 1, with "The tests failed. Nothing was pushed." and "boom-line" in the error output. Then the case creates the untracked file `break-head` in `env.repo`, which no rule sees. The second `cstack publish --grace 0` tests again because of the marker, and the test command breaks `HEAD`. It must give 5, with "cstack publish: The tests failed. Then git could not read HEAD, so nothing was pushed." and "boom-line" in the error output. The case then checks that `publish-tests.json` in `runFolder(env.repo, PLAN_PATH)` exists and holds `commit: ""`, and that the remote received no push of the branch. In the red run, the second call gives 1 with the old message.

The fifth case reads the entry of `cstack publish` from `COMMANDS` of `cstack/src/manifest.ts` with a dynamic `import()`, as the case of #233 does. It checks that `exitCodes[5]` contains "It can be a push, a forge call, a git command that reads `HEAD` or updates the branch, a git command of a check, or a git command after the integration and end-to-end tests." and "After a push, it can also be a section of the checks in the pull request that could not be updated, or a waiting comment that could not be posted." The case of #233 "names a git command after the integration and end-to-end tests among the examples of code 5 in the manifest" must still pass without a change.

For `cstack unit break`, each patch removes or weakens the rule in `cstack/src/commands/publish.ts` only. For criterion 1, the patch removes the check of the read before the end-to-end check. For criterion 2, it removes the check of the read after the push. For criterion 3, it makes a failing full test run with a working git return 5 instead of 1.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 2: List every cause of code 5 in the publish guide
- Files: `cstack/guides/resolve-issue/publish.md`, `cstack/test/guides/publish-guards.test.ts`
- Test: `cstack/test/guides/publish-guards.test.ts`: publish guide: every cause of code 5 > the part on exit codes 4 and 5 lists the same causes of code 5 as the manifest
- Test: `cstack/test/guides/publish-guards.test.ts`: publish guide: every cause of code 5 > the part on exit codes 4 and 5 says to run cstack publish once more when git could not read HEAD after the push
- Minimum code: In the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md`, replace the sentence "Exit code `5` means that a push or a forge call failed." with these four sentences, word for word: "Exit code `5` means that a tool that `cstack publish` ran failed. It can be a push, a forge call, a git command that reads `HEAD` or updates the branch, a git command of a check, or a git command after the integration and end-to-end tests. It can also be a test file that could not run in a check, or test files that are not back after a check. After a push, it can also be a section of the checks in the pull request that could not be updated, or a waiting comment that could not be posted." Keep the rest of that paragraph as it is. After the paragraph that starts with "When the reason says that the section of the checks in the pull request is out of date", add this paragraph, word for word: "When the reason says that git could not read `HEAD` after the push, the push is done and the pull request is open. Run `cstack publish --plan <plan file>` once more. When it fails again, submit a failed report that names the problem." Change no other sentence of the guide.
- Refactor: none.
- Commit message: feat(skill): list every cause of exit code 5 in the publish guide
- Depends on: 1

Put the two cases in a new `describe` block named "publish guide: every cause of code 5", at the end of `cstack/test/guides/publish-guards.test.ts`. Use the helpers `guide()` and `section()` of that file. The first case checks that the section "Exit codes 4 and 5" contains "Exit code `5` means that a tool that `cstack publish` ran failed. It can be a push, a forge call, a git command that reads `HEAD` or updates the branch, a git command of a check, or a git command after the integration and end-to-end tests." It also checks that the section contains "It can also be a test file that could not run in a check, or test files that are not back after a check." and "After a push, it can also be a section of the checks in the pull request that could not be updated, or a waiting comment that could not be posted." Then it reads the entry of `cstack publish` from `COMMANDS` of `cstack/src/manifest.ts` with a dynamic `import()`, and checks that `exitCodes[5]` contains the same three sentences that start with "It can be", "It can also be" and "After a push". The second case checks that the section contains "When the reason says that git could not read `HEAD` after the push, the push is done and the pull request is open. Run `cstack publish --plan <plan file>` once more. When it fails again, submit a failed report that names the problem." Before the commit, also run `cstack/test/skill-size.test.ts` and `cstack/test/e2e/no-orca.test.ts`, which `check-wording.ts` does not cover.

## Documentation duties

- Manifest: applies, written to the meaning of code 5 in the entry of `cstack publish` in `cstack/src/manifest.ts`, by Unit 1.
- Guide: applies, written to the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md`, by Unit 2.
- README: does not apply, because the sentence about code 5 at line 158 of `README.md` stays true, as the user chose.
- Decision record: does not apply. The exit codes follow the common meanings of `cstack/src/manifest.ts`, and no new structural decision comes with this ticket. The pull request says that this ticket adds the failed post of a waiting comment to the text of code 5, which `docs/decisions/ADR-RLC-C-where-a-comment-waits-for-the-pull-request.md` left to a follow-up.
- Ticket comment: applies, written to #236 when the pull request is open. It names the three reads of `HEAD` that now exit with 5, the marker that stays after failing tests, and the new causes of code 5 in the guide and the manifest.
- Dependent tickets: applies. A comment on #228, which makes the release, says that the release notes must name the new causes of exit code 5 of `cstack publish`.
- Follow-up ticket: applies. The coordinator creates the ticket for the six reads of `HEAD` outside `publish()` from the description that this run sent on 2026-12-14. The pull request names that follow-up.
- Specification page: does not apply, because the user stories of `docs/projects/prove-the-ticket-at-the-push.md` stay true.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: exit code when the tests fail and git cannot read HEAD
When the full test run of an update fails and git then cannot read `HEAD`, which exit code does `cstack publish` return: 5, because git failed, or 1, because the tests failed? In both cases the message names both problems, nothing is pushed, and the test marker stays so that the next call tests again. I recommend 5.
- For: the user
- Answer: 5. The failing git wins, the message names both problems, and nothing is pushed. The user, through the coordinator, on 2026-12-14.

### Question 2: the reads of HEAD outside publish()
Six other reads of `HEAD` in `cstack publish` do not check that git succeeded either: `pushBranch()` (line 26) and `updateBranch()` (lines 56 and 65) in `cstack/src/publish/branch.ts`, `checkNewTests()` in `cstack/src/publish/new-tests.ts` (line 158), and `checkOldTests()` in `cstack/src/publish/old-tests.ts` (lines 150 and 229). Does this ticket fix them too, or does a follow-up ticket fix them? I recommend a follow-up ticket, because the ticket names only the three reads in `publish()`, and the brief keeps this ticket to its own files.
- For: the user
- Answer: a follow-up ticket. I describe the six reads and the false refusal of `pushBranch()` to the coordinator, who creates the ticket. The user, through the coordinator, on 2026-12-14.

### Question 3: the test marker when git cannot read HEAD
When the full test run fails and git then cannot read `HEAD`, does `cstack publish` still write the test marker, and what does it hold? I checked it by reading the code: nothing reads the `commit` field of the marker, and `publish()` only checks that the marker exists (line 242 of `cstack/src/commands/publish.ts`). Without the marker, the next call would not test the updated branch again, and it could push untested code. So the marker is still written, with an empty `commit` field, as today.
- For: the user, to challenge the evidence
- Answer: yes. The marker is written with an empty commit, and then `cstack publish` stops. The user, through the coordinator, on 2026-12-14.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes. `readHead()` is new and is used only in `cstack/src/commands/publish.ts`, at the three reads of HEAD. The tests that exercise it are `cstack/test/publish.test.ts`, `cstack/test/manifest-implemented.test.ts` and `cstack/test/cli.test.ts`. The code 5 text in the manifest keeps the phrase that the case of #233 checks. The guide and the manifest share the same three sentences, and `cstack/test/guides/publish-guards.test.ts` compares them. The six reads of HEAD outside `publish()` stay as they are, as the user decided. No `WHY:` or `DECISION:` comment conflicts with the change.

Reviewer findings. The correctness, security, conventions and simplicity reviewers found nothing at confidence 80 or above. Three small notes were kept as follow-ups, with no fix in this branch:
- The two imports from `node:child_process` in `cstack/test/publish.test.ts` could be one. This is cosmetic. Merging them would force a new red and break cycle.
- The manifest and the guide name "a git command that reads HEAD" as a cause of code 5, which is not yet true for the six reads outside `publish()`. The user left this to a follow-up ticket.
- The fake git folder of the `--checks-only` test is never removed. This leaves one small temporary folder.

Fixes made during the build. One commit fixed a type error (TS2345) of unit 1. The full `npm test` and `npm run typecheck` pass after it.

Independent review: none. The reviewer changed nothing and found no bug, no missing criterion and no broken convention. Judgment calls for the pull request: the manifest and the guide name a git command that reads HEAD as a cause of code 5, which is not yet true for the six reads outside `publish()`, left to a follow-up ticket as the user decided. The test of `--checks-only` leaves one small temporary folder.

## Briefing

### What you should know about what was built

The branch does what the ticket asked. The three reads of `HEAD` in `publish()` now stop `cstack publish` with code 5 when git fails. The manifest and the publish guide list the same causes of code 5, and a test compares them. I ran the seven new cases and the case of #233 again, and they pass. The full test run and the type check passed after the build.

**What you need to do**

- Merge this pull request before anyone starts the follow-up for the six other reads of `HEAD` (#237). That ticket reuses the function and the texts of this one.

**What to watch**

- Until #237 is done, the manifest and the guide promise a little more than the code does. They say that a git command that reads `HEAD` gives code 5. But a failing read inside the push itself can still give a false refusal with code 1. The pull request names #237 for that reason.
- The test marker can now hold an empty commit. Nothing reads that field today. A later change that starts to read it must treat an empty commit as "unknown".

**What changed since the plan**

- The first commit left a type error in the new function that reads `HEAD`. A separate commit fixed it, with no change of behaviour.

#### Details

The build matches the approved plan. `readHead()` is new in `cstack/src/commands/publish.ts` (lines 183 to 187) and is used only at the three reads of the ticket. After a failing full test run, it writes the test marker first and then throws a `PublishFailure` with code 5 (lines 255 to 263). Before the end-to-end check, it throws with code 5 and "nothing was pushed" (lines 272 to 279). After the push, it throws with code 5 and says that the push is done and the pull request is open (lines 370 to 377). The manifest text of code 5 is at line 175 of `cstack/src/manifest.ts` and keeps the phrase that the case of #233 checks. The guide has the same three sentences in the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md`, plus the advice to run `cstack publish` once more after a failing read after the push. I ran `npx vitest run test/publish.test.ts test/guides/publish-guards.test.ts` with a filter on these cases at 18:10 on 2026-12-14, and 9 cases passed. The hand-off log records a green `npm test` (2586 cases) and `npm run typecheck` after the fix commit. The branch already contains `origin/main` at `0c1bd0d`, which is the merge of #238, the pull request of #226. So the work of #226 that ran at the same time is already in, and no conflict is left.

The order of the merges matters. The follow-up #237 exists, and its body says to follow the pattern of #236 and to extend the text of code 5 if needed. If #237 starts from `main` before this pull request merges, it will not find `readHead()` nor the new texts, and it will write them a second time. Nobody needs to decide anything here, only to merge this one first.

The manifest and the guide now name "a git command that reads `HEAD`" among the causes of code 5. This is true for the three reads in `publish()`, but not yet for the six reads that #237 covers. The worst of those is `pushBranch()` in `cstack/src/publish/branch.ts`. Its read at line 26 keeps an empty output when git fails. The check of ancestry at line 32 then refuses with code 1, and its message about a commit on origin is false. I considered asking to soften the text now, but I rejected it. The user chose that the guide lists every cause, and #237 makes the text true, so softening it now would change the same sentences twice. The reviewers and the independent review flagged the same point, and the plan's `## Documentation` section says the pull request names #237. If nobody acts, the gap lasts until #237 merges. The window is small, because the read in `publish()` just before the push is now checked.

The test marker can hold `commit: ""` when git fails after failing tests (`cstack/src/commands/publish.ts`, line 256). `TestMarker` keeps its `commit` field (`cstack/src/publish/record.ts`, line 8), and the only reader is the check of presence at line 248 of `publish.ts`. This is safe today, and it was the user's choice in blocking question 3. It is a silent coupling for later: code that starts to compare that commit must treat an empty string as unknown.

One path of the new guide advice is weaker than it looks. After a failing read after the push, the guide says to run `cstack publish` once more, and to submit a failed report when it fails again. If `HEAD` stays broken, the second call does not reach that read. The rules run first and fail on `git symbolic-ref` (`cstack/src/commands/publish.ts`, line 124), so the second call refuses with code 1 and a message about the checked-out branch or a detached `HEAD`. The run then follows the advice for code 1. That message is still true and leads a person to the repository, so I do not raise it as a question. A real failure at that point is most likely transient, because the read just before the push succeeded.

The first unit left a type error TS2345 in `readHead()`, because the `env` of the options may be undefined. The implementer of that unit did not run the type check. Commit `32b733f` widened the type of the options, with no change of behaviour. The two separate imports from `node:child_process` in `cstack/test/publish.test.ts` and the temporary folder that the `--checks-only` case leaves behind are cosmetic, and they stay as follow-ups of the review log.

The earlier questions are all resolved. Blocking question 1 was answered with code 5, and the fourth case of Unit 1 proves it, with the marker kept. Blocking question 2 was answered with a follow-up ticket, which exists as #237 and names the false refusal of `pushBranch()`. Blocking question 3 was answered with a marker that holds an empty commit, and the same case checks `commit: ""`. The two points that I would do unless the user said no were built: the marker is written before the stop, and the message after the push says that the push is done. The README did not change, as the user accepted. I found no new question.

I checked security, the data model, scale, failure and rollback, operations and cost, reversibility and hidden coupling, and found nothing beyond the points above. Every change is a local check or text, and a later commit can undo it.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: fix(cli): exit with code 5 when git cannot read HEAD in cstack publish

````markdown
## What this does

`cstack publish` now stops with exit code 5 whenever git cannot read `HEAD`. Before, three places asked git for `HEAD` and never checked the answer, so the command went on with an empty commit.

- Before the integration and end-to-end check, it stops and says that nothing was pushed. This also holds with `--checks-only`.
- After the push, it stops and says that the push is done and the pull request is open. It does not wait for the checks. The publish guide tells the run to call `cstack publish` once more.
- After a failing full test run, git failing wins, so the exit code is 5 and the message names both problems. The test marker is still written, with an empty commit, so the next run tests again. A failing test run with a working git still exits with 1.

A new function, `readHead()` in `cstack/src/commands/publish.ts`, reads `HEAD` for all three places.

The description of exit code 5 in the manifest and in the publish guide now lists every cause. It also adds the failed post of a waiting comment, which ADR-RLC-C left to a follow-up. A test checks that the guide and the manifest share the same sentences.

## Files touched

`cstack/src/commands/publish.ts`, `cstack/src/manifest.ts`, `cstack/guides/resolve-issue/publish.md`, and the tests `cstack/test/publish.test.ts` and `cstack/test/guides/publish-guards.test.ts`. No existing test changed. `README.md` did not change, because its sentence about code 5 is still true.

## Judgment calls and follow-ups

The manifest and the guide say that a git command that reads `HEAD` gives code 5. That is not yet true for six other reads of `HEAD` outside `publish()`, in `branch.ts`, `new-tests.ts` and `old-tests.ts`. One of them can make `pushBranch()` refuse with code 1 by mistake. Ticket #237 covers them, and it should start after this pull request merges.

The marker of the tests can now hold an empty commit. Nothing reads that field today.

The test of `--checks-only` leaves one small temporary folder. The test file has two separate imports from `node:child_process`. Both are cosmetic.

The plan file is `docs/plans/2026-12-14-236-exit-with-code-5-whenever-git-cannot-read-head-in-cstack-publish.md`.

Fixes #236
````


## Documentation

- Ticket #236: a waiting comment, posted by `cstack publish` once the checks are green, with the link of the pull request.
- Ticket #228 (feeds the release): a comment about the release notes, posted at https://github.com/gambitl/claude-code-stack/issues/228.
- Manifest: the meaning of code 5 in the entry of `cstack publish` in `cstack/src/manifest.ts`, by Unit 1.
- Guide: the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md`, by Unit 2.
- Follow-up ticket for the six other reads of HEAD: the coordinator creates it. The pull request names it.
- README, decision record and specification page: not applicable, as the plan says.

## Executor notes

- Unit 1 left a type error (TS2345, `env` may be undefined) in `publish.ts` that its implementer did not catch because it ran no typecheck. Unit 2's implementer found it through `no-orca.test.ts`. I fixed it in a separate commit.
- Unit 1 left two separate imports from `node:child_process` in `publish.test.ts`. I left them to avoid a new red and break cycle.
- A command of mine hung because a stray `cat >> /tmp/x` waited on standard input; I killed it and reran the phase close.
- The first sub-agent report of the correctness reviewer reached the coordinator instead of me, after a forced hand-back; the coordinator relayed it.

## Hand-off log

- 2026-12-14: executor build phase. Moved #236 to "in progress" with `cstack tracker move`. Built units 1 and 2 with fresh implementers. Full `npm test` (2586 cases) and `npm run typecheck` pass.
- 2026-12-14: executor review to ready phases. Independent review changed nothing. Rebased onto origin/main (34 commits, no conflict), then typecheck and the full tests passed (2294 cases). Posted the comment on #228 and a waiting comment on #236. Drafted the pull request.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

1. **When the full test run fails and git then cannot read `HEAD`, `cstack publish` exits with 5.** Your rule of today already points there, because a failing git gives 5. With code 1, the guide says to fix the reason and run again. The agent would then try to fix the tests, and its commit would fail in the broken repository. With code 5, the work stops and the report names both problems. The test marker stays, so the next call tests again. I recommend 5.

2. **The six other unchecked reads of `HEAD` go to a follow-up ticket.** They sit in the push, in the update of the branch and in the two checks. One of them matters more than it seems. When `pushBranch()` cannot read `HEAD` and the branch is already on origin, it refuses with code 1. Its message then says that origin has a commit that you do not have, which is false. The guide would then send the agent to pull remote commits. I still recommend a follow-up ticket, because this ticket stays in its own files and that read comes right after one that we now check. But I would open the follow-up now, and name that false refusal in it.

**I will do this unless you say no.**

- When the read fails after failing tests, I write the test marker first, with an empty commit, and only then stop with code 5. A helper that stops on the read itself would skip the marker, and the next call would push untested code.
- When the read fails after the push, the message says that the push is done and the pull request is open, not "nothing was pushed". The guide then says to run `cstack publish` once more, as it already does for a section of the checks that is out of date. A second call pushes nothing new: it finds the pull request and waits for the checks.

**I checked it myself.**

- I read the code, and nothing reads the commit of the test marker. `publish()` only checks that the file exists, so an empty commit does no harm.

**Good to know.**

- The fake `git` of the `--checks-only` test comes first in `PATH`. It has to call the real git by its full path, or it calls itself without end.

#### Details

The exit code after failing tests and a failing read of `HEAD` is blocking, and only the user can answer it, because the ticket leaves it to the question round (scope item 2). The run cannot settle it with a test. I keep the recommendation of the draft, which is 5. The decision of 2026-12-14 that a failing git in `cstack publish` gives 5 already points the same way. The guide answers code 1 with "fix any other reason, and run the command again" (`cstack/guides/resolve-issue/publish.md`, section "Exit code 1"). So code 1 would make the run edit the tests and commit in a repository where git cannot read `HEAD`, and that commit would fail too. Code 5 leads to a failed report that names both problems, so a person looks at the repository first. If nobody decides, the plan uses 5. The other option, code 1 with a message that names both problems, is not wrong, but it hides the broken repository behind a test failure. Whatever the answer, the marker must stay, as the next item says.

The scope question about the six reads outside `publish()` is blocking, and only the user can answer it, because it changes which files this ticket touches. I keep the draft's recommendation of a follow-up ticket, with one addition. The read in `pushBranch()` (`cstack/src/publish/branch.ts`, line 26) is the most harmful of the six. With an empty `HEAD` and a branch that already exists on origin, `remote === head` is false. The fetch then succeeds, and `git merge-base --is-ancestor <remote> HEAD` fails at line 32. `pushBranch()` then throws a `PublishFailure` with code 1, and its message at line 34 says that origin has a commit that the local branch does not have. That message is false, and the guide for code 1 would send the run to bring remote commits into the branch. On a first push, the same empty read pushes the branch ref anyway and records an empty commit in `publish.json`. The window is small, because `pushBranch()` runs right after the checks, and the read at line 260 has just succeeded. The checks are built not to move `HEAD`, and they refuse with code 1 when it moves (`README.md`, line 105). So a follow-up is still the right size, but it should be opened during this run and should name this false refusal. Fixing `branch.ts` here would need the user's consent, because the brief limits the files of this ticket. The reads in `updateBranch()` (lines 56 and 65) can only be tested with a fake git that fails on one call, and the check of the old tests may still change with #226. If nobody decides, the plan leaves the six reads alone and the follow-up is not opened.

The order of the marker and the stop is not a question, but a trap of the planned helper. The decisions above plan "one small function that reads `HEAD` and throws a `PublishFailure` with code 5". Today the read at line 249 comes before `writeTestMarker()` at line 250. If the helper throws at line 249, the marker is never written. The next call then sees no update and no marker, skips the full test run at line 242, and pushes code that failed its tests. The `WHY:` comment at line 272 protects the same invariant for the check of gone commits. So at line 249 the plan reads `HEAD` without throwing, writes the marker with the commit or an empty string, and only then returns or throws with the chosen code. The test of this case should check that `publish-tests.json` exists after the call, and the next call should run the tests again. This check of presence also makes the case able to fail first.

The message after the push is not a question. At line 351 the push is done, `publish.json` already holds the push and the pull request (line 349), and the forge calls are done. So the message must not reuse the wording of #233, "nothing was pushed". It should say that the push is done, that the pull request is open, and that `cstack publish` did not wait for the checks. A second call is safe. `pushBranch()` sees that origin already has `HEAD` and returns undefined, `publish()` finds the pull request, and it waits for the checks. So the guide gives this cause the same advice as the section that is out of date (`publish.md`, line 53): run `cstack publish` once more, and submit a failed report when it fails again. The prompt of the agent that runs the push already tries once more after code 5 (`cstack/skills/resolve-issue/agents/executor.md`, line 45), so the advice matches. The other option, a failed report at once, would stop a run that can finish by itself.

The test marker question is answered by reading the source. `TestMarker` has a `commit` field (`cstack/src/publish/record.ts`, line 8). The only reader of the marker is `readTestMarker(folder) !== undefined` at line 242 of `publish.ts`. A search of `cstack/src` finds no other reader. So an empty `commit` is harmless, and keeping the field avoids a change of the run state format, which ADR-SIC-B governs.

The fake `git` for the case of `--checks-only` is a test trap. The fakes folder comes first in the `PATH` of `deps.env` (`cstack/test/helpers/publish-env.ts`, line 182). A fake that hands every other call to `git` by name finds itself again and loops until the test times out. The fake should call the real git by the full path that the test resolves before it changes `PATH`. The fake also serves every call of the rules, so it must pass arguments, the exit code and both outputs through unchanged. A similar trap exists for the case after the push. The `post-receive` hook runs inside the bare remote with `GIT_DIR` set to that remote. So the hook should break `HEAD` by writing the file `.git/HEAD` of the working repository directly, and should not run git there.

I checked security, the data model, scale, operations and cost, reversibility and hidden coupling, and found nothing more. `redact()` already hides credentials in the error output of git. The marker keeps its format. The reads are single local git calls. Nothing new costs money or needs watching. Every change is text or a local check that a later commit can undo. The phrase that the case of #233 checks in the manifest stays, as the decisions above say.

### Open questions and answers

Three choices of this ticket were made by the user on 2026-12-14, before the run. A failing git in `cstack publish` gives exit code 5. The publish guide lists every cause of code 5. This ticket follows up on #233. The brief also asks that `cstack publish --checks-only` exits with 5 when the read of `HEAD` before the end-to-end check fails, because that read runs with the option too. None of these is asked again.

1. **Which exit code wins when the full test run fails and git then cannot read `HEAD`?** Blocking question 1. The ticket leaves it to this round. I recommend 5. The publish guide answers code 1 with "fix the reason and run the command again", so the run would try to fix the tests in a repository where git is broken, and its commit would fail too. Code 5 sends a failed report that names both problems, so a person looks at the repository first. The marker stays, so the next call tests again once git works.
2. **Does this ticket also fix the six other reads of `HEAD` outside `publish()`?** Blocking question 2. They sit in `branch.ts`, `new-tests.ts` and `old-tests.ts`. The goal of the ticket names only `publish()`, but its title says "in cstack publish", so the scope is not certain. I recommend a follow-up ticket. The brief keeps this ticket to its own files, and the check of the old tests may still change with #226.
3. **Does `cstack publish` still write the test marker when git cannot read `HEAD` after failing tests?** Blocking question 3. I checked it by reading the code. `publish()` only checks that the marker exists, at line 242, and nothing reads its `commit` field. Without the marker, the next call would skip the tests of the updated branch, because the update is already done. So the marker is still written, with an empty `commit` field.
4. **How does a failing read of `HEAD` reach exit code 5?** Non-blocking, answered as an assumption not asked. #233 used a kind of result, because `checkEndToEnd()` lives in another module and its tests check the kind. Here the reads are in `publish()` itself, which already turns a `PublishFailure` into its exit code and prints it with the summary. I recommend one small function in `publish.ts` that reads `HEAD` and throws a `PublishFailure` with code 5 when git fails. The output has the same shape as the output of #233.
5. **What do the messages say?** Non-blocking, answered as an assumption not asked. Each message says that git could not read `HEAD`, where, and what this stops, in the shape of the message of #233. It ends with the error output of git, with the credentials of a URL hidden. The plan fixes the exact words.
6. **Which causes of code 5 do the manifest and the guide list?** Non-blocking, answered as an assumption not asked. The user chose that the guide lists every cause. The causes are a push, a forge call, a git command after the rules of the push passed, a test file that could not run in a check, a test file that is not back after a check, a section of the checks that could not be updated, and a waiting comment that could not be posted. The last one is the follow-up that ADR-RLC-C asked for. The rules before the push give 1 when their git fails, so the text does not say "every git command". The plan fixes the exact words, and keeps the phrase that the case of #233 checks.
7. **Does `README.md` change?** Non-blocking. Line 158 says that a failing git after `testCommands.endToEnd` gives 5, which stays true. The long paragraph about `cstack publish` at line 105 also lists causes of code 5, but #226 rewrites parts of it at the same time. I recommend no change to the README in this ticket. I will do this unless the user says no.
8. **Where does the test of the guide go?** Non-blocking, answered as an assumption not asked. `cstack/test/guides/publish-guards.test.ts` already reads the section "Exit codes 4 and 5" of `publish.md`. I recommend a new `describe` block there, so the change of #226 merges cleanly.

**Answers of the user.** The question round went to the user through the coordinator on 2026-12-14, with six questions. The user picked the recommended option of each one. Blocking question 1 is answered with 5. Blocking question 2 is answered with a follow-up ticket, which I describe to the coordinator. Blocking question 3 is answered with yes: the marker is written with an empty commit, then `cstack publish` stops. The two items of the advisor under "I will do this unless you say no" are accepted: the marker is written before the stop, and after the push the message says the push is done and the guide says to run `cstack publish` once more. Question 7 above is accepted: the README does not change. The user also accepted the checked answer about the marker and the three negative criteria. Questions 4, 5, 6 and 8 stay as assumptions not asked, because the user did not object to the short version that described them. The coordinator asked for the description of the follow-up in a message, and said not to wait for that ticket to plan.

### Architecture options
