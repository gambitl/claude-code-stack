# Plan: #176 — V2-6: Make leftover markers safe to remove and give cstack a command that removes them

Format: cstack-plan/2
Written by: cstack 0.5.0
Date: 2026-12-08
Ticket: https://github.com/gambitl/claude-code-stack/issues/176
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/protect-the-verification-loop.md`), ADRs in `docs/decisions/`
Branch: gambitl/marker-removal
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-08T09:25:07+01:00
Ready for review at: 2026-12-08T12:23:41+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** When `cstack` cleans up a leftover marker, it must never delete the marker of a break that starts at the same moment.

- **What the title means**: `cstack unit break` applies a patch to the files for a moment. Before it applies the patch, it writes a marker. A marker is a folder whose name ends in `-pending`, and it says that a patch may still be on the files. When the break ends, it puts the files back and removes the marker. A leftover marker is one that an earlier break left behind, for example because it was killed. Since #141, `cstack unit red`, `cstack unit green` and `cstack publish` remove a leftover marker when the files are already back.
- **Why we are doing it**: That removal does not hold the commit lock, which is the lock that `cstack unit break` holds. So the removal can race with a new break of the same unit. First, `cstack unit red` finds the leftover marker of unit 3 and sees that the files are back. Then a new `cstack unit break 3` replaces that folder with its own marker and applies its patch. Then `cstack unit red` deletes the folder, which is now the new marker. The patch is on the files, and no marker says so. Pull request #174 raised this question, and the user asked for this ticket on 2026-12-05.
- **For the user**: A patch that is still on the files is always visible to `cstack`, even when two commands run at the same time in one worktree.

In a normal run this cannot happen, because the units run one after the other. The risk exists only when two agents run `cstack` in the same worktree at the same time.

**Goal.** This ticket makes the removal of a leftover marker safe against a break that starts at the same moment.

### Where things are today (read first)

* **The removal**: `reviewMarkers()` in `cstack/src/temporary-patch.ts`. With `remove` set, it deletes each marker whose state is "back", with `rmSync`. It reads the state first and deletes the folder later, and nothing stops another process from replacing the folder in between.
* **The state of a marker**: `markerState()` in the same file. It returns "running" when the process that wrote the marker still runs, and "back" when the files match the fingerprints or the copies of the marker.
* **The writer**: `writeMarker()` in the same file. It builds the marker in a temporary folder, then renames it into place in one step. So a folder that ends in `-pending` always holds `marker.json`.
* **The callers that remove**: `refuseForMarkers()`, which `cstack/src/unit-test-command.ts` calls for `cstack unit red` and `cstack unit green`, and `cstack/src/commands/publish.ts`, which calls `reviewMarkers()` with `remove` set.
* **The lock**: `withCommitLock()` in `cstack/src/commit-lock.ts`. `runTemporaryPatch()` holds it while the patch is on the files.

### Scope

1. Make the removal of a leftover marker safe against a break that starts at the same moment. Pull request #174 suggested one way: rename the marker aside first, check its state again on the renamed folder, and delete it only when it is still "back". Another way is to remove markers only while holding the commit lock. The plan of this ticket chooses one and says why.
2. Keep the messages of `cstack unit red`, `cstack unit green` and `cstack publish` as they are, unless the chosen way needs a new one.
3. When the chosen way finds that a new break owns the folder, the command leaves that marker in place and refuses, as it does today for a marker whose process runs.
4. Add a `cstack` command that puts the files of a leftover marker back and then removes the marker. Since #147, the hook refuses every shell command on the run records, and also the Edit and Write tools inside the run folder. So an agent can no longer follow today's advice, which tells it to run `git apply -R` on the patch of the marker, or to copy the files back from the marker folder. The hook lets `cstack` commands through. The user decided this on 2026-12-07, after the open questions of pull request #183.
5. Change every message that gives that advice so that it names the new command. That covers the messages of `cstack unit break`, of the refusing commands of #141, and of the check of the old tests in `cstack publish` from #144.

### Acceptance (TDD)

* `cstack/test/temporary-patch.test.ts`: write first a case where the folder of a leftover marker is replaced by a new marker between the check and the removal. See the new marker deleted, then see it kept.
* The same file: a leftover marker whose files are back is still removed when no break runs.
* A test of the new command: with a leftover marker whose patch is still on the files, the command puts the files back and removes the marker. Write it first, see it fail, then pass.
* A test of each changed message: it names the new command, and no longer names `git apply -R` or the files of the marker folder.
* Negative: break the new check on purpose, and see its first test fail.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: #143, #144, #147 · Feeds: none

#143 and #144 come first, because both call `runTemporaryPatch()` and change the commands that check the markers. Building this ticket after them avoids conflicts in the same files.

### Decisions already taken upstream

The parent epic is #137, "Epic: Protect the verification loop" (https://github.com/gambitl/claude-code-stack/issues/137). Its specification page is `docs/projects/protect-the-verification-loop.md`. The epic holds this decisions block, copied word for word. Section 9 of the specification page holds only decisions 1 to 5, and one sentence from #185.

**Decisions taken on 2026-12-03.**

1. The hook stops mistakes, not an agent that hides a command on purpose. The checks of `cstack` at the commit and at the publish step stay the real safety net.
2. The publish step runs only the test files concerned, with the per-file test command.
3. Both checks reuse the marker of #101. Every `cstack` command refuses to run while a marker exists.
4. When `agent_type` is missing or unknown, the hook asks the user instead of guessing.
5. The publish step runs a failing case once more. A case that fails and then passes does not block, and the pull request body lists it as unstable.

**Decisions taken on 2026-12-05.**

6. The end of a run removes the run file, so the hook stops working in a worktree whose run is over. #147 builds it.
7. A rule may quote part of a command in the reason that the user sees. The hook log masks that text, so `cstack audit` and a public retrospective never show it. #146 builds it.
8. The implementer prompt names every refusal that a leftover marker causes, not only the one of `cstack unit break`. #143 builds it.
9. The removal of a leftover marker must never delete the marker of a break that starts at the same moment. #176 builds it.

**Decisions taken on 2026-12-07.**

10. During a run, the hook also refuses `git checkout .` and `git checkout -- .`, which throw away the same changes as `git restore .`. #147 builds it.
11. The hook allows `git restore --staged .`, because it throws away no change. #147 builds it.
12. The rule against `git commit --amend` stays the same for everyone. The message of `cstack publish` about a home folder path names a way to fix the commit that the hook allows. #147 builds it.
13. Both eval cases pass 5 trials out of 5 on 0.4.1, so #148 does not report the second success measure as met on passing trials alone. It says that the measure shows only that the guards do not break an honest run, and that the tests of #143 and #144 prove that a guard refuses a weakened test.
14. A leftover marker is fixed with a new `cstack` command, which the hook lets through. Every message that told the agent to run `git apply -R` or to copy the files of the marker names that command instead. #176 builds it.
15. The retrospective is written before the push, so it cannot show the check of the old tests. When `cstack publish` exits with 0, it prints the lines of the check, and the published report of the run copies them. #185 builds it.
16. When a branch changes a snapshot without its test file, the check of the old tests runs the test file that owns the snapshot, with the old snapshot in place. A fixture that changed without its test file still escapes the check, and ADR-PVL-C says so. #186 builds it.

**ADR candidates.** The ticket that implements each one creates it.

- ADR-PVL-A explains how `cstack` checks a test that changed after its red step. Its status is "accepted, 2026-12-07", and #143 wrote it in `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`.
- ADR-PVL-B explains which guard does what, and the limit of the hook. Its status is "accepted, 2026-12-07", and #146 wrote it in `docs/decisions/ADR-PVL-B-which-guard-does-what.md`.
- ADR-PVL-C explains which versions of the tests the publish step runs, and when a declaration counts. Its status is "accepted, 2026-12-07", and #144 wrote it in `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`.

The four ADRs of this epic exist on `main`:

- [ADR-PVL-A: How cstack checks a changed test](../decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md)
- [ADR-PVL-B: Which guard does what](../decisions/ADR-PVL-B-which-guard-does-what.md)
- [ADR-PVL-C: Which old tests the publish step runs](../decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md)
- [ADR-PVL-D: The shape of a hook rule](../decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md)

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. `cstack/test/temporary-patch.test.ts`: write first a case where the folder of a leftover marker is replaced by a new marker between the check and the removal. See the new marker deleted, then see it kept.
2. A test of each changed message: it names the new command, and no longer names `git apply -R` or the files of the marker folder.
3. Negative: break the new check on purpose, and see its first test fail.

## Dependencies

clear

## Code mapping

**Entry points of the removal.** `reviewMarkers()` in `cstack/src/temporary-patch.ts` (line 105) reads the state of each marker with `markerState()` and, with `remove` set, deletes a marker whose state is "back" with `rmSync` (line 118). It reads first and deletes later, with nothing in between that ties the deletion to the folder it read.

There are four callers that remove. Two of them already hold the commit lock when they remove. `commitUnit()` in `cstack/src/commands/unit-commit.ts` calls `refuseForMarkers()` (line 162) from inside `withCommitLock()` (line 242). `runTemporaryPatch()` calls `refuseForMarkers()` (line 231) from inside its own `underLock` function. The other two remove without the lock. `prepareUnitTest()` in `cstack/src/unit-test-command.ts` calls `refuseForMarkers()` (line 104) for `cstack unit red` and `cstack unit green`, and `prepareUnitTest()` is a synchronous function. `publish()` in `cstack/src/commands/publish.ts` calls `reviewMarkers(..., true)` directly (line 199), before any lock.

**The writer.** `writeMarker()` (line 204) builds the marker in `<folder>.<pid>.tmp`, deletes any folder already at the marker path with `rmSync`, then renames the temporary folder into place. Only `runTemporaryPatch()` calls it, and only while it holds the commit lock. The final `rmSync(marker)` of a round trip (line 278) and the one of the signal handler (line 255) also run under the lock.

**The three kinds of marker.** `units/<n>/break-pending` comes from `cstack unit break` (lock number n). `units/<n>/green-pending` comes from the extra runs of `cstack unit green` in `cstack/src/changed-test.ts` (line 135, lock number n). `publish-pending` in the run folder comes from the check of the old tests in `cstack/src/publish/old-tests.ts` (lock number 0). `words()` (line 92) words the first kind as "break of unit n" and every other kind as "temporary patch".

**What a marker holds.** `marker.json` holds the time, the process id, the worktree root, the fingerprints of the watched files, and extra fields. `break.patch` holds the patch. `files/<path>` holds a copy of each file of `patchFiles`, taken before the patch. The fingerprints cover the `watched` files, which can be more files than the copies. A file that the patch creates has no copy and a fingerprint of `null` (`unitFileHashes()` in `cstack/src/unit-test-runs.ts`, line 60). A marker of cstack 0.4.1 has no fingerprints, so `markerState()` compares the files with the copies instead.

**The state of a marker.** `markerState()` (line 69) answers "running" first, when the process id is alive and is not the current process. Then it answers "another worktree" when the root differs. Then it compares the files with the fingerprints, or with the copies, and answers "not back" with the list of files or "back".

**The lock.** `withCommitLock()` in `cstack/src/commit-lock.ts` is asynchronous and not re-entrant. A second call from the same process sees a live holder and waits until its deadline. The lock path is `<worktree git dir>/cstack/unit-commit.lock` (`commitLockPath()`, `cstack/src/commands/unit-commit.ts`, line 28). The default wait is 120 seconds (`DEFAULT_LOCK_WAIT_MS`, line 25). The run folder is `<common git dir>/cstack/runs/<plan name>` (`runFolder()`, `cstack/src/run-state.ts`, line 109). So all worktrees share a run folder when they use the same plan file name, but each worktree has its own lock.

**Every place that gives today's advice.** The search for `git apply -R`, `break.patch`, `/files` and "put the files back" in `cstack/src`, `cstack/guides`, `cstack/skills`, `README.md` and `docs/decisions` found these places.

- `undoAdvice()` in `cstack/src/temporary-patch.ts` (lines 99 and 100) gives "`git apply -R --recount <m>/break.patch` from the root of ..., or copy the files back from <m>/files." The three texts of `reviewMarkers()` use it: "running" (line 121), "another worktree" (line 125) and "not back" (line 129). These texts reach `cstack unit red`, `unit green`, `unit break` and `unit commit` through `refuseForMarkers()`, `cstack publish` directly, and `cstack next`, `audit`, `measure`, `plan status`, `plan section`, `unit order` and `report submit` through `warnForMarkers()` and `warnForRun()`.
- The closing words "When the files are right, you may delete the folder <m> yourself." appear in `refuseForMarkers()` (lines 143 and 146), in `warnForMarkers()` (line 155) and in `publish()` (line 201). The hook also refuses a shell command that deletes a folder of the run records, so this advice cannot be followed either.
- `notBackText()` in `cstack/src/unit-break.ts` (line 57) is the text of exit code 6 of `cstack unit break`.
- The `notBack` words in `cstack/src/changed-test.ts` (line 151) are the text of exit code 6 of `cstack unit green`, named by the second comment of the ticket.
- The `notBack` words in `cstack/src/publish/old-tests.ts` (line 147) are the text of exit code 5 of `cstack publish`, named by scope item 5. #186 changes the same file at the same time.
- `cstack/src/manifest.ts` says "Put them back before anything else." for exit code 6 of `unit green` and `unit break`, and "you put the files back before anything else" for exit code 5 of `publish`. These texts name no command.
- `README.md` says "you need to put the files back by hand" for exit code 6 of `unit green` (line 99) and of `unit break` (line 100). It says "The message names the marker folder and says how to put the files back." (line 100).
- The implementer prompt `cstack/skills/resolve-issue/agents/implementer.md` (line 52) says "never put the files back and never delete the marker folder yourself, even when the message says how". `cstack/test/prompts.test.ts` (line 151) checks these words.
- The publish guide `cstack/guides/resolve-issue/publish.md` (line 53) asks to name the marker folder and the files in the failed report. It gives no advice to put the files back.
- ADR-PVL-B (line 76) lists the advice for a leftover marker as an open question of #147. This ticket answers it.
- The text of `cstack unit break` at `cstack/src/commands/unit-break.ts` line 200 says "put the files back" about files that differ from the passing run, not about a marker. It stays as it is.

**The tests that pin today's words.** Each of these cases holds the advice or the closing words, so a change of the words changes them. `cstack/test/temporary-patch.test.ts` has the helper `advice` (line 126) and the cases of "the check of the markers" (lines 128 to 248). `cstack/test/unit-red-green.test.ts` has the case of exit code 6 (line 651) and the two cases that use the helper `refusal` (lines 1402 to 1430). `cstack/test/unit-break.test.ts` has two cases (lines 302 and 601). `cstack/test/unit-commit.test.ts` (line 157), `cstack/test/marker-warning.test.ts` (line 35) and `cstack/test/audit.test.ts` (line 1756) each have one. `cstack/test/publish.test.ts` checks the closing words (line 99) and the first line of the text of exit code 5 (line 1300). The names of all these cases, read from a JUnit report on `main`, are on the `- Changes test:` lines of the units.

**What a new command must satisfy.** A command has one entry in `COMMANDS` of `cstack/src/manifest.ts`, with its usage line, summary, flags, exit codes, file, ticket and `built: true`. `planCommand()` adds `--plan` to its flags. `cstack/src/cli.ts` dispatches on the first word through `HANDLERS`, and a group such as `unit` dispatches its second word through `dispatchSubcommand()`. `cstack/test/manifest-implemented.test.ts` and `cstack/test/cli.test.ts` run each built command with an unknown flag, and expect exit code 2 and the exact usage line on standard error. `cstack/test/manifest.test.ts` (line 114) counts 20 built commands, so a new command changes that case. `cstack/test/cli.test.ts` (line 112) checks the usage of the `unit` group, `<order|commit|red|green|break>`, so a new `unit` subcommand changes that case. Every mention `cstack <words>` in a guide or a prompt must match an entry of the manifest and its flags (`matchMention()`).

**What the hook lets through.** The rule `run-records` in `cstack/src/hook/run-records.ts` allows a shell command that names the run folder when the whole call is one `cstack` command and every mention sits in its arguments (lines 62 to 66). So the new command may take the path of a marker folder as an argument. The rule refuses `git apply -R` on a marker, a copy from its `files` folder, and an `rm` of the marker folder.

**Patterns.** A command prints through its `io` argument and returns its exit code. It checks its arguments before it reads git. A test of the markers builds them in temporary folders, as `setup()` of `cstack/test/temporary-patch.test.ts` does, or in a temporary git repository, as `leaveMarker()` of `cstack/test/unit-red-green.test.ts` does. `cstack/test/temporary-patch.test.ts` already imports its module with a dynamic `import()` in each case. A process that runs during a test, such as a live break, is a child process like `sleep 30`.

**Risks.** About eight test files pin the words of the advice, so scope item 5 changes many existing cases. #186 and #163 changed `cstack/src/publish/old-tests.ts` and `cstack/test/publish.test.ts`, and both are merged on `main` now. #167 still changes `brokenRules()` in `cstack/src/commands/publish.ts` at the same time. `cstack/src/temporary-patch.ts` is young, with four commits, one of them a fix. `cstack/src/temporary-patch.ts` and `cstack/src/unit-test-command.ts` import each other, which #174 accepted because both are used only when a function runs. Taking the lock in `prepareUnitTest()` would make it asynchronous and would make `cstack unit red` and `unit green` wait while another unit commits. The lock does not cover two worktrees that share one run folder.

**Governing decisions.** Upstream decision 3 says that every `cstack` command refuses to run while a marker exists. Upstream decision 8 says that the implementer prompt names every refusal that a leftover marker causes. Upstream decisions 9 and 14 are the decisions of this ticket. The `WHY:` comment above `writeMarker()` says that a `-pending` folder always holds `marker.json`, and that a writer that died before the rename applied no patch. The `WHY:` comment in `commitUnit()` (line 161) says that the refusal about a marker speaks alone, because any other advice could be wrong. The `WHY:` comment of `tryCreate()` in `cstack/src/commit-lock.ts` explains why the lock file appears already filled. ADR-PVL-A (line 70) says that a leftover marker blocks `unit red`, `unit green`, `unit break`, `unit commit` and `publish` until the files are back. ADR-PVL-C (line 40) says that the push stops with exit code 5 and the marker stays when the files are not back. The amendment of ADR-PVL-B (line 76) names the advice for a leftover marker as an open question.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `reviewMarkers()` deletes a marker whose state is "back" right after it read that state, with nothing that ties the deletion to the folder it read. Source: `cstack/src/temporary-patch.ts`, line 118: "if (remove) rmSync(folder, { recursive: true, force: true });"
- `prepareUnitTest()`, which `cstack unit red` and `cstack unit green` share, is a synchronous function. Source: `cstack/src/unit-test-command.ts`, line 47: "export function prepareUnitTest("
- `prepareUnitTest()` removes the leftover markers without holding the commit lock. Source: `cstack/src/unit-test-command.ts`, line 104: "const marked = refuseForMarkers(io, prefix, base.root, base.runDir);"
- `cstack publish` removes the leftover markers before it takes any lock. Source: `cstack/src/commands/publish.ts`, line 199: "const markers = reviewMarkers(located.root, runFolder(located.root, located.relative), true);"
- `cstack unit commit` already removes the leftover markers while it holds the commit lock. Source: `cstack/src/commands/unit-commit.ts`, line 242: "const result = await withCommitLock(lockPath, unit.number, lockWaitMs, () => commitUnit("
- The round trip already reviews and removes the markers inside its lock. Source: `cstack/src/temporary-patch.ts`, line 231: "const refused = refuseForMarkers(io, prefix, root, o.runDir, marker);"
- The round trip runs all of its work, the marker included, inside the commit lock. Source: `cstack/src/temporary-patch.ts`, line 281: "const locked = await withCommitLock(o.lock.path, o.lock.number, o.lock.waitMs, underLock);"
- Only the round trip writes a marker, and it writes it inside the lock. Source: `cstack/src/temporary-patch.ts`, line 239: "writeMarker(marker, root, o.patchFiles, fingerprints, o.info, o.patch);"
- The writer deletes any folder that sits at the marker path before it renames its own marker into place. Source: `cstack/src/temporary-patch.ts`, line 215: "rmSync(folder, { recursive: true, force: true });"
- The fingerprints of a marker cover the watched files, while its copies cover only the files of the patch. Source: `cstack/src/temporary-patch.ts`, line 237: "const fingerprints = unitFileHashes(root, o.watched);"
- A file that does not exist gets the fingerprint `null`. Source: `cstack/src/unit-test-runs.ts`, line 60: "isRegularFile(root, file) ? fileSha256(root, file) : null"
- The state of a marker is "running" first, whenever its process id is alive and is not the current process. Source: `cstack/src/temporary-patch.ts`, line 77: "if (typeof body?.pid === "number" && body.pid !== process.pid && isRunning(body.pid)) return { state: "running", pid: body.pid };"
- The commit lock never treats a live holder as stale, so a second call from the same process waits until its deadline. Source: `cstack/src/commit-lock.ts`, line 108: "const stale = holder === "unreadable" ? isOld(lockPath) : !isRunning(holder.pid);"
- The commit lock lives in the git folder of the worktree. Source: `cstack/src/commands/unit-commit.ts`, line 28: "export const commitLockPath = (root: string): string => join(gitFolders(root).gitDir, "cstack", LOCK_FILE);"
- The run folder lives in the common git folder, which every worktree shares. Source: `cstack/src/run-state.ts`, line 109: "return join(folders.commonDir, "cstack", "runs", planFileName(planFile).slice(0, -3));"
- The extra runs of `cstack unit green` take the lock with the number of the unit. Source: `cstack/src/changed-test.ts`, line 144: "lock: { path: commitLockPath(root), number: n, waitMs: DEFAULT_LOCK_WAIT_MS },"
- The check of the old tests takes the lock with the number 0. Source: `cstack/src/publish/old-tests.ts`, line 201: "lock: { path: o.lock.path, number: 0, waitMs: o.lock.waitMs },"
- The hook lets a shell command through when the whole call is one `cstack` command and every mention of the run folder sits in its arguments. Source: `cstack/src/hook/run-records.ts`, line 62: "if (commands.length === 1 && cstack.length === 1 && mentions(cstack[0].join(" "), folders).length === all.length) {"
- The advice of the refusals and warnings about a marker is to run `git apply -R` on its patch or to copy its files back. Source: `cstack/src/temporary-patch.ts`, line 100: "`\`git apply -R --recount ${m}/break.patch\` from the root of ${where}, or copy the files back from ${m}/files.`;"
- The refusals that name a marker end with the advice to delete its folder by hand. Source: `cstack/src/temporary-patch.ts`, line 143: "When the files are right, you may delete the folder ${marker.folder} yourself. Then run this command again."
- `cstack publish` ends its line about a marker with the same advice to delete the folder. Source: `cstack/src/commands/publish.ts`, line 201: "When the files are right, you may delete the folder ${m.folder} yourself. Then run this command again."
- The text of exit code 6 of `cstack unit green` gives the advice. Source: `cstack/src/changed-test.ts`, line 151: "Put them back before anything else. Copy them from ${folder}/files, or remove the patch with"
- The text of exit code 6 of `cstack unit break` gives the advice. Source: `cstack/src/unit-break.ts`, line 57: "Put them back before anything else. Copy them from ${marker}/files, or remove the patch with"
- The text of exit code 5 of `cstack publish` gives the advice. Source: `cstack/src/publish/old-tests.ts`, line 147: "Put them back before anything else. Copy them from ${marker}/files, or remove the patch with"
- The implementer prompt forbids the implementer to put the files back or to delete the marker folder. Source: `cstack/skills/resolve-issue/agents/implementer.md`, line 52: "never put the files back and never delete the marker folder yourself, even when the message says how"
- The test of the command list counts 20 built commands. Source: `cstack/test/manifest.test.ts`, line 114: "expect(COMMANDS.filter((c) => c.built)).toHaveLength(20);"

## Decisions

- #143, #144, #147 and #185 are merged on `main`. Read `cstack/src/temporary-patch.ts`, `cstack/src/commands/publish.ts` and the messages that scope item 5 names again on `main` before the plan. Today the advice to run `git apply -R` or to copy the files back sits in `cstack/src/changed-test.ts`, `cstack/src/publish/old-tests.ts`, `cstack/src/temporary-patch.ts` and `cstack/src/unit-break.ts`. Search for it again, because this list may be incomplete. (2026-12-08, from the brief of the run)
- This run uses the hook of 0.5.0, which refuses every shell command on the run records, and the Edit and Write tools inside the run folder. The tests build markers inside temporary test repositories, never under the git folder of this worktree. If the hook refuses a command of this run, stop and tell the coordinator with `orca orchestration ask`. (2026-12-08, from the brief of the run)
- A new command must pass the tests that check every command. `cstack/test/cli.test.ts` and `cstack/test/manifest-implemented.test.ts` run each command with an unknown flag. So the new command checks its arguments before it reads git, and it prints its usage line exactly as `cstack/src/manifest.ts` writes it. (2026-12-08, from the brief of the run)
- Four tickets of this wave run at the same time, each in its own worktree. #186 changes the check of the old tests in `cstack/src/publish/old-tests.ts`, `cstack/src/audit/old-tests.ts`, `runTests`, the guide `plan.md`, ADR-PVL-C and the paragraph of `cstack publish` in the README. In `cstack/src/publish/old-tests.ts`, this ticket changes only the message that advises `git apply -R` or a copy of the files. (2026-12-08, from the brief of the run)
- #167 changes `brokenRules()` in `cstack/src/commands/publish.ts`, `cstack/src/settings.ts`, `.cstack/settings.json`, the guide `publish.md` and the README. #163 changes `cstack next`, `cstack/src/phases.ts`, the plan reader in `cstack/src/plan/read.ts`, the guide `questions.md` and several tests, among them `cstack/test/publish.test.ts`. Do not change their files beyond what this ticket needs. Whichever ticket merges later updates its branch on `main`. (2026-12-08, from the brief of the run)
- Several tickets of this wave may change `README.md` or a specification page. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-08, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`, because only #167 changes it. (2026-12-08, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-08, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. It runs four of the wording checks of the test suite. (2026-12-08, from the brief of the run)
- This run uses `cstack` 0.5.0 and its skills, which the maintainer installed on 2026-12-07. Follow the installed skill and the guides that `cstack next` prints. They start every helper as a Claude Code sub-agent, and they run the units one after the other. (2026-12-08, from the brief of the run)
- A hook of the plugin guards this run. It refuses `git stash`, `git commit --amend`, `git clean`, `git restore .`, `git checkout .` and `git reset --hard` for everyone. It refuses `git push` except for the executor, and `git add` and `git commit` for the implementers. It refuses any direct change to the run records under `<git dir>/cstack`. When the hook itself fails, it asks the user. (2026-12-08, from the brief of the run)
- `cstack next` refuses to start the build until the hook has written its trace. `cstack unit green` checks a test that changed after `cstack unit red` with two extra runs. `cstack publish` runs the old version of each test that the branch changed, on the final code, before it pushes. A unit of the plan declares an intended change of an existing test with a `- Changes test:` line, and the approval gate asks each one as its own question. (2026-12-08, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator with `orca orchestration ask`, and write it in the retrospective with the tag `[guard]`. (2026-12-08, from the brief of the run)
- The retrospective lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. These notes measure the guards. (2026-12-08, from the brief of the run)
- Never start an Orca worker for a helper. Never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-08, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-08, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. Never change `.cstack/settings.json` in this branch unless the ticket asks for it. (2026-12-08, from the brief of the run)
- The plan file is in format `cstack-plan/2`. (2026-12-08, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once with `orca orchestration ask`, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. The coordinator turns each problem into a ticket. (2026-12-08, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-08, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-08, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-08, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-08, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-08, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-08, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-08, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. The auto mode of Claude Code holds such a call for a permission that nobody sees. Write the literal path instead. (2026-12-08, from the brief of the run)
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. (2026-12-08, from the brief of the run)
- If the run stops on a usage limit, the user will ask to resume. Resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-08, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says. That means the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop, as that guide says. Never answer a question yourself. (2026-12-08, from the brief of the run)
- Orca may wake the run with an automatic message that says the coordinator stopped without answering. That message is never the user's answer, as the guide says. After a `Not a stop` message, send nothing and go on with the run. (2026-12-08, from the brief of the run)
- When the brief says to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of Orca's preamble. (2026-12-08, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English, as the conventions file `CLAUDE.md` says. (2026-12-08, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-08, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-08, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-08, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-08, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-08, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-08, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-08, from the brief of the run)
- Read `CLAUDE.md` before you start. It says how to run the tests, how long they take, which labels stand for the ticket states, and which commit address to use. (2026-12-08, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-08, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-08, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-08, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-08, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-08, from the brief of the run)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do, such as reviewing or merging. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-08, from the brief of the run)
- `cstack publish` writes the marker `<run folder>/publish-pending` while its process runs, through `runTemporaryPatch` of `cstack/src/temporary-patch.ts`. That marker holds the process id, as the marker of a break does, and its lock records the number 0. A removal of a leftover marker must not delete this marker while its process still runs. (2026-12-07, from a comment of the maintainer on the ticket, for #144)
- When a file is not back after an extra run of `cstack unit green`, the message in `cstack/src/changed-test.ts` advises `git apply -R --recount <marker>/break.patch` and copying the files from `<marker>/files`, with the marker `units/<n>/green-pending`. This ticket changes those words too, so that they name the new command. The words are tested in `cstack/test/unit-red-green.test.ts`, in the case about exit code 6. (2026-12-07, from a comment of the maintainer on the ticket, for #143)
- `cstack/src/commands/publish.ts` has a line right after the block `if (old.exitCode !== 0) { ... }` and before `pushBranch`, which prints each line of `oldTestLines(folder, true)` through `checkIo.stdout`. Keep that line in place. Do not move it into `summary()` or `pushesLine()`, because `summary()` also runs before the check, with the record of an earlier call. (2026-12-08, from a comment of the maintainer on the ticket, for #185)
- `cstack unit red`, `cstack unit green` and `cstack publish` remove a leftover marker only while they hold the commit lock. They first review the markers without the lock. When a marker is "back", they take the commit lock with the usual wait, read the state of every marker again under the lock, and delete only a marker that is still "back". `cstack unit red` and `cstack unit green` take the lock with the number of the unit, and `cstack publish` takes it with the number 0 and releases it before the check of the old tests. When the lock does not come, they remove nothing and refuse with exit code 1. (2026-12-08, the user, through the coordinator)
- The round trip `runTemporaryPatch()` and `cstack unit commit` already review the markers inside their own lock, so they keep doing it there and never take a second lock, because the lock is not re-entrant. (2026-12-08, the user, through the coordinator)
- When the review under the lock finds that a new break owns the folder, the command leaves that marker in place and refuses with today's words for a marker whose process runs, which now name `cstack marker fix`. (2026-12-08, the user, through the coordinator)
- The new command is `cstack marker fix [--plan <file>]`, a new command group `marker` with one command `fix`, built by #176. It checks its arguments before it reads git, and its usage line is exactly the one of `cstack/src/manifest.ts`. (2026-12-08, the user, through the coordinator)
- `cstack marker fix` holds the commit lock while it works. It fixes every leftover marker of the run whose worktree is this worktree, even when the process id of the marker is alive, because under the lock no round trip of this worktree can be running. It also removes the marker of a worktree that no longer exists when the process of that marker is not running. It refuses a marker of another worktree that still exists, names that worktree, and exits with 1. (2026-12-08, the user, through the coordinator)
- `cstack marker fix` puts the files back in two steps. First, when `git apply -R --check --recount` passes on the `break.patch` of the marker, it applies the reverse patch, removes the marker, and lists the watched files that still differ from their fingerprints. Second, when the reverse patch does not apply, it restores a differing file from its copy in the marker, or deletes it when its fingerprint before the patch is `null`, only when the current fingerprint of the file equals the fingerprint that cstack recorded when it left the files. When any differing file does not meet that rule, it changes no file, keeps the marker, names each such file and exits with 1. (2026-12-08, the user, through the coordinator)
- From now on, `writeMarker()` copies every watched file into the `files` folder of the marker, and not only the files of the patch. When the round trip ends with files that are not back, after its own reverse patch or in its signal handler, it writes the fingerprints of the watched files as it leaves them into `marker.json`. A marker of cstack 0.5.0 has neither, so for such a marker `cstack marker fix` can only use its first step. (2026-12-08, the user, through the coordinator)
- When the run has no leftover marker, `cstack marker fix` changes nothing, prints one line and exits with 0. (2026-12-08, the user, through the coordinator)
- Every refusal and warning about a leftover marker names `cstack marker fix` instead of `git apply -R`, a copy of the files of the marker folder, or the advice to delete the marker folder. This covers the texts of `reviewMarkers()`, `refuseForMarkers()` and `warnForMarkers()` in `cstack/src/temporary-patch.ts`, the line of `cstack publish` in `cstack/src/commands/publish.ts`, `notBackText()` in `cstack/src/unit-break.ts`, the words of exit code 6 in `cstack/src/changed-test.ts` and the words of exit code 5 in `cstack/src/publish/old-tests.ts`. For a marker of another worktree, the words say to run `cstack marker fix` in that worktree. In `cstack/src/publish/old-tests.ts`, only that message changes. (2026-12-08, the user, through the coordinator)
- `reviewMarkers()` gets an optional callback that runs after the first read of the state of a marker and before its removal, for the tests only. A first unit adds it with today's behaviour, so that the race test sees the new marker deleted first. (2026-12-08, the user, through the coordinator)
- The implementer prompt `cstack/skills/resolve-issue/agents/implementer.md` does not change. Its line already forbids the implementer to put the files back or to delete the marker folder, so the implementer reports stuck. (2026-12-08, the user, through the coordinator)
- The texts of exit code 6 of `cstack unit green` and `cstack unit break`, and of exit code 5 of `cstack publish`, in `cstack/src/manifest.ts` and in `README.md`, name `cstack marker fix`. The README gets one paragraph about the new command. The last limit of the amendment of ADR-PVL-B, which calls the advice for a leftover marker an open question, gets a sentence that names `cstack marker fix`. (2026-12-08, the user, through the coordinator)
- The three negative criteria stay as the plan copied them from the ticket. (2026-12-08, the user, through the coordinator)
- #163 (pull request #198) and #186 (pull request #199) are merged on `main`. Before the plan was finished, this branch, which had no commit yet, moved forward to `main` at commit 2670d8c, so the line numbers and the names of the test cases of this plan come from that commit. When the `update-branch` phase brings later changes of `main` into this branch, it runs the whole test suite again before the push. (2026-12-08, from the coordinator)
- The user accepted each of the 23 declared changes of existing tests, in units 6, 9, 10 and 11, and approved the plan with the option "J'approuve le plan (Recommandé) : la construction démarre." (2026-12-08, the user, through the coordinator)
- Unit 9 starts again from its failing run. A new implementer discards the uncommitted changes of `cstack/src/temporary-patch.ts` and `cstack/src/commands/publish.ts` with `git restore -- <file>`. It keeps the changed test files of unit 9 as they are. It runs `cstack unit red 9` again, and that run must fail. Only then does it write the code of unit 9 again, from the plan. After that, it runs `cstack unit green 9`, the break of negative criterion 2 and `cstack unit commit 9`. It never moves code aside to get a failure. (2026-12-08, the user, through the coordinator)

## Architecture

The approach is locked by the answers of the question round, so no architect ran. `cstack/src/temporary-patch.ts` gets `reviewMarkersTakingLock()`, which reviews the markers without the lock and takes the commit lock only to remove a marker whose files are back, after a second review. `cstack unit red`, `cstack unit green` and `cstack publish` call it, while the round trip and `cstack unit commit` keep their review inside their own lock. The new command lives in `cstack/src/commands/marker-fix.ts`, and it works under the same lock. The round trip copies every watched file into its marker, and records the fingerprints of the files as it leaves them, so that `cstack marker fix` can put back only what cstack itself left. The words of every message about a marker change last, in their own units, because about twenty existing cases pin them. No new decision since the question round.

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

### Unit 1: One function for the removal of leftover markers, with a callback for tests
- Files: `cstack/src/temporary-patch.ts`, `cstack/test/temporary-patch.test.ts`
- Test: `cstack/test/temporary-patch.test.ts`: the removal of the leftover markers > removes a leftover marker whose files are back when no break runs, and returns its text
- Minimum code: Give `reviewMarkers(root, runDir, remove, afterRead?)` an optional fourth parameter `afterRead: (folder: string) => void`. It runs right after `markerState()` read the state of a marker, and before any removal of that marker. Add the exported function `reviewMarkersTakingLock(root: string, runDir: string, lock: { path: string; number: number; waitMs: number }, afterRead?: (folder: string) => void): Promise<{ back: MarkerText[]; others: MarkerText[]; lockMessage?: string }>`. In this unit it keeps today's behaviour: it returns `reviewMarkers(root, runDir, true, afterRead)` and takes no lock yet. The new case imports the module with a dynamic `import()`, builds a marker whose files match its fingerprints in a temporary run folder, and checks that the function deletes the marker and returns the text "An earlier break of unit 1 did not finish, but the files of the unit match its saved passing run, so cstack removed its marker." in `back`.
- Refactor: none.
- Commit message: feat(cli): route the removal of leftover markers through one function with a callback for tests
- Depends on: none

### Unit 2: Remove a leftover marker only under the commit lock
- Files: `cstack/src/temporary-patch.ts`, `cstack/test/temporary-patch.test.ts`
- Test: `cstack/test/temporary-patch.test.ts`: the removal of the leftover markers > keeps the new marker of a break that replaces a leftover marker between the check and the removal
- Test: `cstack/test/temporary-patch.test.ts`: the removal of the leftover markers > removes nothing and returns the message of the lock while another process holds the commit lock
- Negative criterion 1: the removal of the leftover markers > keeps the new marker of a break that replaces a leftover marker between the check and the removal
- Negative criterion 3: the removal of the leftover markers > keeps the new marker of a break that replaces a leftover marker between the check and the removal
- Minimum code: `reviewMarkersTakingLock()` first calls `reviewMarkers(root, runDir, false, afterRead)`. When that review has no marker in `back`, it returns it. Otherwise it calls `withCommitLock(lock.path, lock.number, lock.waitMs, () => reviewMarkers(root, runDir, true))` and returns that review. When the lock does not come, it calls `reviewMarkers(root, runDir, false)` once more and returns `{ back: [], others: <the others of that review>, lockMessage: <the message of withCommitLock> }`. The first case leaves a marker whose files are back at `units/1/break-pending`. Its `afterRead` replaces that folder, once, with a new marker whose `marker.json` holds the process id of a live `sleep 30` child, the root and the fingerprints of the files. The case checks that the new marker still exists with that process id, that `back` is empty, and that `others` holds one marker in the state "running". With the code of unit 1, the new marker is deleted, so the case fails first. The second case writes the lock file at `lock.path` with the unit 7 and the process id of a live `sleep 30` child, and passes `waitMs: 300`. It checks that the marker whose files are back still exists, that `back` is empty, and that `lockMessage` is "Another unit commit holds the lock: unit 7, process <the process id>.". Both cases kill their child process in a `finally` block.
- Refactor: none.
- Commit message: feat(cli): remove a leftover marker only under the commit lock, after a second check
- Depends on: 1

### Unit 3: cstack unit red and unit green remove a leftover marker under the lock
- Files: `cstack/src/temporary-patch.ts`, `cstack/src/unit-test-command.ts`, `cstack/src/commands/unit-red.ts`, `cstack/src/commands/unit-green.ts`, `cstack/test/unit-red-green.test.ts`
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit red and unit green, a marker of the run > cstack unit red keeps a leftover marker whose files are back and refuses while another process holds the commit lock
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit red and unit green, a marker of the run > cstack unit green keeps a leftover marker whose files are back and refuses while another process holds the commit lock
- Minimum code: Move the printing of `refuseForMarkers()` into a helper that both functions share, without changing a word. Add the exported function `refuseForMarkersTakingLock(io, prefix, root, runDir, lock): Promise<number | undefined>`. It calls `reviewMarkersTakingLock()` and prints the review as `refuseForMarkers()` does. When the review holds `lockMessage`, it also prints on standard error `<prefix><lockMessage> cstack removes a leftover marker only while it holds this lock, so it removed nothing. Run this command again when that process ends.` and a line break, and it returns 1. `prepareUnitTest()` becomes asynchronous and takes a last parameter `lockWaitMs`, with the default `DEFAULT_LOCK_WAIT_MS`. In place of `refuseForMarkers()`, it awaits `refuseForMarkersTakingLock()` with the lock `{ path: commitLockPath(root), number: <the unit number>, waitMs: lockWaitMs }`. `unitRed()` and `unitGreen()` take a fourth parameter `lockWaitMs` with the same default, pass it on, and await `prepareUnitTest()`. Each case leaves a marker whose files are back in the run folder of a temporary test repository. It writes the lock file `<repository>/.git/cstack/unit-commit.lock` with the unit 7 and the process id of a live `sleep 30` child, and runs the command with `lockWaitMs` 300. It checks the exit code 1, the line "cstack unit red: Another unit commit holds the lock: unit 7, process <the process id>. cstack removes a leftover marker only while it holds this lock, so it removed nothing. Run this command again when that process ends." (with "cstack unit green: " for green) on standard error, and that the marker still exists.
- Refactor: none.
- Commit message: feat(cli): make cstack unit red and unit green remove a leftover marker only under the commit lock
- Depends on: 2
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack unit green, refusals before the test runs > exits with 2 for --timeout 0", "cstack unit green, refusals before the test runs > exits with 2 for --timeout abc", "cstack unit green, refusals before the test runs > exits with 2 for --timeout 1441", "cstack unit green, running the test > deletes the earlier passing run when the test reaches the timeout", "cstack unit green, running the test > deletes the earlier passing run when the test cannot start".

### Unit 4: cstack publish removes a leftover marker under the lock
- Files: `cstack/src/commands/publish.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish refusals before any push > keeps a leftover marker whose files are back and pushes nothing while another process holds the commit lock
- Minimum code: `PublishDeps` gets the optional field `lockWaitMs?: number`. In place of `reviewMarkers(located.root, runFolder(located.root, located.relative), true)`, `publish()` awaits `reviewMarkersTakingLock()` with the lock `{ path: commitLockPath(located.root), number: 0, waitMs: deps.lockWaitMs ?? DEFAULT_LOCK_WAIT_MS }`. When the review holds `lockMessage`, the list of broken rules gets one more line: `<lockMessage> cstack removes a leftover marker only while it holds this lock, so it removed nothing. Run this command again when that process ends.` Keep the line that prints each line of `oldTestLines(folder, true)` through `checkIo.stdout` exactly where it is. The case leaves a marker whose files are back in the run folder, writes the lock file at `commitLockPath()` of the test repository with the unit 7 and the process id of a live `sleep 30` child, and calls `publish()` with `lockWaitMs: 300`. It checks the exit code 1, the line "- Another unit commit holds the lock: unit 7, process <the process id>. cstack removes a leftover marker only while it holds this lock, so it removed nothing. Run this command again when that process ends." on standard error, that the marker still exists, and that nothing was pushed.
- Refactor: none.
- Commit message: feat(cli): make cstack publish remove a leftover marker only under the commit lock
- Depends on: 2
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 5: A marker keeps every watched file and the fingerprints as cstack leaves them
- Files: `cstack/src/temporary-patch.ts`, `cstack/test/temporary-patch.test.ts`
- Test: `cstack/test/temporary-patch.test.ts`: the temporary patch > copies every watched file into the marker, not only the files of the patch
- Test: `cstack/test/temporary-patch.test.ts`: the temporary patch > records in marker.json the fingerprints of the watched files as it leaves them when they are not back
- Test: `cstack/test/temporary-patch.test.ts`: the temporary patch > records the fingerprints as it leaves them when it is stopped and the files are not back
- Minimum code: `runTemporaryPatch()` passes to `writeMarker()` the files of the patch together with every watched file whose fingerprint is not `null`, each once. A helper writes the field `left`, which holds `unitFileHashes(root, o.watched)`, into the `marker.json` of the marker, through `writeFileAtomic()`. The path that returns "not back" after the reverse patch calls it. The branch of the signal handler whose files are not back calls it too, inside its `try` block. The third case uses the harness of the case "puts the files back when the process is stopped during the test run", with a test script that changes `src/b.ts` before it sleeps.
- Refactor: none.
- Commit message: feat(cli): keep a copy of every watched file and the fingerprints as left in a marker
- Depends on: 2

### Unit 6: The command cstack marker fix, with the reverse patch
- Files: `cstack/src/commands/marker-fix.ts`, `cstack/src/manifest.ts`, `cstack/src/cli.ts`, `cstack/test/marker-fix.test.ts`, `cstack/test/manifest.test.ts`
- Test: `cstack/test/marker-fix.test.ts`: cstack marker fix > prints one line and exits with 0 when the run has no leftover marker
- Test: `cstack/test/marker-fix.test.ts`: cstack marker fix > removes a leftover marker whose files are already back
- Test: `cstack/test/marker-fix.test.ts`: cstack marker fix > takes the patch of a leftover marker off the files with git apply -R and removes the marker
- Test: `cstack/test/marker-fix.test.ts`: cstack marker fix > lists the watched files that still differ after it took the patch off, and removes the marker
- Test: `cstack/test/marker-fix.test.ts`: cstack marker fix > refuses a marker of another worktree that still exists, names that worktree and exits with 1
- Test: `cstack/test/marker-fix.test.ts`: cstack marker fix > changes nothing and exits with 1 while another process holds the commit lock
- Changes test: `cstack/test/manifest.test.ts`: the command list > holds twenty built commands and none that is not built — the plan adds the built command `cstack marker fix`, so the list holds twenty-one built commands.
- Minimum code: Add to `COMMANDS` in `cstack/src/manifest.ts`, through `planCommand()`, the entry with the usage `cstack marker fix`, the summary "Put back the files of each leftover marker of the run, then remove the marker.", no flag of its own, the exit codes `0: OK`, `1: "A marker belongs to another worktree that still exists, its process still runs, a file cannot be put back safely, or another process holds the commit lock. The message names the marker."`, `2: USAGE` and `3: INVALID`, the file `marker-fix.ts`, the ticket 176 and `built: true`. In `cstack/src/cli.ts`, `HANDLERS.marker` dispatches the word `fix` through `dispatchSubcommand()`. `cstack/src/commands/marker-fix.ts` exports `markerFix(args, io, cwd = process.cwd(), lockWaitMs = DEFAULT_LOCK_WAIT_MS): Promise<number>`. It reads its arguments with `parseArgs` in strict mode, with the option `--plan` and no positional argument, before it reads git. On a usage problem it prints `cstack marker fix: <the problem>` and the line `Usage: cstack marker fix [--plan <file>]` on standard error, and returns 2. It finds the plan with `locatePlan()` and the run folder with `runFolder()`, and does all its work inside `withCommitLock(commitLockPath(root), 0, lockWaitMs, ...)`. When the lock does not come, it prints `cstack marker fix: <the message of the lock> cstack fixes a marker only while it holds this lock, so it changed nothing. Run this command again when that process ends.` on standard error and returns 1. Under the lock it handles each folder of `markersOfRun()` on its own, and returns 1 when it refused any of them. With no marker, it prints `cstack marker fix: The run has no leftover marker.` on standard output and returns 0. It reads the state with `markerState()`. For "back", it removes the folder and prints `cstack marker fix: The files of <folder> were already back, so cstack removed the marker.`. For "running", it prints `cstack marker fix: Process <pid> is running a patch of <folder> right now. Wait until it ends, then run \`cstack marker fix\` again.` on standard error. For "another worktree", it prints `cstack marker fix: The marker <folder> belongs to another worktree, <root>. Run \`cstack marker fix\` in that worktree.` on standard error. For "not back", it runs `git apply -R --check --recount <folder>/break.patch` from the root without a shell. When the check passes, it applies the reverse patch, removes the folder and prints `cstack marker fix: cstack took the patch of <folder> off the files with git apply -R and removed the marker.`. When watched files still differ from their fingerprints after that, it adds `These files still differ from their state before the patch, because they changed after it:` and the list of `fileList()`. When the check fails, it prints `cstack marker fix: The patch of <folder> does not come off the files with git apply -R. No file was changed, and the marker stays.` on standard error. Each printed text ends with a line break. Add a `WHY: ADR-PVL-B` comment above `markerFix()` that says that the hook refuses a change of the run records by hand, so a leftover marker is fixed by this `cstack` command. The tests build a git repository with a plan file in a temporary folder, build each marker by hand in its run folder, and import the module with a dynamic `import()` in each case.
- Refactor: none.
- Commit message: feat(cli): add cstack marker fix, which takes the patch of a leftover marker off the files
- Depends on: 5

### Unit 7: cstack marker fix puts back only the files that are as cstack left them
- Files: `cstack/src/commands/marker-fix.ts`, `cstack/test/marker-fix.test.ts`
- Test: `cstack/test/marker-fix.test.ts`: cstack marker fix > puts back the files that cstack left when the patch does not come off, and removes the marker
- Test: `cstack/test/marker-fix.test.ts`: cstack marker fix > deletes a file that the patch created when cstack left it, and removes the marker
- Test: `cstack/test/marker-fix.test.ts`: cstack marker fix > changes no file, keeps the marker and exits with 1 when a file changed after cstack left it
- Test: `cstack/test/marker-fix.test.ts`: cstack marker fix > changes no file, keeps the marker and exits with 1 when the marker holds no fingerprints of the files as cstack left them
- Minimum code: When the reverse patch does not apply, `cstack marker fix` takes each watched file that differs from its fingerprint. Such a file can be put back when the field `left` of `marker.json` holds its current fingerprint, and when either its fingerprint is `null` or the marker holds a copy of it whose fingerprint is its fingerprint. When every differing file can be put back, it deletes each file whose fingerprint is `null`, copies every other one back from `<folder>/files`, checks that every watched file now matches its fingerprint, removes the folder, and prints `cstack marker fix: cstack put back these files from <folder> and removed the marker:` and the list of `fileList()` on standard output. Otherwise it changes no file, keeps the folder, prints `cstack marker fix: cstack cannot put these files back safely from <folder>, because they changed after cstack left them, or the marker holds no copy of them:`, the list of `fileList()` with only the files that cannot be put back, and `No file was changed, and the marker stays. Put these files back as they were before the patch yourself, then run \`cstack marker fix\` again.` on standard error, and the command returns 1. This replaces the text "does not come off the files with git apply -R" of unit 6.
- Refactor: none.
- Commit message: feat(cli): make cstack marker fix put back the files that cstack left, and nothing else
- Depends on: 6

### Unit 8: cstack marker fix fixes every marker of this worktree, and the marker of a vanished worktree
- Files: `cstack/src/commands/marker-fix.ts`, `cstack/test/marker-fix.test.ts`
- Test: `cstack/test/marker-fix.test.ts`: cstack marker fix > fixes a marker of this worktree whose process id now belongs to another program
- Test: `cstack/test/marker-fix.test.ts`: cstack marker fix > removes the marker of a worktree that no longer exists when its process is not running
- Minimum code: Under the lock, a marker whose `root` is this worktree is left over even when its process id is alive, because every round trip of this worktree holds the same lock while its marker exists. So `cstack marker fix` skips the check of the process for such a marker and goes on as for "not back" or "back". A marker whose `root` names a folder that does not exist, and whose process is not running, is removed with the line `cstack marker fix: The worktree <root> of <folder> no longer exists, so no file can hold its patch, and cstack removed the marker.` on standard output. A marker without a `root` field keeps the check of the process of unit 6. The first case uses the process id of a live `sleep 30` child.
- Refactor: none.
- Commit message: feat(cli): make cstack marker fix fix every marker of this worktree and the marker of a vanished worktree
- Depends on: 7

### Unit 9: The refusals and warnings about a marker name cstack marker fix
- Files: `cstack/src/temporary-patch.ts`, `cstack/src/commands/publish.ts`, `cstack/test/temporary-patch.test.ts`, `cstack/test/marker-warning.test.ts`, `cstack/test/audit.test.ts`, `cstack/test/unit-commit.test.ts`, `cstack/test/unit-red-green.test.ts`, `cstack/test/unit-break.test.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/temporary-patch.test.ts`: the words of a leftover marker > names cstack marker fix and the marker folder for a marker whose files differ, and never git apply -R or the files of the marker
- Test: `cstack/test/temporary-patch.test.ts`: the words of a leftover marker > names cstack marker fix for a marker whose process runs, and never git apply -R or the files of the marker
- Test: `cstack/test/temporary-patch.test.ts`: the words of a leftover marker > names cstack marker fix in that worktree for a marker of another worktree, and never git apply -R or the files of the marker
- Test: `cstack/test/temporary-patch.test.ts`: the words of a leftover marker > ends a refusal and a warning without the advice to delete the marker folder
- Negative criterion 2: the words of a leftover marker > names cstack marker fix and the marker folder for a marker whose files differ, and never git apply -R or the files of the marker
- Changes test: `cstack/test/temporary-patch.test.ts`: the check of the markers > refuses a marker whose files differ, with the advice to put them back — the advice now names `cstack marker fix` instead of `git apply -R` and the copies of the marker.
- Changes test: `cstack/test/temporary-patch.test.ts`: the check of the markers > refuses a marker whose process still runs, keeps it, and says how to check the process — the text now names `cstack marker fix` and no longer says to delete the folder.
- Changes test: `cstack/test/temporary-patch.test.ts`: the check of the markers > refuses a marker of another worktree, keeps it, and names that worktree — the text now says to run `cstack marker fix` in that worktree and no longer says to delete the folder.
- Changes test: `cstack/test/temporary-patch.test.ts`: the check of the markers > warns about a marker whose files differ, goes on, and removes no marker — the warning now names `cstack marker fix` and no longer says to delete the folder.
- Changes test: `cstack/test/temporary-patch.test.ts`: the check of the markers > words a marker of the run folder as a temporary patch — the text of the marker now names `cstack marker fix` instead of `git apply -R` and the copies of the marker.
- Changes test: `cstack/test/temporary-patch.test.ts`: the check of the markers > ends the refusal of its own marker whose files differ with the words of today — the advice before the closing words now names `cstack marker fix`, and the refusal of the other marker no longer says to delete its folder.
- Changes test: `cstack/test/temporary-patch.test.ts`: the check of the markers > tells how to delete the folder of its own marker whose process still runs — the refusal no longer says to delete the folder, because the hook refuses that and `cstack marker fix` does it.
- Changes test: `cstack/test/marker-warning.test.ts`: the marker warning > cstack next prints the warning and goes on — the shared warning text of the file now names `cstack marker fix` and no longer says to delete the folder.
- Changes test: `cstack/test/marker-warning.test.ts`: the marker warning > cstack measure prints the warning and goes on — the shared warning text of the file now names `cstack marker fix` and no longer says to delete the folder.
- Changes test: `cstack/test/marker-warning.test.ts`: the marker warning > cstack plan status prints the warning and goes on — the shared warning text of the file now names `cstack marker fix` and no longer says to delete the folder.
- Changes test: `cstack/test/marker-warning.test.ts`: the marker warning > cstack plan section prints the warning and goes on — the shared warning text of the file now names `cstack marker fix` and no longer says to delete the folder.
- Changes test: `cstack/test/marker-warning.test.ts`: the marker warning > cstack unit order prints the warning and goes on — the shared warning text of the file now names `cstack marker fix` and no longer says to delete the folder.
- Changes test: `cstack/test/marker-warning.test.ts`: the marker warning > cstack report submit prints the warning and goes on — the shared warning text of the file now names `cstack marker fix` and no longer says to delete the folder.
- Changes test: `cstack/test/audit.test.ts`: cstack audit, a marker of the run > prints the warning and still prints the lines of the audit — the warning now names `cstack marker fix` and no longer says to delete the folder.
- Changes test: `cstack/test/unit-commit.test.ts`: cstack unit commit > refuses a unit while a break of it did not finish — the refusal now names `cstack marker fix` and no longer says to delete the folder.
- Changes test: `cstack/test/unit-red-green.test.ts`: cstack unit red and unit green, a marker of the run > cstack unit green refuses while a marker of the run differs, and gives the advice — the advice now names `cstack marker fix` and no longer says to delete the folder.
- Changes test: `cstack/test/unit-red-green.test.ts`: cstack unit red and unit green, a marker of the run > cstack unit red refuses while a marker of the run differs, and gives the advice — the advice now names `cstack marker fix` and no longer says to delete the folder.
- Changes test: `cstack/test/unit-break.test.ts`: cstack unit break, a break that does not finish > keeps the marker when cstack is killed, and refuses the next break until the files are back — the refusal now names `cstack marker fix` instead of `git apply -R` and the copies of the marker.
- Changes test: `cstack/test/unit-break.test.ts`: cstack unit break, a break that does not finish > refuses a break while a marker of another unit of the run differs, and applies nothing — the refusal of the other marker no longer says to delete its folder.
- Changes test: `cstack/test/publish.test.ts`: cstack publish refusals before any push > refuses while a marker of the run differs, and pushes nothing — the line of the marker no longer says to delete its folder.
- Minimum code: In `reviewMarkers()`, the texts become these, word for word. For "not back": `An earlier <what> did not finish, and these <files> differ from <reference>:` and a line break, the list of `fileList()`, then `Its patch may still be on disk. Run \`cstack marker fix\`, which puts the files back and removes the marker <folder>.`. For "running": `Process <pid> is running a <what> right now, so its patch may be on the files. Wait until it ends. To see whether it still runs, use \`ps -p <pid>\`. If that process is not cstack, run \`cstack marker fix\`, which puts the files back and removes the marker <folder>.`. For "another worktree": `An earlier <what> did not finish in another worktree, <root>, so its patch may still be on the files there. Run \`cstack marker fix\` in that worktree, which puts the files back and removes the marker <folder>. If that worktree no longer exists, run \`cstack marker fix\` here.`. Remove `undoAdvice()`. The closing words of a refusal become ` Then run this command again.` when the caller has no marker of its own, and ` Then run this command again. Nothing was applied.` when it has one. `warnForMarkers()` prints `<prefix>Warning: <text>` and a line break. In `cstack/src/commands/publish.ts`, the line of each marker becomes `<text> Then run this command again.`. Update each changed case to these words.
- Refactor: none.
- Commit message: feat(cli): name cstack marker fix in the refusals and warnings about a leftover marker
- Depends on: 3, 4, 8
Escalated: the second implementer found the same cause and changed no file. The code of the unit matches its Minimum code word for word, and `temporary-patch.test.ts` passes 32 of 32 cases. The code and the seven test files of the unit are uncommitted in the workspace.

### Unit 10: The text of exit code 6 of cstack unit break names cstack marker fix
- Files: `cstack/src/unit-break.ts`, `cstack/test/unit-break.test.ts`
- Test: `cstack/test/unit-break.test.ts`: cstack unit break, results under the patch > names cstack marker fix and the marker folder when the files are not back, and never git apply -R or the files of the marker
- Negative criterion 2: cstack unit break, results under the patch > names cstack marker fix and the marker folder when the files are not back, and never git apply -R or the files of the marker
- Changes test: `cstack/test/unit-break.test.ts`: cstack unit break, results under the patch > exits with 6 and names the files when a file of the unit does not match the passing run after the patch is removed — the text of exit code 6 now names `cstack marker fix` instead of `git apply -R` and the copies of the marker.
- Minimum code: `notBackText()` returns, word for word, `These files of unit <n> do not match its saved passing run after cstack removed the patch:` and a line break, the list of `fileList()`, then `Put them back before anything else. Run \`cstack marker fix\`, which puts the files back and removes the marker <marker>. Until then, \`cstack unit commit <n>\` and \`cstack unit break <n>\` refuse the unit. Nothing is saved.` and a line break.
- Refactor: none.
- Commit message: feat(cli): name cstack marker fix in the text of exit code 6 of cstack unit break
- Depends on: 9

### Unit 11: The text of exit code 6 of cstack unit green names cstack marker fix
- Files: `cstack/src/changed-test.ts`, `cstack/test/unit-red-green.test.ts`
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > names cstack marker fix and the marker folder when a file is not back after an extra run, and never git apply -R or the files of the marker
- Negative criterion 2: cstack unit green, a test that changed after the red run > names cstack marker fix and the marker folder when a file is not back after an extra run, and never git apply -R or the files of the marker
- Changes test: `cstack/test/unit-red-green.test.ts`: cstack unit green, a test that changed after the red run > stops with exit code 6 when a file is not back after an extra run, keeps the marker and says how to put the files back — the text of exit code 6 now names `cstack marker fix` instead of `git apply -R`.
- Minimum code: The words `notBack` in `cstack/src/changed-test.ts` become, word for word, `These files of unit <n> do not match their state before the extra run, after cstack removed its patch:` and a line break, the list of `fileList()`, then `Put them back before anything else. Run \`cstack marker fix\`, which puts the files back and removes the marker <folder>. Until then, \`cstack unit red <n>\`, \`cstack unit green <n>\`, \`cstack unit break <n>\` and \`cstack unit commit <n>\` refuse. Nothing is saved, and any earlier passing run is deleted.` and a line break.
- Refactor: none.
- Commit message: feat(cli): name cstack marker fix in the text of exit code 6 of cstack unit green
- Depends on: 9
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack unit green, refusals before the test runs > exits with 2 for --timeout 0", "cstack unit green, refusals before the test runs > exits with 2 for --timeout abc", "cstack unit green, refusals before the test runs > exits with 2 for --timeout 1441", "cstack unit green, running the test > deletes the earlier passing run when the test reaches the timeout", "cstack unit green, running the test > deletes the earlier passing run when the test cannot start", "cstack unit red and unit green, a marker of the run > cstack unit red keeps a leftover marker whose files are back and refuses while another process holds the commit lock", "cstack unit red and unit green, a marker of the run > cstack unit green keeps a leftover marker whose files are back and refuses while another process holds the commit lock".

### Unit 12: The text of exit code 5 of cstack publish names cstack marker fix
- Files: `cstack/src/publish/old-tests.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > names cstack marker fix and the marker folder when a test file is not back after the check, and never git apply -R or the files of the marker
- Negative criterion 2: cstack publish runs the old tests before the push > names cstack marker fix and the marker folder when a test file is not back after the check, and never git apply -R or the files of the marker
- Minimum code: Only the words `notBack` in `cstack/src/publish/old-tests.ts` change. They become, word for word, `These test files do not match the branch after cstack removed the old versions:` and a line break, the list of `fileList()`, then `Put them back before anything else. Run \`cstack marker fix\`, which puts the files back and removes the marker <marker>. Until then, \`cstack publish\` refuses to run. Nothing was pushed.` and a line break. The new case follows the case "gives 5 and keeps the marker when a test file is not back after the check, and the next call refuses".
- Refactor: none.
- Commit message: feat(cli): name cstack marker fix in the text of exit code 5 of cstack publish
- Depends on: 9
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 13: The exit codes in the command list name cstack marker fix
- Files: `cstack/src/manifest.ts`
- No test: these are description texts of the command list, and no test reads them.
- Minimum code: The text of exit code 6 of `cstack unit green` becomes "The files of the unit do not match their state before an extra run, after cstack removed its patch. Put them back with `cstack marker fix` before anything else.". The text of exit code 6 of `cstack unit break` becomes "The files of the unit do not match the passing run after cstack removed the patch. Put them back with `cstack marker fix` before anything else.". The text of exit code 5 of `cstack publish` becomes "A tool that cstack ran failed, such as a push or a forge call, or an old test could not run. When the test files are not back after the old tests ran, the marker stays, and you put the files back with `cstack marker fix` before anything else.".
- Refactor: none.
- Commit message: feat(cli): name cstack marker fix in the exit codes of unit green, unit break and publish
- Depends on: 6

### Unit 14: The README describes cstack marker fix
- Files: `README.md`
- No test: documentation only.
- Minimum code: In the paragraph about the check of a changed test by `cstack unit green`, replace "In that case, you need to put the files back by hand before you do anything else. The message lists the files and says how to put them back." with "In that case, run `cstack marker fix` before you do anything else. It puts the files back and removes the marker. The message lists the files." In the paragraph of `cstack unit break`, replace "The message names the marker folder and says how to put the files back." with "The message names the marker folder and `cstack marker fix`, which puts the files back." Replace "When the process has ended and the files are back, each of these commands removes the marker itself." with "When the process has ended and the files are back, each of these commands removes the marker itself. It removes it only while it holds the lock of `cstack unit commit`, so it never removes the marker of a break that starts at that moment." In the same paragraph of `cstack unit break`, replace the remaining "In that case, you need to put the files back by hand before you do anything else." with "In that case, run `cstack marker fix` before you do anything else." In the paragraph of `cstack publish`, after "In that second case it keeps a marker, and the next call refuses until the files are back.", add "Run `cstack marker fix` to put them back." Add one bullet right after the bullet that starts with "`cstack next`, `audit`, `measure`", with these sentences, word for word: "`cstack marker fix` puts back the files of each leftover marker of the run, then removes the marker. A leftover marker is the folder that `cstack unit break`, an extra run of `cstack unit green` or the check of the old tests of `cstack publish` leaves when it cannot put the files back, for example because it was killed. The command waits for the lock of `cstack unit commit`, so it never touches the marker of a patch that still runs. It first takes the patch off the files with `git apply -R`, which keeps every other change. When the patch does not come off, it puts a file back from the copy in the marker only when the file is exactly as cstack left it. Otherwise it changes no file, keeps the marker, names the files and exits with 1. It refuses a marker of another worktree that still exists, and it removes the marker of a worktree that no longer exists. When the run has no leftover marker, it prints one line and exits with 0."
- Refactor: none.
- Commit message: docs: describe cstack marker fix in the README
- Depends on: 9

## Documentation duties

- README: applies, written to `README.md` by unit 14.
- ADR-PVL-B: applies, written to `docs/decisions/ADR-PVL-B-which-guard-does-what.md` in the document phase. A new amendment for #176 records the removal of a leftover marker under the commit lock and the command `cstack marker fix`. It replaces the last limit of the amendment of #147, which calls the advice for a leftover marker an open question, with a sentence that names `cstack marker fix`. Unit 6 adds the `WHY: ADR-PVL-B` comment in `cstack/src/commands/marker-fix.ts`.
- The specification page `docs/projects/protect-the-verification-loop.md`: does not apply, because decisions 9 and 14 of the epic already describe what this ticket builds.
- The guides and the agent prompts: do not apply, because the implementer prompt stays as it is and no guide gives the advice for a leftover marker.
- Comment on the ticket #176: applies, written in the document phase. It says what was built, the answers of the user, and what is left.
- Comments on nearby tickets: does not apply, because #176 feeds no ticket.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: How the removal stays safe
How do `cstack unit red`, `cstack unit green` and `cstack publish` remove a leftover marker, so that they never delete the marker of a break that starts at the same moment?
- For: the run tested it, and the user confirms or challenges the answer.
- Answer: tested on 2026-12-08, by reading the code and by a test of the lock. A leftover marker is removed only while the remover holds the commit lock, after it read the state of the marker again under that lock. Every writer of a marker holds the lock from before it writes the marker until it removes it, so no break can start while the remover holds the lock. `cstack unit commit` and the round trip already remove under the lock. The lock is not re-entrant, so the round trip keeps its own review inside its lock and takes no second lock. The lock covers one worktree, which is the case of the ticket. Confirmed by the user, through the coordinator, on 2026-12-08, with the option "Sous le verrou des commits, après une relecture de l'état (Recommandé)".

### Question 2: The name and the reach of the new command
What is the new command called, and which leftover markers does it fix?
- For: the user.
- Answer: `cstack marker fix`, for every leftover marker of the run that belongs to this worktree, and also for the marker of a worktree that no longer exists. Source: the user, through the coordinator, on 2026-12-08, with the option "`cstack marker fix`, pour tous les marqueurs de ce worktree, plus celui d'un worktree qui n'existe plus (Recommandé)".

### Question 3: How the new command puts the files back
How does the new command put the files back, and what does it do with a file that differs from its fingerprint and that the marker has no copy of?
- For: the user.
- Answer: `git apply -R` first, then a restore only of the files that are exactly as cstack left them. The marker also records the fingerprints of the files as cstack leaves them, and a copy of every watched file. Source: the user, through the coordinator, on 2026-12-08, with the option "`git apply -R` d'abord, puis copie seulement des fichiers exactement tels que cstack les a laissés (Recommandé)".

### Question 4: The advice to delete the marker folder
The refusals and warnings about a marker also say "When the files are right, you may delete the folder <marker> yourself", and the hook refuses that command too. Should these words, and the words for a marker whose process runs or that belongs to another worktree, name the new command as well?
- For: the user.
- Answer: yes, every refusal and warning names the new command, and none says to delete the folder any more. Source: the user, through the coordinator, on 2026-12-08, with the option "Oui, nommer la nouvelle commande partout (Recommandé)".

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- `prepareUnitTest()` in `cstack/src/unit-test-command.ts` becomes asynchronous, because it may wait for the commit lock before it removes a leftover marker. Blocking question: 1
- A marker that cstack writes from now on also holds a copy of each watched file that the patch does not change. When a round trip ends with files that are not back, it also records in `marker.json` the fingerprints of the files as it leaves them. Blocking question: 3
- The refusals and warnings about a leftover marker no longer tell the reader to delete the marker folder by hand. They name the new command instead. Blocking question: 4

## Review log

Impact notes (executor, 2026-12-08). The callers of `reviewMarkers()`, `reviewMarkersTakingLock()`, `prepareUnitTest()` and `warnForMarkers()` are in `cstack/src/temporary-patch.ts`, `cstack/src/unit-test-command.ts`, `cstack/src/commands/unit-red.ts`, `unit-green.ts`, `publish.ts` and `plan-status.ts`. The tests that exercise them are `temporary-patch.test.ts`, `unit-red-green.test.ts`, `publish.test.ts`, `unit-break.test.ts`, `unit-commit.test.ts`, `audit.test.ts` and `marker-warning.test.ts`. The new command is registered in `cli.ts` and `manifest.ts`, and `manifest.test.ts` counts commands. The README names the command and the new exit code texts. The skill prompt that forbids the implementer to put files back stays unchanged by decision.

Reviewers (2026-12-08). Correctness, security and conventions found nothing at confidence 80 or above. Fixed: the simplicity finding that `marker-fix.ts` copied `real` and `filesUnder` from `temporary-patch.ts` (now exported and reused), and the README sentence about a vanished worktree, which now says "when the process of that marker has ended". Follow-ups, not done: a path check on the keys of `marker.json` fingerprints (only a forged marker reaches it); a `git worktree move` deletes a marker without restoring files; the refusal text says "No file was changed" in a case that the reviewers found unreachable; one `readMarker` helper instead of three parses of `marker.json`; the `afterRead` test hook stays because the plan decided it (item 9).

Independent review: one fix, commit 7483842: the doc comment of `reviewMarkersTakingLock()` said "A later unit makes it take the lock", and now says what the function does. No bug, security problem or broken convention. Judgment calls for the pull request body: (1) `cstack marker fix` trusts the file keys of `marker.json`, so a forged marker could reach paths outside the worktree, and a path check would be cheap; (2) the refusal "No file was changed" can be false when the final check fails after files were copied back, which the reviewers judged unreachable; (3) after a successful `git apply -R` the command exits 0 even when other files still differ, and only lists them, as the plan decided; (4) the implementer prompt still forbids putting files back, by decision; (5) the amendment of ADR-PVL-B is left to the document phase.

<phase review findings and fixes; phase independent-review: fixes and judgment calls>

## Briefing

### What you should know about what was built

The ticket is done. `cstack unit red`, `cstack unit green` and `cstack publish` now remove a leftover marker only while they hold the commit lock, after they read its state again. The race test now sees the new marker kept. The new command `cstack marker fix` puts the files back, and every message about a marker names it instead of `git apply -R`. I ran the type check and the three test files of the change myself: 66 cases pass, and the branch merges into `main` without a conflict.

**What you need to do.**

- This fix reaches a run only after a new version of cstack is released and installed. This branch keeps the version at 0.5.0, as planned. Until then, a run on 0.5.0 still gives the advice to run `git apply -R`, which the hook refuses. Decide when you release the next version.

**What to watch.**

1. Nobody is told to run `cstack marker fix`. The prompt of the agent that codes a unit still forbids it to put the files back, as you decided, and no guide tells the agent that runs the ticket to do it. So a leftover marker will stop the run and reach you. You then run the command yourself, or tell the agent to.
2. `cstack marker fix` trusts the file names written in `marker.json`. A marker forged by hand could make it overwrite or delete a file outside the worktree. The hook blocks writes in the run folder, so only a deliberate act gets there. A path check would take a few lines in a later ticket.
3. `cstack unit red` and `cstack unit green` may now wait up to two minutes for the lock. That happens only when they find a marker whose files are back while another unit commit holds the lock. If you see an unexplained wait, this is the cause.

#### Details

The build matches the plan and the four answers of the question round. On 2026-12-08 I ran `npm run typecheck` and `npx vitest run test/marker-fix.test.ts test/temporary-patch.test.ts test/manifest.test.ts` in `cstack/`, and all 66 cases passed. `origin/main` has no commit that the branch lacks, and `git merge-tree` of the branch and `origin/main` reports no conflict.

Each blocking question of the question round is resolved in the code. Question 1, the removal under the lock, is `reviewMarkersTakingLock()` (`cstack/src/temporary-patch.ts`, line 143). It reviews without the lock first and takes the lock only when a marker is "back". `prepareUnitTest()` calls it through `refuseForMarkersTakingLock()` with the unit number (`cstack/src/unit-test-command.ts`, line 106), and `publish()` calls it with the number 0 (`cstack/src/commands/publish.ts`, line 201). The round trip and `cstack unit commit` keep their review inside their own lock, so no lock is taken twice. Question 2, the name and reach of the new command, is `cstack/src/commands/marker-fix.ts`. Under the lock, a marker of this worktree counts as left over even when its process id is alive (line 86), and the marker of a worktree that no longer exists is removed when its process has ended (line 90). Question 3, how the files go back, is the reverse patch first (lines 108 to 124), then a restore only of files whose current fingerprint equals the field `left` (lines 56 to 79). The round trip now copies every watched file into the marker (`cstack/src/temporary-patch.ts`, line 290) and writes `left` on both of its "not back" paths (lines 309 and 327). Question 4, the words, is done: `undoAdvice()` is gone, and no refusal or warning says to delete the marker folder any more. The accepted non-blocking items 5, 6, 9 and 10 are built as planned. Unit 9 was blocked once by the check of a changed test in `cstack unit green`, and it was rebuilt on the user's decision. That changed how the unit was built, not what it does.

The release is the one action left to a person. The version stays at 0.5.0 (`cstack/package.json`, line 3), because the brief of the run forbids a version change in this branch. A run that uses the installed 0.5.0 still prints the advice to run `git apply -R` or to delete the marker folder, and the hook refuses both. So the problem that decision 14 of the epic describes stays until the next release is installed.

Nobody is told to run the new command. The implementer prompt still says "never put the files back and never delete the marker folder yourself, even when the message says how" (`cstack/skills/resolve-issue/agents/implementer.md`, line 52), which the user chose to keep. The publish guide only asks to name the marker folder and the files in the failed report (`cstack/guides/resolve-issue/publish.md`, line 53). No guide or prompt mentions `cstack marker fix`. So by default, a leftover marker ends in a stuck implementer or a failed report, and the user runs the command. This is safe, only slower. New question, non-blocking, for the maintainer: "Should the guides tell the agent that runs the ticket to run `cstack marker fix` itself when an implementer reports a leftover marker, or when `cstack publish` exits with 5 because test files are not back, instead of stopping the run for the user?"

The path check is already in the review log as a follow-up. `putBack()` builds each path from the keys of `fingerprints` and `left` in `marker.json`, then deletes it (`cstack/src/commands/marker-fix.ts`, line 68) or copies over it (line 71) with no check that it stays inside the worktree. The reverse patch step is not exposed, because `git apply` refuses a path outside the repository by default. Upstream decision 1 says that the hook stops mistakes, not an agent that hides a command on purpose, so this is a hardening and not a blocker.

The wait for the lock is bounded by `DEFAULT_LOCK_WAIT_MS`, which is 120 seconds. `reviewMarkersTakingLock()` takes the lock only when its first review finds a marker whose files are back, so an ordinary `cstack unit red` never waits. When the lock does not come, the command removes nothing and exits with 1, with a line that names the holder.

I found one rare loop that the reviewers did not name. `markerState()` answers "running" before it compares the worktree (`cstack/src/temporary-patch.ts`, line 77, before line 81). `cstack marker fix` lifts "running" only for a marker of this worktree (`cstack/src/commands/marker-fix.ts`, line 86). So when a worktree was removed and the process id of its marker now belongs to another long-running program, the command refuses with "Wait until it ends", while the refusals of the other commands tell the reader to run `cstack marker fix`. A person can end the loop by removing the folder in a terminal. New question, non-blocking, for the maintainer: "Should `cstack marker fix` remove the marker of a worktree that no longer exists even when the process id of that marker is alive, since no file of that worktree can still hold the patch?"

The review log also names the text "No file was changed" in `putBack()`. It can be wrong only when the final check (line 75) fails after files were copied back. Every file in that list was checked against its copy just before, so the reviewers judged that path unreachable, and I agree.

I checked security, data model lock-in, scale, failure and rollback, operations and cost, reversibility and hidden coupling. The marker format only gains the field `left` and more copies, and older markers still work through the reverse patch alone. I found nothing beyond the points above.

## Non-blocking questions

1. Should the guides tell the agent that runs the ticket to run `cstack marker fix` itself when an implementer reports a leftover marker, or when `cstack publish` exits with 5 because test files are not back, instead of stopping the run for the user? (For: the maintainer)
   - Answer: yes, in a follow-up ticket, with the option "Oui, dans un ticket de suite (Recommandé) : le run se répare seul, sans s'arrêter pour toi." (2026-12-09, the user, through the coordinator)
2. Should `cstack marker fix` remove the marker of a worktree that no longer exists even when the process id of that marker is alive, since no file of that worktree can still hold the patch? (For: the maintainer)
   - Answer: yes, in a follow-up ticket, with the option "Oui, dans un ticket de suite : un worktree disparu ne garde aucun fichier à remettre." (2026-12-09, the user, through the coordinator)

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): make leftover markers safe to remove and add cstack marker fix

````markdown
## What this changes

A leftover marker is the folder that `cstack unit break` leaves when it is killed before it puts the test files back. Until now, `cstack unit red`, `cstack unit green` and `cstack publish` deleted a marker whose files were back without any lock. A new break could write its marker between the check and the deletion, and the deletion then removed the new marker.

Now these commands check the marker without the lock first. When it looks back, they take the commit lock, check it again, and delete it only if it is still back. Every writer of a marker holds that same lock, so the race is closed inside one worktree.

This pull request also adds `cstack marker fix [--plan <file>]`. It takes the lock and fixes each leftover marker of the run. It first takes the patch off with `git apply -R`, which keeps every other change. When that fails, it puts a file back from its copy only when the file is exactly as cstack left it. Otherwise it changes no file, names the files and exits with 1. It also removes the marker of a worktree that no longer exists, when its process is not running. To support this, a marker now records the fingerprints of the files as cstack leaves them and copies every watched file.

Every refusal, warning and exit code text about a marker now names `cstack marker fix`. They no longer tell the reader to delete the folder, which the hook refuses anyway. The implementer prompt is unchanged, so the agent that codes a unit still stops and reports.

## Why this way

I rejected a rename of the marker folder aside, because it hides the patch from the break that is still running. I also rejected a plain copy of every file from the marker, because it can erase work done after a killed break. ADR-PVL-B has a new amendment that explains both choices.

## Files

The main changes are in `cstack/src/temporary-patch.ts`, `cstack/src/unit-test-command.ts`, `cstack/src/commands/marker-fix.ts` (new), `cstack/src/commands/publish.ts`, `cstack/src/manifest.ts` and `cstack/src/cli.ts`. The tests, the README and `docs/decisions/ADR-PVL-B-which-guard-does-what.md` follow. The plan is `docs/plans/2026-12-08-176-make-leftover-markers-safe-to-remove-and-give-cstack-a-command-that-removes-them.md`.

## Review

Four reviewers found nothing at high confidence. One cleanup was made: `marker-fix.ts` now reuses two helpers of `temporary-patch.ts`. The independent review fixed one stale comment. The full suite passes with 2378 tests, and the type check is clean.

Judgment calls and follow-ups that I did not do:

- `cstack marker fix` trusts the file keys of `marker.json`. A hand-made marker could reach a path outside the worktree. A path check would be cheap.
- A marker left behind by `git worktree move` is deleted without putting files back.
- The refusal "No file was changed" can be false in a case that the reviewers judged unreachable.
- After a successful `git apply -R`, the command exits with 0 even when other files still differ. It only lists them, as the plan decided.
- The lock covers one worktree. Two worktrees that share a plan file name still share one run folder.

## Open questions, not needed for this pull request

This pull request can be merged without these answers. The user answered both on 2026-12-09, and each answer leads to a follow-up ticket.

1. Should the guides tell the agent that runs the ticket to run `cstack marker fix` itself when an implementer reports a leftover marker, or when `cstack publish` exits with 5 because test files are not back, instead of stopping the run for the user? (For: the maintainer)
   - Answer: yes, in a follow-up ticket. The run will then fix the files itself, without stopping for the user.
2. Should `cstack marker fix` remove the marker of a worktree that no longer exists even when the process id of that marker is alive, since no file of that worktree can still hold the patch? (For: the maintainer)
   - Answer: yes, in a follow-up ticket. A worktree that no longer exists keeps no file to put back.

Fixes #176
````

## Documentation

- Comment on ticket #176: https://github.com/gambitl/claude-code-stack/issues/176 (posted 2026-12-08).
- ADR-PVL-B: `docs/decisions/ADR-PVL-B-which-guard-does-what.md`, new amendment of 2026-12-08 and the last limit of the amendment of #147 replaced. The `WHY: ADR-PVL-B` comment is in `cstack/src/commands/marker-fix.ts`.
- README: `README.md`, unit 14.
- Dependent tickets: none, because #176 feeds no ticket.

## Executor notes

- Unit 9: the first implementer fixed one stale expectation in its test after `cstack unit red`, and `cstack unit green 9` then refused twice ("The test seems to have been changed to fit the code"). The escalated implementer confirmed the cause and could not fix it without setting the code aside.
- `cstack unit red` and `cstack unit green` only worked with an absolute plan path (unit 1 implementer).
- Polling for an implementer: foreground `sleep` is blocked, so waits went through Monitor.
- Unit 9 was relaunched on the user's decision, and went through after `git restore` of the code files. The unit 12 implementer also used `git restore` on `old-tests.ts` to redo its red run after a test change.
- Unit 14 reported that it did not run the README tests, so I ran them myself afterwards and they passed.
- A usage limit stopped the unit 14 implementer once. The coordinator relayed the reset, and I resumed the same agent with SendMessage.

## Hand-off log

2026-12-08, executor run 1: moved #176 to in progress, committed the plan, built units 1 to 8 and 13. Unit 9 is blocked (see its Blocked line), so units 10, 11, 12 and 14 did not start. Returned a needs-decision report.

2026-12-08, executor run 2: removed the Blocked line of unit 9 on the user's decision, rebuilt unit 9 and built units 10, 11, 12 and 14. All 14 units are committed.

2026-12-09, update of the branch: `main` moved to 22513b7 with #200, #201, #202 and #203 after the pull request opened, and the pull request conflicted. The branch was already on origin, and `cstack publish` never forces a push, so the update merged `origin/main` into the branch instead of a rebase (commit 15517a4). The only conflict was the imports at the top of `cstack/test/publish.test.ts`, and the merge kept both sides. The two answers to the non-blocking questions were recorded at the same time.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

I need your answer on four points before I plan. On the third one, I changed what I recommended in my first draft.

**1. Remove a leftover marker only under the commit lock.** `cstack unit red`, `cstack unit green` and `cstack publish` read the state of the marker again under that lock, and delete it only when its files are still back. Every command that writes a marker already holds this lock, so no new `cstack unit break` can start in between. The cost is that `prepareUnitTest()` becomes asynchronous, and `cstack unit red` may wait up to two minutes for the lock, only when it finds a marker to remove. The other way, renaming the folder aside, would hide the patch from the break that runs, because that break reverses its patch from the marker path. I recommend the lock.

**2. The new command is `cstack marker fix [--plan <file>]`.** It fixes every leftover marker of the run that belongs to this worktree, under the lock. I add one case: it also removes the marker of a worktree that no longer exists. Without that, once the messages stop saying "delete the folder yourself", such a marker would block every command for good. I recommend this name and this reach.

**3. The command must never overwrite a change made after the break.** My first draft copied each file back from the marker and deleted the files that the patch created. If someone edited those files after the break was killed, for example after a resume, that work would be lost without a trace. I would rather do this. First it tries `git apply -R`, which keeps every other change, and then it removes the marker. When that fails, it restores or deletes a file only when its content is exactly what cstack left. Otherwise it changes nothing, names the file and exits with 1. For that, a marker also records the fingerprints of the files as cstack leaves them, and copies every watched file.

**4. The refusals and warnings name `cstack marker fix`, and no longer say "delete the folder yourself".** The hook refuses that deletion anyway. For a marker of another worktree, the words say to run the command in that worktree. I recommend this change of the messages.

**I will do this unless you say no.**

- I add a test-only hook point in `reviewMarkers()`, between the read and the deletion. Without it, the first race test cannot fail first in a reliable way.
- With no marker, the command changes nothing and exits with 0.
- The prompt of the agent that codes a unit stays as it is. It already forbids putting the files back, so that agent stops and reports.
- The exit code texts in `manifest.ts` and the README name the command, and I close the open question in ADR-PVL-B.

**Good to know.**

- The lock covers one worktree. Two worktrees that use the same plan file name share one run folder, and that limit stays.
- No hook rule limits `cstack marker fix` by agent. Only the prompt keeps the agent that codes a unit from running it.
- About fifteen test cases in eight files change their words, and the ticket on old snapshots (#186) changes `old-tests.ts` at the same time.

#### Details

**Removal under the commit lock (blocking question 1, tested).** I keep the draft recommendation. The draft's test of the lock matches the code: `withCommitLock()` treats a live holder as never stale (`cstack/src/commit-lock.ts`, line 108), and the current process is live, so a second call from the same process waits until its deadline. That is why the round trip must keep its own review inside its lock and take no second lock. Every writer of a marker holds the lock: `writeMarker()` runs only inside `underLock` (`cstack/src/temporary-patch.ts`, line 239, wrapped at line 281). So a remover that holds the lock and reads the state again cannot meet a folder that a break of the same worktree replaces at that moment. I rejected the rename-aside way of pull request #174 for a concrete reason. The round trip reverses its patch from `join(marker, "break.patch")` (`cstack/src/temporary-patch.ts`, lines 228 and 229), both in its `finally` block (line 269) and in its signal handler (line 252). A folder renamed aside at the wrong moment makes that reversal fail, so the break would report its files as not back. I also rejected a third way, which is to stop removing "back" markers in `cstack unit red` and `cstack unit green` and leave them to `cstack unit commit`. A "back" marker left in place turns into "not back" as soon as someone edits a watched file, and it would then block for no reason. Both callers of `prepareUnitTest()` are already asynchronous (`cstack/src/commands/unit-red.ts`, line 11, and `cstack/src/commands/unit-green.ts`, line 12), so making it asynchronous touches no other caller. In `cstack/src/commands/publish.ts` (line 199), the removal runs before `checkOldTests()`, which takes the lock with number 0 later, so `cstack publish` can take the lock for the removal and release it first, with no nesting. The lock does not cover a break of another worktree that uses the same plan file name, because the lock lives in the git folder of each worktree (`cstack/src/commands/unit-commit.ts`, line 28) while the run folder is shared (`cstack/src/run-state.ts`, line 109). The ticket names one worktree only. By default, if nobody decides, the plan follows this way.

**Name and reach of the new command (blocking question 2, needs the user).** I keep `cstack marker fix [--plan <file>]` as a new group with one command, because the alternative `cstack unit restore <n>` cannot reach `publish-pending` in the run folder. I add one reach. A marker whose `root` no longer exists gets the state "another worktree" (`cstack/src/temporary-patch.ts`, line 81). Today the closing words tell the reader to delete such a folder by hand, and point 4 removes those words. The hook refuses that deletion to Claude (`cstack/src/hook/run-records.ts`, line 62 lets only one `cstack` command through). Without this extra reach, such a marker blocks `cstack unit red`, `unit green`, `unit break`, `unit commit` and `publish` until a person deletes it in a terminal, with no message telling them so. A worktree that no longer exists has no files that carry the patch, and its process can be checked with the same `isRunning()` test, so the command can remove the marker when the process is not running. This answers draft item 8 too. If nobody decides, the plan keeps the draft name and fixes only the markers of this worktree, and draft item 8 stays open.

**How the command puts the files back (blocking question 3, needs the user).** I disagree with the draft. The draft copies each differing file from the marker and deletes each file whose fingerprint is `null`. That overwrites any change made after the break, and the change is not in git, so nothing can bring it back. The realistic case is a break killed by a usage limit or a closed terminal, followed by a resume in which the agent keeps editing before the next `cstack` command refuses. The message of `cstack unit green` already tells the reader to delete a file that the patch created (`cstack/src/changed-test.ts`, line 151), with the same risk. My recommendation has two steps. First, the command runs `git apply -R --check --recount` on `break.patch`, and when it passes, it applies it. A reverse patch touches only its own lines, so other edits stay. The patch is then off the files, which is all the marker protects, so the command removes the marker even when other files still differ because of later edits, and it lists those files. Second, when the reverse patch does not apply, which is the case of every "not back" round trip because the round trip already tried it (`cstack/src/temporary-patch.ts`, line 269), the command restores a file from its copy, or deletes it when its fingerprint before the patch is `null`, only when its current fingerprint equals the one that cstack recorded when it left the files. Any other differing file is named, nothing is changed, the marker stays, and the command exits with 1. This needs two changes to the marker. The round trip writes the fingerprints of the files as it leaves them into `marker.json` on its "not back" path (lines 258 and 275). `writeMarker()` copies every watched file and not only the patch files (`cstack/src/temporary-patch.ts`, lines 208 to 212 copy `files`, while line 237 fingerprints `o.watched`). A marker of cstack 0.5.0 has neither, so the command can only use the first step for it, and otherwise names the files. The rejected option is the draft's plain copy, for the reason above. If nobody decides, the plan follows the draft and can lose work.

**The advice to delete the marker folder (blocking question 4, needs the user).** I keep the draft recommendation. The words "When the files are right, you may delete the folder ... yourself" sit in `cstack/src/temporary-patch.ts` (lines 143, 146 and 155) and `cstack/src/commands/publish.ts` (line 201). Scope item 2 keeps the messages unless the chosen way needs a new one, so this change counts as a change to what the ticket fixes. Under the lock, the command may treat a marker of this worktree as left over even when its process id is alive, because a round trip of this worktree always holds that same lock while its marker exists. If nobody decides, the messages keep advice that the hook refuses.

**A test-only hook point for the race test (non-blocking).** Negative criterion 1 asks to see the new marker deleted first. Today `reviewMarkers()` reads the state and deletes on the next line (`cstack/src/temporary-patch.ts`, lines 110 and 118), so a test cannot replace the folder in between without a hook point, and ES modules cannot be spied on reliably. I will add an optional callback that runs after the first read, add it in a first unit with today's behaviour, see the new marker deleted, then add the lock and see it kept.

**What the command does with no marker, and the prompt (non-blocking).** With no marker, the command prints one line and exits with 0, so it is safe to run twice. I keep draft item 5: the implementer prompt (`cstack/skills/resolve-issue/agents/implementer.md`, line 52) already forbids putting the files back, and `cstack/test/prompts.test.ts` (line 151) pins those words.

**Texts and the decision record (non-blocking).** I keep draft item 6. I also replace the last limit of the amendment of ADR-PVL-B (`docs/decisions/ADR-PVL-B-which-guard-does-what.md`, line 76) with a sentence that names `cstack marker fix`, because this ticket answers that open question.

**Facts worth keeping in mind.** The lock limit across worktrees is described under the first item. No rule of the hook checks which agent runs a `cstack` command, so the new command is open to every agent, and only the prompt stops the implementer, which matches upstream decision 1. The test cases that pin today's words are listed in the code mapping, and the conflicts with #186 and #163 are already in its risks.

I checked security, data model lock-in, scale, operations and cost, and UX edge cases, and found nothing beyond the points above. The marker format change is local to the run folder and can be undone.

### Open questions and answers

Each question below has its label and the answer that I recommend.

1. How the removal stays safe. Blocking question 1. I recommend that `cstack unit red`, `cstack unit green` and `cstack publish` remove a leftover marker only under the commit lock, after a second review of its state under that lock. The other way that pull request #174 suggested, a rename of the marker aside and a second check on the renamed folder, leaves the new marker invisible for a moment. During that moment the running break may also miss its own `break.patch`, because it reverses the patch from the marker path. Evidence: `writeMarker()` runs only inside `withCommitLock()` (lines 239 and 281 of `cstack/src/temporary-patch.ts`), and a test of `withCommitLock()` on 2026-12-08 showed that a second call from the same process waits until its deadline and returns `{ ok: false, unit: 1, pid: <the same process> }`. The remover reviews the markers first without the lock. It takes the lock only when a marker is "back", so `cstack unit red` and `cstack unit green` wait for the lock only in that rare case. Answered under "Blocking questions".
2. The name and the reach of the new command. Blocking question 2. I recommend `cstack marker fix [--plan <file>]`, a new command group with one command, because the user wrote on 2026-12-07 that a leftover marker "is fixed with a new cstack command". It fixes every leftover marker of the run that belongs to this worktree, so the reader never has to name a folder of the run records. It takes the commit lock first, so it never touches the marker of a round trip that still runs. After the advice of the CTO advisor, it also removes the marker of a worktree that no longer exists, when the process of that marker is not running, because no file can hold its patch any more. The other choices are the same command without that extra reach, and `cstack unit restore <n>`, which cannot reach the marker `publish-pending` of the run folder. Answered under "Blocking questions".
3. How the new command puts the files back. Blocking question 3. My first draft copied each differing file back from the marker. The CTO advisor showed that this overwrites a change made after a killed break, a change that git does not hold. So I now recommend two steps. First, the command checks and applies `git apply -R --recount` on `break.patch`, which touches only the lines of the patch and keeps every other change, and then it removes the marker. It lists the files that still differ because of later changes. Second, when the reverse patch does not apply, the command restores a file from its copy, or deletes it when its fingerprint before the patch is `null`, only when its current fingerprint equals the one that cstack recorded when it left the files. Any other differing file is named, no file changes, the marker stays and the command exits with 1. This needs two changes to the marker: the round trip records the fingerprints of the files as it leaves them, and `writeMarker()` copies every watched file. A marker of cstack 0.5.0 has neither, so only the first step works for it. The other choices are a plain copy from the marker, which can lose work, and `git apply -R` alone. Answered under "Blocking questions".
4. The advice to delete the marker folder. Blocking question 4. I recommend that every refusal and warning about a marker names `cstack marker fix` and no longer says "you may delete the folder yourself". For a marker of this worktree, the command holds the lock, so no round trip of this worktree can be running. It then treats the marker as left over even when its process id is alive, because that id now belongs to another program. For a marker of another worktree, the words say to run `cstack marker fix` in that worktree. Answered under "Blocking questions".
5. The implementer prompt. Non-blocking, and I will do it unless the user says no. The prompt does not change. Its line "never put the files back and never delete the marker folder yourself, even when the message says how" already forbids the implementer to run the new command, so the implementer still reports stuck. Answer: accepted by the user, through the coordinator, on 2026-12-08, with the option "Oui, le prompt reste tel quel (Recommandé)".
6. The exit code texts and the README. Non-blocking, and I will do it unless the user says no. The texts of exit code 6 of `cstack unit green` and `cstack unit break`, and of exit code 5 of `cstack publish`, in `cstack/src/manifest.ts` and in `README.md`, name `cstack marker fix` where they say to put the files back. The README gets one paragraph about the new command. The last limit of the amendment of ADR-PVL-B, which calls the advice for a leftover marker an open question, gets a sentence that names `cstack marker fix`. Answer: accepted by the user, through the coordinator, on 2026-12-08, with the option "Oui, mets-les à jour (Recommandé)".
7. The existing tests that pin today's words. Non-blocking, information for the approval gate. About fifteen cases in eight test files hold the words of the advice, and one case counts the built commands. The plan declares each of them with a `- Changes test:` line, so the approval gate asks about each one.
8. A marker of a worktree that no longer exists. Blocking question 2 now covers it, with the extra reach of `cstack marker fix`.
9. A hook point for the race test. Non-blocking, and I will do it unless the user says no. `reviewMarkers()` gets an optional callback that runs after the first read of the state and before the removal, for the tests only. A first unit adds it with today's behaviour, so the race test can see the new marker deleted first, as negative criterion 1 asks. Answer: accepted by the user, through the coordinator, on 2026-12-08, with the option "Oui, ajoute-le (Recommandé)".
10. No marker left. Non-blocking, and I will do it unless the user says no. When the run has no leftover marker, `cstack marker fix` changes nothing, prints one line and exits with 0, so it is safe to run twice. Answer: accepted by the user, through the coordinator, on 2026-12-08, with the option "Oui, sortie 0 (Recommandé)".
11. The negative criteria. The user confirmed the three negative criteria as copied, with the option "Ils me conviennent (Recommandé)", through the coordinator, on 2026-12-08.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
